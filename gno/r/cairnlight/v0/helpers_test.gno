package cairnlight

import (
	"strings"
	"testing"

	"gno.land/p/nt/testutils/v0"
)

const (
	goodFP   = "gno:typecheck:1ba61c8e/crossing"
	goodVer  = "v1.8.0"
	goodTest = "func TestTip(cur realm, t *testing.T) {}"
)

func user(name string) address { return testutils.TestAddress(name) }

// as makes the next crossing call come from this user.
func as(name string) address {
	a := user(name)
	testing.SetRealm(testing.NewUserRealm(a))
	return a
}

// mustPanic checks that fn panics with a message containing want. A panic inside
// a crossing call cannot be recovered by its caller in Gno (it aborts the
// transaction), so tests of rejections call the unexported functions, and the
// filetests check the real entry points.
func mustPanic(t *testing.T, want string, fn func()) {
	t.Helper()
	defer func() {
		r := recover()
		if r == nil {
			t.Fatalf("expected a panic containing %q, got none", want)
		}
		s, ok := r.(string)
		if !ok {
			t.Fatalf("panic value is %T, not a string", r)
		}
		if !strings.Contains(s, want) {
			t.Fatalf("panic %q does not contain %q", s, want)
		}
	}()
	fn()
}

// card posts a valid card as author, with the given fingerprints and tags.
func card(author address, title, fps, tags string) uint64 {
	testing.SkipHeights(rateWindow + 1) // a new rate window, so tests can post freely
	return postCard(author, title, "because", "old code", "new code", goodTest, fps, tags, goodVer)
}

const noisyOutput = "gno: downloading gno.land/p/nt/avl/v0\n" +
	"/home/ana/proj/tipjar.gno:3:8: package std is not in std (/home/ana/go/gnovm/stdlibs/std)\n" +
	"FAIL    . \t1.18s\n" +
	"FAIL\n"

func testingSkip() { testing.SkipHeights(rateWindow + 1) }
