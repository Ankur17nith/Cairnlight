package shf

import "testing"

func TestShifted(t *testing.T) {
	if Shifted() != 7<<8 {
		t.Fatal("wrong shift")
	}
}
