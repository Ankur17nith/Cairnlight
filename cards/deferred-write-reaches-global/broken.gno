package dfw

type Inner struct{ X int }

type Outer struct{ I Inner }

var g = Outer{I: Inner{X: 1}}

func f() (r Outer) {
	defer func() { r.I.X = 2 }()
	return g
}

func Global() int {
	f()
	return g.I.X
}
