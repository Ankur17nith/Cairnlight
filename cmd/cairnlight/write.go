package main

import (
	"bufio"
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"io"
	"os"
	"os/exec"
	"regexp"
	"strconv"
	"strings"

	"github.com/Ankur17nith/cairnlight/p/errfp"
)

// Limits copied from the realm, so a card that would be refused is refused
// before it costs gas.
const (
	maxTitle       = 120
	maxExplanation = 2000
	maxFile        = 4096
	maxErrText     = 512
	minStake       = 1_000_000
)

// contentHash must match the realm's contentHash byte for byte.
func contentHash(broken, fixed, test string) string {
	data := "cairnlight/card/v1\n" +
		strconv.Itoa(len(broken)) + ":" + broken + "\n" +
		strconv.Itoa(len(fixed)) + ":" + fixed + "\n" +
		strconv.Itoa(len(test)) + ":" + test + "\n"
	sum := sha256.Sum256([]byte(data))
	return hex.EncodeToString(sum[:])
}

// txFlags are the flags shared by every command that signs.
type txFlags struct {
	key, gnokey, home, gasFee, gasWanted string
	dry, pwStdin                         bool
	pw                                   string // the password line, read once and reused for each call
	pwRead                               bool
}

func addTx(fs interface {
	StringVar(*string, string, string, string)
	BoolVar(*bool, string, bool, string)
}) *txFlags {
	t := &txFlags{}
	fs.StringVar(&t.key, "key", env("CAIRNLIGHT_KEY", ""), "gnokey key name or address to sign with")
	fs.StringVar(&t.gnokey, "gnokey", env("CAIRNLIGHT_GNOKEY", "gnokey"), "path to gnokey")
	fs.StringVar(&t.home, "home", "", "gnokey home directory (default: gnokey's own)")
	fs.StringVar(&t.gasFee, "gas-fee", "1000000ugnot", "gas fee")
	fs.StringVar(&t.gasWanted, "gas-wanted", "50000000", "gas limit")
	fs.BoolVar(&t.dry, "dry-run", false, "print the gnokey command and stop")
	fs.BoolVar(&t.pwStdin, "password-stdin", false, "read the key password from stdin (for scripts; local test keys only)")
	return t
}

// gnokeyArgs builds the argument list for one realm call.
func gnokeyArgs(o *common, t *txFlags, fn string, send string, args []string) []string {
	a := []string{"maketx", "call", "-pkgpath", o.pkg, "-func", fn}
	for _, x := range args {
		a = append(a, "-args", x)
	}
	if send != "" {
		a = append(a, "-send", send)
	}
	a = append(a, "-gas-fee", t.gasFee, "-gas-wanted", t.gasWanted, "-chainid", o.chain, "-remote", o.remote, "-broadcast")
	if t.home != "" {
		a = append(a, "-home", t.home)
	}
	if t.pwStdin {
		a = append(a, "-insecure-password-stdin")
	}
	return append(a, t.key)
}

// sign runs gnokey and returns what it printed. A failed call returns an error
// holding gnokey's own message.
func sign(o *common, t *txFlags, fn, send string, args []string, stdin io.Reader, stderr io.Writer) (string, error) {
	if t.key == "" {
		return "", fmt.Errorf("no signing key: pass -key or set CAIRNLIGHT_KEY")
	}
	cmd := exec.Command(t.gnokey, gnokeyArgs(o, t, fn, send, args)...)
	var out bytes.Buffer
	cmd.Stdout, cmd.Stderr = &out, &out
	if t.pwStdin {
		if !t.pwRead {
			line, _ := bufio.NewReader(stdin).ReadString('\n')
			t.pw, t.pwRead = strings.TrimRight(line, "\r\n"), true
		}
		cmd.Stdin = strings.NewReader(t.pw + "\n")
	} else {
		cmd.Stdin = os.Stdin
	}
	err := cmd.Run()
	s := out.String()
	if err != nil || !strings.Contains(s, "OK!") {
		return s, fmt.Errorf("%s failed:\n%s", fn, strings.TrimSpace(s))
	}
	return s, nil
}

var dataUint = regexp.MustCompile(`\((\d+) uint64\)`)

func readFile(path string, max int, what string) (string, error) {
	b, err := os.ReadFile(path)
	if err != nil {
		return "", err
	}
	if len(b) > max {
		return "", fmt.Errorf("%s is %d bytes; the limit is %d", what, len(b), max)
	}
	return string(b), nil
}

func cmdPost(args []string, stdin io.Reader, stdout, stderr io.Writer) int {
	fs := newFlags("post")
	o := addCommon(fs)
	t := addTx(fs)
	title := fs.String("title", "", "one-line title")
	explain := fs.String("explain", "", "file with the explanation (optional)")
	brokenF := fs.String("broken", "", "file with the broken code")
	fixedF := fs.String("fixed", "", "file with the fixed code")
	testF := fs.String("test", "", "file with a test that passes only on the fixed code")
	errF := fs.String("error", "", "file with the error the broken code prints (also files the card by it)")
	fpKey := fs.String("fp", "", "errfp key to file under (default: worked out from -error)")
	tags := fs.String("tags", "", "comma-separated tags")
	ver := fs.String("gno", "v1.8.0", "Gno release you tested on")
	if code, done := parse(fs, args, stderr); done {
		return code
	}
	fail := func(err error) int { fmt.Fprintln(stderr, "cairnlight post:", err); return 2 }
	if *title == "" || *brokenF == "" || *fixedF == "" || *testF == "" {
		return fail(fmt.Errorf("-title, -broken, -fixed and -test are required"))
	}
	if len(*title) > maxTitle {
		return fail(fmt.Errorf("title is %d bytes; the limit is %d", len(*title), maxTitle))
	}
	broken, err := readFile(*brokenF, maxFile, "broken")
	if err != nil {
		return fail(err)
	}
	fixed, err := readFile(*fixedF, maxFile, "fixed")
	if err != nil {
		return fail(err)
	}
	test, err := readFile(*testF, maxFile, "test")
	if err != nil {
		return fail(err)
	}
	if broken == fixed {
		return fail(fmt.Errorf("broken and fixed are identical"))
	}
	explanation := ""
	if *explain != "" {
		if explanation, err = readFile(*explain, maxExplanation, "explanation"); err != nil {
			return fail(err)
		}
	}
	errText := ""
	if *errF != "" {
		if errText, err = readFile(*errF, maxErrText, "error text"); err != nil {
			return fail(err)
		}
	}
	key := *fpKey
	if key == "" {
		if errText == "" {
			return fail(fmt.Errorf("give -fp, or -error so the fingerprint can be worked out"))
		}
		key = errfp.First(errText).Key()
		if key == "" {
			return fail(fmt.Errorf("no error line in %s", *errF))
		}
	}
	id, err := submitCard(o, t, cardPost{*title, explanation, broken, fixed, test, errText, key, *tags, *ver}, stdin, stdout, stderr)
	if err != nil {
		return fail(err)
	}
	if id != "" {
		fmt.Fprintf(stdout, "filed under %s\ncontent hash %s\n", key, contentHash(broken, fixed, test))
	}
	return 0
}

// cardPost is everything PostCard takes, plus the error text for AttachError.
type cardPost struct {
	title, explanation, broken, fixed, test, errText, key, tags, ver string
}

// submitCard posts a card and, when there is error text, attaches it. With
// -dry-run it prints the gnokey command and returns an empty id.
func submitCard(o *common, t *txFlags, p cardPost, stdin io.Reader, stdout, stderr io.Writer) (string, error) {
	callArgs := []string{p.title, p.explanation, p.broken, p.fixed, p.test, p.key, p.tags, p.ver}
	if t.dry {
		fmt.Fprintf(stdout, "%s %s\n", t.gnokey, strings.Join(gnokeyArgs(o, t, "PostCard", "", redact(callArgs)), " "))
		return "", nil
	}
	out, err := sign(o, t, "PostCard", "", callArgs, stdin, stderr)
	if err != nil {
		return "", err
	}
	m := dataUint.FindStringSubmatch(out)
	if m == nil {
		return "", fmt.Errorf("posted, but could not read the card id from:\n%s", out)
	}
	fmt.Fprintf(stdout, "posted card %s\n", m[1])
	if p.errText != "" {
		if _, err := sign(o, t, "AttachError", "", []string{m[1], p.errText}, stdin, stderr); err != nil {
			return m[1], fmt.Errorf("card %s is posted but attaching the error failed: %w", m[1], err)
		}
		fmt.Fprintf(stdout, "attached the error to card %s\n", m[1])
	}
	return m[1], nil
}

// redact shortens long arguments for the dry-run print.
func redact(args []string) []string {
	out := make([]string, len(args))
	for i, a := range args {
		if len(a) > 40 {
			a = a[:37] + "..."
		}
		out[i] = strconv.Quote(a)
	}
	return out
}

func cmdAttest(args []string, stdin io.Reader, stdout, stderr io.Writer) int {
	// The card id comes first so flags can follow it.
	var idArg string
	if len(args) > 0 && !strings.HasPrefix(args[0], "-") {
		idArg, args = args[0], args[1:]
	}
	fs := newFlags("attest")
	o := addCommon(fs)
	t := addTx(fs)
	ver := fs.String("gno", "v1.8.0", "the Gno release you ran it on")
	repro := fs.Bool("reproduces", false, "the broken code printed the error")
	passes := fs.Bool("passes", false, "the test passed on the fixed code")
	gas := fs.Int64("gas", 0, "gas the test used")
	stake := fs.Int64("stake", minStake, "stake in ugnot; lost if the other verifiers disagree")
	if code, done := parse(fs, args, stderr); done {
		return code
	}
	fail := func(err error) int { fmt.Fprintln(stderr, "cairnlight attest:", err); return 2 }
	if idArg == "" && fs.NArg() > 0 {
		idArg = fs.Arg(0)
	}
	id, err := strconv.ParseUint(idArg, 10, 64)
	if err != nil || id == 0 {
		return fail(fmt.Errorf("give the card id first, e.g.  cairnlight attest 3 -reproduces -passes"))
	}
	if *stake < minStake {
		return fail(fmt.Errorf("the stake must be at least %d ugnot", minStake))
	}
	cl := newClient(o.remote, o.pkg)
	card, err := cl.card(id)
	if err != nil {
		return fail(err)
	}
	// Refuse to sign for a hash the card does not have: this is what makes an
	// attestation mean "I ran this exact code".
	if got := contentHash(card.Broken, card.Fixed, card.Test); got != card.ContentHash {
		return fail(fmt.Errorf("the realm's content hash %s does not match the card text (%s); not signing", card.ContentHash, got))
	}
	callArgs := []string{idArg, card.ContentHash, *ver, strconv.FormatBool(*repro), strconv.FormatBool(*passes), strconv.FormatInt(*gas, 10)}
	send := strconv.FormatInt(*stake, 10) + "ugnot"
	if t.dry {
		fmt.Fprintf(stdout, "%s %s\n", t.gnokey, strings.Join(gnokeyArgs(o, t, "Attest", send, callArgs), " "))
		return 0
	}
	if _, err := sign(o, t, "Attest", send, callArgs, stdin, stderr); err != nil {
		return fail(err)
	}
	fmt.Fprintf(stdout, "attested card %d on %s: reproduces=%v passes=%v, staked %s\n", id, *ver, *repro, *passes, send)
	return 0
}
