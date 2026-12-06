package jobs

var done bool

func work() { done = true }

func Start() {
	go work()
}
