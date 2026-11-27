package tipjar

import "testing"

func TestTip(t *testing.T) {
	cross(Tip)()
	if total != 1 { t.Fatal("want 1") }
}
