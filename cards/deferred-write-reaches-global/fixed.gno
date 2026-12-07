package dfw

type Inner struct{ X int }

type Outer struct{ I Inner }

var g = Outer{I: Inner{X: 1}}

func f() (r Outer) {
	copyOfG := g
	defer func() { r.I.X = 2 }()
	return copyOfG
}

func Global() int {
	f()
	return g.I.X
}
