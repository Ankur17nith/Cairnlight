package main

import (
	"bytes"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/Ankur17nith/cairnlight/internal/card"
)

func seedDir(t *testing.T) string {
	t.Helper()
	root := t.TempDir()
	d := filepath.Join(root, "crossing")
	if err := os.Mkdir(d, 0o755); err != nil {
		t.Fatal(err)
	}
	files := map[string]string{
		"card.toml":  "title = \"undefined: crossing\"\ngno = \"v1.8.0\"\ntags = [\"crossing\"]\nbroken = \"broken.gno\"\nfixed = \"fixed.gno\"\ntest = \"test.gno\"\nerror = \"err.txt\"\n",
		"broken.gno": "package a\nfunc Tip() { crossing() }\n",
		"fixed.gno":  "package a\nfunc Tip(cur realm) {}\n",
		"test.gno":   "package a\n",
	}
	for n, b := range files {
		if err := os.WriteFile(filepath.Join(d, n), []byte(b), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	return root
}

func TestSeedCaptureThenProve(t *testing.T) {
	root := seedDir(t)
	gno := fakeGno(t)
	var out, errb bytes.Buffer
	if code := run([]string{"seed", "-dir", root, "-gno-bin", gno, "-gnohome", t.TempDir(), "-capture"}, strings.NewReader(""), &out, &errb); code != 0 {
		t.Fatalf("capture exit %d: %s %s", code, out.String(), errb.String())
	}
	got, err := os.ReadFile(filepath.Join(root, "crossing", "err.txt"))
	if err != nil || !strings.Contains(string(got), "undefined: crossing") {
		t.Fatalf("err.txt: %q %v", got, err)
	}
	out.Reset()
	if code := run([]string{"seed", "-dir", root, "-gno-bin", gno, "-gnohome", t.TempDir()}, strings.NewReader(""), &out, &errb); code != 0 || !strings.Contains(out.String(), "1 cards prove") {
		t.Fatalf("seed exit %d: %s %s", code, out.String(), errb.String())
	}
}

func TestSeedFailsAndSaysWhy(t *testing.T) {
	root := seedDir(t)
	// No err.txt yet: it must say to capture, not pass.
	var out, errb bytes.Buffer
	code := run([]string{"seed", "-dir", root, "-gno-bin", fakeGno(t), "-gnohome", t.TempDir()}, strings.NewReader(""), &out, &errb)
	if code != 1 || !strings.Contains(out.String(), "run `cairnlight seed -capture") {
		t.Fatalf("exit %d: %s", code, out.String())
	}
	// A card whose broken code does not fail has nothing to capture.
	if err := os.WriteFile(filepath.Join(root, "crossing", "broken.gno"), []byte("package a\nfunc Tip() {}\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	c, _ := card.Load(filepath.Join(root, "crossing"))
	if _, err := captureError(Runner{Gno: fakeGno(t), Timeout: 10 * time.Second}, c); err == nil {
		t.Fatal("capture of a passing broken file must fail")
	}
}

func TestCaptureRewritesMachinePaths(t *testing.T) {
	gno := filepath.Join(t.TempDir(), "gno")
	script := "#!/bin/sh\necho '/tmp/cairnlight-verify-abc123/m/main.gno:6:2: undefined: crossing (code=gnoTypeCheckError)'\necho FAIL\nexit 1\n"
	if err := os.WriteFile(gno, []byte(script), 0o755); err != nil {
		t.Fatal(err)
	}
	c := card.Card{Broken: "x", Test: "y"}
	text, err := captureError(Runner{Gno: gno, Timeout: 10 * time.Second}, c)
	if err != nil || strings.Contains(text, "/tmp/") || !strings.HasPrefix(text, "main.gno:6:2: undefined: crossing") {
		t.Fatalf("%q %v", text, err)
	}
}
