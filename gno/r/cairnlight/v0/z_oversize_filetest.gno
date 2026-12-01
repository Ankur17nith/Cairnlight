// PKGPATH: gno.land/r/test
package test

import (
	"strings"

	"gno.land/r/cairnlight/cairnlight/v0"
)

func main(cur realm) {
	big := strings.Repeat("x", 20000)
	cairnlight.PostCard(cross(cur), "t", "", big, "fixed", "test", "gno:typecheck:1ba61c8e/crossing", "", "v1.8.0")
}

// Error:
// cairnlight: broken is too long (limit 4096 bytes)
