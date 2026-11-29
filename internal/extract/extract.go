// Package extract finds the error-message templates in Go source.
//
// Gno prints two families of errors. Its own (preprocessor, VM, tooling) are
// written in the gno repository. The type-checker ones ("undefined: x",
// "declared and not used: x") come from Go's go/types, which Gno uses as is. So
// the extractor walks both trees and records every format string that reaches
// an error or a panic, plus, for go/types, the error code name next to it.
//
// It reads source with go/ast and never runs it. Messages built by joining
// pieces at run time are kept with %v where the dynamic part goes; messages
// assembled across several statements can't be recovered this way, and the
// coverage report says so honestly.
package extract

import (
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"io/fs"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
)

// Template is one error format string found in the source.
type Template struct {
	Format string `json:"format"`
	Code   string `json:"code,omitempty"` // go/types error code name, when there is one
	Kind   string `json:"kind"`           // which root it came from: gno, gotypes, goparser, ...
	Source string `json:"source"`         // first place it appears, as root-relative file:line
	Count  int    `json:"count"`          // how many call sites use this exact format
}

// Root is a source tree to walk.
type Root struct {
	Kind string // label stored on each template
	Dir  string // directory to walk
	// Prefix is prepended to Source paths so they say which tree they are in.
	Prefix string
}

// callNames are the functions whose string argument is an error or panic text.
// The receiver is not checked except where noted in wantCall.
var callNames = map[string]bool{
	"Errorf": true, "errorf": true, "softErrorf": true, "versionErrorf": true,
	"error": true, "softError": true, "addf": true, "New": true,
	"Panic": true, "panic": true,
	// Gno raises errors through its own helpers, and go/types builds message
	// fragments with check.sprintf.
	"panicWithPos": true, "typedRuntimeError": true, "sprintf": true,
}

// msgFields are struct-literal keys that hold a message: Msg: fmt.Sprintf(...).
var msgFields = map[string]bool{
	"Msg": true, "Message": true, "Err": true, "Error": true, "Reason": true, "Detail": true,
}

// wrappers are calls that just carry a string along: the first argument is the
// message (or format).
var wrappers = map[string]bool{
	"Sprintf": true, "Errorf": true, "New": true, "typedString": true, "string": true,
}

// Walk extracts and de-duplicates templates from all roots, sorted by format.
func Walk(roots []Root) ([]Template, error) {
	byFormat := map[string]*Template{}
	for _, r := range roots {
		codes := codeNames(r.Dir)
		consts := collectConsts(r.Dir)
		err := filepath.WalkDir(r.Dir, func(path string, d fs.DirEntry, err error) error {
			if err != nil {
				return err
			}
			if d.IsDir() {
				switch d.Name() {
				case "testdata", "vendor", "node_modules", ".git":
					return filepath.SkipDir
				}
				return nil
			}
			if !strings.HasSuffix(path, ".go") || strings.HasSuffix(path, "_test.go") {
				return nil
			}
			rel, _ := filepath.Rel(r.Dir, path)
			return fromFile(path, filepath.ToSlash(filepath.Join(r.Prefix, rel)), r.Kind, codes, consts, byFormat)
		})
		if err != nil {
			return nil, fmt.Errorf("walking %s: %w", r.Dir, err)
		}
	}
	out := make([]Template, 0, len(byFormat))
	for _, t := range byFormat {
		out = append(out, *t)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Format < out[j].Format })
	return out, nil
}

// FromSource extracts templates from one source text. Used by tests.
func FromSource(src, kind string, codes map[string]bool) ([]Template, error) {
	dir, err := os.MkdirTemp("", "extract")
	if err != nil {
		return nil, err
	}
	defer os.RemoveAll(dir)
	p := filepath.Join(dir, "x.go")
	if err := os.WriteFile(p, []byte(src), 0o644); err != nil {
		return nil, err
	}
	by := map[string]*Template{}
	if err := fromFile(p, "x.go", kind, codes, nil, by); err != nil {
		return nil, err
	}
	var out []Template
	for _, t := range by {
		out = append(out, *t)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Format < out[j].Format })
	return out, nil
}

func fromFile(path, rel, kind string, codes map[string]bool, consts map[string]string, by map[string]*Template) error {
	fset := token.NewFileSet()
	f, err := parser.ParseFile(fset, path, nil, 0)
	if err != nil {
		// A file that doesn't parse (build-tagged, generated) isn't worth failing the run.
		return nil
	}
	add := func(format, code string, pos token.Pos) {
		if !usable(format) {
			return
		}
		if t, ok := by[format]; ok {
			t.Count++
			if t.Code == "" {
				t.Code = code
			}
			return
		}
		by[format] = &Template{
			Format: format, Code: code, Kind: kind, Count: 1,
			Source: rel + ":" + strconv.Itoa(fset.Position(pos).Line),
		}
	}

	fileConsts := mergeConsts(consts, constsOf(f))

	// process looks for messages under root. locals are the strings the
	// enclosing function has stored in variables (ex := fmt.Sprintf(...)).
	process := func(root ast.Node, locals map[string]string) {
		en := &env{consts: fileConsts, locals: locals}
		ast.Inspect(root, func(n ast.Node) bool {
			if kv, ok := n.(*ast.KeyValueExpr); ok {
				if k, ok := kv.Key.(*ast.Ident); ok && msgFields[k.Name] {
					if s, ok := stringOf(kv.Value, en); ok {
						add(s, "", kv.Pos())
					}
				}
				return true
			}
			c, ok := n.(*ast.CallExpr)
			if !ok {
				return true
			}
			recv, name := callee(c.Fun)
			if !callNames[name] && !errConstructor(name) {
				return true
			}
			if name == "New" && recv != "errors" {
				return true
			}
			if name == "panic" && recv != "" {
				return true
			}
			for i, a := range c.Args {
				if s, ok := stringOf(a, en); ok {
					code := ""
					for _, b := range c.Args[:i] {
						if id := identName(b); id != "" && codes[id] {
							code = id
						}
					}
					add(s, code, c.Pos())
					break
				}
			}
			return true
		})
	}

	for _, decl := range f.Decls {
		fd, ok := decl.(*ast.FuncDecl)
		if !ok || fd.Body == nil {
			process(decl, nil)
			continue
		}
		locals := localStrings(fd.Body, &env{consts: fileConsts})
		en := &env{consts: fileConsts, locals: locals}
		// Sprintf inside Error() and String() methods builds the text of an error type.
		if fd.Name.Name == "Error" || fd.Name.Name == "String" {
			ast.Inspect(fd.Body, func(n ast.Node) bool {
				if r, ok := n.(*ast.ReturnStmt); ok && len(r.Results) == 1 {
					if s, ok := stringOf(r.Results[0], en); ok {
						add(s, "", r.Pos())
					}
				}
				if c, ok := n.(*ast.CallExpr); ok {
					if recv, name := callee(c.Fun); recv == "fmt" && name == "Sprintf" && len(c.Args) > 0 {
						if s, ok := stringOf(c.Args[0], en); ok {
							add(s, "", c.Pos())
						}
					}
				}
				return true
			})
		}
		process(fd.Body, locals)
	}
	return nil
}

// env holds the names that can be resolved to a string while reading a message.
type env struct {
	consts map[string]string // package-level string constants and variables
	locals map[string]string // strings assigned to local variables in this function
}

// localStrings records ex := fmt.Sprintf("...") style assignments in a function,
// so a later typedRuntimeError(ex) can be traced back to its format.
func localStrings(body *ast.BlockStmt, base *env) map[string]string {
	out := map[string]string{}
	ast.Inspect(body, func(n ast.Node) bool {
		as, ok := n.(*ast.AssignStmt)
		if !ok || len(as.Lhs) != 1 || len(as.Rhs) != 1 {
			return true
		}
		id, ok := as.Lhs[0].(*ast.Ident)
		if !ok {
			return true
		}
		if s, ok := stringOf(as.Rhs[0], &env{consts: base.consts, locals: out}); ok {
			out[id.Name] = s
		}
		return true
	})
	return out
}

// constsOf returns the string constants and variables a file declares at package level.
func constsOf(f *ast.File) map[string]string {
	out := map[string]string{}
	for _, d := range f.Decls {
		g, ok := d.(*ast.GenDecl)
		if !ok || (g.Tok != token.CONST && g.Tok != token.VAR) {
			continue
		}
		for _, sp := range g.Specs {
			vs, ok := sp.(*ast.ValueSpec)
			if !ok || len(vs.Names) != len(vs.Values) {
				continue
			}
			for i, n := range vs.Names {
				if s, ok := stringOf(vs.Values[i], nil); ok {
					out[n.Name] = s
				}
			}
		}
	}
	return out
}

// collectConsts gathers package-level string constants across a root. A name
// declared with different values in different packages is dropped rather than
// guessed at.
func collectConsts(dir string) map[string]string {
	vals := map[string]string{}
	conflict := map[string]bool{}
	filepath.WalkDir(dir, func(path string, d fs.DirEntry, err error) error {
		if err != nil {
			return nil
		}
		if d.IsDir() {
			switch d.Name() {
			case "testdata", "vendor", "node_modules", ".git":
				return filepath.SkipDir
			}
			return nil
		}
		if !strings.HasSuffix(path, ".go") || strings.HasSuffix(path, "_test.go") {
			return nil
		}
		f, err := parser.ParseFile(token.NewFileSet(), path, nil, 0)
		if err != nil {
			return nil
		}
		for name, v := range constsOf(f) {
			if prev, ok := vals[name]; ok && prev != v {
				conflict[name] = true
			}
			vals[name] = v
		}
		return nil
	})
	for name := range conflict {
		delete(vals, name)
	}
	return vals
}

func mergeConsts(a, b map[string]string) map[string]string {
	out := make(map[string]string, len(a)+len(b))
	for k, v := range a {
		out[k] = v
	}
	for k, v := range b {
		out[k] = v
	}
	return out
}

// errConstructor reports names like ErrUnknownRequest or NewInvalidPathError,
// which gno's tm2 layer uses to build typed errors from a message.
func errConstructor(name string) bool {
	if strings.HasPrefix(name, "Err") && len(name) > 3 {
		return true
	}
	return strings.HasPrefix(name, "New") && strings.HasSuffix(name, "Error")
}

// callee returns the receiver name (for pkg.Func or x.Method) and the function name.
func callee(fun ast.Expr) (recv, name string) {
	switch f := fun.(type) {
	case *ast.Ident:
		return "", f.Name
	case *ast.SelectorExpr:
		return identName(f.X), f.Sel.Name
	}
	return "", ""
}

func identName(e ast.Expr) string {
	switch x := e.(type) {
	case *ast.Ident:
		return x.Name
	case *ast.SelectorExpr:
		return x.Sel.Name
	}
	return ""
}

// stringOf returns the constant text of an expression that carries a message.
func stringOf(e ast.Expr, en *env) (string, bool) {
	switch x := e.(type) {
	case *ast.BasicLit:
		if x.Kind == token.STRING {
			if s, err := strconv.Unquote(x.Value); err == nil {
				return s, true
			}
		}
	case *ast.Ident:
		if en != nil {
			if v, ok := en.locals[x.Name]; ok {
				return v, true
			}
			if v, ok := en.consts[x.Name]; ok {
				return v, true
			}
		}
	case *ast.ParenExpr:
		return stringOf(x.X, en)
	case *ast.BinaryExpr:
		if x.Op != token.ADD {
			return "", false
		}
		l, lok := stringOf(x.X, en)
		r, rok := stringOf(x.Y, en)
		switch {
		case lok && rok:
			return l + r, true
		case lok:
			return l + "%v", true // "expected " + msg
		case rok:
			return "%v" + r, true
		}
	case *ast.CallExpr:
		_, name := callee(x.Fun)
		if wrappers[name] && len(x.Args) > 0 {
			return stringOf(x.Args[0], en)
		}
	}
	return "", false
}

// usable drops strings that can't identify an error: too short, or no letters.
func usable(s string) bool {
	s = strings.TrimSpace(s)
	if len(s) < 4 {
		return false
	}
	letters := 0
	for i := 0; i < len(s); i++ {
		if c := s[i]; c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z' {
			letters++
		}
	}
	return letters >= 3
}

// codeNames returns the go/types error code names found in a go/types root: the
// exported constants of internal/types/errors/codes.go (src/internal/types/errors, two levels above go/types).
func codeNames(dir string) map[string]bool {
	out := map[string]bool{}
	cands := []string{
		filepath.Join(dir, "..", "..", "internal", "types", "errors", "codes.go"),
	}
	for _, p := range cands {
		fset := token.NewFileSet()
		f, err := parser.ParseFile(fset, p, nil, 0)
		if err != nil {
			continue
		}
		for _, d := range f.Decls {
			g, ok := d.(*ast.GenDecl)
			if !ok || g.Tok != token.CONST {
				continue
			}
			for _, s := range g.Specs {
				if vs, ok := s.(*ast.ValueSpec); ok {
					for _, n := range vs.Names {
						if n.IsExported() {
							out[n.Name] = true
						}
					}
				}
			}
		}
	}
	return out
}

// CodeNames is the exported form of codeNames for tests and the generator.
func CodeNames(typesDir string) map[string]bool { return codeNames(typesDir) }
