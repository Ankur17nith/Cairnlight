package cairnlight

import (
	"strings"
	"testing"
)

func TestCheckTextBoundaries(t *testing.T) {
	checkText("f", strings.Repeat("a", 10), 1, 10, false) // exactly the limit is fine
	mustPanic(t, "f is too long (limit 10 bytes)", func() { checkText("f", strings.Repeat("a", 11), 1, 10, false) })
	mustPanic(t, "f is required", func() { checkText("f", "", 1, 10, false) })
	checkText("f", "", 0, 10, false) // optional fields may be empty
}

func TestCheckTextControlCharacters(t *testing.T) {
	mustPanic(t, "control character", func() { checkText("f", "a\x00b", 1, 10, true) })
	mustPanic(t, "control character", func() { checkText("f", "a\x1bb", 1, 10, true) })
	mustPanic(t, "control character", func() { checkText("f", "a\x7fb", 1, 10, true) })
	mustPanic(t, "control character", func() { checkText("f", "a\nb", 1, 10, false) }) // newline not allowed in a single-line field
	mustPanic(t, "control character", func() { checkText("f", "a\tb", 1, 10, false) })
	checkText("f", "a\nb\tc\r\nd", 1, 20, true) // but fine in code and prose
}

func TestCheckFingerprint(t *testing.T) {
	checkFingerprint("gno:typecheck:1ba61c8e")
	checkFingerprint("gno:tool:a01b1091/std | <stdlibs>/std") // subjects can hold spaces and symbols
	mustPanic(t, "must start with gno:", func() { checkFingerprint("typecheck:1ba61c8e") })
	mustPanic(t, "must be 1 to", func() { checkFingerprint("") })
	mustPanic(t, "must be 1 to", func() { checkFingerprint("gno:" + strings.Repeat("a", maxFingerprintLen)) })
	checkFingerprint("gno:" + strings.Repeat("a", maxFingerprintLen-4)) // exactly the limit
	mustPanic(t, "printable ASCII", func() { checkFingerprint("gno:a\nb") })
	mustPanic(t, "printable ASCII", func() { checkFingerprint("gno:café") })
}

func TestCheckTag(t *testing.T) {
	for _, ok := range []string{"gas", "avl", "v1-8", "a", "x0-y1", strings.Repeat("a", maxTagLen)} {
		checkTag(ok)
	}
	for _, bad := range []string{"", "Gas", "has space", "under_score", "-lead", "dot.dot", "é", strings.Repeat("a", maxTagLen+1)} {
		bad := bad
		mustPanic(t, "tag", func() { checkTag(bad) })
	}
}

func TestCheckVersion(t *testing.T) {
	for _, ok := range []string{"v1.8.0", "v1.8.0-rc.1", "v0", "v10.20.30"} {
		checkVersion(ok)
	}
	for _, bad := range []string{"", "v", "1.8.0", "V1.8.0", "v1.8.0 ", "v1_8", strings.Repeat("v", maxVersionLen+1)} {
		bad := bad
		mustPanic(t, "gnoVersion", func() { checkVersion(bad) })
	}
}

func TestParseList(t *testing.T) {
	got := parseList("tags", " gas , avl,gas,, avl ,", 8, checkTag)
	if strings.Join(got, "|") != "gas|avl" {
		t.Fatalf("got %q: want spaces trimmed, duplicates and empty elements dropped", got)
	}
	if got := parseList("tags", "", 8, checkTag); len(got) != 0 {
		t.Fatalf("empty input should give an empty list, got %q", got)
	}
	// exactly the limit is fine, one more is not
	eight := "a,b,c,d,e,f,g,h"
	if len(parseList("tags", eight, 8, checkTag)) != 8 {
		t.Fatal("eight tags should be accepted")
	}
	mustPanic(t, "too many tags (limit 8)", func() { parseList("tags", eight+",i", 8, checkTag) })
	// a duplicate does not count against the limit
	if len(parseList("tags", eight+",a", 8, checkTag)) != 8 {
		t.Fatal("a repeated tag should be dropped, not counted")
	}
	mustPanic(t, "tag", func() { parseList("tags", "ok,Bad", 8, checkTag) })
	mustPanic(t, "too long", func() { parseList("tags", strings.Repeat("a,", 700), 8, checkTag) })
}

func TestClampLimit(t *testing.T) {
	for in, want := range map[int]int{-5: 1, 0: 1, 1: 1, 50: 50, 100: 100, 101: 100, 1 << 30: 100} {
		if got := clampLimit(in); got != want {
			t.Errorf("clampLimit(%d) = %d, want %d", in, got, want)
		}
	}
}

func TestItoa(t *testing.T) {
	for in, want := range map[int]string{0: "0", 7: "7", 10: "10", 4096: "4096", 123456789: "123456789"} {
		if got := itoa(in); got != want {
			t.Errorf("itoa(%d) = %q, want %q", in, got, want)
		}
	}
}
