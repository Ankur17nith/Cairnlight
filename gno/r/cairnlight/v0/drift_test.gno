package cairnlight

import (
	"strings"
	"testing"
)

func TestDriftListsOnlyRealFlips(t *testing.T) {
	admin = user("drift-root")
	same := card(user("dr-a"), "same on both", bountyFP("dr1"), "")
	flip := card(user("dr-a"), "gone on the new one", bountyFP("dr2"), "")
	onlyOld := card(user("dr-a"), "only on the old one", bountyFP("dr3"), "")

	postRuns(admin, "v9.1.0", itoa(int(same))+":proven:100,"+itoa(int(flip))+":proven:200,"+itoa(int(onlyOld))+":proven:50")
	postRuns(admin, "v9.2.0", itoa(int(same))+":proven:128,"+itoa(int(flip))+":gone:210")

	f := Drift("v9.1.0", "v9.2.0")
	if len(f) != 1 || f[0].CardID != flip || f[0].From != "proven" || f[0].To != "gone" || f[0].GasA != 200 || f[0].GasB != 210 {
		t.Fatalf("flips %+v", f)
	}
	if n := driftCompared("v9.1.0", "v9.2.0"); n != 2 {
		t.Fatalf("compared %d cards, want 2", n)
	}
	page := Render("drift/v9.1.0..v9.2.0")
	for _, want := range []string{"2 cards have a run on both releases; 1 changed", "gone on the new one", "proven to gone", "not a verdict"} {
		contains(t, page, want)
	}
	if strings.Contains(page, "same on both") {
		t.Fatal("an unchanged card is listed as a flip")
	}
	// Posting a run again replaces it.
	postRuns(admin, "v9.2.0", itoa(int(flip))+":proven:211")
	if f := Drift("v9.1.0", "v9.2.0"); len(f) != 0 {
		t.Fatalf("flip survived a repost: %+v", f)
	}
}

func TestPostRunsIsStrict(t *testing.T) {
	admin = user("drift-root2")
	id := card(user("dr-b"), "strict", bountyFP("dr4"), "")
	ok := itoa(int(id)) + ":proven:10"
	mustPanic(t, "only the admin", func() { postRuns(user("anyone"), "v9.3.0", ok) })
	mustPanic(t, "gnoVersion", func() { postRuns(admin, "latest", ok) })
	mustPanic(t, `".."`, func() { postRuns(admin, "v9..3", ok) })
	mustPanic(t, "unknown verdict", func() { postRuns(admin, "v9.3.0", itoa(int(id))+":great:10") })
	mustPanic(t, "no such card", func() { postRuns(admin, "v9.3.0", "99999:proven:10") })
	mustPanic(t, "cardID:verdict:gas", func() { postRuns(admin, "v9.3.0", "1:proven") })
	mustPanic(t, "gas is out of range", func() { postRuns(admin, "v9.3.0", itoa(int(id))+":proven:-5") })
	mustPanic(t, "gas is out of range", func() { postRuns(admin, "v9.3.0", itoa(int(id))+":proven:2000000000") })
	mustPanic(t, "no runs", func() { postRuns(admin, "v9.3.0", " , ") })
	rows := make([]string, maxRunsPerPost+1)
	for i := range rows {
		rows[i] = ok
	}
	mustPanic(t, "at most", func() { postRuns(admin, "v9.3.0", strings.Join(rows, ",")) })
	// A batch with one bad row writes nothing.
	mustPanic(t, "unknown verdict", func() { postRuns(admin, "v9.3.0", ok+","+itoa(int(id))+":nope:1") })
	if _, ok := GetRun(id, "v9.3.0"); ok {
		t.Fatal("a refused batch left a run behind")
	}
	if got := postRuns(admin, "v9.3.0", ok+",  "+ok); got != 2 {
		t.Fatalf("posted %d", got)
	}
	if got := postRuns(admin, "v9.3.0", itoa(int(id))+":proven:0"); got != 1 {
		t.Fatalf("zero gas refused")
	}
}

func TestDriftPageRefusesHostileNames(t *testing.T) {
	for _, p := range []string{"drift/<script>..v1", "drift/v1..<b>x", "drift/..", "drift/v1.0.0..", "drift/" + strings.Repeat("v", 40) + "..v1"} {
		page := Render(p)
		if strings.Contains(page, "<script>") || strings.Contains(page, "<b>x") {
			t.Fatalf("%s echoed raw input:\n%s", p, page)
		}
		contains(t, page, "Not found")
	}
	contains(t, Render("drift"), "Releases with posted runs")
	contains(t, Render("drift/v7.0.0..v7.1.0"), "No card has a posted run")
}
