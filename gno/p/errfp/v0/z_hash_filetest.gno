// PKGPATH: gno.land/r/test
package test

import "gno.land/p/cairnlight/errfp/v0"

func main() {
	// First 12 hex characters of sha256. Known vectors, so a wrong port shows.
	println(errfp.Hash(""))
	println(errfp.Hash("a"))
	println(errfp.Hash("abc"))
}

// Output:
// e3b0c44298fc
// ca978112ca1b
// ba7816bf8f01
