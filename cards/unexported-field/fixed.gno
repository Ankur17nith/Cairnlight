package idx

import "gno.land/p/nt/avl/v0"

func Count() int {
	var t avl.Tree
	return t.Size()
}
