package main

import (
	"bytes"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

const huntFP = "gno:typecheck:1ba61c8e/crossing"
const huntErr = "main.gno:6:2: undefined: crossing (code=gnoTypeCheckError)"

func bountiesNode(t *testing.T, json string) string {
	srv := fakeNode(t, map[string]string{"gno.land/r/x/v0.BountiesJSON(50)": goStr(json)})
	t.Cleanup(srv.Close)
	return srv.URL
}

// draftScript writes a program that prints a fixed draft.
func draftScript(t *testing.T, body string) string {
	p := filepath.Join(t.TempDir(), "draft.sh")
	if err := os.WriteFile(p, []byte("#!/bin/sh\ncat <<'EOF'\n"+body+"\nEOF\n"), 0o755); err != nil {
		t.Fatal(err)
	}
	return p
}

func runHunt(t *testing.T, url string, extra ...string) (int, string, string) {
	var out, errb bytes.Buffer
	args := append([]string{"hunt", "-remote", url, "-realm", "gno.land/r/x/v0", "-gno-bin", fakeGno(t), "-gnohome", t.TempDir(), "-dry-run", "-key", "k"}, extra...)
	code := run(args, strings.NewReader(""), &out, &errb)
	return code, out.String(), errb.String()
}

const rows = `[{"id":1,"fingerprint":"gno:typecheck:1ba61c8e/crossing","ugnot":5000000,"funders":2,"expires":900},{"id":2,"fingerprint":"gno:typecheck:aaaaaaaa/small","ugnot":1000,"funders":1,"expires":900}]`

func TestHuntPlansWithoutDrafting(t *testing.T) {
	code, out, _ := runHunt(t, bountiesNode(t, rows))
	if code != 0 || !strings.Contains(out, "2 open bounties, 1 worth working on") || !strings.Contains(out, "not drafting") {
		t.Fatalf("%d\n%s", code, out)
	}
	if strings.Contains(out, "submitting") {
		t.Fatal("it drafted without -run")
	}
}

func TestHuntRunNeedsAKeyOrDraftCmd(t *testing.T) {
	t.Setenv("ANTHROPIC_API_KEY", "")
	code, _, errs := runHunt(t, bountiesNode(t, rows), "-run")
	if code != 2 || !strings.Contains(errs, "-draft-cmd, or -model with ANTHROPIC_API_KEY") {
		t.Fatalf("%d %s", code, errs)
	}
}

func TestHuntSubmitsAVerifiedDraft(t *testing.T) {
	good := `{"title":"crossing is gone","explanation":"x","broken":"package a\nfunc Tip() { crossing() }\n","fixed":"package a\nfunc Tip(cur realm) {}\n","test":"package a\n","error":"` + huntErr + `"}`
	code, out, errs := runHunt(t, bountiesNode(t, rows), "-run", "-draft-cmd", draftScript(t, good))
	if code != 0 {
		t.Fatalf("%d\n%s\n%s", code, out, errs)
	}
	for _, want := range []string{"verified locally, submitting", "PostCard", "submitted 1, gave up on 0"} {
		if !strings.Contains(out, want) {
			t.Errorf("missing %q in\n%s", want, out)
		}
	}
}

func TestHuntRejectsWrongClassAndBrokenDrafts(t *testing.T) {
	cases := map[string]string{
		"the error line files under": `{"title":"t","broken":"package a\nfunc Tip() { crossing() }\n","fixed":"package a\n","test":"package a\n","error":"main.gno:3:1: some other thing (code=gnoTypeCheckError)"}`,
		"broken code passed":         `{"title":"t","broken":"package a\n","fixed":"package b\n","test":"package a\n","error":"` + huntErr + `"}`,
		"fixed code does not pass":   `{"title":"t","broken":"package a\nfunc Tip() { crossing() }\n","fixed":"package a\n// NOPASS\n","test":"package a\n","error":"` + huntErr + `"}`,
		"not JSON":                   `sorry, no`,
		"missing title":              `{"broken":"a","fixed":"b","test":"c","error":"d"}`,
	}
	for want, body := range cases {
		code, out, _ := runHunt(t, bountiesNode(t, rows), "-run", "-attempts", "1", "-draft-cmd", draftScript(t, body))
		if code != 0 || strings.Contains(out, "PostCard") || !strings.Contains(out, "gave up after 1 attempts") {
			t.Errorf("%s: code %d\n%s", want, code, out)
		}
		if !strings.Contains(out, want) {
			t.Errorf("want %q in\n%s", want, out)
		}
	}
}

func TestHuntSkipsSmallBounties(t *testing.T) {
	code, out, _ := runHunt(t, bountiesNode(t, rows), "-min-ugnot", "9000000")
	if code != 0 || !strings.Contains(out, "0 worth working on") {
		t.Fatalf("%d\n%s", code, out)
	}
}
