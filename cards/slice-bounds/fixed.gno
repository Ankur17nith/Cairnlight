package sl

func Head(n int) []int {
	s := []int{1, 2, 3}
	if n > len(s) {
		n = len(s)
	}
	return s[:n]
}
