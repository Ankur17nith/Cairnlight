package main

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// fakeGno stands in for the gno binary. It reads main.gno in its working
// directory: code mentioning "crossing()" fails the way gno does, anything else
// passes and reports gas. A file containing "HANG" never returns, "LEAK" prints
// its environment.
func fakeGno(t *testing.T) string {
	t.Helper()
	p := filepath.Join(t.TempDir(), "gno")
	script := `#!/bin/sh
if grep -q HANG main.gno; then sleep 30; fi
if grep -q LEAK main.gno; then env; exit 1; fi
if grep -q 'crossing()' main.gno; then
  echo "main.gno:6:2: undefined: crossing (code=gnoTypeCheckError)"
  echo "FAIL"; exit 1
fi
if grep -q NOPASS main.gno; then echo "--- FAIL: TestX (0.00s)"; exit 1; fi
echo "--- PASS: TestX (0.00s)"
echo "--- GAS:  1234"
exit 0
`
	if err := os.WriteFile(p, []byte(script), 0o755); err != nil {
		t.Fatal(err)
	}
	return p
}

func testCard() Card {
	return Card{
		ID:           1,
		Broken:       "package a\nfunc Tip() { crossing() }\n",
		Fixed:        "package a\nfunc Tip(cur realm) {}\n",
		Test:         "package a\n",
		Fingerprints: []string{"gno:typecheck:1ba61c8e/crossing"},
	}
}

func TestVerifyProvesAGoodCard(t *testing.T) {
	r := Runner{Gno: fakeGno(t), Timeout: 10 * time.Second, GasCap: 1_000_000}
	res, err := r.Verify(testCard())
	if err != nil {
		t.Fatal(err)
	}
	if !res.Reproduces || !res.Passes || res.Gas != 1234 {
		t.Fatalf("got %+v", res)
	}
}

func TestVerifyCatchesWrongFingerprint(t *testing.T) {
	c := testCard()
	c.Fingerprints = []string{"gno:typecheck:1ba61c8e/somethingelse"}
	res, err := Runner{Gno: fakeGno(t), Timeout: 10 * time.Second}.Verify(c)
	if err != nil {
		t.Fatal(err)
	}
	if res.Reproduces {
		t.Fatalf("a card filed under another error must not reproduce: %+v", res)
	}
}

func TestVerifyBrokenThatPassesDoesNotReproduce(t *testing.T) {
	c := testCard()
	c.Broken = "package a\nfunc Tip() {}\n"
	res, _ := Runner{Gno: fakeGno(t), Timeout: 10 * time.Second}.Verify(c)
	if res.Reproduces {
		t.Fatalf("%+v", res)
	}
}

func TestVerifyFixedThatFailsOrBurnsTooMuchGas(t *testing.T) {
	c := testCard()
	c.Fixed = "package a // NOPASS\n"
	res, _ := Runner{Gno: fakeGno(t), Timeout: 10 * time.Second}.Verify(c)
	if res.Passes {
		t.Fatalf("a failing test must not pass: %+v", res)
	}
	res, _ = Runner{Gno: fakeGno(t), Timeout: 10 * time.Second, GasCap: 1000}.Verify(testCard())
	if res.Passes || !strings.Contains(strings.Join(res.Notes, " "), "over the cap") {
		t.Fatalf("gas cap not enforced: %+v", res)
	}
}

func TestVerifyTimesOut(t *testing.T) {
	c := testCard()
	c.Broken = "package a // HANG\n"
	start := time.Now()
	_, err := Runner{Gno: fakeGno(t), Timeout: 700 * time.Millisecond}.Verify(c)
	if err == nil || !strings.Contains(err.Error(), "timed out") {
		t.Fatalf("want a timeout, got %v", err)
	}
	if time.Since(start) > 5*time.Second {
		t.Fatal("the hung process was not killed in time")
	}
}

func TestChildSeesNoSecretsAndLeavesNoFiles(t *testing.T) {
	t.Setenv("CAIRNLIGHT_DEPLOY_MNEMONIC", "never-pass-this-on")
	t.Setenv("ANTHROPIC_API_KEY", "never-pass-this-on")
	tmp := t.TempDir()
	t.Setenv("TMPDIR", tmp)
	r := Runner{Gno: fakeGno(t), Timeout: 10 * time.Second, Home: "/cache"}
	out, _, err := r.run("package a // LEAK\n", "package a\n")
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(out, "never-pass-this-on") || strings.Contains(out, "MNEMONIC") || strings.Contains(out, "API_KEY") {
		t.Fatalf("a secret reached the child:\n%s", out)
	}
	if !strings.Contains(out, "GNOHOME=/cache") {
		t.Fatalf("GNOHOME was not passed:\n%s", out)
	}
	left, _ := os.ReadDir(tmp)
	if len(left) != 0 {
		t.Fatalf("scratch files left behind: %v", left)
	}
}

func TestVerifyCommandRefusesAHashMismatch(t *testing.T) {
	// A realm that reports a hash that does not match the code must not be run.
	c := testCard()
	c.ContentHash = strings.Repeat("0", 64)
	b, _ := json.Marshal(c)
	srv := fakeNode(t, map[string]string{"gno.land/r/x/v0.CardJSON(1)": goStr(string(b))})
	defer srv.Close()
	var out, errb bytes.Buffer
	code := run([]string{"verify", "1", "-remote", srv.URL, "-realm", "gno.land/r/x/v0", "-gno-bin", fakeGno(t), "-gnohome", t.TempDir()}, strings.NewReader(""), &out, &errb)
	if code != 2 || !strings.Contains(errb.String(), "not running it") {
		t.Fatalf("exit %d, stderr %q", code, errb.String())
	}
	if out.Len() != 0 {
		t.Fatalf("it ran anyway: %s", out.String())
	}
}

func TestVerifyCommandReportsAndSetsExitCode(t *testing.T) {
	c := testCard()
	c.ContentHash = contentHash(c.Broken, c.Fixed, c.Test)
	b, _ := json.Marshal(c)
	srv := fakeNode(t, map[string]string{"gno.land/r/x/v0.CardJSON(1)": goStr(string(b))})
	defer srv.Close()
	var out, errb bytes.Buffer
	code := run([]string{"verify", "1", "-remote", srv.URL, "-realm", "gno.land/r/x/v0", "-gno-bin", fakeGno(t), "-gnohome", t.TempDir()}, strings.NewReader(""), &out, &errb)
	if code != 0 || !strings.Contains(out.String(), "broken reproduces the error: true") || !strings.Contains(out.String(), "gas 1234") {
		t.Fatalf("exit %d\n%s\n%s", code, out.String(), errb.String())
	}
}
