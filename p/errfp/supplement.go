package errfp

// supplements are messages the extractor cannot recover from source, each added
// by hand with the reason. Keep this list short and justified: every entry is a
// place where the generated table is known to be incomplete.
var supplements = []template{
	// go/parser builds this across several statements in errorExpected
	// (msg = "expected " + msg; msg += ", found " + ...), so no single string
	// in the source holds it.
	{"expected %v, found %v", "", "goparser"},

	// os.PathError.Error() joins operation, path and the operating system's
	// text for ENOENT; the text lives in a syscall table, not in a format.
	{"open %s: no such file or directory", "", "os"},
}
