package limit

import "testing"

func TestRaise(t *testing.T) {
	Raise()
	if Max != 2 {
		t.Fatal("want 2")
	}
}
