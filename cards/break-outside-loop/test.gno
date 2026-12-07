package ctl

import "testing"

func TestStop(t *testing.T) {
	if Stop(5) != 1 {
		t.Fatal("wrong")
	}
}
