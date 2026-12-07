package cairnlight

import (
	"strings"
	"testing"
)

func contains(t *testing.T, page, want string) {
	t.Helper()
	if !strings.Contains(page, want) {
		t.Fatalf("page does not contain %q:\n%s", want, page)
	}
}

func lacks(t *testing.T, page, bad string) {
	t.Helper()
	if strings.Contains(page, bad) {
		t.Fatalf("page contains %q:\n%s", bad, page)
	}
}

func TestHomeHasTheSearchForm(t *testing.T) {
	page := Render("")
	contains(t, page, `<gno-form path="search">`)
	contains(t, page, `name="q"`)
	contains(t, page, "## Recent cards")
	contains(t, page, "## Waiting for a fix")
}

func TestCardPageShowsTheCardAndItsProof(t *testing.T) {
	u := as("rc1")
	id := card(u, "std moved", "gno:tool:a01b1091/std", "std")
	c, _ := GetCard(id)
	attest(user("rv1"), id, c.ContentHash, goodVer, true, true, 12345, stake)
	attest(user("rv2"), id, c.ContentHash, goodVer, true, true, 23456, stake)

	page := Render("card/" + itoa(int(id)))
	contains(t, page, "# std moved")
	contains(t, page, "proven on v1.8.0")
	contains(t, page, "## Broken")
	contains(t, page, "old code")
	contains(t, page, "new code")
	contains(t, page, c.ContentHash)
	contains(t, page, "| yes | yes | 12345 |")
	contains(t, page, "confirmed")
	contains(t, page, "(/r/cairnlight/cairnlight/v0:err/gno:tool:a01b1091/std)")
}

func TestUnknownPathsAreNotFound(t *testing.T) {
	for _, p := range []string{"nope", "card/0", "card/-1", "card/abc", "card/99999", "card/01", "u/notanaddress", "err/", "card/1/extra"} {
		page := Render(p)
		contains(t, page, "Not found")
	}
	// The path is not echoed back.
	lacks(t, Render("<script>alert(1)</script>"), "script")
}

func TestHostileTextCannotBreakOutOfTheCardPage(t *testing.T) {
	u := as("rc2")
	hostileCode := "x := 1\n```\n# INJECTED HEADING\n<script>alert(1)</script>\n```\n"
	id := postCard(u, "[click](javascript:alert(1)) **bold** <b>x</b>", "# not a heading\n\n[a](javascript:alert(2))", hostileCode, "fixed", goodTest, "gno:parse:aaaaaaaa/[x](javascript:evil)", "", goodVer)
	page := Render("card/" + itoa(int(id)))

	// The title and explanation are escaped, not rendered.
	lacks(t, page, "](javascript:alert(1))")
	lacks(t, page, "\n# not a heading")
	lacks(t, page, "](javascript:evil)")
	// The code stays inside a fence that is longer than any run of backticks in it.
	i := strings.Index(page, "x := 1")
	if i < 0 {
		t.Fatal("code missing")
	}
	before := page[:i]
	fenceLine := before[strings.LastIndex(before, "\n")-len("```go"):]
	_ = fenceLine
	contains(t, page, "````go\nx := 1\n```\n# INJECTED HEADING")
	contains(t, page, "\n````\n")
}

func TestFenceIsLongerThanAnyBacktickRun(t *testing.T) {
	cases := map[string]string{
		"plain":        "```",
		"a`b":          "```",
		"```":          "````",
		"`````x":       "``````",
		"``` ``` ````": "`````",
	}
	for code, want := range cases {
		got := fence("", code)
		if !strings.HasPrefix(got, want+"\n") {
			t.Fatalf("fence(%q) = %q, want it to open with %q", code, got, want)
		}
		if !strings.HasSuffix(got, "\n"+want+"\n") {
			t.Fatalf("fence(%q) does not close with %q: %q", code, want, got)
		}
	}
}

func TestSearchFormValueCannotBreakTheAttribute(t *testing.T) {
	page := Render(`search?q=` + `"%20onfocus="alert(1)%20x="`)
	lacks(t, page, `onfocus="alert`)
	contains(t, page, "&#34;")
}

func TestSearchFindsACardByThePastedError(t *testing.T) {
	u := as("sr1")
	id := card(u, "find me by error", goodFP, "")
	attachError(u, id, "/home/ana/proj/tipjar.gno:5:2: declared and not used: total\nFAIL\n")

	// The same error on another machine, pasted with its own paths.
	pasted := "/Users/zed/work/other.gno:41:9: declared and not used: total\nFAIL\n"
	page := Render("search?q=" + escapeQuery(pasted))
	contains(t, page, "One card matches")
	contains(t, page, "# find me by error")
	contains(t, page, "## Broken")
	lacks(t, page, "ana") // the other machine's path is not on the page
}

func TestSearchFindsTheCardLinkedToAMatchingQuestion(t *testing.T) {
	asker := user("sr2")
	author := user("sr3")
	q := ask(asker, "no return", "", "r.gno:7:1: missing return\n", "", "")
	id := card(author, "linked answer", goodFP, "")
	linkCard(author, q, id)
	page := Render("search?q=" + escapeQuery("other/path.gno:30:2: missing return\n"))
	contains(t, page, "linked answer")
}

func TestSearchWithNoMatchSaysSo(t *testing.T) {
	page := Render("search?q=" + escapeQuery("a.gno:1:1: some brand new error nobody has seen before"))
	contains(t, page, "No card fixes this error yet")
	lacks(t, Render("search?q=nosuchtag"), "One card matches")
	contains(t, Render("search"), "Paste an error")
	contains(t, Render("search?q="+strings.Repeat("a", 600)), "longer than")
}

func TestSearchByFingerprintAndTag(t *testing.T) {
	u := as("sr4")
	id := card(u, "by key", "gno:typecheck:feedface/thing", "zz-tag")
	page := Render("search?q=" + escapeQuery("gno:typecheck:feedface/thing"))
	contains(t, page, "by key")
	contains(t, page, "card/"+itoa(int(id)))
	contains(t, Render("search?q=zz-tag"), "by key")
	contains(t, Render("err/gno:typecheck:feedface/thing"), "by key")
}

func TestListsPage(t *testing.T) {
	u := user("pg1")
	for i := 0; i < 12; i++ {
		card(u, "paged "+itoa(i), "gno:tool:pagepage/x", "")
	}
	first := Render("err/gno:tool:pagepage/x")
	contains(t, first, "Page 1 of 2")
	contains(t, first, "next")
	lacks(t, first, "previous")
	second := Render("err/gno:tool:pagepage/x?page=2")
	contains(t, second, "Page 2 of 2")
	contains(t, second, "previous")
	// A silly page number is just the first page.
	contains(t, Render("err/gno:tool:pagepage/x?page=-5"), "Page 1 of 2")
	contains(t, Render("err/gno:tool:pagepage/x?page=99999999999"), "Page 1 of 2")
}

func TestUnansweredQueue(t *testing.T) {
	u := user("uq1")
	open := ask(u, "needs an answer", "", noisyOutput, "", "")
	answered := ask(u, "already answered", "", "a.gno:1:1: undefined: whatever\n", "", "")
	linkCard(u, answered, card(u, "the answer", goodFP, ""))
	_ = open
	page := Render("unanswered")
	contains(t, page, "needs an answer")
	lacks(t, page, "already answered")
	contains(t, Render(""), "needs an answer")
}

func TestUserPage(t *testing.T) {
	u := user("up1")
	card(u, "by up1", goodFP, "")
	page := Render("u/" + u.String())
	contains(t, page, "Reputation: 0")
	contains(t, page, "by up1")
}

func TestGnotFormatting(t *testing.T) {
	for n, want := range map[int64]string{0: "0 GNOT", 1_000_000: "1 GNOT", 1_500_000: "1.5 GNOT", 1_000_001: "1.000001 GNOT", 12_050_000: "12.05 GNOT"} {
		if got := gnot(n); got != want {
			t.Errorf("gnot(%d) = %q, want %q", n, got, want)
		}
	}
}

func TestBountiesPageAndFingerprintLine(t *testing.T) {
	fp := bountyFP("render") + "<b>x" // a hostile subject must not reach the page raw
	fundBounty(user("rb1"), fp, 1_500_000)
	if got := Render("bounties"); !strings.Contains(got, "1.5 GNOT") || strings.Contains(got, "<b>x") {
		t.Fatalf("bounties page:\n%s", got)
	}
	if got := errPage(fp, 1); !strings.Contains(got, "**Bounty:** 1.5 GNOT") || strings.Contains(got, "<b>x") {
		t.Fatalf("fingerprint page:\n%s", got)
	}
}
