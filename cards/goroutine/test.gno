package jobs

import "testing"

func TestStart(t *testing.T) {
	Start()
	if !done {
		t.Fatal("not run")
	}
}
