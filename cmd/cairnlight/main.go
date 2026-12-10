// Command cairnlight looks up, posts and attests Gno fix cards.
//
//	gno test . 2>&1 | cairnlight why
//	cairnlight post -title "..." -broken a.gno -fixed b.gno -test t.gno -error err.txt -key mykey
//	cairnlight attest 3 -reproduces -passes -key mykey
//
// Reads go straight to a node. Writes are handed to gnokey, so this program
// never sees a key or a password.
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"os"
)

const usage = `cairnlight: error-to-fix cards for Gno

usage:
  cairnlight why     [flags]            read an error on stdin, print the best card
  cairnlight post    [flags]            post a card (broken, fixed, test files)
  cairnlight attest  <card id> [flags]  record that you ran a card
  cairnlight verify  <card id> [flags]  run a card yourself; -attest sends the result
  cairnlight matrix  -release TAG=gno:root:home ...  run every card on several releases, list what flipped
  cairnlight mcp     [flags]            serve diagnose, search and verify to an AI agent over MCP (stdio)
  cairnlight hunt    watch bounties, draft a card, verify it locally, submit (drafting calls a model; -run needed)
  cairnlight bench   gen | run | report   the benchmark: do models write better Gno with the cards? (run costs money)
  cairnlight seed    [flags] [slug...]  prove every card under cards/ locally; -post loads them

common flags (also read from the environment):
  -remote   node RPC, default 127.0.0.1:26657        (CAIRNLIGHT_REMOTE)
  -realm    realm path                               (CAIRNLIGHT_REALM)
  -chain    chain id, default dev                    (CAIRNLIGHT_CHAIN)

exit status for why: 0 a card was found, 1 no card, 2 usage or network error.
`

type common struct {
	remote, pkg, chain string
}

func env(name, def string) string {
	if v := os.Getenv(name); v != "" {
		return v
	}
	return def
}

func newFlags(name string) *flag.FlagSet {
	fs := flag.NewFlagSet("cairnlight "+name, flag.ContinueOnError)
	return fs
}

func addCommon(fs *flag.FlagSet) *common {
	o := &common{}
	fs.StringVar(&o.remote, "remote", env("CAIRNLIGHT_REMOTE", "127.0.0.1:26657"), "node RPC address")
	fs.StringVar(&o.pkg, "realm", env("CAIRNLIGHT_REALM", "gno.land/r/cairnlight/cairnlight/v0"), "realm path")
	fs.StringVar(&o.chain, "chain", env("CAIRNLIGHT_CHAIN", "dev"), "chain id")
	return o
}

// parse returns (exit code, true) when the caller should stop.
func parse(fs *flag.FlagSet, args []string, stderr io.Writer) (int, bool) {
	fs.SetOutput(stderr)
	if err := fs.Parse(args); err != nil {
		if err == flag.ErrHelp {
			return 0, true
		}
		return 2, true
	}
	return 0, false
}

func printJSON(stdout, stderr io.Writer, v any) int {
	b, err := json.MarshalIndent(v, "", "  ")
	if err != nil {
		fmt.Fprintln(stderr, "cairnlight:", err)
		return 2
	}
	fmt.Fprintln(stdout, string(b))
	return 0
}

func run(args []string, stdin io.Reader, stdout, stderr io.Writer) int {
	if len(args) == 0 {
		fmt.Fprint(stderr, usage)
		return 2
	}
	switch args[0] {
	case "why":
		return cmdWhy(args[1:], stdin, stdout, stderr)
	case "post":
		return cmdPost(args[1:], stdin, stdout, stderr)
	case "attest":
		return cmdAttest(args[1:], stdin, stdout, stderr)
	case "verify":
		return cmdVerify(args[1:], stdin, stdout, stderr)
	case "matrix":
		return cmdMatrix(args[1:], stdin, stdout, stderr)
	case "mcp":
		return cmdMCP(args[1:], stdin, stdout, stderr)
	case "hunt":
		return cmdHunt(args[1:], stdin, stdout, stderr)
	case "bench":
		return cmdBench(args[1:], stdin, stdout, stderr)
	case "seed":
		return cmdSeed(args[1:], stdin, stdout, stderr)
	case "help", "-h", "--help", "-help":
		fmt.Fprint(stdout, usage)
		return 0
	}
	fmt.Fprintf(stderr, "cairnlight: unknown command %q\n\n%s", args[0], usage)
	return 2
}

func main() { os.Exit(run(os.Args[1:], os.Stdin, os.Stdout, os.Stderr)) }
