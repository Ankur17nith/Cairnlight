package reg

import "testing"

func TestAdd(t *testing.T) {
	if Add() != 1 {
		t.Fatal("want 1")
	}
}
