package nrp

type S struct{ X int }

var p *int

var get func() int

func f() S {
	var r S
	p = &r.X
	get = func() int { return r.X }
	return r
}

func Seen() int {
	f()
	*p = 5
	return get()
}
