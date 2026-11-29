package errfp

import "strings"

// A compiled template is its literal text with the variable parts (%s, %d, ...)
// cut out: lits[0] hole lits[1] hole ... lits[n]. A normalized message matches
// when those literals appear in order, anchored at both ends.
type compiled struct {
	format  string   // first line of the original format, for display
	skel    string   // literals joined with "%", the basis of the stable ID
	lits    []string // len(holes)+1 literal pieces, already normalized
	score   int      // total literal characters: ranks templates against each other
	letters int      // letters in the literals: decides whether it is specific enough to use
	code    string
	kind    string
}

// Templates with fewer literal letters than this would match almost anything
// ("%s: %s", "cannot %s"). "undefined: %s" has 9 and is the shortest useful one.
const minLetters = 8

var matchers = compileAll()

func compileAll() []compiled {
	out := make([]compiled, 0, len(templates)+len(supplements))
	for _, list := range [][]template{templates, supplements} {
		for _, t := range list {
			if c, ok := compileTemplate(t); ok {
				out = append(out, c)
			}
		}
	}
	return out
}

func compileTemplate(t template) (compiled, bool) {
	f := t.Format
	if i := strings.IndexByte(f, '\n'); i >= 0 {
		f = f[:i] // the first line is the message; the rest is detail ("have ... want ...")
	}
	lits := parseFormat(f)
	score, letters := 0, 0
	for i, l := range lits {
		l = normLiteral(l)
		lits[i] = l
		score += len(l)
		for j := 0; j < len(l); j++ {
			if c := l[j]; c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z' {
				letters++
			}
		}
	}
	if letters < minLetters {
		return compiled{}, false
	}
	return compiled{
		format: f, skel: strings.Join(lits, "%"), lits: lits, score: score, letters: letters,
		code: t.Code, kind: t.Kind,
	}, true
}

// parseFormat splits a printf format into the literal pieces around its verbs.
// A verb that prints a quoted value ("%s" or %q) becomes the literal <str>,
// because the normalizer collapses quoted values the same way.
func parseFormat(f string) []string {
	var lits []string
	var cur strings.Builder
	for i := 0; i < len(f); i++ {
		c := f[i]
		if c != '%' {
			cur.WriteByte(c)
			continue
		}
		if i+1 < len(f) && f[i+1] == '%' {
			cur.WriteByte('%')
			i++
			continue
		}
		j := i + 1
		for j < len(f) && !isVerb(f[j]) {
			j++
		}
		if j >= len(f) { // a lone '%' at the end
			cur.WriteByte('%')
			continue
		}
		verb := f[j]
		text := cur.String()
		switch {
		case verb == 'q':
			cur.Reset()
			cur.WriteString(text)
			cur.WriteString("<str>")
		case strings.HasSuffix(text, "\"") && j+1 < len(f) && f[j+1] == '"':
			// "%s" prints a quoted value
			cur.Reset()
			cur.WriteString(text[:len(text)-1])
			cur.WriteString("<str>")
			j++
		default:
			lits = append(lits, text)
			cur.Reset()
		}
		i = j
	}
	return append(lits, cur.String())
}

func isVerb(c byte) bool {
	return c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z'
}

// normLiteral applies the message normalizer to a literal piece, keeping the
// single spaces at its edges (the normalizer trims them).
func normLiteral(s string) string {
	core := normalizeLine(s)
	if core == "" {
		if strings.TrimSpace(s) == "" && s != "" {
			return " "
		}
		return ""
	}
	if s[0] == ' ' || s[0] == '\t' {
		core = " " + core
	}
	if last := s[len(s)-1]; last == ' ' || last == '\t' {
		core += " "
	}
	return core
}

// match reports whether line fits the template and returns the text each hole matched.
func (c *compiled) match(line string) ([]string, bool) {
	n := len(c.lits) - 1 // number of holes
	first, last := c.lits[0], c.lits[n]
	if n == 0 {
		return nil, line == first
	}
	if len(line) < len(first)+len(last) || !strings.HasPrefix(line, first) || !strings.HasSuffix(line, last) {
		return nil, false
	}
	pos, end := len(first), len(line)-len(last)
	holes := make([]string, 0, n)
	for i := 1; i < n; i++ {
		idx := strings.Index(line[pos:end], c.lits[i])
		if idx < 0 {
			return nil, false
		}
		holes = append(holes, strings.TrimSpace(line[pos:pos+idx]))
		pos += idx + len(c.lits[i])
	}
	holes = append(holes, strings.TrimSpace(line[pos:end]))
	return holes, true
}

// contains is the looser match: the literals appear in order somewhere in line.
// It is only used when nothing matches the whole line, for messages that embed
// another message.
func (c *compiled) contains(line string) bool {
	pos := 0
	for _, l := range c.lits {
		if l == "" {
			continue
		}
		idx := strings.Index(line[pos:], l)
		if idx < 0 {
			return false
		}
		pos += idx + len(l)
	}
	return true
}

// A contained match must be more specific than a whole-line one to be trusted.
const minContainsScore = 24

// best returns the most specific template that matches line, preferring
// whole-line matches. Ties go to Gno's own templates, then to the shortest
// format, then alphabetical, so the answer never depends on slice order.
func best(line string) (c *compiled, holes []string, whole bool) {
	var bestC *compiled
	var bestHoles []string
	for i := range matchers {
		m := &matchers[i]
		h, ok := m.match(line)
		if !ok {
			continue
		}
		if bestC == nil || better(m, bestC) {
			bestC, bestHoles = m, h
		}
	}
	if bestC != nil {
		return bestC, bestHoles, true
	}
	for i := range matchers {
		m := &matchers[i]
		if m.score < minContainsScore || !m.contains(line) {
			continue
		}
		if bestC == nil || better(m, bestC) {
			bestC = m
		}
	}
	return bestC, nil, false
}

func better(a, b *compiled) bool {
	if a.score != b.score {
		return a.score > b.score
	}
	if (a.kind == "gno") != (b.kind == "gno") {
		return a.kind == "gno"
	}
	if len(a.format) != len(b.format) {
		return len(a.format) < len(b.format)
	}
	return a.format < b.format
}
