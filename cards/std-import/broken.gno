package tipjar

import "std"

var owner std.Address
var total int

func init() { owner = std.GetOrigCaller() }

func Tip() {
	crossing()
	caller := std.PrevRealm().Addr()
	_ = caller
	total++
}

func Render(_ string) string { return "tips" }
