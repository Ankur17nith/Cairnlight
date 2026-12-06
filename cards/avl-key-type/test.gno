package idx

import "testing"

func TestHas(t *testing.T) {
	if Has() {
		t.Fatal("empty tree has no keys")
	}
}
