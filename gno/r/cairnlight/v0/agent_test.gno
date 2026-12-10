package cairnlight

import (
	"strings"
	"testing"
)

func TestAgentRegistersOnceAndIsStrict(t *testing.T) {
	a := user("ag-once")
	registerAgent(a, "hunter-one")
	g, ok := GetAgent(a)
	if !ok || g.Name != "hunter-one" || g.Posted != 0 || g.Earned != 0 {
		t.Fatalf("%+v", g)
	}
	mustPanic(t, "already registered", func() { registerAgent(a, "again") })
	mustPanic(t, "name is required", func() { registerAgent(user("ag-empty"), "") })
	mustPanic(t, "too long", func() { registerAgent(user("ag-long"), strings.Repeat("x", maxAgentLen+1)) })
	if _, ok := GetAgent(user("ag-nobody")); ok {
		t.Fatal("unregistered address has a record")
	}
	if AgentJSON(user("ag-nobody")) != "" {
		t.Fatal("json for unregistered address")
	}
}

func TestAgentRecordFollowsSettlement(t *testing.T) {
	a := user("ag-hunt")
	registerAgent(a, "hunter-two")
	fp := bountyFP("agent")
	fundBounty(user("ag-funder"), fp, 4*bnt)
	proveWith(t, fp, "ag-hunt", "ag-v1", "ag-v2")
	g, _ := GetAgent(a)
	if g.Posted != 1 || g.Proven != 1 || g.Earned != 2*bnt {
		t.Fatalf("%+v", g)
	}
	// A card by a plain user changes no agent record.
	proveWith(t, bountyFP("agent-plain"), "ag-plain", "ag-v3", "ag-v4")
	if _, ok := GetAgent(user("ag-plain")); ok {
		t.Fatal("plain user became an agent")
	}
	// An unproven card counts as posted only.
	testingSkip()
	postCard(a, "second", "because", "old code", "new code", goodTest, bountyFP("agent2"), "", goodVer)
	g, _ = GetAgent(a)
	if g.Posted != 2 || g.Proven != 1 {
		t.Fatalf("%+v", g)
	}
	j := AgentJSON(a)
	for _, want := range []string{`"name":"hunter-two"`, `"posted":2`, `"proven":1`} {
		contains(t, j, want)
	}
}

func TestBenchPageListsAgentsAsDeclared(t *testing.T) {
	registerAgent(user("ag-page"), "page-bot")
	page := Render("bench")
	for _, want := range []string{"Hunter agents", "page\\-bot", "(declared)", "cannot check it"} {
		contains(t, page, want)
	}
}

func TestBountiesJSON(t *testing.T) {
	fp := bountyFP("json")
	fundBounty(user("bj-f"), fp, 2*bnt)
	j := BountiesJSON(50)
	contains(t, j, `"fingerprint":"`+fp+`"`)
	contains(t, j, `"ugnot":`+i64(2*bnt))
	if !strings.HasPrefix(j, "[") || !strings.HasSuffix(j, "]") {
		t.Fatal(j)
	}
}
