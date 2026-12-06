// Package card reads card.toml files, the on-disk form of a Cairnlight card.
//
// The format is a small subset of TOML, enough for a card and nothing more:
// comments, `key = "string"`, `key = """multi-line literal"""` and
// `key = ["a", "b"]`. Strings with escapes use Go's rules (\n, \t, \", \\).
// Multi-line strings are literal: no escapes, and a newline right after the
// opening quotes is dropped. Tables, numbers and dates are not supported, and a
// file that uses them is rejected rather than half-read.
package card

import (
	"fmt"
	"strconv"
	"strings"
)

// value is a string or a list of strings.
type value struct {
	s    string
	list []string
	isL  bool
}

func parseTOML(src string) (map[string]value, error) {
	out := map[string]value{}
	lines := strings.Split(strings.ReplaceAll(src, "\r\n", "\n"), "\n")
	for i := 0; i < len(lines); i++ {
		line := strings.TrimSpace(lines[i])
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		eq := strings.IndexByte(line, '=')
		if eq <= 0 {
			return nil, fmt.Errorf("line %d: expected key = value", i+1)
		}
		key := strings.TrimSpace(line[:eq])
		if !validKey(key) {
			return nil, fmt.Errorf("line %d: bad key %q", i+1, key)
		}
		if _, dup := out[key]; dup {
			return nil, fmt.Errorf("line %d: %s is set twice", i+1, key)
		}
		rest := strings.TrimSpace(line[eq+1:])
		switch {
		case strings.HasPrefix(rest, `"""`):
			body := rest[3:]
			var parts []string
			if end := strings.Index(body, `"""`); end >= 0 {
				if strings.TrimSpace(body[end+3:]) != "" {
					return nil, fmt.Errorf("line %d: text after the closing quotes", i+1)
				}
				out[key] = value{s: body[:end]}
				continue
			}
			if body != "" {
				parts = append(parts, body)
			}
			closed := false
			for i++; i < len(lines); i++ {
				l := lines[i]
				if end := strings.Index(l, `"""`); end >= 0 {
					if strings.TrimSpace(l[end+3:]) != "" {
						return nil, fmt.Errorf("line %d: text after the closing quotes", i+1)
					}
					parts = append(parts, l[:end])
					closed = true
					break
				}
				parts = append(parts, l)
			}
			if !closed {
				return nil, fmt.Errorf("%s: multi-line string is never closed", key)
			}
			out[key] = value{s: strings.TrimSuffix(strings.Join(parts, "\n"), "\n")}
		case strings.HasPrefix(rest, `"`):
			s, err := strconv.Unquote(stripComment(rest))
			if err != nil {
				return nil, fmt.Errorf("line %d: bad string: %v", i+1, err)
			}
			out[key] = value{s: s}
		case strings.HasPrefix(rest, "["):
			l, err := parseList(stripComment(rest))
			if err != nil {
				return nil, fmt.Errorf("line %d: %v", i+1, err)
			}
			out[key] = value{list: l, isL: true}
		default:
			return nil, fmt.Errorf("line %d: %s: only strings and lists of strings are supported", i+1, key)
		}
	}
	return out, nil
}

func validKey(k string) bool {
	for _, c := range k {
		if !(c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z' || c >= '0' && c <= '9' || c == '_' || c == '-') {
			return false
		}
	}
	return k != ""
}

// stripComment removes a trailing # comment that is outside the quotes.
func stripComment(s string) string {
	in := false
	for i := 0; i < len(s); i++ {
		switch {
		case s[i] == '\\' && in:
			i++
		case s[i] == '"':
			in = !in
		case s[i] == '#' && !in:
			return strings.TrimSpace(s[:i])
		}
	}
	return s
}

func parseList(s string) ([]string, error) {
	if !strings.HasSuffix(s, "]") {
		return nil, fmt.Errorf("a list must open and close on one line")
	}
	inner := strings.TrimSpace(s[1 : len(s)-1])
	var out []string
	for inner != "" {
		if inner[0] != '"' {
			return nil, fmt.Errorf("list items must be quoted strings")
		}
		end := -1
		for i := 1; i < len(inner); i++ {
			if inner[i] == '\\' {
				i++
			} else if inner[i] == '"' {
				end = i
				break
			}
		}
		if end < 0 {
			return nil, fmt.Errorf("unterminated string in list")
		}
		item, err := strconv.Unquote(inner[:end+1])
		if err != nil {
			return nil, err
		}
		out = append(out, item)
		inner = strings.TrimSpace(inner[end+1:])
		if strings.HasPrefix(inner, ",") {
			inner = strings.TrimSpace(inner[1:])
		} else if inner != "" {
			return nil, fmt.Errorf("expected a comma between list items")
		}
	}
	return out, nil
}
