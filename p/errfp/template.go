package errfp

// template is one error format string extracted from gno or Go source.
// See cmd/gen-templates; the data is in templates_gen.go.
type template struct {
	Format string // e.g. "undefined: %s"
	Code   string // go/types error code name, when there is one
	Kind   string // gno, gotypes, goparser, goscanner
}
