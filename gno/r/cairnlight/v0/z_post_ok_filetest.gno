// PKGPATH: gno.land/r/test
package test

import (
	"strings"

	"gno.land/r/cairnlight/cairnlight/v0"
)

func main(cur realm) {
	id := cairnlight.PostCard(cross(cur), "std moved", "split into three", "old", "new", "test", "gno:typecheck:1ba61c8e/crossing", "std", "v1.8.0")
	c, _ := cairnlight.GetCard(id)
	println(id, c.Author == cur.Address(), c.Status == cairnlight.StatusDraft, cairnlight.CardCount())
	home := cairnlight.Render("")
	println(strings.Contains(home, "[std moved](/r/test:card/1)"), strings.Contains(home, "1 cards, 0 proven"))
}

// Output:
// 1 true true 1
// true true
