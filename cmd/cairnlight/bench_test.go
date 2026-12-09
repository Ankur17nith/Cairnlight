package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

// fakeAPI stands in for the Anthropic API. Without tools it returns the code it
// was shown, unchanged. With tools it calls cairnlight_diagnose once, then
// returns the fixed_code of the first card the tool gave back.
type fakeAPI struct {
	mu          sync.Mutex
	requests    int
	toolResults []string
	keys        []string
}

func (f *fakeAPI) handler(t *testing.T) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var req apiRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			t.Errorf("bad request: %v", err)
		}
		f.mu.Lock()
		f.requests++
		f.keys = append(f.keys, r.Header.Get("x-api-key"))
		f.mu.Unlock()
		first := req.Messages[0].Content[0].Text
		reply := func(blocks []apiBlock, stop string) {
			var resp apiResponse
			resp.Content, resp.StopReason = blocks, stop
			resp.Usage.In, resp.Usage.Out = 100, 50
			json.NewEncoder(w).Encode(resp)
		}
		code := between(first, "main.gno:\n```gno\n", "\n```")
		last := req.Messages[len(req.Messages)-1]
		switch {
		case len(req.Tools) == 0:
			reply([]apiBlock{{Type: "text", Text: "```gno\n" + code + "\n```"}}, "end_turn")
		case last.Role == "user" && last.Content[0].Type == "tool_result":
			content := last.Content[0].Content
			f.mu.Lock()
			f.toolResults = append(f.toolResults, content)
			f.mu.Unlock()
			var d DiagnoseOut
			json.Unmarshal([]byte(content), &d)
			fixed := code
			if len(d.Cards) > 0 {
				fixed = d.Cards[0].Fixed
			}
			reply([]apiBlock{{Type: "text", Text: "```gno\n" + fixed + "\n```"}}, "end_turn")
		default:
			errText := between(first, "`gno test` printed:\n```\n", "\n```")
			in, _ := json.Marshal(map[string]any{"error": errText})
			reply([]apiBlock{{Type: "tool_use", ID: "tu_1", Name: "cairnlight_diagnose", Input: in}}, "tool_use")
		}
	})
}

func between(s, a, b string) string {
	i := strings.Index(s, a)
	if i < 0 {
		return ""
	}
	s = s[i+len(a):]
	if j := strings.Index(s, b); j >= 0 {
		return s[:j]
	}
	return s
}

func benchCfgFor(t *testing.T, url string, budget int) benchCfg {
	logs := t.TempDir()
	return benchCfg{
		api:      apiClient{base: url, key: "test-key", http: http.DefaultClient},
		model:    "fake-model",
		cardsDir: "../../cards", target: "v1.8.0", maxTurns: 4, maxOut: 1024, budget: &budget, logDir: logs,
		runner: Runner{Gno: fakeGno(t), Timeout: 10 * time.Second, GasCap: 1_000_000},
	}
}

func crossingTask(t *testing.T) BenchTask {
	tasks, err := genTasks("../../cards", "v1.8.0", 20)
	if err != nil {
		t.Fatal(err)
	}
	for _, k := range tasks {
		if k.Slug == "crossing" {
			return k
		}
	}
	t.Skip("the crossing card is not among the generated tasks")
	return BenchTask{}
}

func TestGenTasksIsDeterministicAndSpread(t *testing.T) {
	a, err := genTasks("../../cards", "v1.8.0", 20)
	if err != nil {
		t.Fatal(err)
	}
	b, _ := genTasks("../../cards", "v1.8.0", 20)
	ja, _ := json.Marshal(a)
	jb, _ := json.Marshal(b)
	if !bytes.Equal(ja, jb) {
		t.Fatal("two runs gave different tasks")
	}
	if len(a) != 20 {
		t.Fatalf("%d tasks", len(a))
	}
	cats, seen := map[string]int{}, map[string]bool{}
	for _, k := range a {
		cats[k.Category]++
		if seen[k.Slug] {
			t.Fatalf("%s twice", k.Slug)
		}
		seen[k.Slug] = true
		if k.Broken == "" || k.Test == "" || k.Error == "" {
			t.Fatalf("%s is incomplete", k.ID)
		}
		// Cards with no bug on the target release must not become tasks.
		if k.Slug == "shadowed-const-crash" || k.Slug == "named-result-pointer-stale" {
			t.Fatalf("%s has no bug on v1.8.0", k.Slug)
		}
	}
	if len(cats) < 4 {
		t.Fatalf("tasks cover only %v", cats)
	}
	if _, err := genTasks("../../cards", "v1.8.0", 500); err == nil {
		t.Fatal("asked for more tasks than cards and got no error")
	}
}

func TestArmsScoreByRunningTheTest(t *testing.T) {
	f := &fakeAPI{}
	srv := httptest.NewServer(f.handler(t))
	defer srv.Close()
	cfg := benchCfgFor(t, srv.URL, 1_000_000)
	task := crossingTask(t)

	without, err := runTask(t.Context(), cfg, task, ArmWithout)
	if err != nil {
		t.Fatal(err)
	}
	if without.Pass || without.ToolCalls != 0 || !strings.Contains(without.Reason, "gno test failed") {
		t.Fatalf("without: %+v", without)
	}
	cards, err := runTask(t.Context(), cfg, task, ArmCards)
	if err != nil {
		t.Fatal(err)
	}
	if !cards.Pass || cards.ToolCalls != 1 || cards.Turns != 2 || cards.InputTokens != 200 || cards.OutputTokens != 100 {
		t.Fatalf("cards: %+v", cards)
	}
	if cards.Log == "" {
		t.Fatal("no raw log written")
	}
	raw, _ := os.ReadFile(cards.Log)
	if !strings.Contains(string(raw), "tool_result") || !strings.Contains(string(raw), "cairnlight_diagnose") {
		t.Fatal("the log does not hold the tool exchange")
	}
	for _, k := range f.keys {
		if k != "test-key" {
			t.Fatalf("api key header %q", k)
		}
	}
}

func TestHeldOutArmNeverSeesItsOwnCard(t *testing.T) {
	f := &fakeAPI{}
	srv := httptest.NewServer(f.handler(t))
	defer srv.Close()
	cfg := benchCfgFor(t, srv.URL, 1_000_000)
	task := crossingTask(t)
	if _, err := runTask(t.Context(), cfg, task, ArmHeldOut); err != nil {
		t.Fatal(err)
	}
	if len(f.toolResults) != 1 {
		t.Fatalf("tool results: %d", len(f.toolResults))
	}
	if strings.Contains(f.toolResults[0], `"ref":"crossing"`) {
		t.Fatal("the task's own card was served in the held-out arm")
	}
	if !strings.Contains(f.toolResults[0], `"ref"`) {
		t.Fatal("expected sibling cards from the same class")
	}
	// And the leaky arm does serve it.
	f.toolResults = nil
	if _, err := runTask(t.Context(), cfg, task, ArmCards); err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(f.toolResults[0], `"ref":"crossing"`) {
		t.Fatal("the cards arm lost the own card")
	}
}

func TestNoCodeBlockIsAFailureNotACrash(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		json.NewEncoder(w).Encode(apiResponse{Content: []apiBlock{{Type: "text", Text: "I would try renaming it."}}, StopReason: "end_turn"})
	}))
	defer srv.Close()
	res, err := runTask(t.Context(), benchCfgFor(t, srv.URL, 1000), crossingTask(t), ArmWithout)
	if err != nil || res.Pass || !strings.Contains(res.Reason, "no code block") {
		t.Fatalf("%+v %v", res, err)
	}
}

func TestTokenBudgetStopsTheRun(t *testing.T) {
	f := &fakeAPI{}
	srv := httptest.NewServer(f.handler(t))
	defer srv.Close()
	cfg := benchCfgFor(t, srv.URL, 100) // one reply costs 150
	task := crossingTask(t)
	if _, err := runTask(t.Context(), cfg, task, ArmCards); err != nil && err != errBudget {
		t.Fatal(err)
	}
	before := f.requests
	if _, err := runTask(t.Context(), cfg, task, ArmWithout); err != errBudget {
		t.Fatalf("expected the budget to stop it, got %v", err)
	}
	if f.requests != before {
		t.Fatal("a request was sent after the budget was spent")
	}
}

func TestAPIErrorsAreReported(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(429)
		w.Write([]byte(`{"type":"error","error":{"type":"rate_limit_error","message":"slow down"}}`))
	}))
	defer srv.Close()
	_, err := runTask(t.Context(), benchCfgFor(t, srv.URL, 1000), crossingTask(t), ArmWithout)
	if err == nil || !strings.Contains(err.Error(), "429") || !strings.Contains(err.Error(), "slow down") {
		t.Fatalf("%v", err)
	}
}

func TestRunCommandSpendsNothingWithoutRun(t *testing.T) {
	hits := 0
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { hits++ }))
	defer srv.Close()
	tasks := filepath.Join(t.TempDir(), "tasks.json")
	var out, errb bytes.Buffer
	if code := run([]string{"bench", "gen", "-dir", "../../cards", "-out", tasks, "-n", "5"}, nil, &out, &errb); code != 0 {
		t.Fatalf("gen %d: %s", code, errb.String())
	}
	t.Setenv("ANTHROPIC_API_KEY", "should-not-be-used")
	out.Reset()
	code := run([]string{"bench", "run", "-tasks", tasks, "-api-base", srv.URL, "-model", "m"}, nil, &out, &errb)
	if code != 0 || hits != 0 || !strings.Contains(out.String(), "this was a plan") || !strings.Contains(out.String(), "5 tasks x 3 arms x 1 models") {
		t.Fatalf("code %d hits %d: %s", code, hits, out.String())
	}
	// -run without a key refuses.
	t.Setenv("ANTHROPIC_API_KEY", "")
	errb.Reset()
	code = run([]string{"bench", "run", "-run", "-tasks", tasks, "-api-base", srv.URL, "-model", "m"}, nil, &out, &errb)
	if code != 2 || hits != 0 || !strings.Contains(errb.String(), "ANTHROPIC_API_KEY") {
		t.Fatalf("code %d hits %d: %s", code, hits, errb.String())
	}
	// No model, unknown arm.
	for _, a := range [][]string{{"bench", "run", "-tasks", tasks}, {"bench", "run", "-tasks", tasks, "-model", "m", "-arm", "bogus"}} {
		if code := run(a, nil, &out, &errb); code != 2 {
			t.Fatalf("%v gave %d", a, code)
		}
	}
}

func TestRunThenReportEndToEnd(t *testing.T) {
	f := &fakeAPI{}
	srv := httptest.NewServer(f.handler(t))
	defer srv.Close()
	dir := t.TempDir()
	tasks := filepath.Join(dir, "tasks.json")
	var out, errb bytes.Buffer
	if code := run([]string{"bench", "gen", "-dir", "../../cards", "-out", tasks, "-n", "3"}, nil, &out, &errb); code != 0 {
		t.Fatal(errb.String())
	}
	t.Setenv("ANTHROPIC_API_KEY", "k")
	results := filepath.Join(dir, "results")
	gno := fakeGno(t)
	code := run([]string{"bench", "run", "-run", "-tasks", tasks, "-cards", "../../cards", "-out", results, "-api-base", srv.URL,
		"-model", "fake/model-1", "-gno-bin", gno}, nil, &out, &errb)
	if code != 0 {
		t.Fatalf("run %d: %s %s", code, out.String(), errb.String())
	}
	site := filepath.Join(dir, "site.json")
	out.Reset()
	if code := run([]string{"bench", "report", "-in", results, "-tasks", tasks, "-out", site}, nil, &out, &errb); code != 0 {
		t.Fatal(errb.String())
	}
	raw, _ := os.ReadFile(site)
	var rep struct {
		TaskCount int        `json:"taskCount"`
		Runs      []BenchRun `json:"runs"`
	}
	if err := json.Unmarshal(raw, &rep); err != nil {
		t.Fatal(err)
	}
	if rep.TaskCount != 3 || len(rep.Runs) != 3 {
		t.Fatalf("%s", raw)
	}
	arms := map[string]bool{}
	for _, r := range rep.Runs {
		arms[r.Arm] = true
		if r.Tasks != 3 || r.Model != "fake/model-1" || r.Results != nil || r.Date == "" {
			t.Fatalf("%+v", r)
		}
	}
	if len(arms) != 3 {
		t.Fatalf("arms %v", arms)
	}
	// Raw logs were written next to the results.
	var logs int
	filepath.Walk(results, func(p string, i os.FileInfo, err error) error {
		if err == nil && !i.IsDir() && strings.Contains(p, "logs") {
			logs++
		}
		return nil
	})
	if logs != 9 {
		t.Fatalf("%d raw logs, want 9", logs)
	}
}
