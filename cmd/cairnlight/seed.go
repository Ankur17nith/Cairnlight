package main

import (
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"

	"github.com/Ankur17nith/cairnlight/internal/card"
	"github.com/Ankur17nith/cairnlight/p/errfp"
)

// toCard turns a card read from disk into the shape verify works on. The
// fingerprint and the attached error come from the stored error text, so the
// check is "running the broken code still prints the error this card was
// written for".
func toCard(c card.Card) Card {
	fp := errfp.First(c.ErrText)
	return Card{
		Title: c.Title, Explanation: c.Explanation, Broken: c.Broken, Fixed: c.Fixed, Test: c.Test,
		Fingerprints: []string{fp.Key()}, Tags: c.Tags, GnoVersion: c.Gno,
		ContentHash: contentHash(c.Broken, c.Fixed, c.Test), ErrNorm: fp.Line,
	}
}

var (
	tmpPath  = regexp.MustCompile(`/[^\s:()]*cairnlight-verify-[A-Za-z0-9]+/m/`)
	rootPath = regexp.MustCompile(`/[^\s:()]*/gnovm/stdlibs`)
)

// captureError runs the broken code once and keeps what it printed: from the
// first error line on, with machine paths rewritten, at most 512 bytes cut at a
// line boundary.
func captureError(r Runner, c card.Card) (string, error) {
	out, ok, err := r.run(c.Broken, c.Test)
	if err != nil {
		return "", err
	}
	if ok {
		return "", fmt.Errorf("the broken code passed its test, so there is no error to capture")
	}
	out = tmpPath.ReplaceAllString(out, "")
	out = rootPath.ReplaceAllString(out, "$$GNOROOT/gnovm/stdlibs")
	lines := strings.Split(out, "\n")
	first := errfp.Primary(out)
	if first == "" {
		return "", fmt.Errorf("no error line in the output:\n%s", out)
	}
	var keep []string
	size := 0
	for _, l := range lines {
		if len(keep) == 0 && errfp.Primary(l) == "" {
			continue
		}
		// A Go stack trace names the machine's own files; the error is above it.
		if strings.HasPrefix(l, "go stacktrace:") {
			break
		}
		if size+len(l)+1 > card.MaxErrText {
			break
		}
		keep = append(keep, l)
		size += len(l) + 1
	}
	return strings.Join(keep, "\n") + "\n", nil
}

func cmdSeed(args []string, stdin io.Reader, stdout, stderr io.Writer) int {
	fs := newFlags("seed")
	o := addCommon(fs)
	t := addTx(fs)
	dir := fs.String("dir", "cards", "directory of card directories")
	gnoBin := fs.String("gno-bin", env("CAIRNLIGHT_GNO", "gno"), "path to the gno binary")
	root := fs.String("gnoroot", os.Getenv("GNOROOT"), "GNOROOT for gno")
	home := fs.String("gnohome", os.Getenv("GNOHOME"), "GNOHOME dependency cache")
	timeout := fs.Duration("timeout", 60*time.Second, "limit for each run")
	gasCap := fs.Int64("gas-cap", 50_000_000, "fixed code fails above this much gas")
	export := fs.String("export", "", "after every card proves, write them as JSON to this file (the site's seed data)")
	release := fs.String("release", "v1.8.0", "the release your gno binary is; a card with fixed-in is expected to show no error from that release on")
	capture := fs.Bool("capture", false, "write each card's err.txt from a real run of its broken code, then stop")
	wait := fs.Duration("retry-wait", 5*time.Minute, "when the realm's per-account post limit is hit, wait this long and retry (0 stops instead)")
	retries := fs.Int("retries", 4, "how many times to wait out the post limit before giving up")
	post := fs.Bool("post", false, "after every card proves locally, post the ones not on the chain yet (needs -key)")
	if code, done := parse(fs, args, stderr); done {
		return code
	}
	fail := func(err error) int { fmt.Fprintln(stderr, "cairnlight seed:", err); return 2 }
	cards, err := card.LoadAll(*dir)
	if err != nil {
		return fail(err)
	}
	if want := fs.Args(); len(want) > 0 {
		keep := map[string]bool{}
		for _, w := range want {
			keep[w] = true
		}
		var sel []card.Card
		for _, c := range cards {
			if keep[c.Slug] {
				sel = append(sel, c)
			}
		}
		cards = sel
	}
	if len(cards) == 0 {
		return fail(fmt.Errorf("no cards found under %s", *dir))
	}
	r := Runner{Gno: *gnoBin, Root: *root, Home: *home, Timeout: *timeout, GasCap: *gasCap}

	if *capture {
		for _, c := range cards {
			text, err := captureError(r, c)
			if err != nil {
				return fail(fmt.Errorf("%s: %w", c.Slug, err))
			}
			if err := os.WriteFile(filepath.Join(c.Dir, "err.txt"), []byte(text), 0o644); err != nil {
				return fail(err)
			}
			fmt.Fprintf(stdout, "%-28s %s\n", c.Slug, errfp.First(text).Key())
		}
		return 0
	}

	bad := 0
	var exported []exportCard
	for _, c := range cards {
		if c.ErrText == "" {
			fmt.Fprintf(stdout, "FAIL %-28s no err.txt: run `cairnlight seed -capture %s` first\n", c.Slug, c.Slug)
			bad++
			continue
		}
		res, err := r.Verify(toCard(c))
		want := expected(c, *release)
		switch {
		case err != nil:
			fmt.Fprintf(stdout, "FAIL %-28s %v\n", c.Slug, err)
			bad++
		case verdictOf(res) == want && want == VerdictGone:
			fmt.Fprintf(stdout, "ok   %-28s %-45s gas %d\n", c.Slug, "error gone on "+*release+" (fixed-in "+c.FixedIn+")", res.Gas)
		case verdictOf(res) == want:
			fmt.Fprintf(stdout, "ok   %-28s %-45s gas %d\n", c.Slug, res.BrokenKey, res.Gas)
			fp := errfp.First(c.ErrText)
			exported = append(exported, exportCard{ID: c.Slug, Fingerprint: fp.Key(), Category: fp.Category, Title: c.Title,
				Explanation: c.Explanation, Broken: c.Broken, Fixed: c.Fixed, Status: "local", GnoVersion: c.Gno, Tags: c.Tags, Gas: res.Gas})
		default:
			fmt.Fprintf(stdout, "FAIL %-28s expected %s on %s, got %s: %s\n", c.Slug, want, *release, verdictOf(res), strings.Join(res.Notes, "; "))
			bad++
		}
	}
	if bad > 0 {
		fmt.Fprintf(stdout, "%d of %d cards did not prove\n", bad, len(cards))
		return 1
	}
	fmt.Fprintf(stdout, "%d cards prove on this gno\n", len(cards))
	if *export != "" {
		b, err := json.MarshalIndent(exported, "", "  ")
		if err != nil {
			return fail(err)
		}
		if err := os.WriteFile(*export, append(b, '\n'), 0o644); err != nil {
			return fail(err)
		}
		fmt.Fprintf(stdout, "wrote %s\n", *export)
	}
	if !*post {
		return 0
	}

	cl := newClient(o.remote, o.pkg)
	posted, skipped := 0, 0
	for _, c := range cards {
		oc := toCard(c)
		ids, err := cl.byError(c.ErrText)
		if err != nil {
			return fail(err)
		}
		dup := false
		for _, id := range ids {
			if have, err := cl.card(id); err == nil && have.ContentHash == oc.ContentHash {
				fmt.Fprintf(stdout, "skip %-28s already card %d\n", c.Slug, id)
				dup = true
			}
		}
		if dup {
			skipped++
			continue
		}
		for attempt := 0; ; attempt++ {
			_, err = submitCard(o, t, cardPost{c.Title, c.Explanation, c.Broken, c.Fixed, c.Test, c.ErrText, oc.Fingerprints[0], strings.Join(c.Tags, ","), c.Gno}, stdin, stdout, stderr)
			if err == nil || !strings.Contains(err.Error(), "too many post calls") {
				break
			}
			if *wait == 0 || attempt >= *retries {
				fmt.Fprintf(stdout, "posted %d, skipped %d before the post limit (10 per 100 blocks per account); run it again later\n", posted, skipped)
				return fail(fmt.Errorf("%s: %w", c.Slug, err))
			}
			fmt.Fprintf(stdout, "post limit reached after %d cards, waiting %s\n", posted, *wait)
			time.Sleep(*wait)
		}
		if err != nil {
			return fail(fmt.Errorf("%s: %w", c.Slug, err))
		}
		posted++
	}
	fmt.Fprintf(stdout, "posted %d, skipped %d\n", posted, skipped)
	return 0
}

// exportCard is the shape the site reads (web/src/chain/types.ts FixCard).
type exportCard struct {
	ID          string   `json:"id"`
	Fingerprint string   `json:"fingerprint"`
	Category    string   `json:"category"`
	Title       string   `json:"title"`
	Explanation string   `json:"explanation"`
	Broken      string   `json:"broken"`
	Fixed       string   `json:"fixed"`
	Status      string   `json:"status"`
	GnoVersion  string   `json:"gnoVersion"`
	VerifiedBy  int      `json:"verifiedBy"`
	Tags        []string `json:"tags"`
	Gas         int64    `json:"gas"`
}
