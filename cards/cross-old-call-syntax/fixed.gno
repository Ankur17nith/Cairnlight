package demo

var total int

func Tip(cur realm) {
	total++
}

// The caller passes its own realm on: Tip(cross(cur)).
func Twice(cur realm) {
	Tip(cross(cur))
}
