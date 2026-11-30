// Command gen-gno writes the Gno copy of p/errfp and its parity test.
//
//	go run ./cmd/gen-gno                 # into gno/p/errfp/v0, namespace "cairnlight"
//	go run ./cmd/gen-gno -ns alice       # a different namespace in gnomod.toml
package main

import (
	"flag"
	"fmt"
	"os"
	"path/filepath"

	"github.com/Ankur17nith/cairnlight/internal/gnoport"
)

func main() {
	root := flag.String("root", ".", "repository root")
	out := flag.String("out", "gno/p/errfp/v0", "output directory, relative to root")
	ns := flag.String("ns", "cairnlight", "Gno namespace for the module path")
	flag.Parse()

	src, err := os.ReadFile(filepath.Join(*root, "p", "errfp", "errfp.go"))
	check(err)
	cases, err := gnoport.AllCases(*root)
	check(err)

	dir := *out
	if !filepath.IsAbs(dir) {
		dir = filepath.Join(*root, dir)
	}
	check(os.MkdirAll(dir, 0o755))
	check(os.WriteFile(filepath.Join(dir, "errfp.gno"), src, 0o644))
	check(os.WriteFile(filepath.Join(dir, "parity_test.gno"), gnoport.ParityTest(cases), 0o644))
	check(os.WriteFile(filepath.Join(dir, "gnomod.toml"), []byte(gnoport.Gnomod(*ns)), 0o644))
	fmt.Printf("wrote %s: errfp.gno, parity_test.gno (%d cases), gnomod.toml (namespace %q)\n", *out, len(cases), *ns)
}

func check(err error) {
	if err != nil {
		fmt.Fprintln(os.Stderr, "gen-gno:", err)
		os.Exit(1)
	}
}
