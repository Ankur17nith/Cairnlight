package sl

import "testing"

func TestHead(t *testing.T) {
	if len(Head(9)) != 3 {
		t.Fatal("wrong")
	}
}
