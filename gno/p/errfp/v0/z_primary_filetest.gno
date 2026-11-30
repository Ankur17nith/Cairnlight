// PKGPATH: gno.land/r/test
package test

import "gno.land/p/cairnlight/errfp/v0"

func main() {
	// The same mistake printed on two machines, at two places in two files.
	a := "/home/ana/proj/tipjar.gno:3:8: package std is not in std (/home/ana/go/gnovm/stdlibs/std)"
	b := "C:\\work\\other\\x.gno:41:2: package std is not in std (C:\\gno\\gnovm\\stdlibs\\std)"
	println(errfp.Primary(a))
	println(errfp.Primary(b))
	println(errfp.Primary(a) == errfp.Primary(b))
}

// Output:
// package std is not in std (<stdlibs>/std)
// package std is not in std (<stdlibs>/std)
// true
