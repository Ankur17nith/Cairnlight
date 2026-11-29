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
