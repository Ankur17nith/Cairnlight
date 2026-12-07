package dfw

import "testing"

func TestGlobal(t *testing.T) {
	if Global() != 1 {
		t.Fatal("the deferred write reached the global")
	}
}
