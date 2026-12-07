package asrt

import "testing"

func TestText(t *testing.T) {
	if Text() != "" {
		t.Fatal("wrong")
	}
}
