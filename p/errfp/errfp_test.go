package errfp

import (
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

var update = flag.Bool("update", false, "rewrite the golden files from the current output")

const (
	corpusDir  = "../../testdata/corpus"
	heldoutDir = "../../testdata/heldout"
)

type corpusCase struct {
	ID   string `json:"id"`
	File string `json:"file"`
}

func loadCorpus(t *testing.T) map[string]string {
	t.Helper()
	return loadSet(t, corpusDir, 40)
}

func loadHeldout(t *testing.T) map[string]string {
	t.Helper()
	return loadSet(t, heldoutDir, 15)
}

func loadSet(t *testing.T, dir string, min int) map[string]string {
	t.Helper()
	raw, err := os.ReadFile(filepath.Join(dir, "index.json"))
	if err != nil {
		t.Fatalf("corpus missing, run `make corpus`: %v", err)
	}
	var idx struct {
		Cases []corpusCase `json:"cases"`
	}
	if err := json.Unmarshal(raw, &idx); err != nil {
		t.Fatal(err)
	}
	if len(idx.Cases) < min {
		t.Fatalf("%s has %d cases, want at least %d", dir, len(idx.Cases), min)
	}
	out := map[string]string{}
	for _, c := range idx.Cases {
		b, err := os.ReadFile(filepath.Join(dir, c.File))
		if err != nil {
			t.Fatal(err)
		}
		out[c.ID] = string(b)
	}
	return out
}

// Hand-written expectations. These are the contract; the golden files below
// only guard against accidental drift.
func TestNormalizeExamples(t *testing.T) {
	cases := []struct{ name, in, want string }{
		{
			"missing stdlib package",
			"$WORK/01-std-import/c01.gno:3:8: package std is not in std ($GNOROOT/gnovm/stdlibs/std)",
			"package std is not in std (<stdlibs>/std)",
		},
		{
			"same error, other machine",
			"/home/runner/work/x/tipjar.gno:41:2: package std is not in std (/opt/gno/gnovm/stdlibs/std)",
			"package std is not in std (<stdlibs>/std)",
		},
		{
			"undefined identifier keeps the identifier",
			"c03.gno:6:2: undefined: crossing (code=gnoTypeCheckError)",
			"undefined: crossing (code=gnoTypeCheckError)",
		},
		{
			"package path with position and stdlib tail",
			"gno.land/r/demo/c02:0: open $GNOROOT/gnovm/stdlibs/net/http: no such file or directory (code=gnoUnknownError)",
			"open <stdlibs>/net/http: no such file or directory (code=gnoUnknownError)",
		},
		{
			"pkgpath then file, both location",
			"gno.land/r/demo/c08:gno.land/r/demo/c08/c08.gno:5:1-18: a crossing function's first realm argument must have name `cur`",
			"a crossing function's first realm argument must have name `cur`",
		},
		{
			"duplicated file prefix",
			"c22.gno:c22.gno:6:2: goroutines are not permitted (code=gnoUnknownError)",
			"goroutines are not permitted (code=gnoUnknownError)",
		},
		{
			"quoted values collapse",
			`$WORK/14-x: package name "other" does not match path element "c14" (code=gnoPackageError)`,
			"package name <str> does not match path element <str> (code=gnoPackageError)",
		},
		{
			"numbers",
			"panic: runtime error: slice index out of bounds: 5 (len=1)",
			"panic: runtime error: slice index out of bounds: <n> (len=<n>)",
		},
		{
			"duration",
			"--- FAIL: TestTip (0.00s)",
			"--- FAIL: TestTip (<dur>)",
		},
		{
			"version",
			"panic: unsupported gno version 9.9 in package gno.land/r/demo/c16 [recovered, repanicked]",
			"panic: unsupported gno version <n>.<n> in package <pkgpath>",
		},
		{
			"address",
			"unknown address g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5 (code=x)",
			"unknown address <addr> (code=x)",
		},
		{
			"hex pointer",
			"bad frame 0xc00011ac30? here",
			"bad frame <hex>? here",
		},
		{
			"identifiers with digits are kept",
			"c25.gno:3:23: undefined: TestFix2",
			"undefined: TestFix2",
		},
		{
			"windows paths",
			`C:\work\tipjar.gno:3:8: package std is not in std (C:\gno\gnovm\stdlibs\std)`,
			"package std is not in std (<stdlibs>/std)",
		},
		{
			"windows drive with forward slashes",
			"D:/work/x.gno:41:2: package std is not in std (D:/gno/gnovm/stdlibs/std)",
			"package std is not in std (<stdlibs>/std)",
		},
		{
			"a drive letter is not confused with a word ending in a letter and colon",
			"see tool:/opt/x/y here",
			"see tool:<path> here",
		},
		{
			"config file names are words, not locations",
			"gnowork.toml file not found in current or any parent directory",
			"gnowork.toml file not found in current or any parent directory",
		},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			if got := Primary(c.in); got != c.want {
				t.Errorf("\n in:   %s\n got:  %s\n want: %s", c.in, got, c.want)
			}
		})
	}
}

func TestNoiseIsDropped(t *testing.T) {
	in := strings.Join([]string{
		"gno: downloading gno.land/p/nt/avl/v0",
		"c35.gno:7:8: t.node undefined (cannot refer to unexported field node) (code=gnoTypeCheckError)",
		"FAIL    . \t1.18s",
		"FAIL",
		"FAIL: 0 build errors, 1 test errors",
		"ok  \t. \t0.84s",
		"=== RUN   TestTip",
		"--- PASS: TestTip (0.00s)",
		"--- GAS:  364134",
	}, "\n")
	got := Lines(in)
	if len(got) != 1 || !strings.HasPrefix(got[0], "t.node undefined") {
		t.Fatalf("want one error line, got %q", got)
	}
}

func TestGnoStacktraceIsCut(t *testing.T) {
	in := "panic: boom\nStacktrace:\nBoom<VPBlock(3,0)>()\n    gno.land/r/demo/c38/c38.gno:3\n\n--- FAIL: TestBoom (0.00s)\nfailed: \"TestBoom\"\nFAIL\n"
	got := Lines(in)
	want := []string{"panic: boom", "--- FAIL: TestBoom (<dur>)"}
	if strings.Join(got, "|") != strings.Join(want, "|") {
		t.Fatalf("got %q want %q", got, want)
	}
}

func TestGoCrashIsCutAtGoroutine(t *testing.T) {
	in := "panic: unsupported gno version 9.9 in package gno.land/r/demo/c16 [recovered, repanicked]\n\ngoroutine 1 [running]:\nmain.catchPanic.func1()\n\t$GNOROOT/gnovm/cmd/gno/common.go:215 +0xd8\n"
	got := Lines(in)
	if len(got) != 1 {
		t.Fatalf("want 1 line, got %q", got)
	}
}

func TestHashKnownVector(t *testing.T) {
	// first 12 hex characters of sha256("")
	if got := Hash(""); got != "e3b0c44298fc" {
		t.Fatalf("Hash(\"\") = %s", got)
	}
	if Hash("a") == Hash("b") {
		t.Fatal("different inputs hashed the same")
	}
}

func TestEmpty(t *testing.T) {
	if Primary("") != "" || Normalize("\n\n") != "" {
		t.Fatal("empty input should give empty output")
	}
}

func TestIdempotent(t *testing.T) {
	for id, raw := range loadCorpus(t) {
		once := Normalize(raw)
		if twice := Normalize(once); twice != once {
			t.Errorf("%s: normalizing twice changed the text\nonce:  %q\ntwice: %q", id, once, twice)
		}
	}
}

// The same mistake on another machine, at another line, on another day must
// normalize to the same text. This is the property fingerprints depend on.
func TestInvariantUnderEnvironment(t *testing.T) {
	for id, raw := range loadCorpus(t) {
		moved := perturb(raw)
		if moved == raw {
			continue // nothing in this output depends on the environment
		}
		if a, b := Normalize(raw), Normalize(moved); a != b {
			t.Errorf("%s: environment changed the result\n before: %q\n after:  %q", id, a, b)
		}
	}
}

func perturb(s string) string {
	s = strings.ReplaceAll(s, "$WORK", "/home/someone/else/work")
	s = strings.ReplaceAll(s, "$GNOROOT", "/opt/gno-1.8")
	s = strings.ReplaceAll(s, "/root/.config", "/Users/dev/.config")
	// move every "file:line:col" by a different amount
	var out strings.Builder
	for i := 0; i < len(s); {
		if strings.HasPrefix(s[i:], ".gno:") {
			out.WriteString(".gno:")
			i += 5
			j := i
			for j < len(s) && s[j] >= '0' && s[j] <= '9' {
				j++
			}
			if j > i {
				out.WriteString("97") // a different, longer line number
				i = j
			}
			continue
		}
		out.WriteByte(s[i])
		i++
	}
	r := out.String()
	r = strings.ReplaceAll(r, "(0.00s)", "(12.34s)")
	r = strings.ReplaceAll(r, "1.14s", "9.99s")
	return r
}

// Different mistakes must not collapse into one line.
func TestDistinctMistakesStayDistinct(t *testing.T) {
	c := loadCorpus(t)
	p := func(id string) string { return Primary(c[id]) }
	pairs := [][2]string{
		{"01-std-import", "03-old-crossing-call"},
		{"03-old-crossing-call", "25-undefined-identifier"},
		{"05-runtime-origincaller-missing", "06-runtime-previousrealm-missing"},
		{"19-import-os", "21-import-reflect"},
		{"20-import-net-http", "21-import-reflect"},
		{"26-unused-variable", "27-unused-import"},
		{"39-nil-map-write", "41-nil-pointer"},
		{"40-index-out-of-range", "42-divide-by-zero"},
	}
	for _, pr := range pairs {
		if p(pr[0]) == "" || p(pr[1]) == "" {
			t.Fatalf("empty primary for %v", pr)
		}
		if p(pr[0]) == p(pr[1]) {
			t.Errorf("%s and %s collapsed to %q", pr[0], pr[1], p(pr[0]))
		}
	}
}

func TestEveryCorpusCaseHasAPrimary(t *testing.T) {
	for id, raw := range loadCorpus(t) {
		if Primary(raw) == "" {
			t.Errorf("%s: no primary line from %q", id, raw)
		}
	}
}

func TestNothingMachineSpecificSurvives(t *testing.T) {
	for id, raw := range loadCorpus(t) {
		n := Normalize(raw)
		for _, bad := range []string{"/root/", "/home/", "$WORK", "$GNOROOT", "0xc0", ".gno:"} {
			if strings.Contains(n, bad) {
				t.Errorf("%s: %q survived in %q", id, bad, n)
			}
		}
	}
}

func TestGolden(t *testing.T) {
	dir := "testdata/golden"
	if *update {
		if err := os.MkdirAll(dir, 0o755); err != nil {
			t.Fatal(err)
		}
	}
	for id, raw := range loadCorpus(t) {
		path := filepath.Join(dir, id+".golden")
		got := Normalize(raw) + "\n"
		if *update {
			if err := os.WriteFile(path, []byte(got), 0o644); err != nil {
				t.Fatal(err)
			}
			continue
		}
		want, err := os.ReadFile(path)
		if err != nil {
			t.Errorf("%s: no golden file (run `go test ./p/errfp -update` and review it)", id)
			continue
		}
		if string(want) != got {
			t.Errorf("%s changed:\n--- golden\n%s--- got\n%s", id, want, got)
		}
	}
}

// linesReference is the original implementation of Lines: split the whole text
// up front and look at every line. It is kept here as the oracle that the
// lazier, capped version must agree with.
func linesReference(text string) []string {
	var out []string
	inStack := false
	for _, raw := range strings.Split(text, "\n") {
		line := strings.TrimRight(raw, " \t\r")
		if line == "" {
			inStack = false
			continue
		}
		if strings.HasPrefix(line, "goroutine ") && strings.Contains(line, "[") {
			break
		}
		if inStack {
			continue
		}
		if line == "Stacktrace:" {
			inStack = true
			continue
		}
		if isNoise(line) {
			continue
		}
		if n := normalizeLine(line); n != "" {
			out = append(out, n)
		}
	}
	return out
}

func checkSameAsReference(t *testing.T, name, text string) {
	t.Helper()
	want := linesReference(text)
	if got := Lines(text); strings.Join(got, "\x00") != strings.Join(want, "\x00") {
		t.Fatalf("%s: Lines differs from the reference\n got:  %q\n want: %q\n text: %q", name, got, want, text)
	}
	wantFirst := ""
	if len(want) > 0 {
		wantFirst = want[0]
	}
	if got := Primary(text); got != wantFirst {
		t.Fatalf("%s: Primary = %q, reference first line = %q\n text: %q", name, got, wantFirst, text)
	}
}

// Every prefix of every real output, plus Windows line endings, must give the
// same answer as the original implementation. A prefix ends at every possible
// place: mid-token, mid-line, just after a newline, inside a stack trace.
func TestLinesMatchTheReferenceOnEveryPrefix(t *testing.T) {
	sets := map[string]map[string]string{"corpus": loadCorpus(t), "heldout": loadHeldout(t)}
	checked := 0
	for set, cases := range sets {
		for id, raw := range cases {
			for _, text := range []string{raw, strings.ReplaceAll(raw, "\n", "\r\n")} {
				for n := 0; n <= len(text); n++ {
					checkSameAsReference(t, fmt.Sprintf("%s/%s[:%d]", set, id, n), text[:n])
					checked++
				}
			}
		}
	}
	if checked < 10000 {
		t.Fatalf("only %d prefixes checked; the corpus looks too small", checked)
	}
	t.Logf("checked %d inputs against the reference", checked)
}

func TestPrimaryStopsAtTheFirstLine(t *testing.T) {
	// Garbage after the first error line must not be looked at. An unbalanced
	// quote or a huge token would make a full pass slow; Primary must not care.
	first := "c.gno:1:1: undefined: x (code=gnoTypeCheckError)\n"
	rest := strings.Repeat("c.gno:2:2: undefined: y \"never closed\n", 5000)
	if got := Primary(first + rest); got != "undefined: x (code=gnoTypeCheckError)" {
		t.Fatalf("got %q", got)
	}
	if n := len(Lines(first + rest)); n != 5001 {
		t.Fatalf("Lines should still return every line, got %d", n)
	}
}

func TestLinesEdgeShapes(t *testing.T) {
	for _, text := range []string{
		"", "\n", "\n\n\n", "no newline at all", "a\n", "\na", "x\r\n\r\ny", "Stacktrace:\n",
		"Stacktrace:\nframe\n\nreal: error here", "goroutine 1 [running]:\n", "ok  \t.\nFAIL\n",
	} {
		checkSameAsReference(t, "shape", text)
	}
}
