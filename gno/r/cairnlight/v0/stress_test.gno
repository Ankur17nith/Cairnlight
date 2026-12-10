package cairnlight

import (
	"strings"
	"testing"
)

// A stress pass: many cards, bounties and agents at once, then every page and
// list the site and the CLI read. This checks that nothing walks an unbounded
// tree and that pages stay inside their caps. It does not measure gas; the
// unit-test VM does not report it. See docs/measurements.md for gas.

func TestStressManyCardsBountiesAndAgents(t *testing.T) {
	const n = 60
	for i := 0; i < n; i++ {
		name := "st" + itoa(i)
		fp := bountyFP("stress" + itoa(i))
		if i%2 == 0 {
			fundBounty(user("sf"+itoa(i)), fp, bnt)
		}
		if i%5 == 0 {
			registerAgent(user(name), "bot"+itoa(i))
		}
		testingSkip()
		postCard(user(name), "card "+itoa(i), "because", "old "+itoa(i), "new "+itoa(i), goodTest, fp, "stress", goodVer)
	}
	if got := len(OpenBounties(1000)); got > maxListLimit {
		t.Fatalf("OpenBounties returned %d, over the cap %d", got, maxListLimit)
	}
	for _, page := range []string{"", "bounties", "bench", "drift", "agents"} {
		out := Render(page)
		if len(out) == 0 {
			t.Fatalf("empty page %q", page)
		}
		if len(out) > 400_000 {
			t.Fatalf("page %q is %d bytes", page, len(out))
		}
	}
	if len(Agents(1000)) > maxListLimit {
		t.Fatal("Agents over the cap")
	}
	if !strings.HasPrefix(BountiesJSON(1000), "[") {
		t.Fatal("bad json")
	}
}

func TestErrorPathsAreRefusedWithAReason(t *testing.T) {
	mustPanic(t, "only the admin", func() { postBench(user("nobody"), "m", "cards", "v1.8.0", 20, 5, "") })
	mustPanic(t, "start with gno:", func() { fundBounty(user("e1"), "nope", bnt) })
	mustPanic(t, "at least", func() { fundBounty(user("e2"), bountyFP("tiny"), bnt-1) })
	mustPanic(t, "required", func() { postCard(user("e3"), "", "", "a", "b", goodTest, goodFP, "", goodVer) })
	mustPanic(t, "identical", func() { postCard(user("e4"), "t", "", "same", "same", goodTest, goodFP, "", goodVer) })
	mustPanic(t, "at least one fingerprint", func() { postCard(user("e5"), "t", "", "a", "b", goodTest, "", "", goodVer) })
}
