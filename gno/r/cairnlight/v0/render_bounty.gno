package cairnlight

// gnot formats an amount of ugnot as GNOT, without trailing zeros.
func gnot(n int64) string {
	whole, frac := n/1_000_000, n%1_000_000
	out := itoa(int(whole))
	if frac == 0 {
		return out + " GNOT"
	}
	f := itoa(int(frac))
	for len(f) < 6 {
		f = "0" + f
	}
	for f[len(f)-1] == '0' {
		f = f[:len(f)-1]
	}
	return out + "." + f + " GNOT"
}

func bountiesPage() string {
	out := "# Proof-bounties\n\n" +
		"GNOT locked on an error fingerprint. The moment a card for that fingerprint is proven, " +
		"half goes to the card's author and half to the verifiers who proved it. " +
		"Nobody clicks to release it. If nothing is proven before the expiry block, each funder can take their part back.\n\n"
	list := OpenBounties(maxListLimit)
	if len(list) == 0 {
		return out + "No open bounties.\n\n" + link("Back to the front page", "") + "\n"
	}
	for _, b := range list {
		out += "- " + gnot(b.Total) + " on " + link(inline(b.Fingerprint), fpPage(b.Fingerprint)) +
			" (" + itoa(b.Funders) + " funders, until block " + itoa(int(b.Expires)) + ")\n"
	}
	return out + "\n" + link("Back to the front page", "") + "\n"
}

// bountyLine is shown on a fingerprint's page, or "" when there is nothing to say.
func bountyLine(fp string) string {
	b, ok := GetBounty(fp)
	if !ok || b.Status != BountyOpen {
		return ""
	}
	return "**Bounty:** " + gnot(b.Total) + " is locked on this key until block " + itoa(int(b.Expires)) +
		". It pays out by itself when a card for it is proven.\n\n"
}
