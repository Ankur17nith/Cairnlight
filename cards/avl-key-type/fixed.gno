package idx

import "gno.land/p/nt/avl/v0"

func Has() bool {
	var t avl.Tree
	return t.Has("1")
}
