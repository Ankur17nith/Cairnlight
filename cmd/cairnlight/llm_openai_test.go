package main

import (
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"
)

func TestToOpenAIKeepsTheConversationShape(t *testing.T) {
	in := apiRequest{
		Model: "m", MaxTokens: 100, System: "sys",
		Messages: []apiMessage{
			{Role: "user", Content: []apiBlock{{Type: "text", Text: "fix it"}}},
			{Role: "assistant", Content: []apiBlock{{Type: "text", Text: "looking"}, {Type: "tool_use", ID: "c1", Name: "cairnlight_diagnose", Input: json.RawMessage(`{"error":"x"}`)}}},
			{Role: "user", Content: []apiBlock{{Type: "tool_result", ToolUseID: "c1", Content: "card text"}}},
		},
		Tools: []apiTool{{Name: "cairnlight_diagnose", Description: "d", InputSchema: json.RawMessage(`{"type":"object"}`)}},
	}
	out := toOpenAI(in)
	roles := []string{}
	for _, m := range out.Messages {
		roles = append(roles, m.Role)
	}
	if strings.Join(roles, ",") != "system,user,assistant,tool" {
		t.Fatalf("roles %v", roles)
	}
	a := out.Messages[2]
	if len(a.ToolCalls) != 1 || a.ToolCalls[0].Function.Name != "cairnlight_diagnose" || a.ToolCalls[0].Function.Arguments != `{"error":"x"}` || *a.Content != "looking" {
		t.Fatalf("assistant %+v", a)
	}
	if out.Messages[3].ToolCallID != "c1" || *out.Messages[3].Content != "card text" {
		t.Fatalf("tool %+v", out.Messages[3])
	}
	if len(out.Tools) != 1 || out.Tools[0].Type != "function" || out.Tools[0].Function.Name != "cairnlight_diagnose" {
		t.Fatalf("tools %+v", out.Tools)
	}
}

func TestFromOpenAIReadsTextToolCallsAndUsage(t *testing.T) {
	var r oaResponse
	json.Unmarshal([]byte(`{"choices":[{"message":{"role":"assistant","content":null,"tool_calls":[{"id":"c9","type":"function","function":{"name":"cairnlight_search","arguments":"not json"}}]},"finish_reason":"tool_calls"}],"usage":{"prompt_tokens":7,"completion_tokens":3}}`), &r)
	out, err := fromOpenAI(r)
	if err != nil || out.Usage.In != 7 || out.Usage.Out != 3 || len(out.Content) != 1 || out.Content[0].Type != "tool_use" || out.Content[0].ID != "c9" {
		t.Fatalf("%+v %v", out, err)
	}
	if string(out.Content[0].Input) != "{}" {
		t.Fatalf("a malformed argument string must become an empty object, got %s", out.Content[0].Input)
	}
	if _, err := fromOpenAI(oaResponse{}); err == nil {
		t.Fatal("no choices must be an error")
	}
}

// An OpenAI-compatible fake that answers a tool call first and then the fix.
func fakeOpenAI(t *testing.T, key *string) *httptest.Server {
	return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/v1/chat/completions" {
			t.Errorf("path %s", r.URL.Path)
		}
		*key = r.Header.Get("authorization")
		var req oaRequest
		json.NewDecoder(r.Body).Decode(&req)
		first := *req.Messages[1].Content
		code := between(first, "main.gno:\n```gno\n", "\n```")
		last := req.Messages[len(req.Messages)-1]
		resp := `{"choices":[{"message":{"role":"assistant","content":"` + jsonEscape("```gno\n"+code+"\n```") + `"},"finish_reason":"stop"}],"usage":{"prompt_tokens":10,"completion_tokens":5}}`
		if len(req.Tools) > 0 && last.Role == "user" {
			errText := between(first, "`gno test` printed:\n```\n", "\n```")
			args, _ := json.Marshal(map[string]any{"error": errText})
			resp = `{"choices":[{"message":{"role":"assistant","tool_calls":[{"id":"c1","type":"function","function":{"name":"cairnlight_diagnose","arguments":` + jsonEscapeRaw(string(args)) + `}}]},"finish_reason":"tool_calls"}],"usage":{"prompt_tokens":10,"completion_tokens":5}}`
		} else if last.Role == "tool" {
			var d DiagnoseOut
			json.Unmarshal([]byte(*last.Content), &d)
			fixed := code
			if len(d.Cards) > 0 {
				fixed = d.Cards[0].Fixed
			}
			resp = `{"choices":[{"message":{"role":"assistant","content":"` + jsonEscape("```gno\n"+fixed+"\n```") + `"},"finish_reason":"stop"}],"usage":{"prompt_tokens":10,"completion_tokens":5}}`
		}
		w.Write([]byte(resp))
	}))
}

func jsonEscape(s string) string    { b, _ := json.Marshal(s); return string(b[1 : len(b)-1]) }
func jsonEscapeRaw(s string) string { b, _ := json.Marshal(s); return string(b) }

func TestAnOpenAIStyleServerRunsATaskWithTools(t *testing.T) {
	var auth string
	srv := fakeOpenAI(t, &auth)
	defer srv.Close()
	t.Setenv("LLM_API_KEY", "k-123")
	client, err := newAPIClient(apiOpenAI, srv.URL+"/v1", "LLM_API_KEY")
	if err != nil {
		t.Fatal(err)
	}
	cfg := benchCfgFor(t, srv.URL, 100000)
	cfg.api = client
	task := crossingTask(t)
	without, err := runTask(t.Context(), cfg, task, ArmWithout)
	if err != nil || without.Pass || without.ToolCalls != 0 {
		t.Fatalf("without: %+v %v", without, err)
	}
	cards, err := runTask(t.Context(), cfg, task, ArmCards)
	if err != nil || !cards.Pass || cards.ToolCalls != 1 || cards.Turns != 2 || cards.InputTokens != 20 {
		t.Fatalf("cards: %+v %v", cards, err)
	}
	if auth != "Bearer k-123" {
		t.Fatalf("authorization %q", auth)
	}
}

func TestNewAPIClientRules(t *testing.T) {
	t.Setenv("LLM_API_KEY", "")
	t.Setenv("ANTHROPIC_API_KEY", "")
	if _, err := newAPIClient("nope", "", "X"); err == nil {
		t.Fatal("unknown style accepted")
	}
	if _, err := newAPIClient(apiOpenAI, "", "LLM_API_KEY"); err == nil || !strings.Contains(err.Error(), "-api-base") {
		t.Fatalf("openai without a base: %v", err)
	}
	if _, err := newAPIClient(apiOpenAI, "https://api.example.com/v1", "LLM_API_KEY"); err == nil || !strings.Contains(err.Error(), "LLM_API_KEY is not set") {
		t.Fatalf("hosted server without a key: %v", err)
	}
	if c, err := newAPIClient(apiOpenAI, "http://localhost:11434/v1", "LLM_API_KEY"); err != nil || c.key != "" {
		t.Fatalf("a local server needs no key: %v", err)
	}
	if _, err := newAPIClient(apiAnthropic, "", "ANTHROPIC_API_KEY"); err == nil {
		t.Fatal("anthropic without a key accepted")
	}
}

func TestRetryDelayReadsTheServersHint(t *testing.T) {
	err := errors.New("HTTP 429: Rate limit reached ... Please try again in 6s. Need more tokens?")
	if !retryable(err) {
		t.Fatal("a 429 should be retried")
	}
	if d := retryDelay(err, 0); d < 6*time.Second || d > 9*time.Second {
		t.Fatalf("delay %v, want about 8s", d)
	}
	if retryable(errors.New("HTTP 401: bad key")) {
		t.Fatal("a 401 must not be retried")
	}
	if d := retryDelay(errors.New("HTTP 503"), 10); d != 60*time.Second {
		t.Fatalf("backoff should cap at 60s, got %v", d)
	}
}

func TestMain(m *testing.M) {
	maxAPIRetries = 0 // error-path tests must not sit through real backoff
	os.Exit(m.Run())
}
