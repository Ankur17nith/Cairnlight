package cairnlight

import "testing"

func TestAskNormalizesTheError(t *testing.T) {
	u := as("gus")
	id := ask(u, "std is gone", "", noisyOutput, goodFP, "std")
	q, ok := GetQuestion(id)
	if !ok {
		t.Fatal("question not found")
	}
	if q.Author != u {
		t.Fatal("author is not the caller")
	}
	if q.Normalized == "" || q.NormHash == "" {
		t.Fatal("the error was not normalized")
	}
	// The same mistake on another machine gives the same hash.
	other := "C:\\Users\\bo\\work\\tipjar.gno:9:2: package std is not in std (C:\\gno\\gnovm\\stdlibs\\std)\n"
	id2 := ask(as("hal"), "same on windows", "", other, "", "")
	q2, _ := GetQuestion(id2)
	if q2.NormHash != q.NormHash {
		t.Fatalf("hash differs across machines: %s vs %s", q.NormHash, q2.NormHash)
	}
	both := QuestionIDsByNorm(q.NormHash, 10)
	if len(both) < 2 {
		t.Fatalf("norm lookup found %v, want both questions", both)
	}
}

func TestAskRejectsNoise(t *testing.T) {
	u := as("ivy")
	mustPanic(t, "error line", func() { ask(u, "t", "", "FAIL\nok  \t.\t0.1s\n", "", "") })
	mustPanic(t, "errText", func() { ask(u, "t", "", "", "", "") })
}

func TestLinkCardPermissions(t *testing.T) {
	asker := as("jo")
	cardAuthor := user("kim")
	stranger := user("lee")

	q := ask(asker, "q", "", noisyOutput, "", "")
	c := card(cardAuthor, "c", goodFP, "")

	mustPanic(t, "only the asker", func() { linkCard(stranger, q, c) })
	mustPanic(t, "no such card", func() { linkCard(asker, q, 9999) })
	mustPanic(t, "no such question", func() { linkCard(asker, 9999, c) })

	linkCard(cardAuthor, q, c) // the card's author may link it
	got, _ := GetQuestion(q)
	if len(got.CardIDs) != 1 || got.CardIDs[0] != c {
		t.Fatalf("links = %v", got.CardIDs)
	}
	mustPanic(t, "already linked", func() { linkCard(asker, q, c) })
}

func TestLinkLimit(t *testing.T) {
	u := user("mo")
	q := ask(u, "q", "", noisyOutput, "", "")
	for i := 0; i < maxLinksPerQuestion; i++ {
		linkCard(u, q, card(u, "c", goodFP, ""))
	}
	mustPanic(t, "at most", func() { linkCard(u, q, card(u, "one more", goodFP, "")) })
}

func TestGetQuestionReturnsACopy(t *testing.T) {
	u := user("ned")
	q := ask(u, "copy", "", noisyOutput, "", "a")
	c := card(u, "c", goodFP, "")
	linkCard(u, q, c)
	got, _ := GetQuestion(q)
	got.CardIDs[0] = 12345
	got.Tags[0] = "x"
	again, _ := GetQuestion(q)
	if again.CardIDs[0] != c || again.Tags[0] != "a" {
		t.Fatal("editing the returned question changed the stored one")
	}
}
