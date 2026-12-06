package tipjar

import "testing"

func TestTip(cur realm, t *testing.T) {
	Tip(cross(cur))
	if total != 1 {
		t.Fatal("want 1")
	}
}
