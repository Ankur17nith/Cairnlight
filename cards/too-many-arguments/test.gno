package args

import "testing"

func TestCall(t *testing.T) {
	if Call() != 1 {
		t.Fatal("want 1")
	}
}
