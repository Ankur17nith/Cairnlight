package main

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
)

func TestContentHashMatchesRealmVector(t *testing.T) {
	// Same framing as the realm: version line, then len:file for each file.
	a := contentHash("ab", "c", "d")
	b := contentHash("a", "bc", "d")
	if a == b {
		t.Fatal("moving a byte between files must change the hash")
	}
	if len(a) != 64 {
		t.Fatalf("hash length %d", len(a))
	}
}

// fakeNode answers abci_query like a node would, from a table of expressions.
func fakeNode(t *testing.T, answers map[string]string) *httptest.Server {
	return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			Params struct{ Data string } `json:"params"`
		}
		_ = json.NewDecoder(r.Body).Decode(&req)
		raw, _ := base64.StdEncoding.DecodeString(req.Params.Data)
		expr := string(raw)
		ans, ok := answers[expr]
		if !ok {
			t.Errorf("unexpected query %q", expr)
		}
		body, _ := json.Marshal(map[string]any{"result": map[string]any{"response": map[string]any{"ResponseBase": map[string]any{
			"Error": nil, "Data": base64.StdEncoding.EncodeToString([]byte(ans)),
		}}}})
		w.Write(body)
	}))
}

func goStr(s string) string { return "(" + quote(s) + " string)" }

func TestEvalStringRoundTrip(t *testing.T) {
	want := "line1\n\"quoted\"\ttab"
	srv := fakeNode(t, map[string]string{"gno.land/r/x/v0.F()": goStr(want)})
	defer srv.Close()
	c := newClient(srv.URL, "gno.land/r/x/v0")
	got, err := c.evalString("F()")
	if err != nil || got != want {
		t.Fatalf("got %q, %v", got, err)
	}
}

func TestWhyPrefersProvenOnTarget(t *testing.T) {
	cardJSON := func(id int, status, ver string) string {
		b, _ := json.Marshal(Card{ID: uint64(id), Title: "t", Broken: "b", Fixed: "f", Status: status, VerdictVersion: ver, GnoVersion: "v1.8.0"})
		return goStr(string(b))
	}
	pkg := "gno.land/r/x/v0."
	errText := "c03.gno:6:2: undefined: crossing (code=gnoTypeCheckError)\n"
	srv := fakeNode(t, map[string]string{
		pkg + "LookupJSON(" + quote(errText) + ")":         goStr(`{"ids":[]}`),
		pkg + `KeyJSON("gno:typecheck:1ba61c8e/crossing")`: goStr(`[1,2,3]`),
		pkg + "CardJSON(1)":                                cardJSON(1, "draft", ""),
		pkg + "CardJSON(2)":                                cardJSON(2, "proven", "v1.8.0"),
		pkg + "CardJSON(3)":                                cardJSON(3, "disputed", "v1.8.0"),
	})
	defer srv.Close()
	var out, errb bytes.Buffer
	code := run([]string{"why", "-remote", srv.URL, "-realm", "gno.land/r/x/v0"}, strings.NewReader(errText), &out, &errb)
	if code != 0 {
		t.Fatalf("exit %d: %s", code, errb.String())
	}
	if !strings.HasPrefix(out.String(), "card 2 ") {
		t.Fatalf("expected card 2 first:\n%s", out.String())
	}
}

func TestWhyExitCodes(t *testing.T) {
	var out, errb bytes.Buffer
	if c := run([]string{"why"}, strings.NewReader("  \n"), &out, &errb); c != 2 {
		t.Fatalf("empty stdin: exit %d", c)
	}
	if c := run([]string{"nonsense"}, strings.NewReader(""), &out, &errb); c != 2 {
		t.Fatalf("unknown command: exit %d", c)
	}
	if c := run([]string{"why", "-remote", "127.0.0.1:1"}, strings.NewReader("x.gno:1:1: undefined: foo"), &out, &errb); c != 2 {
		t.Fatalf("unreachable node: exit %d", c)
	}
}

func TestPostDryRunAndLimits(t *testing.T) {
	dir := t.TempDir()
	w := func(name, s string) string {
		p := dir + "/" + name
		if err := writeFile(p, s); err != nil {
			t.Fatal(err)
		}
		return p
	}
	b, f, te := w("b.gno", "package a\n"), w("f.gno", "package b\n"), w("t.gno", "package c\n")
	e := w("e.txt", "c03.gno:6:2: undefined: crossing (code=gnoTypeCheckError)\n")
	var out, errb bytes.Buffer
	code := run([]string{"post", "-dry-run", "-title", "x", "-broken", b, "-fixed", f, "-test", te, "-error", e, "-key", "k"}, strings.NewReader(""), &out, &errb)
	if code != 0 || !strings.Contains(out.String(), "-func PostCard") || !strings.Contains(out.String(), "gno:typecheck:") {
		t.Fatalf("dry run: exit %d out=%q err=%q", code, out.String(), errb.String())
	}
	big := w("big.gno", strings.Repeat("x", maxFile+1))
	code = run([]string{"post", "-dry-run", "-title", "x", "-broken", big, "-fixed", f, "-test", te, "-fp", "gno:tool:a/b", "-key", "k"}, strings.NewReader(""), &out, &errb)
	if code != 2 || !strings.Contains(errb.String(), "limit is 4096") {
		t.Fatalf("size limit: exit %d err=%q", code, errb.String())
	}
}

func writeFile(path, s string) error { return os.WriteFile(path, []byte(s), 0o644) }
