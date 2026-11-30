// PKGPATH: gno.land/r/test
package test

import "gno.land/p/cairnlight/errfp/v0"

func main() {
	// Quoted values are the user's own text, so they collapse. Numbers do too.
	println(errfp.Primary(`c.gno:3:9: package name "other" does not match path element "c14" (code=gnoPackageNameMismatchError)`))
	println(errfp.Primary("panic: runtime error: slice index out of bounds: 5 (len=1)"))
}

// Output:
// package name <str> does not match path element <str> (code=gnoPackageNameMismatchError)
// panic: runtime error: slice index out of bounds: <n> (len=<n>)
