#!/usr/bin/env python3
"""Build the error corpus.

Each case is a tiny deliberately-broken realm. The pinned gno (make toolchain)
runs on it and the real output is stored under testdata/corpus/. Nothing here is
invented: if a case doesn't fail the way it should, it is reported and skipped.

    make corpus
"""
import json
import os
import shutil
import subprocess
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
GNOROOT = os.path.join(ROOT, ".tools", "gno")
GNO = os.path.join(ROOT, ".tools", "bin", "gno")
WORK = "/tmp/cairnlight-corpus"
OUT = os.path.join(ROOT, "testdata", "corpus")

GOOD = '''package {p}

var total int

func Tip(cur realm) {{
	total++
}}

func Render(_ string) string {{ return "tips" }}
'''

GOOD_TEST = '''package {p}

import "testing"

func TestTip(cur realm, t *testing.T) {{
	Tip(cross(cur))
	if total != 1 {{
		t.Fatal("want 1")
	}}
}}
'''


def case(name, cmd, body=None, test=None, extra=None, gnomod=None):
    return dict(name=name, cmd=cmd, body=body, test=test, extra=extra or {}, gnomod=gnomod)


CASES = [
    # --- stale API from older Gno -----------------------------------------
    case("std-import", "test", body='package {p}\n\nimport "std"\n\nfunc Who() string { return std.PrevRealm().Addr().String() }\n\nfunc Render(_ string) string { return "x" }\n', test=GOOD_TEST.replace("Tip(cross(cur))", "_ = Who()").replace("total != 1", "false")),
    case("std-origcaller", "lint", body='package {p}\n\nimport "std"\n\nvar owner std.Address\n\nfunc init() { owner = std.GetOrigCaller() }\n'),
    case("old-crossing-call", "lint", body='package {p}\n\nvar total int\n\nfunc Tip() {{\n\tcrossing()\n\ttotal++\n}}\n'),
    case("old-cross-in-test", "test", body=GOOD, test='package {p}\n\nimport "testing"\n\nfunc TestTip(t *testing.T) {{\n\tcross(Tip)()\n}}\n'),
    case("runtime-origincaller-missing", "lint", body='package {p}\n\nimport "chain/runtime"\n\nfunc Who() string {{ return runtime.OriginCaller().String() }}\n'),
    case("runtime-previousrealm-missing", "lint", body='package {p}\n\nimport "chain/runtime"\n\nfunc Who() string {{ return runtime.PreviousRealm().Address().String() }}\n'),
    case("banker-missing-realm-arg", "lint", body='package {p}\n\nimport "chain/banker"\n\nfunc Send() {{\n\tb := banker.NewBanker(banker.BankerTypeRealmSend)\n\t_ = b\n}}\n'),
    # --- crossing rules ---------------------------------------------------
    case("bad-cur-name", "lint", body='package {p}\n\nvar total int\n\nfunc Tip(c realm) {{\n\ttotal++\n}}\n'),
    case("call-crossing-without-cross", "test", body=GOOD, test='package {p}\n\nimport "testing"\n\nfunc TestTip(cur realm, t *testing.T) {{\n\tTip(cur)\n}}\n'),
    case("cross-undefined-cur", "test", body=GOOD, test='package {p}\n\nimport "testing"\n\nfunc TestTip(t *testing.T) {{\n\tTip(cross(cur))\n}}\n'),
    case("bad-cur-name-in-helper", "test", body=GOOD, test='package {p}\n\nimport "testing"\n\nfunc get(r realm) realm {{ return r }}\n\nfunc TestTip(cur realm, t *testing.T) {{\n\tTip(cross(get(cur)))\n}}\n'),
    case("cross-noncrossing-func", "test", body='package {p}\n\nfunc Add(a, b int) int {{ return a + b }}\n', test='package {p}\n\nimport "testing"\n\nfunc TestAdd(cur realm, t *testing.T) {{\n\t_ = Add(cross(cur), 1, 2)\n}}\n'),
    case("assert-origin-call", "test", body='package {p}\n\nimport "chain/runtime"\n\nfunc Guard(cur realm) {{\n\truntime.AssertOriginCall()\n}}\n', test='package {p}\n\nimport "testing"\n\nfunc TestGuard(cur realm, t *testing.T) {{\n\tGuard(cross(cur))\n}}\n'),
    # --- module and package setup -----------------------------------------
    case("package-name-mismatch", "lint", body='package other\n\nvar total int\n'),
    case("missing-gnomod", "lint", body=GOOD, gnomod=False),
    case("bad-gno-version", "lint", body=GOOD, gnomod='module = "gno.land/r/demo/{p}"\ngno = "9.9"\n'),
    case("unknown-import", "lint", body='package {p}\n\nimport "gno.land/p/demo/nonexistent/v0"\n\nvar _ = nonexistent.X\n'),
    case("import-cycle-self", "lint", body='package {p}\n\nimport "gno.land/r/demo/{p}"\n\nvar _ = {p}.X\n'),
    # --- unsupported Go features ------------------------------------------
    case("import-os", "lint", body='package {p}\n\nimport "os"\n\nfunc Home() string {{ return os.Getenv("HOME") }}\n'),
    case("import-net-http", "lint", body='package {p}\n\nimport "net/http"\n\nvar _ = http.StatusOK\n'),
    case("import-reflect", "lint", body='package {p}\n\nimport "reflect"\n\nvar _ = reflect.TypeOf(1)\n'),
    case("goroutine", "lint", body='package {p}\n\nfunc work() {{}}\n\nfunc Start() {{\n\tgo work()\n}}\n'),
    case("select-statement", "lint", body='package {p}\n\nfunc Wait(c chan int) int {{\n\tselect {{\n\tcase v := <-c:\n\t\treturn v\n\t}}\n}}\n'),
    case("time-sleep", "test", body='package {p}\n\nimport "time"\n\nfunc Nap() {{ time.Sleep(time.Second) }}\n', test='package {p}\n\nimport "testing"\n\nfunc TestNap(t *testing.T) {{\n\tNap()\n}}\n'),
    # --- ordinary compile errors ------------------------------------------
    case("undefined-identifier", "lint", body='package {p}\n\nfunc F() int {{ return missing }}\n'),
    case("unused-variable", "lint", body='package {p}\n\nfunc F() {{\n\tx := 1\n}}\n'),
    case("unused-import", "lint", body='package {p}\n\nimport "strings"\n\nfunc F() {{}}\n'),
    case("type-mismatch", "lint", body='package {p}\n\nvar s string = 1\n'),
    case("missing-return", "lint", body='package {p}\n\nfunc F() int {{}}\n'),
    case("too-many-arguments", "lint", body='package {p}\n\nfunc f(a int) {{}}\n\nfunc G() {{ f(1, 2) }}\n'),
    case("assign-to-constant", "lint", body='package {p}\n\nconst c = 1\n\nfunc F() {{ c = 2 }}\n'),
    case("duplicate-declaration", "lint", body='package {p}\n\nfunc F() {{}}\nfunc F() {{}}\n'),
    case("syntax-missing-brace", "lint", body='package {p}\n\nfunc F() {{\n'),
    case("syntax-unterminated-string", "lint", body='package {p}\n\nvar s = "abc\n'),
    case("unexported-field-access", "lint", body='package {p}\n\nimport "gno.land/p/nt/avl/v0"\n\nfunc F() {{\n\tvar t avl.Tree\n\t_ = t.node\n}}\n'),
    case("avl-wrong-key-type", "lint", body='package {p}\n\nimport "gno.land/p/nt/avl/v0"\n\nfunc F() {{\n\tvar t avl.Tree\n\tt.Get(1)\n}}\n'),
    # --- runtime failures in tests ----------------------------------------
    case("test-assertion-fails", "test", body=GOOD, test='package {p}\n\nimport "testing"\n\nfunc TestTip(cur realm, t *testing.T) {{\n\tTip(cross(cur))\n\tif total != 2 {{\n\t\tt.Fatal("want 2")\n\t}}\n}}\n'),
    case("panic-custom", "test", body='package {p}\n\nfunc Boom() {{ panic("boom") }}\n', test='package {p}\n\nimport "testing"\n\nfunc TestBoom(t *testing.T) {{\n\tBoom()\n}}\n'),
    case("nil-map-write", "test", body='package {p}\n\nfunc F() {{\n\tvar m map[string]int\n\tm["a"] = 1\n}}\n', test='package {p}\n\nimport "testing"\n\nfunc TestF(t *testing.T) {{\n\tF()\n}}\n'),
    case("index-out-of-range", "test", body='package {p}\n\nfunc F() int {{\n\ts := []int{{1}}\n\treturn s[5]\n}}\n', test='package {p}\n\nimport "testing"\n\nfunc TestF(t *testing.T) {{\n\t_ = F()\n}}\n'),
    case("nil-pointer", "test", body='package {p}\n\ntype T struct{{ n int }}\n\nfunc F() int {{\n\tvar t *T\n\treturn t.n\n}}\n', test='package {p}\n\nimport "testing"\n\nfunc TestF(t *testing.T) {{\n\t_ = F()\n}}\n'),
    case("divide-by-zero", "test", body='package {p}\n\nfunc F(a, b int) int {{ return a / b }}\n', test='package {p}\n\nimport "testing"\n\nfunc TestF(t *testing.T) {{\n\t_ = F(1, 0)\n}}\n'),
    case("emit-odd-attrs", "test", body='package {p}\n\nimport "chain"\n\nfunc F() {{ chain.Emit("x", "only-key") }}\n', test='package {p}\n\nimport "testing"\n\nfunc TestF(t *testing.T) {{\n\tF()\n}}\n'),
]


def build_case(c, idx):
    p = f"c{idx:02d}"
    d = os.path.join(WORK, f"{idx:02d}-{c['name']}")
    shutil.rmtree(d, ignore_errors=True)
    os.makedirs(d)
    gm = c["gnomod"]
    if gm is None:
        gm = 'module = "gno.land/r/demo/{p}"\ngno = "0.9"\n'
    if gm is not False:
        open(os.path.join(d, "gnomod.toml"), "w").write(gm.format(p=p))
    # the generic package-name case needs a literal name; format other bodies
    body = (c["body"] or GOOD).replace("{{", "{").replace("}}", "}")
    body = body.replace("{p}", p)
    open(os.path.join(d, f"{p}.gno"), "w").write(body)
    if c["test"]:
        t = c["test"].replace("{{", "{").replace("}}", "}").replace("{p}", p)
        open(os.path.join(d, f"{p}_test.gno"), "w").write(t)
    return d


def run(c, d):
    env = dict(os.environ, GNOROOT=GNOROOT)
    try:
        r = subprocess.run([GNO, c["cmd"], "."], cwd=d, env=env, capture_output=True, text=True, timeout=90)
        out = (r.stdout or "") + (r.stderr or "")
        return r.returncode, out
    except subprocess.TimeoutExpired as e:
        return None, "TIMEOUT"


def main():
    if not os.path.exists(GNO):
        sys.exit("run `make toolchain` first")
    shutil.rmtree(OUT, ignore_errors=True)
    os.makedirs(OUT)
    index, skipped = [], []
    for i, c in enumerate(CASES, 1):
        d = build_case(c, i)
        code, out = run(c, d)
        if code is None:
            skipped.append((c["name"], "timeout"))
            continue
        if code == 0:
            skipped.append((c["name"], "did not fail"))
            continue
        if code < 0 or not out.strip():
            # killed by a signal (e.g. out of memory) or silent: not a real gno error
            skipped.append((c["name"], f"no usable output (exit {code})"))
            continue
        out = out.replace(GNOROOT, "$GNOROOT").replace(WORK, "$WORK")
        fname = f"{i:02d}-{c['name']}.txt"
        open(os.path.join(OUT, fname), "w").write(out)
        index.append(dict(id=f"{i:02d}-{c['name']}", file=fname, cmd=f"gno {c['cmd']} .", exit=code))
    json.dump(dict(gno="v1.8.0", cases=index), open(os.path.join(OUT, "index.json"), "w"), indent=1)
    print(f"stored {len(index)} cases in {OUT}")
    for n, why in skipped:
        print(f"  skipped {n}: {why}")


if __name__ == "__main__":
    main()
