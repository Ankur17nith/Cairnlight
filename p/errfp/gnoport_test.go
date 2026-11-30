package errfp_test

import (
	"bytes"
	"os"
	"path/filepath"
	"testing"

	"github.com/Ankur17nith/cairnlight/internal/gnoport"
)

const gnoDir = "../../gno/p/errfp/v0"

// The Gno package is a copy of errfp.go, not a rewrite. If someone edits one
// and not the other, this fails and says how to fix it.
func TestGnoCopyIsTheGoSource(t *testing.T) {
	goSrc, err := os.ReadFile("errfp.go")
	if err != nil {
		t.Fatal(err)
	}
	gnoSrc, err := os.ReadFile(filepath.Join(gnoDir, "errfp.gno"))
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(goSrc, gnoSrc) {
		t.Fatal("gno/p/errfp/v0/errfp.gno differs from p/errfp/errfp.go; run `make gno-port`")
	}
}

// The parity table holds what the Go implementation says about every corpus
// output and edge case. If the corpus or the implementation changed and the
// table wasn't regenerated, the Gno test would be checking stale expectations.
func TestGnoParityTableIsCurrent(t *testing.T) {
	cases, err := gnoport.AllCases("../..")
	if err != nil {
		t.Fatal(err)
	}
	want := gnoport.ParityTest(cases)
	got, err := os.ReadFile(filepath.Join(gnoDir, "parity_test.gno"))
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(want, got) {
		t.Fatal("gno/p/errfp/v0/parity_test.gno is out of date; run `make gno-port`")
	}
}

func TestGnomodIsCurrent(t *testing.T) {
	got, err := os.ReadFile(filepath.Join(gnoDir, "gnomod.toml"))
	if err != nil {
		t.Fatal(err)
	}
	if string(got) != gnoport.Gnomod("cairnlight") {
		t.Fatalf("gnomod.toml is %q; run `make gno-port`", got)
	}
}

func TestEdgeCasesAreDistinctAndNonTrivial(t *testing.T) {
	seen := map[string]bool{}
	for _, c := range gnoport.Edge() {
		if seen[c.Name] {
			t.Errorf("duplicate edge case name %q", c.Name)
		}
		seen[c.Name] = true
	}
	if len(seen) < 20 {
		t.Errorf("only %d edge cases", len(seen))
	}
}
