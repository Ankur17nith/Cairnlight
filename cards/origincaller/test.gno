package who

import "testing"

func TestWho(t *testing.T) {
	// Outside a transaction the origin caller is the zero address, so the string
	// can be empty. The test only needs the call to compile and run.
	_ = Who()
}
