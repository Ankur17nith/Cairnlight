// PKGPATH: gno.land/r/test
package test

import "gno.land/r/cairnlight/cairnlight/v0"

func main(cur realm) {
	cairnlight.PostCard(cross(cur), "t", "", "old", "new", "test", "", "", "v1.8.0")
}

// Error:
// cairnlight: at least one fingerprint is required
