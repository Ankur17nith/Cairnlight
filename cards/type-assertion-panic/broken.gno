package asrt

func Text() string {
	var i interface{} = 1
	return i.(string)
}
