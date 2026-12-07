package str

func Up() string {
	b := []byte("abc")
	b[0] = 'A'
	return string(b)
}
