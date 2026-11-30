// PKGPATH: gno.land/r/test
package test

import "gno.land/p/cairnlight/errfp/v0"

func main() {
	// A panic under `gno test`: the stack trace and the summary lines are noise.
	out := "panic: runtime error: slice index out of bounds: 5 (len=1)\n" +
		"Stacktrace:\n" +
		"F<VPBlock(3,0)>()\n" +
		"    gno.land/r/demo/c40/c40.gno:5\n" +
		"\n" +
		"--- FAIL: TestF (0.00s)\n" +
		"failed: \"TestF\"\n" +
		"FAIL    . \t1.18s\n" +
		"FAIL\n"
	for _, l := range errfp.Lines(out) {
		println(l)
	}
}

// Output:
// panic: runtime error: slice index out of bounds: <n> (len=<n>)
// --- FAIL: TestF (<dur>)
