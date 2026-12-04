package main

import (
	"fmt"
	"io"
	"sort"
	"strings"

	"github.com/Ankur17nith/cairnlight/p/errfp"
)

const maxStdin = 64 << 10

// rank orders cards: proven on the release we care about first, then proven on
// another release, then drafts, then disputed ones.
func rank(c Card, target string) int {
	switch {
	case c.Status == "proven" && c.VerdictVersion == target:
		return 0
	case c.Status == "proven":
		return 1
	case c.Status == "disputed":
		return 3
	}
	return 2
}

// findCards looks a pasted error up three ways: the exact normalized text, the
// errfp key with its subject, and the class. The first two are narrow, the
// class is the fallback.
func findCards(c *client, text string) (errfp.Fingerprint, []uint64, error) {
	fp := errfp.First(text)
	seen := map[uint64]bool{}
	var out []uint64
	add := func(ids []uint64) {
		for _, id := range ids {
			if !seen[id] {
				seen[id] = true
				out = append(out, id)
			}
		}
	}
	if fp.Line == "" {
		return fp, nil, nil
	}
	ids, err := c.byError(text)
	if err != nil {
		return fp, nil, err
	}
	add(ids)
	if k := fp.Key(); k != "" {
		ids, err = c.byKey(k)
		if err != nil {
			return fp, nil, err
		}
		add(ids)
	}
	return fp, out, nil
}

func cmdWhy(args []string, stdin io.Reader, stdout, stderr io.Writer) int {
	fs := newFlags("why")
	o := addCommon(fs)
	target := fs.String("gno", "v1.8.0", "the Gno release you are on; cards proven here come first")
	all := fs.Bool("all", false, "list every match, not only the best")
	asJSON := fs.Bool("json", false, "print the cards as JSON")
	if code, done := parse(fs, args, stderr); done {
		return code
	}
	raw, err := io.ReadAll(io.LimitReader(stdin, maxStdin))
	if err != nil {
		fmt.Fprintln(stderr, "cairnlight: reading stdin:", err)
		return 2
	}
	text := string(raw)
	if strings.TrimSpace(text) == "" {
		fmt.Fprintln(stderr, "cairnlight why: nothing on stdin. Pipe an error in, e.g.  gno test . 2>&1 | cairnlight why")
		return 2
	}
	cl := newClient(o.remote, o.pkg)
	fp, ids, err := findCards(cl, text)
	if err != nil {
		fmt.Fprintln(stderr, "cairnlight:", err)
		return 2
	}
	if fp.Line == "" {
		fmt.Fprintln(stderr, "cairnlight: no error line found in the input")
		return 1
	}
	cards := make([]Card, 0, len(ids))
	for _, id := range ids {
		card, err := cl.card(id)
		if err != nil {
			fmt.Fprintf(stderr, "cairnlight: card %d: %v\n", id, err)
			return 2
		}
		cards = append(cards, card)
	}
	sort.SliceStable(cards, func(i, j int) bool { return rank(cards[i], *target) < rank(cards[j], *target) })
	if len(cards) == 0 {
		fmt.Fprintf(stderr, "no card for this error yet\n  error: %s\n  class: %s\n", fp.Line, fp.Key())
		return 1
	}
	if !*all {
		cards = cards[:1]
	}
	if *asJSON {
		return printJSON(stdout, stderr, cards)
	}
	for i, card := range cards {
		if i > 0 {
			fmt.Fprintln(stdout, strings.Repeat("-", 60))
		}
		printCard(stdout, card, *target)
	}
	return 0
}

func statusLine(c Card, target string) string {
	switch {
	case c.Status == "proven" && c.VerdictVersion == target:
		return "proven on " + c.VerdictVersion
	case c.Status == "proven":
		return "proven on " + c.VerdictVersion + " (not re-checked on " + target + ")"
	case c.Status == "disputed":
		return "disputed on " + c.VerdictVersion
	}
	return "draft: not yet run by two verifiers"
}

func printCard(w io.Writer, c Card, target string) {
	fmt.Fprintf(w, "card %d  %s\n", c.ID, c.Title)
	fmt.Fprintf(w, "%s  | written for %s | by %s\n\n", statusLine(c, target), c.GnoVersion, c.Author)
	if c.Explanation != "" {
		fmt.Fprintln(w, c.Explanation)
		fmt.Fprintln(w)
	}
	fmt.Fprintln(w, "broken:")
	fmt.Fprintln(w, indent(c.Broken))
	fmt.Fprintln(w, "fixed:")
	fmt.Fprintln(w, indent(c.Fixed))
	fmt.Fprintf(w, "content hash %s\n", c.ContentHash)
	fmt.Fprintf(w, "attest it:   cairnlight attest %d --gno %s ...\n", c.ID, target)
}

func indent(s string) string {
	s = strings.TrimRight(s, "\n")
	lines := strings.Split(s, "\n")
	for i, l := range lines {
		lines[i] = "    " + l
	}
	return strings.Join(lines, "\n") + "\n"
}
