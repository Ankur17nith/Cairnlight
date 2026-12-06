package env

import "testing"

func TestHome(t *testing.T) {
	if Home("/x") != "/x" {
		t.Fatal("wrong")
	}
}
