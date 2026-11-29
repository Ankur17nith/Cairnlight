package errfp

import (
	"reflect"
	"testing"
)

func TestParseFormat(t *testing.T) {
	cases := []struct {
		in   string
		want []string
	}{
		{"undefined: %s", []string{"undefined: ", ""}},
		{"%s redeclared in this block", []string{"", " redeclared in this block"}},
		{"len=%d (cap=%d)", []string{"len=", " (cap=", ")"}},
		{"100%% sure", []string{"100% sure"}},
		{"%v and %v", []string{"", " and ", ""}},
		// a quoted value is already <str> in a normalized message
		{`package %s is "%s"`, []string{"package ", " is <str>"}},
		{"package name %q does not match", []string{"package name <str> does not match"}},
		{"width %5.2f here", []string{"width ", " here"}},
		{"trailing lone %", []string{"trailing lone %"}},
	}
	for _, c := range cases {
		if got := parseFormat(c.in); !reflect.DeepEqual(got, c.want) {
			t.Errorf("parseFormat(%q)\n got  %q\n want %q", c.in, got, c.want)
		}
	}
}

func TestVagueTemplatesAreDropped(t *testing.T) {
	for _, f := range []string{"%s: %s", "cannot %s", "%v", "x=%d y=%d"} {
		if _, ok := compileTemplate(template{Format: f}); ok {
			t.Errorf("%q is too vague to match and should be dropped", f)
		}
	}
	for _, f := range []string{"undefined: %s", "missing return", "%s redeclared in this block"} {
		if _, ok := compileTemplate(template{Format: f}); !ok {
			t.Errorf("%q is specific enough and was dropped", f)
		}
	}
}

func TestFirstLineOnly(t *testing.T) {
	c, ok := compileTemplate(template{Format: "%s arguments in call to %s\n\thave %s\n\twant %s"})
	if !ok || c.format != "%s arguments in call to %s" {
		t.Fatalf("got %+v", c)
	}
}

func TestMatchCapturesHoles(t *testing.T) {
	c, _ := compileTemplate(template{Format: "cannot use %s as %s value in %s"})
	h, ok := c.match("cannot use <n> (untyped int constant) as string value in variable declaration")
	want := []string{"<n> (untyped int constant)", "string", "variable declaration"}
	if !ok || !reflect.DeepEqual(h, want) {
		t.Fatalf("ok=%v holes=%q want %q", ok, h, want)
	}
	for _, bad := range []string{
		"something else entirely",
		"cannot use x as",                     // runs out before the last literal
		"prefix cannot use a as b value in c", // anchored: must start with the first literal
	} {
		if _, ok := c.match(bad); ok {
			t.Errorf("%q should not match", bad)
		}
	}
}

func TestMatchWithNoHoles(t *testing.T) {
	c, _ := compileTemplate(template{Format: "missing return"})
	if _, ok := c.match("missing return"); !ok {
		t.Error("exact text should match")
	}
	if _, ok := c.match("missing return value"); ok {
		t.Error("longer text must not match a hole-free template")
	}
}

func TestPrefixAndSuffixCannotOverlap(t *testing.T) {
	c, _ := compileTemplate(template{Format: "expected %v, found %v"})
	if _, ok := c.match("expected , found"); ok {
		// prefix "expected " and suffix ", found " would overlap in this string
		t.Error("overlapping literals must not match")
	}
}

// The chosen template must not depend on the order of the table.
func TestBestIsOrderIndependent(t *testing.T) {
	lines := []string{
		"undefined: crossing", "missing return", "declared and not used: x",
		"too many arguments in call to f", "cannot use <n> (untyped int constant) as string value in variable declaration",
		"expected '}', found 'EOF'", "open <stdlibs>/std: no such file or directory",
	}
	ids := func() []string {
		var out []string
		for _, l := range lines {
			c, _, _ := best(l)
			if c == nil {
				out = append(out, "<none>")
			} else {
				out = append(out, c.format)
			}
		}
		return out
	}
	saved := matchers
	defer func() { matchers = saved }()
	before := ids()
	rev := make([]compiled, len(saved))
	for i, m := range saved {
		rev[len(saved)-1-i] = m
	}
	matchers = rev
	after := ids()
	if !reflect.DeepEqual(before, after) {
		t.Fatalf("result depends on table order:\n%q\n%q", before, after)
	}
}
