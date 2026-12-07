package dfr

func Run() int {
	s := []int{1, 2}
	defer len(s)
	return len(s)
}
