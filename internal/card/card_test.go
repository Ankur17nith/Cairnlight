package card

import (
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

func TestParseTOML(t *testing.T) {
	kv, err := parseTOML("# a card\ntitle = \"undefined: \\\"x\\\"\" # trailing\ntags = [\"a\", \"b-c\"]\nexplanation = \"\"\"\nfirst\nsecond \\n stays literal\n\"\"\"\nshort = \"\"\"one line\"\"\"\n")
	if err != nil {
		t.Fatal(err)
	}
	if kv["title"].s != `undefined: "x"` {
		t.Fatalf("title %q", kv["title"].s)
	}
	if !reflect.DeepEqual(kv["tags"].list, []string{"a", "b-c"}) {
		t.Fatalf("tags %v", kv["tags"].list)
	}
	if kv["explanation"].s != "first\nsecond \\n stays literal" {
		t.Fatalf("explanation %q", kv["explanation"].s)
	}
	if kv["short"].s != "one line" {
		t.Fatalf("short %q", kv["short"].s)
	}
}

func TestParseTOMLRejects(t *testing.T) {
	for name, src := range map[string]string{
		"number":     "n = 3\n",
		"table":      "[t]\n",
		"duplicate":  "a = \"x\"\na = \"y\"\n",
		"unclosed":   "a = \"\"\"never\n",
		"bad list":   "a = [1, 2]\n",
		"after body": "a = \"\"\"x\"\"\" y\n",
		"no equals":  "just words\n",
	} {
		if _, err := parseTOML(src); err == nil {
			t.Errorf("%s: want an error", name)
		}
	}
}

func write(t *testing.T, dir, name, body string) {
	t.Helper()
	if err := os.WriteFile(filepath.Join(dir, name), []byte(body), 0o644); err != nil {
		t.Fatal(err)
	}
}

func goodDir(t *testing.T) string {
	d := filepath.Join(t.TempDir(), "demo")
	if err := os.Mkdir(d, 0o755); err != nil {
		t.Fatal(err)
	}
	write(t, d, "card.toml", "title = \"demo\"\ngno = \"v1.8.0\"\ntags = [\"std\"]\nbroken = \"broken.gno\"\nfixed = \"fixed.gno\"\ntest = \"test.gno\"\nerror = \"err.txt\"\n")
	write(t, d, "broken.gno", "package a\n")
	write(t, d, "fixed.gno", "package b\n")
	write(t, d, "test.gno", "package a\n")
	write(t, d, "err.txt", "x.gno:1:1: boom\n")
	return d
}

func TestLoad(t *testing.T) {
	c, err := Load(goodDir(t))
	if err != nil {
		t.Fatal(err)
	}
	if c.Slug != "demo" || c.Broken != "package a\n" || c.ErrText == "" {
		t.Fatalf("%+v", c)
	}
}

func TestLoadRefusesWhatTheRealmWould(t *testing.T) {
	cases := map[string]func(d string){
		"big file":  func(d string) { write(t, d, "broken.gno", strings.Repeat("x", MaxFile+1)) },
		"same code": func(d string) { write(t, d, "fixed.gno", "package a\n") },
		"bad tag": func(d string) {
			write(t, d, "card.toml", "title = \"d\"\ngno = \"v1.8.0\"\ntags = [\"Bad Tag\"]\nbroken = \"broken.gno\"\nfixed = \"fixed.gno\"\ntest = \"test.gno\"\n")
		},
		"bad version": func(d string) {
			write(t, d, "card.toml", "title = \"d\"\ngno = \"1.8\"\nbroken = \"broken.gno\"\nfixed = \"fixed.gno\"\ntest = \"test.gno\"\n")
		},
		"path escape": func(d string) {
			write(t, d, "card.toml", "title = \"d\"\ngno = \"v1.8.0\"\nbroken = \"../x\"\nfixed = \"fixed.gno\"\ntest = \"test.gno\"\n")
		},
		"unknown key": func(d string) {
			write(t, d, "card.toml", "title = \"d\"\ngno = \"v1.8.0\"\nflavour = \"x\"\nbroken = \"broken.gno\"\nfixed = \"fixed.gno\"\ntest = \"test.gno\"\n")
		},
		"long error": func(d string) { write(t, d, "err.txt", strings.Repeat("e", MaxErrText+1)) },
	}
	for name, mutate := range cases {
		d := goodDir(t)
		mutate(d)
		if _, err := Load(d); err == nil {
			t.Errorf("%s: want an error", name)
		}
	}
}

func TestLoadAllOrdersByName(t *testing.T) {
	root := t.TempDir()
	for _, n := range []string{"b", "a"} {
		d := goodDir(t)
		if err := os.Rename(d, filepath.Join(root, n)); err != nil {
			t.Fatal(err)
		}
	}
	cs, err := LoadAll(root)
	if err != nil || len(cs) != 2 || cs[0].Slug != "a" {
		t.Fatalf("%v %v", cs, err)
	}
}

func TestMissingErrorFileIsAllowedUntilCaptured(t *testing.T) {
	d := goodDir(t)
	if err := os.Remove(filepath.Join(d, "err.txt")); err != nil {
		t.Fatal(err)
	}
	c, err := Load(d)
	if err != nil || c.ErrText != "" {
		t.Fatalf("%+v %v", c, err)
	}
}

func TestFixedInAndVersions(t *testing.T) {
	if CompareVersions("v1.7.1", "v1.8.0") != -1 || CompareVersions("v1.10.0", "v1.9.9") != 1 || CompareVersions("v1.8.0", "v1.8.0") != 0 {
		t.Fatal("version order")
	}
	d := goodDir(t)
	write(t, d, "card.toml", "title = \"d\"\ngno = \"v1.7.1\"\nfixed-in = \"v1.8.0\"\nbroken = \"broken.gno\"\nfixed = \"fixed.gno\"\ntest = \"test.gno\"\n")
	c, err := Load(d)
	if err != nil || c.FixedIn != "v1.8.0" {
		t.Fatalf("%+v %v", c, err)
	}
	write(t, d, "card.toml", "title = \"d\"\ngno = \"v1.8.0\"\nfixed-in = \"v1.7.1\"\nbroken = \"broken.gno\"\nfixed = \"fixed.gno\"\ntest = \"test.gno\"\n")
	if _, err := Load(d); err == nil {
		t.Fatal("fixed-in before gno must be refused")
	}
}
