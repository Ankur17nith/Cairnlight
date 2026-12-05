package tipjar

import "chain/runtime/unsafe"

var owner address
var total int

func init() { owner = unsafe.OriginCaller() }

func Tip(cur realm) {
	caller := cur.Previous().Address()
	_ = caller
	total++
}

func Render(_ string) string { return "tips" }
