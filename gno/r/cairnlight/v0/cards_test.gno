package cairnlight

import "testing"

func TestPostCardStoresWhatWasGiven(t *testing.T) {
	ana := as("ana")
	before := CardCount()
	id := card(ana, "std moved", goodFP, "std,migration")

	c, ok := GetCard(id)
	if !ok {
		t.Fatal("card not found after posting")
	}
	if c.Author != ana {
		t.Fatalf("author %s, want %s", c.Author, ana)
	}
	if c.Status != StatusDraft {
		t.Fatalf("a new card must be a draft, got %v", c.Status)
	}
	if c.Broken != "old code" || c.Fixed != "new code" || c.Test != goodTest {
		t.Fatal("files were altered on the way in")
	}
	if len(c.ContentHash) != 64 {
		t.Fatalf("content hash %q is not 64 hex characters", c.ContentHash)
	}
	if CardCount() != before+1 {
		t.Fatalf("count %d, want %d", CardCount(), before+1)
	}
}

func TestGetCardReturnsACopy(t *testing.T) {
	id := card(as("bo"), "copy check", goodFP, "a")
	c, _ := GetCard(id)
	c.Title = "changed"
	c.Fingerprints[0] = "x"
	c.Tags[0] = "x"
	again, _ := GetCard(id)
	if again.Title != "copy check" || again.Fingerprints[0] != goodFP || again.Tags[0] != "a" {
		t.Fatal("editing the returned card changed the stored one")
	}
}

func TestContentHashSeparatesFiles(t *testing.T) {
	// Moving a character from one file to the next must change the hash.
	a := contentHash("ab", "c", "d")
	b := contentHash("a", "bc", "d")
	if a == b {
		t.Fatal("hash does not separate the files")
	}
	if contentHash("x", "y", "z") != contentHash("x", "y", "z") {
		t.Fatal("hash is not deterministic")
	}
}

func TestLookupByFingerprintClassAndSubject(t *testing.T) {
	u := as("cy")
	a := card(u, "one", "gno:typecheck:aaaaaaaa/foo", "")
	b := card(u, "two", "gno:typecheck:aaaaaaaa/bar", "")
	card(u, "other class", "gno:typecheck:bbbbbbbb/foo", "")

	class := CardIDsFor("gno:typecheck:aaaaaaaa", 10)
	if len(class) != 2 || class[0] != b || class[1] != a {
		t.Fatalf("class lookup = %v, want [%d %d] (newest first)", class, b, a)
	}
	subj := CardIDsFor("gno:typecheck:aaaaaaaa/foo", 10)
	if len(subj) != 1 || subj[0] != a {
		t.Fatalf("subject lookup = %v, want [%d]", subj, a)
	}
	if got := CardIDsFor("gno:typecheck:aaaaaaaa", 1); len(got) != 1 || got[0] != b {
		t.Fatalf("limit 1 = %v, want [%d]", got, b)
	}
}

func TestLookupByTagAndAuthor(t *testing.T) {
	d := as("di")
	id := card(d, "tagged", "gno:parse:cccccccc", "zzz-tag")
	if got := CardIDsByTag("zzz-tag", 10); len(got) != 1 || got[0] != id {
		t.Fatalf("by tag = %v", got)
	}
	found := false
	for _, x := range CardIDsByAuthor(d, 100) {
		if x == id {
			found = true
		}
	}
	if !found {
		t.Fatal("card missing from its author's list")
	}
}

func TestPostCardRejections(t *testing.T) {
	u := as("ed")
	post := func(title, broken, fixed, test, fps, tags, ver string) func() {
		return func() { postCard(u, title, "", broken, fixed, test, fps, tags, ver) }
	}
	mustPanic(t, "title", post("", "a", "b", "t", goodFP, "", goodVer))
	mustPanic(t, "identical", post("t", "same", "same", "t", goodFP, "", goodVer))
	mustPanic(t, "fingerprint", post("t", "a", "b", "t", "", "", goodVer))
	mustPanic(t, "fingerprint", post("t", "a", "b", "t", "not a fingerprint", "", goodVer))
	mustPanic(t, "gnoVersion", post("t", "a", "b", "t", goodFP, "", "latest"))
}

func TestCardSequenceHasNoGaps(t *testing.T) {
	u := as("fi")
	a := card(u, "first", goodFP, "")
	b := card(u, "second", goodFP, "")
	if b != a+1 {
		t.Fatalf("ids %d then %d, want consecutive", a, b)
	}
}

func TestAttachErrorIndexesTheCardByTheNormalizedError(t *testing.T) {
	u := as("ae1")
	id := card(u, "attach", goodFP, "")
	attachError(u, id, noisyOutput)
	c, _ := GetCard(id)
	if c.ErrHash == "" || c.ErrNorm == "" {
		t.Fatal("nothing was stored")
	}
	// The same mistake on another machine finds the same card.
	win := "C:\\Users\\bo\\x\\tipjar.gno:9:2: package std is not in std (C:\\gno\\gnovm\\stdlibs\\std)\n"
	q := ask(user("ae2"), "q", "", win, "", "")
	got, _ := GetQuestion(q)
	ids := CardIDsByNorm(got.NormHash, 10)
	if len(ids) != 1 || ids[0] != id {
		t.Fatalf("lookup by norm = %v, want [%d]", ids, id)
	}
}

func TestAttachErrorRules(t *testing.T) {
	u := user("ae3")
	id := card(u, "rules", goodFP, "")
	mustPanic(t, "only the card's author", func() { attachError(user("ae4"), id, noisyOutput) })
	mustPanic(t, "no such card", func() { attachError(u, 99999, noisyOutput) })
	mustPanic(t, "error line", func() { attachError(u, id, "FAIL\n") })
	attachError(u, id, noisyOutput)
	mustPanic(t, "already has", func() { attachError(u, id, noisyOutput) })
}
