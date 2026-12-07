package asrt

func Text() string {
	var i interface{} = 1
	s, ok := i.(string)
	if !ok {
		return ""
	}
	return s
}
