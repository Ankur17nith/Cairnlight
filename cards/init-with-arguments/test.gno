package boot

import "testing"

func TestReady(t *testing.T) {
	if !ready {
		t.Fatal("wrong")
	}
}
