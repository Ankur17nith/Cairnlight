package who

import "testing"

func TestWho(cur realm, t *testing.T) {
	_ = Who(cross(cur))
}
