package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"os/exec"
	"strings"
	"time"

	"github.com/Ankur17nith/cairnlight/p/errfp"
)

// The hunter reads open bounties, drafts a card for one, checks the draft with
// the local verifier and only then submits it. It earns nothing by posting:
// the bounty is paid when two independent verifiers prove the card. Drafting
// calls a model, so it never runs without -run and a token budget; a hosted model also needs a key.
// -draft-cmd replaces the model with a program, which is how the tests and
// the offline check drive it.

type bountyRow struct {
	ID          uint64 `json:"id"`
	Fingerprint string `json:"fingerprint"`
	Ugnot       int64  `json:"ugnot"`
	Funders     int    `json:"funders"`
	Expires     int64  `json:"expires"`
}

type draft struct {
	Title       string `json:"title"`
	Explanation string `json:"explanation"`
	Broken      string `json:"broken"`
	Fixed       string `json:"fixed"`
	Test        string `json:"test"`
	Error       string `json:"error"`
}

const huntSystem = `You write one Cairnlight card for a Gno error. Reply with a single JSON object and nothing else, with the string fields title, explanation, broken, fixed, test and error.
broken is a small Gno package file whose "gno test" fails with an error of the requested class. fixed is the same file with the smallest change that makes it work. test is a _test.gno file that passes on fixed and fails on broken. error is the first error line that "gno test" prints for broken, copied exactly.`

func huntPrompt(b bountyRow, gnoVer string, note string) string {
	s := fmt.Sprintf("Fingerprint to cover: %s\nGno release: %s\nThe card is paid only if its error line normalizes to this fingerprint.", b.Fingerprint, gnoVer)
	if note != "" {
		s += "\nYour last draft failed local verification: " + note
	}
	return s
}

// runDraftCmd runs a program that reads the prompt on stdin and prints the draft JSON.
func runDraftCmd(cmdline, prompt, fp string) (draft, error) {
	var d draft
	parts := strings.Fields(cmdline)
	if len(parts) == 0 {
		return d, fmt.Errorf("empty -draft-cmd")
	}
	cmd := exec.Command(parts[0], parts[1:]...)
	cmd.Stdin = strings.NewReader(prompt)
	cmd.Env = append(os.Environ(), "CAIRNLIGHT_FP="+fp)
	var out, errb bytes.Buffer
	cmd.Stdout, cmd.Stderr = &out, &errb
	if err := cmd.Run(); err != nil {
		return d, fmt.Errorf("draft command failed: %v: %s", err, firstLine(errb.String()))
	}
	return parseDraft(out.String())
}

func parseDraft(s string) (draft, error) {
	var d draft
	i, j := strings.Index(s, "{"), strings.LastIndex(s, "}")
	if i < 0 || j < i {
		return d, fmt.Errorf("the draft is not JSON")
	}
	if err := json.Unmarshal([]byte(s[i:j+1]), &d); err != nil {
		return d, fmt.Errorf("the draft is not valid JSON: %w", err)
	}
	if d.Title == "" || d.Broken == "" || d.Fixed == "" || d.Test == "" || d.Error == "" {
		return d, fmt.Errorf("the draft is missing title, broken, fixed, test or error")
	}
	if len(d.Title) > maxTitle || len(d.Broken) > maxFile || len(d.Fixed) > maxFile || len(d.Test) > maxFile || len(d.Explanation) > maxExplanation || len(d.Error) > maxErrText {
		return d, fmt.Errorf("the draft is over a size limit")
	}
	return d, nil
}

// draftFromModel asks the model once. It adds the tokens used to *used.
func draftFromModel(ctx context.Context, api apiClient, model, prompt string, maxOut int, left *int) (draft, error) {
	if *left <= 0 {
		return draft{}, errBudget
	}
	resp, err := api.message(ctx, apiRequest{Model: model, MaxTokens: maxOut, System: huntSystem,
		Messages: []apiMessage{{Role: "user", Content: []apiBlock{{Type: "text", Text: prompt}}}}})
	*left -= resp.Usage.In + resp.Usage.Out
	if err != nil {
		return draft{}, err
	}
	var text string
	for _, b := range resp.Content {
		if b.Type == "text" {
			text += b.Text
		}
	}
	return parseDraft(text)
}

// checkDraft verifies a draft against a bounty. It returns "" when the card is
// good to submit, else the reason, which is fed back to the next attempt.
func checkDraft(r Runner, b bountyRow, d draft, gnoVer string) (string, error) {
	got := errfp.First(d.Error).Key()
	if got != b.Fingerprint {
		return fmt.Sprintf("the error line files under %q, not %q", got, b.Fingerprint), nil
	}
	res, err := r.Verify(Card{Title: d.Title, Broken: d.Broken, Fixed: d.Fixed, Test: d.Test, Fingerprints: []string{b.Fingerprint}, GnoVersion: gnoVer})
	if err != nil {
		return "", err
	}
	switch {
	case !res.BrokenFailed:
		return "the broken code passed its test", nil
	case !res.Reproduces:
		return fmt.Sprintf("the broken code printed %q, which is not the target error", res.BrokenError), nil
	case !res.Passes:
		return "the fixed code does not pass the test", nil
	}
	return "", nil
}

func cmdHunt(args []string, stdin io.Reader, stdout, stderr io.Writer) int {
	fs := newFlags("hunt")
	o := addCommon(fs)
	t := addTx(fs)
	draftCmd := fs.String("draft-cmd", "", "program that reads the prompt on stdin and prints the card as JSON (replaces the model)")
	model := fs.String("model", "", "model id for drafting")
	doRun := fs.Bool("run", false, "draft with the model and submit. Without this, only list the bounties it would work on")
	budget := fs.Int("max-tokens", 200_000, "stop drafting when input plus output tokens reach this many")
	attempts := fs.Int("attempts", 2, "drafts per bounty")
	limit := fs.Int("max", 3, "most bounties to work on")
	minGnot := fs.Int64("min-ugnot", 1_000_000, "skip bounties under this many ugnot")
	maxOut := fs.Int("max-output", 4096, "max_tokens for each reply")
	ver := fs.String("gno", "v1.8.0", "Gno release the card is tested on")
	apiStyle := fs.String("api", env("CAIRNLIGHT_API", apiAnthropic), "API style: anthropic, or openai for any OpenAI-compatible server")
	base := fs.String("api-base", env("CAIRNLIGHT_API_BASE", env("ANTHROPIC_BASE_URL", "")), "API base URL (required with -api openai)")
	keyEnv := fs.String("key-env", "", "environment variable holding the API key (default ANTHROPIC_API_KEY, or LLM_API_KEY with -api openai)")
	gnoBin := fs.String("gno-bin", env("CAIRNLIGHT_GNO", "gno"), "gno binary for local verification")
	root := fs.String("gnoroot", os.Getenv("GNOROOT"), "GNOROOT")
	home := fs.String("gnohome", os.Getenv("GNOHOME"), "GNOHOME")
	if code, done := parse(fs, args, stderr); done {
		return code
	}
	fail := func(err error) int { fmt.Fprintln(stderr, "cairnlight hunt:", err); return 2 }

	raw, err := newClient(o.remote, o.pkg).evalString(fmt.Sprintf("BountiesJSON(%d)", 50))
	if err != nil {
		return fail(err)
	}
	var rows []bountyRow
	if err := json.Unmarshal([]byte(raw), &rows); err != nil {
		return fail(fmt.Errorf("cannot read the bounty list: %w", err))
	}
	var todo []bountyRow
	for _, b := range rows {
		if b.Ugnot >= *minGnot && len(todo) < *limit {
			todo = append(todo, b)
		}
	}
	fmt.Fprintf(stdout, "%d open bounties, %d worth working on (at least %d ugnot)\n", len(rows), len(todo), *minGnot)
	for _, b := range todo {
		fmt.Fprintf(stdout, "  bounty %d  %d ugnot  %s\n", b.ID, b.Ugnot, b.Fingerprint)
	}
	if len(todo) == 0 {
		return 0
	}
	if !*doRun {
		fmt.Fprintln(stdout, "not drafting: this was a plan. Add -run to draft and submit. A hosted model can cost money; a local server or -draft-cmd does not.")
		return 0
	}
	var api apiClient
	if *draftCmd == "" {
		if *model == "" {
			return fail(fmt.Errorf("-run needs -draft-cmd, or -model with an API key (see -api)"))
		}
		var err error
		if api, err = newAPIClient(*apiStyle, *base, defaultKeyEnv(*apiStyle, *keyEnv)); err != nil {
			return fail(err)
		}
	}
	runner := Runner{Gno: *gnoBin, Root: *root, Home: *home, Timeout: 60 * time.Second, GasCap: 50_000_000}
	left := *budget
	submitted, skipped := 0, 0
	for _, b := range todo {
		note, done := "", false
		for i := 1; i <= *attempts && !done; i++ {
			prompt := huntPrompt(b, *ver, note)
			var d draft
			var err error
			if *draftCmd != "" {
				d, err = runDraftCmd(*draftCmd, prompt, b.Fingerprint)
			} else {
				d, err = draftFromModel(context.Background(), api, *model, prompt, *maxOut, &left)
			}
			if err == errBudget {
				fmt.Fprintln(stdout, "stopped: token budget reached")
				return 1
			}
			if err != nil {
				note = err.Error()
				fmt.Fprintf(stdout, "bounty %d attempt %d: %s\n", b.ID, i, note)
				continue
			}
			why, err := checkDraft(runner, b, d, *ver)
			if err != nil {
				return fail(err)
			}
			if why != "" {
				note = why
				fmt.Fprintf(stdout, "bounty %d attempt %d: rejected locally: %s\n", b.ID, i, why)
				continue
			}
			fmt.Fprintf(stdout, "bounty %d attempt %d: verified locally, submitting\n", b.ID, i)
			if _, err := submitCard(o, t, cardPost{d.Title, d.Explanation, d.Broken, d.Fixed, d.Test, d.Error, b.Fingerprint, "agent", *ver}, stdin, stdout, stderr); err != nil {
				return fail(err)
			}
			submitted++
			done = true
		}
		if !done {
			skipped++
			fmt.Fprintf(stdout, "bounty %d: gave up after %d attempts, nothing submitted\n", b.ID, *attempts)
		}
	}
	fmt.Fprintf(stdout, "submitted %d, gave up on %d. Money moves only when two other verifiers prove a card.\n", submitted, skipped)
	return 0
}
