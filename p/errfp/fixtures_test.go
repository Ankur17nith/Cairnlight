package errfp

import (
	"encoding/json"
	"os"
	"testing"
)

// The site's example cards carry fingerprints. They must be what the matcher
// really produces for the error output each card is based on, so a change to
// the templates or the matcher can't leave the fixtures quietly wrong.
func TestSiteFixturesMatchTheMatcher(t *testing.T) {
	raw, err := os.ReadFile("../../web/src/fixtures/cards.json")
	if err != nil {
		t.Fatal(err)
	}
	var cards []struct {
		ID          string `json:"id"`
		CorpusCase  string `json:"corpusCase"`
		Fingerprint string `json:"fingerprint"`
		Status      string `json:"status"`
	}
	if err := json.Unmarshal(raw, &cards); err != nil {
		t.Fatal(err)
	}
	if len(cards) == 0 {
		t.Fatal("no fixture cards")
	}
	corpus := loadCorpus(t)
	for _, c := range cards {
		if c.Status != "sample" {
			t.Errorf("%s: fixture status is %q; fixtures must be marked sample", c.ID, c.Status)
		}
		out, ok := corpus[c.CorpusCase]
		if !ok {
			t.Errorf("%s: corpus case %q does not exist", c.ID, c.CorpusCase)
			continue
		}
		if got := First(out).Key(); got != c.Fingerprint {
			t.Errorf("%s: fingerprint %q, matcher says %q", c.ID, c.Fingerprint, got)
		}
	}
}

// The boot screen fills the page with fragments of real errors and real
// fingerprint IDs. They are data in the web app, so this checks each one really
// came out of the corpus and the matcher, not from somebody's imagination.
func TestBootFragmentsAreReal(t *testing.T) {
	raw, err := os.ReadFile("../../web/src/boot/fragments.json")
	if err != nil {
		t.Fatal(err)
	}
	var f struct {
		Errors       []string `json:"errors"`
		Fingerprints []string `json:"fingerprints"`
	}
	if err := json.Unmarshal(raw, &f); err != nil {
		t.Fatal(err)
	}
	if len(f.Errors) < 20 || len(f.Fingerprints) < 20 {
		t.Fatalf("too few fragments: %d errors, %d fingerprints", len(f.Errors), len(f.Fingerprints))
	}
	lines := map[string]bool{}
	ids := map[string]bool{}
	for _, set := range []map[string]string{loadCorpus(t), loadHeldout(t)} {
		for _, out := range set {
			for _, l := range Lines(out) {
				lines[l] = true
			}
			ids[First(out).ID] = true
		}
	}
	for _, e := range f.Errors {
		if !lines[e] {
			t.Errorf("error fragment %q is not a normalized line of any corpus output", e)
		}
	}
	for _, id := range f.Fingerprints {
		if !ids[id] {
			t.Errorf("fingerprint %q is not produced for any corpus output", id)
		}
	}
}
