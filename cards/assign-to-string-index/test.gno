package str

import "testing"

func TestUp(t *testing.T) {
	if Up() != "Abc" {
		t.Fatal("wrong")
	}
}
