// PKGPATH: gno.land/r/test
package test

import "gno.land/r/cairnlight/cairnlight/v0"

func main(cur realm) {
	cairnlight.LinkCard(cross(cur), 424242, 1)
}

// Error:
// cairnlight: no such question
