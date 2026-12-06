package label

import "testing"

func TestGet(t *testing.T) {
	if Get() != "one" {
		t.Fatal("wrong")
	}
}
