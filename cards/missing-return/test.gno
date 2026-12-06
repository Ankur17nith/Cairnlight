package count

import "testing"

func TestValue(t *testing.T) {
	if Value() != 1 {
		t.Fatal("want 1")
	}
}
