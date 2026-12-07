package dfr

import "testing"

func TestRun(t *testing.T) {
	if Run() != 2 {
		t.Fatal("wrong")
	}
}
