package extract

import (
	"os"
	"path/filepath"
	"testing"
)

func byFormat(ts []Template) map[string]Template {
	m := map[string]Template{}
	for _, t := range ts {
		m[t.Format] = t
	}
	return m
}

func TestFromSource(t *testing.T) {
	src := `package p

import ("errors"; "fmt")

type E struct{}

func (E) Error() string { return fmt.Sprintf("bad thing %d at %s", 1, "x") }

func f(check *Checker, msg string) error {
	check.errorf(at, UndeclaredName, "undefined: %s", name)
	check.softErrorf(at, UnusedVar, "declared and not used: %s", v)
	check.error(at, MissingReturn, "missing return")
	p.error(pos, "expected " + msg)
	_ = errors.New("static failure text")
	_ = fmt.Errorf("wrapped: %w", err)
	panic("custom panic message")
	panic(fmt.Sprintf("index out of range: %d", i))
	fmt.Println("not an error at all, just printing")
	other.New("must not be picked, receiver is not errors")
	return nil
}
`
	codes := map[string]bool{"UndeclaredName": true, "UnusedVar": true, "MissingReturn": true}
	got, err := FromSource(src, "t", codes)
	if err != nil {
		t.Fatal(err)
	}
	m := byFormat(got)
	want := map[string]string{ // format -> expected go/types code
		"undefined: %s":             "UndeclaredName",
		"declared and not used: %s": "UnusedVar",
		"missing return":            "MissingReturn",
		"expected %v":               "",
		"static failure text":       "",
		"wrapped: %w":               "",
		"custom panic message":      "",
		"index out of range: %d":    "",
		"bad thing %d at %s":        "",
	}
	for f, code := range want {
		tp, ok := m[f]
		if !ok {
			t.Errorf("missing template %q", f)
			continue
		}
		if tp.Code != code {
			t.Errorf("%q: code = %q, want %q", f, tp.Code, code)
		}
	}
	for _, bad := range []string{"not an error at all, just printing", "must not be picked, receiver is not errors"} {
		if _, ok := m[bad]; ok {
			t.Errorf("%q should not be extracted", bad)
		}
	}
}

func TestGnoIdioms(t *testing.T) {
	src := `package p

type Err struct{}

func (Err) Error() string { return "unknown address error" }

func f() {
	panicWithPos("goroutines are not permitted")
	_ = typedRuntimeError("runtime error: division by zero")
	_ = Result{Msg: fmt.Sprintf("package %s is not in std (%s)", a, b)}
	_ = ErrUnknownRequest("bad request payload")
	_ = NewInvalidPathError("path is invalid here")
	_ = check.sprintf("cannot refer to unexported field %s", n)
	panic("unsupported gno version " + v + " in package " + path)
	_ = Other{Name: "not a message field at all"}
}
`
	got, err := FromSource(src, "t", nil)
	if err != nil {
		t.Fatal(err)
	}
	m := byFormat(got)
	for _, want := range []string{
		"unknown address error",
		"goroutines are not permitted",
		"runtime error: division by zero",
		"package %s is not in std (%s)",
		"bad request payload",
		"path is invalid here",
		"cannot refer to unexported field %s",
		"unsupported gno version %v in package %v",
	} {
		if _, ok := m[want]; !ok {
			t.Errorf("missing %q; got %v", want, got)
		}
	}
	if _, ok := m["not a message field at all"]; ok {
		t.Error("a non-message struct field was extracted")
	}
}

func TestConstantsAreResolved(t *testing.T) {
	src := `package p

const invalidOp = "invalid operation: "

func f() {
	check.errorf(x, InvalidCall, invalidOp+"cannot call %s: %s", a, b)
}
`
	got, _ := FromSource(src, "t", map[string]bool{"InvalidCall": true})
	m := byFormat(got)
	tp, ok := m["invalid operation: cannot call %s: %s"]
	if !ok || tp.Code != "InvalidCall" {
		t.Fatalf("constant not resolved: %+v", got)
	}
	if _, bad := m["%vcannot call %s: %s"]; bad {
		t.Error("the unresolved form should not be produced")
	}
}

func TestLocalVariableIndirection(t *testing.T) {
	src := `package p

func (m *Machine) assert() {
	ex := fmt.Sprintf("%s is not of type %s", a, b)
	m.pushPanic(typedRuntimeError(ex))
}

func other() {
	ex := fmt.Sprintf("a different format in another function")
	_ = ex
}
`
	got, _ := FromSource(src, "t", nil)
	m := byFormat(got)
	if _, ok := m["%s is not of type %s"]; !ok {
		t.Fatalf("local variable not traced: %+v", got)
	}
	if _, ok := m["a different format in another function"]; ok {
		t.Error("a string that never reaches an error call must not be extracted")
	}
}

func TestConflictingConstantsAreDropped(t *testing.T) {
	dir := t.TempDir()
	// two packages define the same name differently; a third only uses it
	os.WriteFile(filepath.Join(dir, "a.go"), []byte("package a\nconst prefix = \"first: \"\n"), 0o644)
	os.WriteFile(filepath.Join(dir, "b.go"), []byte("package b\nconst prefix = \"second: \"\n"), 0o644)
	os.WriteFile(filepath.Join(dir, "c.go"), []byte("package c\nfunc f() { panic(prefix + \"something broke\") }\n"), 0o644)
	got, _ := Walk([]Root{{Kind: "k", Dir: dir}})
	for _, tp := range got {
		if tp.Format == "first: something broke" || tp.Format == "second: something broke" {
			t.Fatalf("guessed at an ambiguous constant: %q", tp.Format)
		}
	}
}

func TestConstantInTheSameFileResolves(t *testing.T) {
	src := "package p\nconst prefix = \"own: \"\nfunc f() { panic(prefix + \"something broke\") }\n"
	got, _ := FromSource(src, "t", nil)
	if _, ok := byFormat(got)["own: something broke"]; !ok {
		t.Fatalf("got %+v", got)
	}
}

func TestCountsAndDedup(t *testing.T) {
	src := `package p
func f() { panic("same text here"); panic("same text here"); panic("other text here") }`
	got, _ := FromSource(src, "t", nil)
	m := byFormat(got)
	if m["same text here"].Count != 2 || m["other text here"].Count != 1 {
		t.Fatalf("counts wrong: %+v", got)
	}
}

func TestUnusableStringsAreDropped(t *testing.T) {
	src := `package p
func f() { panic("%d"); panic("ab"); panic("1234 5678"); panic("real message") }`
	got, _ := FromSource(src, "t", nil)
	if len(got) != 1 || got[0].Format != "real message" {
		t.Fatalf("got %+v", got)
	}
}

func TestWalkSkipsTestsAndTestdata(t *testing.T) {
	dir := t.TempDir()
	write := func(rel, body string) {
		p := filepath.Join(dir, rel)
		os.MkdirAll(filepath.Dir(p), 0o755)
		os.WriteFile(p, []byte(body), 0o644)
	}
	write("a.go", `package a; func f() { panic("from real file") }`)
	write("a_test.go", `package a; func g() { panic("from test file") }`)
	write("testdata/x.go", `package x; func h() { panic("from testdata") }`)
	got, err := Walk([]Root{{Kind: "k", Dir: dir, Prefix: "pre"}})
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 1 || got[0].Format != "from real file" || got[0].Source != "pre/a.go:1" {
		t.Fatalf("got %+v", got)
	}
}

func TestUnparseableFileIsIgnored(t *testing.T) {
	dir := t.TempDir()
	os.WriteFile(filepath.Join(dir, "bad.go"), []byte("package ("), 0o644)
	os.WriteFile(filepath.Join(dir, "ok.go"), []byte(`package a; func f() { panic("still found") }`), 0o644)
	got, err := Walk([]Root{{Kind: "k", Dir: dir}})
	if err != nil || len(got) != 1 {
		t.Fatalf("got %+v err %v", got, err)
	}
}
