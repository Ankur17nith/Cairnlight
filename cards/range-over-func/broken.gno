package seq

func each(yield func(int) bool) {
	for i := 0; i < 3; i++ {
		if !yield(i) {
			return
		}
	}
}

func Sum() int {
	n := 0
	for v := range each {
		n += v
	}
	return n
}
