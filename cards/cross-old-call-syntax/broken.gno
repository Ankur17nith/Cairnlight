package demo

var total int

func Tip(cur realm) {
	total++
}

// The old way to call a crossing function: cross(f)().
func Twice() {
	cross(Tip)()
}
