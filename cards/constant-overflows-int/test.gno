package big

import "testing"

func TestValue(t *testing.T) {
	if Value() == nil {
		t.Fatal("wrong")
	}
}
