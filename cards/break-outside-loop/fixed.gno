package ctl

func Stop(n int) int {
	if n > 1 {
		return 1
	}
	return n
}
