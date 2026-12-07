package shf

func Shifted() int64 {
	var wide int64 = 264
	n := uint8(wide)
	a := int64(7)
	a <<= n
	return a
}
