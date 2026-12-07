package cond

import "testing"

func TestPick(t *testing.T) {
	if Pick(1) != "yes" {
		t.Fatal("wrong")
	}
}
