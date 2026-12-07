package nrp

import "testing"

func TestSeen(t *testing.T) {
	if Seen() != 5 {
		t.Fatal("the closure did not see the write")
	}
}
