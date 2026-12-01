// PKGPATH: gno.land/r/test
package test

import "gno.land/r/cairnlight/cairnlight/v0"

func main(cur realm) {
	cairnlight.Ask(cross(cur), "t", "", "FAIL\nok  \t.\t0.1s\n", "", "")
}

// Error:
// cairnlight: errText has no error line in it (only build or test noise)
