package card

import (
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
)

// Limits copied from the realm, so a card the realm would refuse is refused here first.
const (
	MaxTitle       = 120
	MaxExplanation = 2000
	MaxFile        = 4096
	MaxErrText     = 512
	MaxTags        = 8
	MaxTagLen      = 32
)

var (
	versionRe = regexp.MustCompile(`^v\d+\.\d+\.\d+$`)
	tagRe     = regexp.MustCompile(`^[a-z0-9][a-z0-9-]*$`)
	known     = map[string]bool{"title": true, "gno": true, "tags": true, "explanation": true, "broken": true, "fixed": true, "test": true, "error": true, "fixed-in": true}
)

// Card is one card read from a directory.
type Card struct {
	Dir         string // directory it was read from
	Slug        string // directory name
	Title       string
	Gno         string // the Gno release it was written and checked on
	FixedIn     string // optional: the release where the error stopped happening, so the card is for older releases
	Tags        []string
	Explanation string
	Broken      string
	Fixed       string
	Test        string
	ErrText     string // raw error the broken code prints, from the file named by `error`
	ErrFile     string // path of that file
}

// Load reads <dir>/card.toml and the files it names. It checks sizes, tags and
// the version, but runs nothing.
func Load(dir string) (Card, error) {
	c := Card{Dir: dir, Slug: filepath.Base(dir)}
	src, err := os.ReadFile(filepath.Join(dir, "card.toml"))
	if err != nil {
		return c, err
	}
	kv, err := parseTOML(string(src))
	if err != nil {
		return c, fmt.Errorf("%s: %v", c.Slug, err)
	}
	for k := range kv {
		if !known[k] {
			return c, fmt.Errorf("%s: unknown key %q", c.Slug, k)
		}
	}
	str := func(k string, required bool) (string, error) {
		v, ok := kv[k]
		if !ok {
			if required {
				return "", fmt.Errorf("%s: %s is required", c.Slug, k)
			}
			return "", nil
		}
		if v.isL {
			return "", fmt.Errorf("%s: %s must be a string", c.Slug, k)
		}
		return v.s, nil
	}
	if c.Title, err = str("title", true); err != nil {
		return c, err
	}
	if c.Gno, err = str("gno", true); err != nil {
		return c, err
	}
	if c.FixedIn, err = str("fixed-in", false); err != nil {
		return c, err
	}
	if c.Explanation, err = str("explanation", false); err != nil {
		return c, err
	}
	if v, ok := kv["tags"]; ok {
		if !v.isL {
			return c, fmt.Errorf("%s: tags must be a list", c.Slug)
		}
		c.Tags = v.list
	}
	read := func(key string, required bool) (text, path string, err error) {
		name, err := str(key, required)
		if err != nil || name == "" {
			return "", "", err
		}
		if strings.ContainsAny(name, "/\\") || strings.HasPrefix(name, ".") {
			return "", "", fmt.Errorf("%s: %s must be a plain file name in the card's directory", c.Slug, key)
		}
		path = filepath.Join(dir, name)
		b, err := os.ReadFile(path)
		return string(b), path, err
	}
	if c.Broken, _, err = read("broken", true); err != nil {
		return c, err
	}
	if c.Fixed, _, err = read("fixed", true); err != nil {
		return c, err
	}
	if c.Test, _, err = read("test", true); err != nil {
		return c, err
	}
	// The error file may not exist yet: `cairnlight seed -capture` writes it.
	if c.ErrText, c.ErrFile, err = read("error", false); err != nil && !os.IsNotExist(err) {
		return c, err
	}
	return c, c.Validate()
}

// Validate applies the realm's limits.
func (c Card) Validate() error {
	bad := func(f string, a ...any) error { return fmt.Errorf("%s: "+f, append([]any{c.Slug}, a...)...) }
	switch {
	case c.Title == "" || len(c.Title) > MaxTitle:
		return bad("title must be 1 to %d bytes", MaxTitle)
	case len(c.Explanation) > MaxExplanation:
		return bad("explanation is %d bytes; the limit is %d", len(c.Explanation), MaxExplanation)
	case !versionRe.MatchString(c.Gno):
		return bad("gno %q is not a version like v1.8.0", c.Gno)
	case c.FixedIn != "" && !versionRe.MatchString(c.FixedIn):
		return bad("fixed-in %q is not a version like v1.8.0", c.FixedIn)
	case c.FixedIn != "" && CompareVersions(c.FixedIn, c.Gno) <= 0:
		return bad("fixed-in %s must be later than gno %s", c.FixedIn, c.Gno)
	case c.Broken == c.Fixed:
		return bad("broken and fixed are identical")
	case len(c.Tags) > MaxTags:
		return bad("at most %d tags", MaxTags)
	case len(c.ErrText) > MaxErrText:
		return bad("the error file is %d bytes; the limit is %d", len(c.ErrText), MaxErrText)
	}
	for name, body := range map[string]string{"broken": c.Broken, "fixed": c.Fixed, "test": c.Test} {
		if body == "" || len(body) > MaxFile {
			return bad("%s must be 1 to %d bytes", name, MaxFile)
		}
	}
	for _, t := range c.Tags {
		if len(t) > MaxTagLen || !tagRe.MatchString(t) {
			return bad("tag %q must be lower-case letters, digits and '-'", t)
		}
	}
	return nil
}

// LoadAll reads every subdirectory of root that holds a card.toml, in name order.
func LoadAll(root string) ([]Card, error) {
	entries, err := os.ReadDir(root)
	if err != nil {
		return nil, err
	}
	var names []string
	for _, e := range entries {
		if e.IsDir() {
			if _, err := os.Stat(filepath.Join(root, e.Name(), "card.toml")); err == nil {
				names = append(names, e.Name())
			}
		}
	}
	sort.Strings(names)
	var out []Card
	for _, n := range names {
		c, err := Load(filepath.Join(root, n))
		if err != nil {
			return nil, err
		}
		out = append(out, c)
	}
	return out, nil
}

// CompareVersions orders two release tags like v1.7.1 and v1.8.0. It returns
// -1, 0 or 1; a tag that does not parse sorts before one that does.
func CompareVersions(a, b string) int {
	pa, pb := parseVersion(a), parseVersion(b)
	for i := range pa {
		if pa[i] != pb[i] {
			if pa[i] < pb[i] {
				return -1
			}
			return 1
		}
	}
	return 0
}

func parseVersion(v string) [3]int {
	var out [3]int
	parts := strings.SplitN(strings.TrimPrefix(v, "v"), ".", 3)
	for i := 0; i < len(parts) && i < 3; i++ {
		n := 0
		for _, c := range parts[i] {
			if c < '0' || c > '9' {
				break
			}
			n = n*10 + int(c-'0')
		}
		out[i] = n
	}
	return out
}
