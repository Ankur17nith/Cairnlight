package main

import (
	"encoding/json"
	"fmt"
	"io"
	"os"
	"strings"
	"time"

	"github.com/Ankur17nith/cairnlight/internal/card"
)

// Verdict is what running one card on one release showed.
type Verdict string

const (
	VerdictProven  Verdict = "proven"  // broken reproduces its error, fixed passes
	VerdictGone    Verdict = "gone"    // broken no longer fails: the error does not happen on this release
	VerdictStopped Verdict = "stopped" // the fixed code does not pass (or is over the gas cap)
	VerdictChanged Verdict = "changed" // broken fails, but with another error than the card is filed under
	VerdictInvalid Verdict = "invalid" // the run itself failed (timeout, setup)
)

func verdictOf(res Result) Verdict {
	switch {
	case !res.Passes:
		return VerdictStopped
	case !res.BrokenFailed:
		return VerdictGone
	case res.Reproduces:
		return VerdictProven
	}
	return VerdictChanged
}

// expected is the verdict a card should get on a release, given what its author
// said: before fixed-in the error happens, from fixed-in on it does not.
func expected(c card.Card, release string) Verdict {
	if c.FixedIn != "" && card.CompareVersions(release, c.FixedIn) >= 0 {
		return VerdictGone
	}
	return VerdictProven
}

// releaseSpec names a gno build: tag=bin:root:home.
type releaseSpec struct {
	Tag string
	Run Runner
}

type releaseFlags []string

func (r *releaseFlags) String() string     { return strings.Join(*r, ",") }
func (r *releaseFlags) Set(v string) error { *r = append(*r, v); return nil }

func parseRelease(spec string, timeout time.Duration, gasCap int64) (releaseSpec, error) {
	tag, rest, ok := strings.Cut(spec, "=")
	parts := strings.Split(rest, ":")
	if !ok || len(parts) != 3 || tag == "" {
		return releaseSpec{}, fmt.Errorf("release %q: want TAG=gnoBinary:GNOROOT:GNOHOME", spec)
	}
	return releaseSpec{Tag: tag, Run: Runner{Gno: parts[0], Root: parts[1], Home: parts[2], Timeout: timeout, GasCap: gasCap}}, nil
}

// MatrixRun is one cell: one card on one release.
type MatrixRun struct {
	Verdict   Verdict `json:"verdict"`
	Gas       int64   `json:"gas,omitempty"`
	BrokenKey string  `json:"brokenKey,omitempty"`
	Note      string  `json:"note,omitempty"`
}

// MatrixCard is one row: a card and its result on every release.
type MatrixCard struct {
	ID    string               `json:"id"`
	Title string               `json:"title"`
	Key   string               `json:"key"`
	Runs  map[string]MatrixRun `json:"runs"`
}

// Matrix is the whole result.
type Matrix struct {
	Releases []string     `json:"releases"`
	Cards    []MatrixCard `json:"cards"`
}

// Flip is a card whose verdict differs between two releases.
type Flip struct {
	ID     string  `json:"id"`
	Title  string  `json:"title"`
	From   Verdict `json:"from"`
	To     Verdict `json:"to"`
	GasA   int64   `json:"gasFrom"`
	GasB   int64   `json:"gasTo"`
	Reason string  `json:"reason"`
}

// Flips lists the cards whose verdict differs between releases a and b.
func (m Matrix) Flips(a, b string) []Flip {
	var out []Flip
	for _, c := range m.Cards {
		ra, rb := c.Runs[a], c.Runs[b]
		if ra.Verdict == rb.Verdict {
			continue
		}
		out = append(out, Flip{ID: c.ID, Title: c.Title, From: ra.Verdict, To: rb.Verdict, GasA: ra.Gas, GasB: rb.Gas, Reason: reasonFor(ra.Verdict, rb.Verdict)})
	}
	return out
}

func reasonFor(from, to Verdict) string {
	switch {
	case to == VerdictStopped:
		return "the fix stopped working"
	case from == VerdictProven && to == VerdictGone:
		return "the error no longer happens"
	case from == VerdictGone && to == VerdictProven:
		return "the error is new on this release"
	case to == VerdictChanged:
		return "the error is reported differently"
	}
	return "the result changed"
}

func cmdMatrix(args []string, stdin io.Reader, stdout, stderr io.Writer) int {
	fs := newFlags("matrix")
	dir := fs.String("dir", "cards", "directory of card directories")
	timeout := fs.Duration("timeout", 60*time.Second, "limit for each run")
	gasCap := fs.Int64("gas-cap", 50_000_000, "fixed code fails above this much gas")
	out := fs.String("out", "", "write the matrix as JSON to this file")
	var rels releaseFlags
	fs.Var(&rels, "release", "a gno build, TAG=gnoBinary:GNOROOT:GNOHOME (repeat for each release, oldest first)")
	if code, done := parse(fs, args, stderr); done {
		return code
	}
	fail := func(err error) int { fmt.Fprintln(stderr, "cairnlight matrix:", err); return 2 }
	if len(rels) < 2 {
		return fail(fmt.Errorf("give at least two -release flags"))
	}
	var specs []releaseSpec
	for _, r := range rels {
		sp, err := parseRelease(r, *timeout, *gasCap)
		if err != nil {
			return fail(err)
		}
		specs = append(specs, sp)
	}
	cards, err := card.LoadAll(*dir)
	if err != nil {
		return fail(err)
	}
	var m Matrix
	for _, sp := range specs {
		m.Releases = append(m.Releases, sp.Tag)
	}
	for _, c := range cards {
		if c.ErrText == "" {
			return fail(fmt.Errorf("%s has no err.txt: run `cairnlight seed -capture %s` first", c.Slug, c.Slug))
		}
		row := MatrixCard{ID: c.Slug, Title: c.Title, Key: toCard(c).Fingerprints[0], Runs: map[string]MatrixRun{}}
		for _, sp := range specs {
			res, err := sp.Run.Verify(toCard(c))
			run := MatrixRun{Verdict: verdictOf(res), Gas: res.Gas, BrokenKey: res.BrokenKey}
			if err != nil {
				run = MatrixRun{Verdict: VerdictInvalid, Note: err.Error()}
			} else if run.Verdict == VerdictChanged {
				run.Note = strings.Join(res.Notes, "; ")
			}
			row.Runs[sp.Tag] = run
			fmt.Fprintf(stdout, "%-34s %-8s %-8s gas %d\n", c.Slug, sp.Tag, run.Verdict, run.Gas)
		}
		m.Cards = append(m.Cards, row)
	}
	first, last := m.Releases[0], m.Releases[len(m.Releases)-1]
	flips := m.Flips(first, last)
	fmt.Fprintf(stdout, "\n%d cards, %d changed between %s and %s\n", len(m.Cards), len(flips), first, last)
	for _, f := range flips {
		fmt.Fprintf(stdout, "  %-34s %s -> %s  (%s)\n", f.ID, f.From, f.To, f.Reason)
	}
	if *out != "" {
		b, err := json.MarshalIndent(m, "", "  ")
		if err != nil {
			return fail(err)
		}
		if err := os.WriteFile(*out, append(b, '\n'), 0o644); err != nil {
			return fail(err)
		}
		fmt.Fprintf(stdout, "wrote %s\n", *out)
	}
	return 0
}
