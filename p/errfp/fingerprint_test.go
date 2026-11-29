package errfp

import (
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"testing"
)

func TestClassify(t *testing.T) {
	cases := []struct {
		name, line string
		cat        string
		matched    bool
		template   string
		subject    string
	}{
		{"undefined identifier", "undefined: crossing (code=gnoTypeCheckError)", "typecheck", true, "undefined: %s", "crossing"},
		{"undefined, other subject", "undefined: runtime.OriginCaller (code=gnoTypeCheckError)", "typecheck", true, "undefined: %s", "runtime.OriginCaller"},
		{"unused variable", "declared and not used: x (code=gnoTypeCheckError)", "typecheck", true, "declared and not used: %s", "x"},
		{"parser", "expected '}', found 'EOF' (code=gnoParserError)", "parse", true, "expected %v, found %v", "'}' | 'EOF'"},
		{"gno preprocess", "a crossing function's first realm argument must have name `cur` (code=gnoPreprocessError)", "preprocess", true, "a crossing function's first realm argument must have name `cur`", ""},
		{"no code is a tool error", "package std is not in std (<stdlibs>/std)", "tool", true, "package %s is not in std (%s)", "std | <stdlibs>/std"},
		{"panic with VM text", "panic: runtime error: division by zero", "panic", true, "runtime error: division by zero", ""},
		{"panic index", "panic: runtime error: slice index out of bounds: <n> (len=<n>)", "panic", true, "runtime error: slice index out of bounds: %d (len=%d)", ""},
		{"user panic", "panic: boom", "panic", true, "panic: %s", "boom"},
		{"failing test", "--- FAIL: TestTip (<dur>)", "test", true, "--- FAIL: %s (%s)", ""},
		{"os error", "open <stdlibs>/net/http: no such file or directory (code=gnoUnknownError)", "unknown", true, "open %s: no such file or directory", "<stdlibs>/net/http"},
		{"unknown code", "undefined: x (code=gnoSomethingNewError)", "other", true, "undefined: %s", "x"},
		{"nothing fits", "the flux capacitor is out of alignment (code=gnoTypeCheckError)", "typecheck", false, "", ""},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			f := Classify(c.line)
			if f.Category != c.cat || f.Matched != c.matched || f.Template != c.template || f.Subject != c.subject {
				t.Errorf("\n line: %s\n got:  cat=%s matched=%v template=%q subject=%q id=%s\n want: cat=%s matched=%v template=%q subject=%q",
					c.line, f.Category, f.Matched, f.Template, f.Subject, f.ID, c.cat, c.matched, c.template, c.subject)
			}
			if !strings.HasPrefix(f.ID, "gno:"+c.cat+":") && f.ID != "gno:panic:custom" && f.ID != "gno:test:failed" {
				t.Errorf("ID %q does not start with gno:%s:", f.ID, c.cat)
			}
		})
	}
}

func TestSameClassDifferentSubject(t *testing.T) {
	a := Classify("undefined: crossing (code=gnoTypeCheckError)")
	b := Classify("undefined: foo (code=gnoTypeCheckError)")
	if a.ID != b.ID {
		t.Errorf("same message class got different IDs: %s %s", a.ID, b.ID)
	}
	if a.Key() == b.Key() {
		t.Errorf("different subjects should give different keys, both %s", a.Key())
	}
	if a.Key() != a.ID+"/crossing" {
		t.Errorf("Key() = %s", a.Key())
	}
}

func TestDifferentClassesDifferentIDs(t *testing.T) {
	ids := map[string]string{}
	for _, l := range []string{
		"undefined: x (code=gnoTypeCheckError)",
		"declared and not used: x (code=gnoTypeCheckError)",
		"missing return (code=gnoTypeCheckError)",
		"panic: runtime error: division by zero",
		"panic: runtime error: nil pointer dereference",
	} {
		id := Classify(l).ID
		if prev, dup := ids[id]; dup {
			t.Errorf("%q and %q share ID %s", l, prev, id)
		}
		ids[id] = l
	}
}

func TestUnmatchedGetsAStableFallbackID(t *testing.T) {
	a := Classify("the flux capacitor is out of alignment (code=gnoTypeCheckError)")
	b := Classify("the flux capacitor is out of alignment (code=gnoTypeCheckError)")
	c := Classify("the warp core is out of alignment (code=gnoTypeCheckError)")
	if a.Matched || a.ID != b.ID || a.ID == c.ID {
		t.Fatalf("fallback IDs wrong: %s %s %s (matched=%v)", a.ID, b.ID, c.ID, a.Matched)
	}
	if !strings.HasPrefix(a.ID, "gno:typecheck:u") {
		t.Errorf("fallback ID should carry a 'u' marker: %s", a.ID)
	}
}

func TestEmptyInput(t *testing.T) {
	if f := Classify(""); f.ID != "" || f.Matched {
		t.Errorf("empty line gave %+v", f)
	}
	if f := First(""); f.ID != "" {
		t.Errorf("empty text gave %+v", f)
	}
}

// The point of all this: the same mistake on another machine gives the same ID.
func TestSameMistakeSameKeyAcrossMachines(t *testing.T) {
	a := "/home/ana/proj/tipjar.gno:3:8: package std is not in std (/home/ana/go/gnovm/stdlibs/std)\nFAIL\t. 0.4s\n"
	b := "C:/work/other/x.gno:41:2: package std is not in std (D:/gno/gnovm/stdlibs/std)\nFAIL\t. 9.9s\n"
	if First(a).Key() != First(b).Key() {
		t.Fatalf("keys differ: %s vs %s", First(a).Key(), First(b).Key())
	}
}

func TestAnalyzeReturnsEveryLine(t *testing.T) {
	text := "c.gno:1:1: undefined: a (code=gnoTypeCheckError)\nc.gno:2:1: missing return (code=gnoTypeCheckError)\nFAIL\n"
	got := Analyze(text)
	if len(got) != 2 || got[0].Subject != "a" || got[1].Template != "missing return" {
		t.Fatalf("got %+v", got)
	}
}

// Every corpus output gets a template (it was used to tune the matcher, so this
// guards against regressions; it is not a measure of coverage on unseen errors).
func TestCorpusIsFullyMatched(t *testing.T) {
	for id, raw := range loadCorpus(t) {
		if f := First(raw); !f.Matched {
			t.Errorf("%s: no template for %q", id, f.Line)
		}
	}
}

// IDs and keys for the whole corpus, so an accidental change shows up in review.
// A new gno release is expected to change some of them: that is what drift means.
func TestFingerprintGolden(t *testing.T) {
	var lines []string
	for id, raw := range loadCorpus(t) {
		lines = append(lines, fmt.Sprintf("%s\t%s", id, First(raw).Key()))
	}
	sort.Strings(lines)
	got := strings.Join(lines, "\n") + "\n"
	path := filepath.Join("testdata", "fingerprints.golden")
	if *update {
		if err := os.WriteFile(path, []byte(got), 0o644); err != nil {
			t.Fatal(err)
		}
		return
	}
	want, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("no golden file; run `go test ./p/errfp -update` and review it: %v", err)
	}
	if string(want) != got {
		t.Errorf("fingerprints changed:\n--- golden\n%s--- got\n%s", want, got)
	}
}

// The held-out set was written after the matcher was frozen and never used to
// tune it. Template matches there are the honest measure, so this guards them:
// at least 16 of 17 by template, none falling back.
func TestHeldoutStaysCovered(t *testing.T) {
	set := loadHeldout(t)
	templated, fallback := 0, 0
	for id, raw := range set {
		f := First(raw)
		switch {
		case !f.Matched:
			fallback++
			t.Errorf("%s: fell back for %q", id, f.Line)
		case f.Kind != "builtin":
			templated++
		}
	}
	if templated < 16 {
		t.Errorf("only %d of %d held-out cases matched a template, want at least 16", templated, len(set))
	}
	_ = fallback
}

func TestHeldoutGolden(t *testing.T) {
	var lines []string
	for id, raw := range loadHeldout(t) {
		lines = append(lines, fmt.Sprintf("%s\t%s", id, First(raw).Key()))
	}
	sort.Strings(lines)
	got := strings.Join(lines, "\n") + "\n"
	path := filepath.Join("testdata", "heldout.golden")
	if *update {
		if err := os.WriteFile(path, []byte(got), 0o644); err != nil {
			t.Fatal(err)
		}
		return
	}
	want, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("no golden file; run `go test ./p/errfp -update`: %v", err)
	}
	if string(want) != got {
		t.Errorf("held-out fingerprints changed:\n--- golden\n%s--- got\n%s", want, got)
	}
}
