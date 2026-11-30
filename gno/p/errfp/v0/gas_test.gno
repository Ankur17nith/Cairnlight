package errfp

import "testing"

// These tests don't assert anything about gas. Run `gno test -v .` and read the
// "--- GAS" lines: each test makes one call, so its figure is the cost of that
// call in the test VM, on top of a fixed cost for starting the test. Numbers
// are in docs/gno-port.md.

const shortLine = "$WORK/01-std-import/c01.gno:3:8: package std is not in std ($GNOROOT/gnovm/stdlibs/std)"

const typicalOutput = "c04_test.gno:6:8: cannot use Tip (value of type func(cur realm)) as realm value in argument to cross: func(cur realm) does not implement gno0p9.realm (missing method Address) (code=gnoTypeCheckError)\n" +
	"c04_test.gno:6:2: invalid operation: cannot call cross(Tip) (value of interface type realm): realm is not a function (code=gnoTypeCheckError)\n" +
	"FAIL    . \t1.18s\n" +
	"FAIL\n" +
	"FAIL: 0 build errors, 1 test errors\n"

func longLine() string {
	s := "c.gno:1:1: undefined: "
	for i := 0; i < 100; i++ {
		s += "word" + string(rune('a'+i%26)) + " "
	}
	return s + "(code=gnoTypeCheckError)"
}

// wordsLine is an error line of n words, so its length grows in steps of six bytes.
func wordsLine(n int) string {
	s := "c.gno:1:1: undefined: "
	for i := 0; i < n; i++ {
		s += "word" + string(rune('a'+i%26)) + " "
	}
	return s + "(code=gnoTypeCheckError)"
}

func TestGasPrimaryWords10(t *testing.T)  { _ = Primary(wordsLine(10)) }
func TestGasPrimaryWords20(t *testing.T)  { _ = Primary(wordsLine(20)) }
func TestGasPrimaryWords40(t *testing.T)  { _ = Primary(wordsLine(40)) }
func TestGasPrimaryWords80(t *testing.T)  { _ = Primary(wordsLine(80)) }
func TestGasPrimaryWords160(t *testing.T) { _ = Primary(wordsLine(160)) }
func TestGasPrimaryWords320(t *testing.T) { _ = Primary(wordsLine(320)) }

func TestGasBaseline(t *testing.T) {}

func TestGasHash(t *testing.T) { _ = Hash("package std is not in std (<stdlibs>/std)") }

func TestGasPrimaryShortLine(t *testing.T) { _ = Primary(shortLine) }

func TestGasPrimaryTypicalOutput(t *testing.T) { _ = Primary(typicalOutput) }

func TestGasPrimaryLongLine(t *testing.T) { _ = Primary(longLine()) }

func TestGasNormalizeTypicalOutput(t *testing.T) { _ = Normalize(typicalOutput) }
