// Command errfp-report classifies a corpus of real gno error outputs and prints
// how many map to an extracted template, as Markdown.
//
//	go run ./cmd/errfp-report -corpus testdata/corpus > docs/fingerprint-coverage.md
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"

	"github.com/Ankur17nith/cairnlight/p/errfp"
)

func main() {
	dir := flag.String("corpus", "testdata/corpus", "directory with index.json and the outputs")
	title := flag.String("title", "Fingerprint coverage", "report heading")
	flag.Parse()

	raw, err := os.ReadFile(filepath.Join(*dir, "index.json"))
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	var idx struct {
		Gno   string                      `json:"gno"`
		Cases []struct{ ID, File string } `json:"cases"`
	}
	if err := json.Unmarshal(raw, &idx); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}

	type row struct {
		id string
		fp errfp.Fingerprint
	}
	var rows []row
	for _, c := range idx.Cases {
		b, err := os.ReadFile(filepath.Join(*dir, c.File))
		if err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
		rows = append(rows, row{c.ID, errfp.First(string(b))})
	}

	templated, byRule, kinds := 0, 0, map[string]int{}
	ids := map[string][]string{}
	for _, r := range rows {
		switch {
		case r.fp.Matched && r.fp.Kind == "builtin":
			byRule++
		case r.fp.Matched:
			templated++
			kinds[r.fp.Kind]++
		}
		ids[r.fp.ID] = append(ids[r.fp.ID], r.id)
	}
	fallback := len(rows) - templated - byRule

	fmt.Printf("## %s\n\n", *title)
	fmt.Printf("Templates: %s. Corpus: %d real outputs from gno %s. Only the first error line of each output is classified.\n\n", errfp.TemplateSource(), len(rows), idx.Gno)
	fmt.Printf("**%d of %d (%.0f%%) matched an extracted template.** Classified by a built-in rule (a failing test, or a panic message that is the program's own): %d. Fell back to an ID derived from the normalized line, so the same message still gets the same ID: %d.\n\n",
		templated, len(rows), 100*float64(templated)/float64(len(rows)), byRule, fallback)
	var ks []string
	for k := range kinds {
		ks = append(ks, k)
	}
	sort.Strings(ks)
	fmt.Print("Matched by source:")
	for _, k := range ks {
		fmt.Printf(" %s %d,", k, kinds[k])
	}
	fmt.Print("\n\n")

	fmt.Println("| case | category | by | ID | template or line |")
	fmt.Println("|---|---|---|---|---|")
	for _, r := range rows {
		mark, text := "fallback", r.fp.Line
		switch {
		case r.fp.Matched && r.fp.Kind == "builtin":
			mark, text = "rule", r.fp.Template
		case r.fp.Matched:
			mark, text = "template", r.fp.Template
		}
		fmt.Printf("| %s | %s | %s | `%s` | `%s` |\n", r.id, r.fp.Category, mark, r.fp.ID, esc(text))
	}

	var shared []string
	for id, cs := range ids {
		if len(cs) > 1 {
			shared = append(shared, fmt.Sprintf("- `%s`: %s", id, strings.Join(cs, ", ")))
		}
	}
	sort.Strings(shared)
	if len(shared) > 0 {
		fmt.Print("\nCases that share an ID (same class of error):\n\n")
		fmt.Println(strings.Join(shared, "\n"))
	}
}

func esc(s string) string { return strings.ReplaceAll(s, "|", "\\|") }
