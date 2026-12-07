package seq

import "testing"

func TestSum(t *testing.T) {
	if Sum() != 3 {
		t.Fatal("wrong")
	}
}
