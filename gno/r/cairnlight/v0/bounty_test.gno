package cairnlight

import "testing"

const bnt = int64(minBounty)

// bountyFP gives each test its own fingerprint, so state from other tests in
// this package cannot leak in.
func bountyFP(n string) string { return "gno:typecheck:b0000000/" + n }

// proveWith posts a card for fp and has two verifiers prove it.
func proveWith(t *testing.T, fp, author, va, vb string) uint64 {
	t.Helper()
	testing.SkipHeights(rateWindow + 1)
	id := postCard(user(author), "c "+author, "because", "old code", "new code", goodTest, fp, "", goodVer)
	c, _ := GetCard(id)
	pass(goodVer, id, c.ContentHash, user(va), true)
	pass(goodVer, id, c.ContentHash, user(vb), true)
	if !IsProven(id) {
		t.Fatal("card did not prove")
	}
	return id
}

func TestBountyPaysOutWhenCardIsProven(t *testing.T) {
	fp := bountyFP("pay")
	bid := fundBounty(user("f1"), fp, 4*bnt)
	fundBounty(user("f2"), fp, bnt) // top-up from someone else
	heldBefore := held
	b, _ := GetBounty(fp)
	if b.Total != 5*bnt || b.Funders != 2 || b.Status != BountyOpen {
		t.Fatalf("bounty %+v", b)
	}

	id := proveWith(t, fp, "pa", "pv1", "pv2")
	b, _ = GetBounty(fp)
	if b.Status != BountyPaid || b.CardID != id || b.Total != 0 {
		t.Fatalf("after proof: %+v", b)
	}
	// Half to the author, half split between the two verifiers (plus their stakes).
	if got := Claimable(user("pa")); got != 5*bnt/2 {
		t.Fatalf("author got %d, want %d", got, 5*bnt/2)
	}
	if got := Claimable(user("pv1")); got != stake+5*bnt/4 {
		t.Fatalf("verifier got %d, want %d", got, stake+5*bnt/4)
	}
	// Nothing was created or lost: the proof added two stakes to held, the payout moved bounty money to claimable.
	if held != heldBefore+2*stake {
		t.Fatalf("held %d, want %d", held, heldBefore+2*stake)
	}
	// A paid bounty cannot be refunded.
	mustPanic(t, "was paid", func() { refundBounty(user("f1"), bid) })
}

func TestBountyRemainderGoesToAuthorAndSumIsExact(t *testing.T) {
	fp := bountyFP("dust")
	fundBounty(user("d1"), fp, bnt+1) // odd, so halves and thirds leave remainders
	proveWith(t, fp, "da", "dv1", "dv2")
	total := Claimable(user("da")) + Claimable(user("dv1")) + Claimable(user("dv2")) - 2*stake
	if total != bnt+1 {
		t.Fatalf("paid out %d of %d", total, bnt+1)
	}
}

func TestBountyReleasesOnce(t *testing.T) {
	fp := bountyFP("once")
	fundBounty(user("o1"), fp, bnt)
	proveWith(t, fp, "oa", "ov1", "ov2")
	before := Claimable(user("oa"))
	// A second card for the same fingerprint proving later pays nothing more.
	proveWith(t, fp, "oa2", "ov3", "ov4")
	if Claimable(user("oa")) != before {
		t.Fatal("paid twice")
	}
	if Claimable(user("oa2")) != 0 {
		t.Fatal("second author was paid")
	}
}

func TestBountyNeedsExactFingerprint(t *testing.T) {
	fp := bountyFP("exact")
	fundBounty(user("e1"), fp, bnt)
	proveWith(t, bountyFP("exact-other"), "ea", "ev1", "ev2")
	b, _ := GetBounty(fp)
	if b.Status != BountyOpen || b.Total != bnt {
		t.Fatalf("a different fingerprint released it: %+v", b)
	}
}

func TestBountyRefusals(t *testing.T) {
	fp := bountyFP("refuse")
	mustPanic(t, "at least", func() { fundBounty(user("r1"), fp, bnt-1) })
	mustPanic(t, "must start with gno:", func() { fundBounty(user("r1"), "nope", bnt) })
	mustPanic(t, "1 to", func() { fundBounty(user("r1"), "", bnt) })
	if _, ok := GetBounty(fp); ok {
		t.Fatal("a refused call opened a bounty")
	}
	// A fingerprint that already has a proven card takes no bounty.
	solved := bountyFP("solved")
	proveWith(t, solved, "sa", "sv1", "sv2")
	mustPanic(t, "already answers", func() { fundBounty(user("r2"), solved, bnt) })
}

func TestBountyFunderCap(t *testing.T) {
	fp := bountyFP("cap")
	for i := 0; i < maxBountyFunders; i++ {
		fundBounty(user("cf"+itoa(i)), fp, bnt)
	}
	mustPanic(t, "funders", func() { fundBounty(user("late"), fp, bnt) })
	fundBounty(user("cf0"), fp, bnt) // an existing funder can still top up
	b, _ := GetBounty(fp)
	if b.Funders != maxBountyFunders || b.Total != int64(maxBountyFunders+1)*bnt {
		t.Fatalf("bounty %+v", b)
	}
}

func TestBountyExpiryRefundsEachFunderOnce(t *testing.T) {
	fp := bountyFP("expire")
	bid := fundBounty(user("x1"), fp, 3*bnt)
	fundBounty(user("x2"), fp, bnt)
	fundBounty(user("x1"), fp, bnt) // x1 now has 4*bnt in it

	mustPanic(t, "not expired", func() { refundBounty(user("x1"), bid) })

	testing.SkipHeights(bountyLife + 1)
	b, _ := GetBounty(fp)
	if b.Status != BountyExpired {
		t.Fatalf("status %s", b.Status)
	}
	// An expired bounty takes no new money while funds are still in it.
	mustPanic(t, "expired", func() { fundBounty(user("x3"), fp, bnt) })
	// And a card proven after expiry does not release it.
	proveWith(t, fp, "xa", "xv1", "xv2")
	if Claimable(user("xa")) != 0 {
		t.Fatal("released after expiry")
	}

	if got := refundBounty(user("x1"), bid); got != 4*bnt {
		t.Fatalf("x1 refunded %d", got)
	}
	mustPanic(t, "nothing in this bounty", func() { refundBounty(user("x1"), bid) })
	mustPanic(t, "nothing in this bounty", func() { refundBounty(user("stranger"), bid) })
	if Claimable(user("x1")) != 4*bnt {
		t.Fatalf("claimable %d", Claimable(user("x1")))
	}
	refundBounty(user("x2"), bid)
	b, _ = GetBounty(fp)
	if b.Total != 0 || b.Status != BountyRefunded {
		t.Fatalf("after refunds: %+v", b)
	}
}

func TestBountyRestartsAfterRefund(t *testing.T) {
	fp := bountyFP("restart")
	old := fundBounty(user("s1"), fp, bnt)
	testing.SkipHeights(bountyLife + 1)
	refundBounty(user("s1"), old)
	nb := fundBounty(user("s2"), fp, bnt)
	if nb == old {
		t.Fatal("a refunded bounty was reused")
	}
	b, _ := GetBounty(fp)
	if b.Status != BountyOpen || b.Total != bnt || b.ID != nb {
		t.Fatalf("new bounty %+v", b)
	}
}

func TestBountyTopUpDoesNotExtendExpiry(t *testing.T) {
	fp := bountyFP("noextend")
	fundBounty(user("n1"), fp, bnt)
	b0, _ := GetBounty(fp)
	testing.SkipHeights(bountyLife / 2)
	fundBounty(user("n2"), fp, bnt)
	b1, _ := GetBounty(fp)
	if b1.Expires != b0.Expires {
		t.Fatal("a top-up moved the expiry, so a dust top-up could keep money locked forever")
	}
}

func TestBountyRefundPlusWithdrawKeepsHeldHonest(t *testing.T) {
	fp := bountyFP("held")
	h0 := held
	bid := fundBounty(user("hb1"), fp, bnt)
	if held != h0+bnt {
		t.Fatalf("held %d", held)
	}
	testing.SkipHeights(bountyLife + 1)
	refundBounty(user("hb1"), bid)
	if held != h0+bnt {
		t.Fatal("refund changed held before the money left")
	}
	takeClaimable(user("hb1"))
	if held != h0 {
		t.Fatalf("held %d after withdraw, want %d", held, h0)
	}
}

func TestOpenBountiesListsOnlyLiveOnes(t *testing.T) {
	fpOpen, fpDone := bountyFP("list-open"), bountyFP("list-done")
	fundBounty(user("l1"), fpOpen, bnt)
	fundBounty(user("l1"), fpDone, bnt)
	proveWith(t, fpDone, "la", "lv1", "lv2")
	seen := map[string]bool{}
	for _, b := range OpenBounties(100) {
		seen[b.Fingerprint] = true
	}
	if !seen[fpOpen] || seen[fpDone] {
		t.Fatalf("open list: %v", seen)
	}
}

// lockedInBounties is the money sitting in bounties that are neither paid nor
// refunded.
func lockedInBounties() int64 {
	var sum int64
	bounties.Iterate("", "", func(_ string, v any) bool {
		sum += v.(*Bounty).Total
		return false
	})
	return sum
}

func TestBountiesNeverCreateOrLoseMoney(t *testing.T) {
	// Mixed: one paid, one refunded, one still open. Held must equal what the
	// realm owes: pending stakes, claimable balances and open bounty money.
	paid, refunded, open := bountyFP("inv-paid"), bountyFP("inv-ref"), bountyFP("inv-open")
	fundBounty(user("iv1"), paid, 3*bnt+7)
	fundBounty(user("iv2"), paid, bnt)
	rb := fundBounty(user("iv1"), refunded, 2*bnt)
	fundBounty(user("iv3"), open, bnt)
	proveWith(t, paid, "iva", "ivv1", "ivv2")
	testing.SkipHeights(bountyLife + 1)
	refundBounty(user("iv1"), rb)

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
		t.Fatalf("owed %d, held %d", sum, held)
	}
}
