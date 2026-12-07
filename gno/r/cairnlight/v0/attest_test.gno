package cairnlight

import "testing"

const stake = int64(minStake)

// fresh posts a card by "author-<n>" and returns its id and content hash.
func fresh(t *testing.T, authorName string) (uint64, string) {
	t.Helper()
	id := card(user(authorName), "c "+authorName, goodFP, "")
	c, _ := GetCard(id)
	return id, c.ContentHash
}

func pass(v string, cardID uint64, hash string, who address, ok bool) uint64 {
	return attest(who, cardID, hash, goodVer, ok, ok, 1000, stake)
}

func TestTwoVerifiersProveACard(t *testing.T) {
	id, h := fresh(t, "au1")
	v1, v2 := user("va1"), user("vb1")

	a1 := pass(goodVer, id, h, v1, true)
	c, _ := GetCard(id)
	if c.Status != StatusDraft {
		t.Fatalf("one attestation made it %s", c.Status)
	}
	if IsProven(id) {
		t.Fatal("IsProven after one attestation")
	}
	pass(goodVer, id, h, v2, true)
	c, _ = GetCard(id)
	if c.Status != StatusProven || c.VerdictVersion != goodVer {
		t.Fatalf("status %s on %q, want proven on %s", c.Status, c.VerdictVersion, goodVer)
	}
	if !IsProven(id) {
		t.Fatal("IsProven is false")
	}
	if got, _ := GetAttestation(a1); got.Outcome != OutcomeConfirmed {
		t.Fatalf("outcome %s", got.Outcome)
	}
	// Both verifiers can take their stake back; the author earned a point.
	if Claimable(v1) != stake || Claimable(v2) != stake {
		t.Fatalf("claimable %d and %d, want %d each", Claimable(v1), Claimable(v2), stake)
	}
	if Reputation(v1) != 1 || Reputation(user("au1")) != 1 {
		t.Fatalf("reputation %d and %d", Reputation(v1), Reputation(user("au1")))
	}
}

func TestMajorityTakesTheLosersStake(t *testing.T) {
	id, h := fresh(t, "au2")
	good1, good2, liar := user("g1"), user("g2"), user("liar")

	pass(goodVer, id, h, good1, true)
	bad := pass(goodVer, id, h, liar, false) // says it does not work
	pass(goodVer, id, h, good2, true)        // second positive: proven

	if got, _ := GetAttestation(bad); got.Outcome != OutcomeSlashed {
		t.Fatalf("contradicted attestation is %s", got.Outcome)
	}
	if Claimable(liar) != 0 {
		t.Fatal("slashed verifier can still claim")
	}
	// The slashed stake is split between the winners: stake + stake/2 each.
	if Claimable(good1) != stake+stake/2 || Claimable(good2) != stake+stake/2 {
		t.Fatalf("winners got %d and %d", Claimable(good1), Claimable(good2))
	}
	if Reputation(liar) != -1 {
		t.Fatalf("liar reputation %d", Reputation(liar))
	}
}

func TestTwoNegativesDisputeTheCard(t *testing.T) {
	id, h := fresh(t, "au3")
	pass(goodVer, id, h, user("n1"), false)
	pass(goodVer, id, h, user("n2"), false)
	c, _ := GetCard(id)
	if c.Status != StatusDisputed {
		t.Fatalf("status %s, want disputed", c.Status)
	}
	if IsProven(id) {
		t.Fatal("a disputed card is proven")
	}
}

func TestReproducesWithoutPassingIsNegative(t *testing.T) {
	// The fix must both reproduce the error and pass. Only one of them is not a proof.
	id, h := fresh(t, "au4")
	attest(user("h1"), id, h, goodVer, true, false, 1, stake)
	attest(user("h2"), id, h, goodVer, true, false, 1, stake)
	if c, _ := GetCard(id); c.Status != StatusDisputed {
		t.Fatalf("status %s, want disputed", c.Status)
	}
}

func TestRemainderGoesToTheEarliestWinner(t *testing.T) {
	// One lost stake of an odd size cannot split evenly in two.
	id, h := fresh(t, "au5")
	first, second, liar := user("r1"), user("r2"), user("r3")
	attest(first, id, h, goodVer, true, true, 1, stake)
	attest(liar, id, h, goodVer, false, false, 1, stake+1)
	attest(second, id, h, goodVer, true, true, 1, stake)
	total := Claimable(first) + Claimable(second)
	if total != 2*stake+stake+1 {
		t.Fatalf("winners hold %d, want %d (nothing lost or invented)", total, 3*stake+1)
	}
	if Claimable(first) <= Claimable(second) {
		t.Fatal("the remainder did not go to the first attester")
	}
}

func TestAttacks(t *testing.T) {
	id, h := fresh(t, "au6")
	author := user("au6")
	v := user("atk")

	// Self-attestation.
	mustPanic(t, "author cannot", func() { pass(goodVer, id, h, author, true) })
	// Wrong content hash: attesting files other than the ones posted.
	mustPanic(t, "content hash", func() { pass(goodVer, id, "00"+h[2:], v, true) })
	// A stale version.
	mustPanic(t, "v1.8.0 only", func() { attest(v, id, h, "v1.7.1", true, true, 1, stake) })
	// A stake below the minimum.
	mustPanic(t, "minimum", func() { attest(v, id, h, goodVer, true, true, 1, stake-1) })
	// Nonsense gas.
	mustPanic(t, "gasUsed", func() { attest(v, id, h, goodVer, true, true, -1, stake) })
	// A card that does not exist.
	mustPanic(t, "no such card", func() { attest(v, 99999, h, goodVer, true, true, 1, stake) })

	// Replay: the same verifier twice on one version, even after retracting.
	a := pass(goodVer, id, h, v, true)
	mustPanic(t, "already attested", func() { pass(goodVer, id, h, v, true) })
	retract(v, a)
	mustPanic(t, "already attested", func() { pass(goodVer, id, h, v, true) })
}

func TestOneAddressCannotProveItsOwnCard(t *testing.T) {
	// The cheapest sybil: the author attests through a second address. The
	// protocol cannot see that; what it does is make each such address cost a
	// stake, and a lone second address is not enough, because two are needed.
	id, h := fresh(t, "au7")
	pass(goodVer, id, h, user("alt1"), true)
	if IsProven(id) {
		t.Fatal("one address proved a card")
	}
}

func TestNoAttestationsAfterAVerdict(t *testing.T) {
	id, h := fresh(t, "au8")
	pass(goodVer, id, h, user("w1"), true)
	pass(goodVer, id, h, user("w2"), true)
	mustPanic(t, "already has a verdict", func() { pass(goodVer, id, h, user("late"), false) })
}

func TestRetractReturnsTheStakeOnce(t *testing.T) {
	id, h := fresh(t, "au9")
	v := user("shy")
	a := pass(goodVer, id, h, v, true)
	mustPanic(t, "only the verifier", func() { retract(user("other"), a) })
	retract(v, a)
	if Claimable(v) != stake {
		t.Fatalf("claimable %d", Claimable(v))
	}
	mustPanic(t, "already retracted", func() { retract(v, a) })
	// A retracted attestation does not count toward a verdict.
	pass(goodVer, id, h, user("o1"), true)
	if IsProven(id) {
		t.Fatal("a retracted attestation counted")
	}
}

func TestRetractAfterVerdictIsRefused(t *testing.T) {
	id, h := fresh(t, "au10")
	a := pass(goodVer, id, h, user("k1"), true)
	pass(goodVer, id, h, user("k2"), true)
	mustPanic(t, "already confirmed", func() { retract(user("k1"), a) })
}

func TestWithdrawZeroesBeforeSending(t *testing.T) {
	id, h := fresh(t, "au11")
	v := user("wd1")
	pass(goodVer, id, h, v, true)
	pass(goodVer, id, h, user("wd2"), true)
	before := held
	got := takeClaimable(v)
	if got != stake || Claimable(v) != 0 || held != before-stake {
		t.Fatalf("took %d, claimable %d, held %d (was %d)", got, Claimable(v), held, before)
	}
	mustPanic(t, "nothing to withdraw", func() { takeClaimable(v) })
}

func TestNothingIsCreatedOrLost(t *testing.T) {
	// After any mix of verdicts and retractions, held equals pending stakes plus
	// claimable balances. A run of cards with mixed outcomes checks it.
	for i := 0; i < 6; i++ {
		id, h := fresh(t, "inv-author-"+itoa(i))
		a, b, c := user("inv-a"+itoa(i)), user("inv-b"+itoa(i)), user("inv-c"+itoa(i))
		switch i % 3 {
		case 0:
			pass(goodVer, id, h, a, true)
			pass(goodVer, id, h, b, false)
			pass(goodVer, id, h, c, true)
		case 1:
			x := pass(goodVer, id, h, a, true)
			retract(a, x)
			pass(goodVer, id, h, b, false)
		default:
			pass(goodVer, id, h, a, false)
			pass(goodVer, id, h, b, false)
		}
	}
	var sum int64
	attestations.Iterate("", "", func(_ string, v any) bool {
		if a := v.(*Attestation); a.Outcome == OutcomePending {
			sum += a.Stake
		}
		return false
	})
	claimable.Iterate("", "", func(_ string, v any) bool {
		sum += v.(int64)
		return false
	})
	sum += lockedInBounties()
	if sum != held {
		t.Fatalf("pending + claimable + bounties = %d, held = %d", sum, held)
	}
}

func TestTargetVersionIsAdminOnly(t *testing.T) {
	admin = user("root")
	mustPanic(t, "only the admin", func() { setTargetVersion(user("not-root"), "v1.9.0") })
	mustPanic(t, "gnoVersion", func() { setTargetVersion(user("root"), "latest") })

	id, h := fresh(t, "au12")
	pass(goodVer, id, h, user("t1"), true)
	pass(goodVer, id, h, user("t2"), true)
	setTargetVersion(user("root"), "v1.9.0")
	defer setTargetVersion(user("root"), goodVer)

	if IsProven(id) {
		t.Fatal("a card proven on v1.8.0 still counts on v1.9.0")
	}
	// It can be attested again on the new version.
	attest(user("t1"), id, h, "v1.9.0", true, true, 1, stake)
	attest(user("t2"), id, h, "v1.9.0", true, true, 1, stake)
	if !IsProven(id) {
		t.Fatal("not proven on the new version after two new attestations")
	}
}

func TestRateLimits(t *testing.T) {
	u := user("spammer")
	testing.SkipHeights(rateWindow + 1)
	for i := 0; i < 10; i++ {
		postCard(u, "t", "", "a"+itoa(i), "b", "t", goodFP, "", goodVer)
	}
	mustPanic(t, "too many post", func() { postCard(u, "t", "", "x", "y", "t", goodFP, "", goodVer) })
	// Someone else is not affected.
	postCard(user("calm"), "t", "", "x", "y", "t", goodFP, "", goodVer)
	// The window passes.
	testing.SkipHeights(rateWindow)
	postCard(u, "t", "", "again", "y", "t", goodFP, "", goodVer)
}

func TestVoteRules(t *testing.T) {
	id, _ := fresh(t, "au13")
	voter := user("vt1")
	mustPanic(t, "own card", func() { vote(user("au13"), id, true) })
	mustPanic(t, "no such card", func() { vote(voter, 99999, true) })

	vote(voter, id, true)
	vote(voter, id, true) // repeating changes nothing
	if c, _ := GetCard(id); c.Up != 1 || c.Down != 0 {
		t.Fatalf("up %d down %d", c.Up, c.Down)
	}
	vote(voter, id, false) // changing moves the vote
	if c, _ := GetCard(id); c.Up != 0 || c.Down != 1 {
		t.Fatalf("up %d down %d after changing", c.Up, c.Down)
	}
	vote(user("vt2"), id, true)
	if c, _ := GetCard(id); c.Up != 1 || c.Down != 1 {
		t.Fatalf("up %d down %d", c.Up, c.Down)
	}
}

func TestVotesDoNotChangeStatus(t *testing.T) {
	id, _ := fresh(t, "au14")
	for i := 0; i < 5; i++ {
		vote(user("fan"+itoa(i)), id, true)
	}
	if c, _ := GetCard(id); c.Status != StatusDraft {
		t.Fatalf("votes moved the status to %s", c.Status)
	}
}

func TestAcceptRules(t *testing.T) {
	asker, author := user("ak1"), user("ak-author")
	q := ask(asker, "q", "", noisyOutput, "", "")
	c := card(author, "answer", goodFP, "")
	other := card(author, "other answer", goodFP, "")

	mustPanic(t, "not linked", func() { accept(asker, q, c) })
	linkCard(author, q, c)
	mustPanic(t, "only the asker", func() { accept(author, q, c) })
	before := Reputation(author)
	accept(asker, q, c)
	if got, _ := GetQuestion(q); got.Accepted != c {
		t.Fatalf("accepted %d, want %d", got.Accepted, c)
	}
	if Reputation(author) != before+1 {
		t.Fatal("the author earned no reputation")
	}
	linkCard(author, q, other)
	mustPanic(t, "already accepted", func() { accept(asker, q, other) })
}

func TestAcceptingYourOwnCardEarnsNothing(t *testing.T) {
	u := user("selfish")
	q := ask(u, "q", "", noisyOutput, "", "")
	c := card(u, "mine", goodFP, "")
	linkCard(u, q, c)
	accept(u, q, c)
	if Reputation(u) != 0 {
		t.Fatalf("reputation %d for accepting your own card", Reputation(u))
	}
}
