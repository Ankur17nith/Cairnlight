package cairnlight

import (
	"strings"
	"testing"
)

func TestJstrEscapes(t *testing.T) {
	got := jstr("a\"b\\c\nd\te\x01")
	want := `"a\"b\\c\nd\te\u0001"`
	if got != want {
		t.Fatalf("got %s want %s", got, want)
	}
}

func TestCardJSONShape(t *testing.T) {
	if CardJSON(999999) != "" {
		t.Fatal("missing card should give an empty string")
	}
	id := postCard(address("g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5"), "api shape", "", "package a\n", "package b\n", "package c\n", "gno:tool:api0test/x", "api", "v1.8.0")
	j := CardJSON(id)
	for _, frag := range []string{`"title":"api shape"`, `"broken":"package a\n"`, `"status":"draft"`, `"fingerprints":["gno:tool:api0test/x"]`, `"up":0`} {
		if !strings.Contains(j, frag) {
			t.Fatalf("missing %s in %s", frag, j)
		}
	}
}

func TestLookupJSON(t *testing.T) {
	id := postCard(address("g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5"), "api lookup", "", "package a\n", "package b\n", "package c\n", "gno:tool:api0look/x", "api", "v1.8.0")
	attachError(address("g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5"), id, "main.gno:3:2: undefined: apiLookupMarker")
	j := LookupJSON("other.gno:9:9: undefined: apiLookupMarker")
	if !strings.Contains(j, `"ids":[`+itoa(int(id))+`]`) {
		t.Fatalf("lookup did not find card: %s", j)
	}
	if LookupJSON("   ") != `{"norm":"","hash":"","ids":[]}` {
		t.Fatalf("empty paste: %s", LookupJSON("   "))
	}
	if KeyJSON("gno:tool:api0look/x") != "["+itoa(int(id))+"]" {
		t.Fatal("KeyJSON")
	}
}
