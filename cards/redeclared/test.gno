package dup

import "testing"

func TestF(t *testing.T) {
	if F() != 1 {
		t.Fatal("want 1")
	}
}
