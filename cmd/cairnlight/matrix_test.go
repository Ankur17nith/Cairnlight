package main

import (
	"testing"

	"github.com/Ankur17nith/cairnlight/internal/card"
)

func TestVerdictOf(t *testing.T) {
	cases := []struct {
		res  Result
		want Verdict
	}{
		{Result{BrokenFailed: true, Reproduces: true, Passes: true}, VerdictProven},
		{Result{BrokenFailed: false, Passes: true}, VerdictGone},
		{Result{BrokenFailed: true, Reproduces: false, Passes: true}, VerdictChanged},
		{Result{BrokenFailed: true, Reproduces: true, Passes: false}, VerdictStopped},
		{Result{BrokenFailed: false, Passes: false}, VerdictStopped},
	}
	for i, c := range cases {
		if got := verdictOf(c.res); got != c.want {
			t.Errorf("case %d: got %s want %s", i, got, c.want)
		}
	}
}

func TestExpectedFollowsFixedIn(t *testing.T) {
	c := card.Card{Gno: "v1.7.1", FixedIn: "v1.8.0"}
	if expected(c, "v1.7.1") != VerdictProven || expected(c, "v1.8.0") != VerdictGone || expected(c, "v1.9.0") != VerdictGone {
		t.Fatal("fixed-in not honoured")
	}
	if expected(card.Card{Gno: "v1.8.0"}, "v1.8.0") != VerdictProven {
		t.Fatal("a card without fixed-in is expected to prove")
	}
}

func TestFlips(t *testing.T) {
	m := Matrix{Releases: []string{"a", "b"}, Cards: []MatrixCard{
		{ID: "same", Runs: map[string]MatrixRun{"a": {Verdict: VerdictProven}, "b": {Verdict: VerdictProven}}},
		{ID: "gone", Runs: map[string]MatrixRun{"a": {Verdict: VerdictProven}, "b": {Verdict: VerdictGone}}},
		{ID: "broke", Runs: map[string]MatrixRun{"a": {Verdict: VerdictProven}, "b": {Verdict: VerdictStopped}}},
	}}
	f := m.Flips("a", "b")
	if len(f) != 2 || f[0].ID != "gone" || f[0].Reason != "the error no longer happens" || f[1].Reason != "the fix stopped working" {
		t.Fatalf("%+v", f)
	}
}

func TestParseRelease(t *testing.T) {
	if _, err := parseRelease("v1=/bin/gno:/root:/home", 0, 0); err != nil {
		t.Fatal(err)
	}
	for _, bad := range []string{"v1", "v1=a:b", "=a:b:c"} {
		if _, err := parseRelease(bad, 0, 0); err == nil {
			t.Errorf("%q should be refused", bad)
		}
	}
}
