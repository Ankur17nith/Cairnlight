package cairnlight

import (
	"strings"
	"testing"
)

const goodHash = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"

func TestBenchIsEmptyUntilPosted(t *testing.T) {
	if len(BenchRuns(10)) != 0 {
		t.Skip("other tests posted runs")
	}
	contains(t, Render("bench"), "No runs posted yet")
}

func TestPostBenchAndRender(t *testing.T) {
	admin = user("bench-root")
	a := postBench(admin, "claude-x/1.0", "without", "v1.8.0", 20, 7, goodHash)
	b := postBench(admin, "claude-x/1.0", "cards", "v1.8.0", 20, 17, "")
	if b != a+1 {
		t.Fatalf("ids %d %d", a, b)
	}
	r, ok := GetBenchRun(a)
	if !ok || r.Passed != 7 || r.Arm != "without" || r.LogHash != goodHash {
		t.Fatalf("%+v", r)
	}
	page := Render("bench")
	for _, want := range []string{`claude\-x/1\.0`, "7 of 20", "35%", "17 of 20", "85%", goodHash[:12], "cannot check them", "cards-heldout"} {
		contains(t, page, want)
	}
}

func TestPostBenchIsStrict(t *testing.T) {
	admin = user("bench-root2")
	ok := func() { postBench(admin, "m", "cards", "v1.8.0", 20, 5, "") }
	ok()
	mustPanic(t, "only the admin", func() { postBench(user("x"), "m", "cards", "v1.8.0", 20, 5, "") })
	mustPanic(t, "model name", func() { postBench(admin, "", "cards", "v1.8.0", 20, 5, "") })
	mustPanic(t, "model name", func() { postBench(admin, strings.Repeat("m", 65), "cards", "v1.8.0", 20, 5, "") })
	mustPanic(t, "may only hold", func() { postBench(admin, "m|<b>", "cards", "v1.8.0", 20, 5, "") })
	mustPanic(t, "arm must be", func() { postBench(admin, "m", "magic", "v1.8.0", 20, 5, "") })
	mustPanic(t, "gnoVersion", func() { postBench(admin, "m", "cards", "latest", 20, 5, "") })
	mustPanic(t, "tasks must be", func() { postBench(admin, "m", "cards", "v1.8.0", 0, 0, "") })
	mustPanic(t, "tasks must be", func() { postBench(admin, "m", "cards", "v1.8.0", 5000, 0, "") })
	mustPanic(t, "passed must be", func() { postBench(admin, "m", "cards", "v1.8.0", 20, 21, "") })
	mustPanic(t, "passed must be", func() { postBench(admin, "m", "cards", "v1.8.0", 20, -1, "") })
	mustPanic(t, "64 characters", func() { postBench(admin, "m", "cards", "v1.8.0", 20, 5, "abc") })
	mustPanic(t, "lower-case hex", func() { postBench(admin, "m", "cards", "v1.8.0", 20, 5, strings.Repeat("Z", 64)) })
}

func TestBenchListIsCapped(t *testing.T) {
	admin = user("bench-root3")
	for benchRuns.Size() < maxBenchRuns {
		postBench(admin, "fill", "without", "v1.8.0", 1, 0, "")
	}
	mustPanic(t, "list is full", func() { postBench(admin, "fill", "without", "v1.8.0", 1, 0, "") })
	if n := len(BenchRuns(1000)); n != maxListLimit {
		t.Fatalf("list returned %d, want the cap of %d", n, maxListLimit)
	}
}
