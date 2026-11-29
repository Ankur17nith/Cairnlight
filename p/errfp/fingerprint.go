package errfp

import "strings"

// Fingerprint says which kind of error a message is.
type Fingerprint struct {
	// ID names the class of error: gno:<category>:<hash of the template>. It is
	// the same for every occurrence of the same message, whatever the file
	// names, numbers and identifiers in it.
	ID string
	// Category is where the error came from: typecheck, parse, preprocess,
	// import, package, panic, test, tool, unknown or other.
	Category string
	// Template is the message format that matched, or "" when none did.
	Template string
	// Kind says which source the template came from: gno, gotypes, ...
	Kind string
	// Code is the go/types error code name for type-checker errors, when known.
	Code string
	// Subject is what the variable parts of the message held ("std", "crossing").
	// It narrows a class to one specific mistake.
	Subject string
	// Matched is false when no template fit; the ID is then derived from the
	// normalized line itself and starts with "u".
	Matched bool
	// Line is the normalized message that was classified.
	Line string
}

// Key is the ID plus the subject, the most specific thing to look a fix up by.
func (f Fingerprint) Key() string {
	if f.Subject == "" {
		return f.ID
	}
	return f.ID + "/" + f.Subject
}

// First fingerprints the first error in raw toolchain output.
func First(text string) Fingerprint {
	return Classify(Primary(text))
}

// Analyze fingerprints every error line in raw toolchain output, in order.
func Analyze(text string) []Fingerprint {
	ls := Lines(text)
	out := make([]Fingerprint, 0, len(ls))
	for _, l := range ls {
		out = append(out, Classify(l))
	}
	return out
}

var categories = map[string]string{
	"gnoTypeCheckError":           "typecheck",
	"gnoParserError":              "parse",
	"gnoPreprocessError":          "preprocess",
	"gnoImportError":              "import",
	"gnoPackageNameMismatchError": "package",
	"gnoUnknownError":             "unknown",
}

// Classify fingerprints one already-normalized message line.
func Classify(line string) Fingerprint {
	f := Fingerprint{Line: line}
	if line == "" {
		return f
	}

	// "--- FAIL: TestX (<dur>)" is a failing test, whatever the test is called.
	if strings.HasPrefix(line, "--- FAIL: ") {
		return Fingerprint{ID: "gno:test:failed", Category: "test", Template: "--- FAIL: %s (%s)", Kind: "builtin", Matched: true, Line: line}
	}

	msg, code := splitCode(line)
	cat := "tool"
	switch {
	case code != "":
		cat = categories[code]
		if cat == "" {
			cat = "other"
		}
	case strings.HasPrefix(msg, "panic: "):
		cat = "panic"
		msg = strings.TrimPrefix(msg, "panic: ")
	}
	f.Category = cat

	c, holes, _ := best(msg)
	if c == nil && cat == "panic" && strings.HasPrefix(msg, "runtime error: ") {
		// the VM's own text is sometimes stored without the prefix
		c, holes, _ = best(strings.TrimPrefix(msg, "runtime error: "))
	}
	if c == nil && cat == "panic" {
		// Text that is in no template is the program's own panic message. That is
		// one class of error, and the message is what narrows it down.
		return Fingerprint{
			ID: "gno:panic:custom", Category: "panic", Template: "panic: %s", Kind: "builtin",
			Subject: truncate(msg), Matched: true, Line: line,
		}
	}
	if c == nil {
		f.ID = "gno:" + cat + ":u" + Hash(cat + "|" + msg)[:7]
		return f
	}
	f.Matched = true
	f.Template = c.format
	f.Kind = c.kind
	f.Code = c.code
	f.ID = "gno:" + cat + ":" + Hash(cat + "|" + c.skel)[:8]
	f.Subject = subject(holes)
	return f
}

// splitCode separates a trailing " (code=gnoXxxError)" from the message.
func splitCode(line string) (msg, code string) {
	const open = " (code="
	i := strings.LastIndex(line, open)
	if i < 0 || !strings.HasSuffix(line, ")") {
		return line, ""
	}
	return line[:i], line[i+len(open) : len(line)-1]
}

// subject joins what the holes matched, leaving out values that are only
// placeholders, and caps the length.
func subject(holes []string) string {
	var parts []string
	for _, h := range holes {
		switch h {
		case "", "<n>", "<str>", "<dur>", "<file>", "<path>", "<pkgpath>", "<hex>", "<addr>":
			continue
		}
		parts = append(parts, h)
	}
	return truncate(strings.Join(parts, " | "))
}

func truncate(s string) string {
	if len(s) > 100 {
		return s[:100]
	}
	return s
}

// TemplateSource says which gno and Go versions the templates came from.
func TemplateSource() string { return templateSource }
