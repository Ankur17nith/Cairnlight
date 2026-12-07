package pt

import "testing"

func TestNew(t *testing.T) {
	if New().X != 1 {
		t.Fatal("wrong")
	}
}
