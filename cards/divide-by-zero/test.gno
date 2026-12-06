package mathx

import "testing"

func TestDiv(t *testing.T) {
	if Div(6, 0) != 0 || Div(6, 3) != 2 {
		t.Fatal("wrong")
	}
}
