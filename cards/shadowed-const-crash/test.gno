package shc

import "testing"

func TestDouble(t *testing.T) {
	if Double() != 20 {
		t.Fatal("wrong value")
	}
}
