package main

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"syscall"
	"time"

	"github.com/Ankur17nith/cairnlight/p/errfp"
)

// Result is what a verification run found.
type Result struct {
	BrokenFailed bool   // the broken code did not pass its test
	Reproduces   bool   // the broken code fails and its error is one the card is filed under
	Passes       bool   // the fixed code passes the card's test
	Gas          int64  // gas the test reported on the fixed code
	BrokenKey    string // errfp key of the first error the broken code printed
	BrokenError  string // that error, normalized
	Notes        []string
}

// Runner runs `gno test` in a throwaway module and reports what it printed.
type Runner struct {
	Gno     string        // path to the gno binary
	Root    string        // GNOROOT, empty to leave unset
	Home    string        // GNOHOME, the dependency cache; see the note on network access
	Timeout time.Duration // wall-clock limit for each run
	GasCap  int64         // the fixed code fails verification above this
}

var gasLine = regexp.MustCompile(`--- GAS:\s+(\d+)`)

// cleanEnv is everything the child gets. Nothing from the caller's environment
// (keys, tokens, proxy settings) is passed on.
func (r Runner) cleanEnv(tmp string) []string {
	env := []string{"PATH=" + os.Getenv("PATH"), "HOME=" + tmp, "TMPDIR=" + tmp, "LANG=C"}
	if r.Root != "" {
		env = append(env, "GNOROOT="+r.Root)
	}
	if r.Home != "" {
		env = append(env, "GNOHOME="+r.Home)
	}
	return env
}

// run puts one version of the card in its own module and runs the test.
func (r Runner) run(code, test string) (output string, ok bool, err error) {
	// The child runs in another directory, so relative paths must be made absolute first.
	if strings.ContainsRune(r.Gno, filepath.Separator) {
		r.Gno, _ = filepath.Abs(r.Gno)
	}
	if r.Root != "" {
		r.Root, _ = filepath.Abs(r.Root)
	}
	if r.Home != "" {
		r.Home, _ = filepath.Abs(r.Home)
	}
	dir, err := os.MkdirTemp("", "cairnlight-verify-")
	if err != nil {
		return "", false, err
	}
	defer os.RemoveAll(dir)
	mod := filepath.Join(dir, "m")
	if err := os.Mkdir(mod, 0o700); err != nil {
		return "", false, err
	}
	files := map[string]string{
		"gnomod.toml":   "module = \"gno.land/r/verify/card\"\ngno = \"0.9\"\n",
		"main.gno":      code,
		"main_test.gno": test,
	}
	for name, body := range files {
		if err := os.WriteFile(filepath.Join(mod, name), []byte(body), 0o600); err != nil {
			return "", false, err
		}
	}
	ctx, cancel := context.WithTimeout(context.Background(), r.Timeout)
	defer cancel()
	cmd := exec.CommandContext(ctx, r.Gno, "test", "-v", "-timeout", r.Timeout.String(), ".")
	cmd.Dir = mod
	cmd.Env = r.cleanEnv(dir)
	// Own process group, killed as a whole on timeout: gno may start children,
	// and one that outlives its parent would keep the output pipe open.
	cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
	cmd.Cancel = func() error { return syscall.Kill(-cmd.Process.Pid, syscall.SIGKILL) }
	cmd.WaitDelay = 2 * time.Second
	var out limitBuffer
	out.max = 256 << 10
	cmd.Stdout, cmd.Stderr = &out, &out
	runErr := cmd.Run()
	if ctx.Err() == context.DeadlineExceeded {
		return out.String(), false, fmt.Errorf("timed out after %s", r.Timeout)
	}
	if _, isExit := runErr.(*exec.ExitError); runErr != nil && !isExit {
		return out.String(), false, runErr
	}
	return out.String(), runErr == nil, nil
}

// limitBuffer keeps at most max bytes, so a card that prints forever cannot fill memory.
type limitBuffer struct {
	bytes.Buffer
	max int
}

func (b *limitBuffer) Write(p []byte) (int, error) {
	if room := b.max - b.Len(); room > 0 {
		if len(p) > room {
			b.Buffer.Write(p[:room])
		} else {
			b.Buffer.Write(p)
		}
	}
	return len(p), nil
}

// Verify runs both halves of the card.
func (r Runner) Verify(c Card) (Result, error) {
	var res Result
	out, ok, err := r.run(c.Broken, c.Test)
	if err != nil {
		return res, fmt.Errorf("broken: %w", err)
	}
	if ok {
		res.Notes = append(res.Notes, "the broken code passed its test, so it does not show the error")
	} else {
		res.BrokenFailed = true
		fp := errfp.First(out)
		res.BrokenKey, res.BrokenError = fp.Key(), fp.Line
		switch {
		case matches(fp, c.Fingerprints):
			res.Reproduces = true
		default:
			res.Notes = append(res.Notes, fmt.Sprintf("the broken code failed with %q, which is not one of the card's fingerprints", fp.Key()))
		}
		if c.ErrNorm != "" && fp.Line != c.ErrNorm {
			res.Reproduces = false
			res.Notes = append(res.Notes, "the broken code's error differs from the one attached to the card")
		}
	}

	out, ok, err = r.run(c.Fixed, c.Test)
	if err != nil {
		return res, fmt.Errorf("fixed: %w", err)
	}
	if m := gasLine.FindStringSubmatch(out); m != nil {
		res.Gas, _ = strconv.ParseInt(m[1], 10, 64)
	}
	switch {
	case !ok:
		res.Notes = append(res.Notes, "the fixed code failed: "+firstFailure(out))
	case r.GasCap > 0 && res.Gas > r.GasCap:
		res.Notes = append(res.Notes, fmt.Sprintf("the fixed code used %d gas, over the cap of %d", res.Gas, r.GasCap))
	default:
		res.Passes = true
	}
	return res, nil
}

// matches is true when the error is one the card is filed under: the same key,
// or a card filed under the bare class.
func matches(fp errfp.Fingerprint, filed []string) bool {
	if fp.Line == "" {
		return false
	}
	for _, f := range filed {
		if f == fp.Key() || f == fp.ID {
			return true
		}
	}
	return false
}

func firstFailure(out string) string {
	for _, l := range strings.Split(out, "\n") {
		if strings.HasPrefix(l, "--- FAIL") || strings.Contains(l, "[setup failed]") || strings.Contains(l, "undefined:") {
			return strings.TrimSpace(l)
		}
	}
	return "see the full output with -v"
}

func cmdVerify(args []string, stdin io.Reader, stdout, stderr io.Writer) int {
	var idArg string
	if len(args) > 0 && !strings.HasPrefix(args[0], "-") {
		idArg, args = args[0], args[1:]
	}
	fs := newFlags("verify")
	o := addCommon(fs)
	t := addTx(fs)
	gnoBin := fs.String("gno-bin", env("CAIRNLIGHT_GNO", "gno"), "path to the gno binary")
	root := fs.String("gnoroot", os.Getenv("GNOROOT"), "GNOROOT for gno")
	home := fs.String("gnohome", os.Getenv("GNOHOME"), "GNOHOME: the dependency cache gno reads. Fill it from a test network first; gno's own default for missing packages is mainnet")
	ver := fs.String("gno", "v1.8.0", "the release your gno binary is, recorded in the attestation")
	timeout := fs.Duration("timeout", 60*time.Second, "limit for each run")
	gasCap := fs.Int64("gas-cap", 50_000_000, "fixed code fails above this much gas")
	stake := fs.Int64("stake", minStake, "stake in ugnot")
	attest := fs.Bool("attest", false, "send the result to the realm (needs -key); otherwise only print it")
	if code, done := parse(fs, args, stderr); done {
		return code
	}
	fail := func(err error) int { fmt.Fprintln(stderr, "cairnlight verify:", err); return 2 }
	if idArg == "" && fs.NArg() > 0 {
		idArg = fs.Arg(0)
	}
	id, err := strconv.ParseUint(idArg, 10, 64)
	if err != nil || id == 0 {
		return fail(fmt.Errorf("give the card id first, e.g.  cairnlight verify 3"))
	}
	cl := newClient(o.remote, o.pkg)
	card, err := cl.card(id)
	if err != nil {
		return fail(err)
	}
	if got := contentHash(card.Broken, card.Fixed, card.Test); got != card.ContentHash {
		return fail(fmt.Errorf("the realm's content hash %s does not match the card text (%s); not running it", card.ContentHash, got))
	}
	if *home == "" {
		fmt.Fprintln(stderr, "cairnlight verify: warning: GNOHOME is not set, so gno will use its default cache and may fetch missing packages from its default remote (mainnet)")
	}
	r := Runner{Gno: *gnoBin, Root: *root, Home: *home, Timeout: *timeout, GasCap: *gasCap}
	res, err := r.Verify(card)
	if err != nil {
		return fail(err)
	}
	fmt.Fprintf(stdout, "card %d  %s\n", card.ID, card.Title)
	fmt.Fprintf(stdout, "  broken reproduces the error: %v", res.Reproduces)
	if res.BrokenKey != "" {
		fmt.Fprintf(stdout, "  (%s)", res.BrokenKey)
	}
	fmt.Fprintf(stdout, "\n  fixed passes the test:       %v  (gas %d)\n", res.Passes, res.Gas)
	for _, n := range res.Notes {
		fmt.Fprintln(stdout, "  note:", n)
	}
	if !*attest {
		if res.Reproduces && res.Passes {
			return 0
		}
		return 1
	}
	callArgs := []string{idArg, card.ContentHash, *ver, strconv.FormatBool(res.Reproduces), strconv.FormatBool(res.Passes), strconv.FormatInt(res.Gas, 10)}
	send := strconv.FormatInt(*stake, 10) + "ugnot"
	if t.dry {
		fmt.Fprintf(stdout, "%s %s\n", t.gnokey, strings.Join(gnokeyArgs(o, t, "Attest", send, callArgs), " "))
		return 0
	}
	if _, err := sign(o, t, "Attest", send, callArgs, stdin, stderr); err != nil {
		return fail(err)
	}
	fmt.Fprintf(stdout, "attested card %d on %s: reproduces=%v passes=%v, staked %s\n", id, *ver, res.Reproduces, res.Passes, send)
	return 0
}
