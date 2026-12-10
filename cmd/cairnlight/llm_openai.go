package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"time"
)

// The bench and the hunter talk to a model through apiClient. It speaks the
// Anthropic Messages API by default and the OpenAI-style chat completions API
// with -api openai, which most other providers and local servers accept
// (Groq, OpenRouter, Together, Gemini's compatibility endpoint, Ollama,
// llama.cpp, vLLM). The loop above it only sees the Messages shapes, so this
// file translates both ways.

const (
	apiAnthropic = "anthropic"
	apiOpenAI    = "openai"
)

type oaMessage struct {
	Role       string       `json:"role"`
	Content    *string      `json:"content"`
	ToolCalls  []oaToolCall `json:"tool_calls,omitempty"`
	ToolCallID string       `json:"tool_call_id,omitempty"`
}

type oaToolCall struct {
	ID       string `json:"id"`
	Type     string `json:"type"`
	Function struct {
		Name      string `json:"name"`
		Arguments string `json:"arguments"`
	} `json:"function"`
}

type oaTool struct {
	Type     string `json:"type"`
	Function struct {
		Name        string          `json:"name"`
		Description string          `json:"description"`
		Parameters  json.RawMessage `json:"parameters"`
	} `json:"function"`
}

type oaRequest struct {
	Model     string      `json:"model"`
	MaxTokens int         `json:"max_tokens"`
	Messages  []oaMessage `json:"messages"`
	Tools     []oaTool    `json:"tools,omitempty"`
}

type oaResponse struct {
	Choices []struct {
		Message      oaMessage `json:"message"`
		FinishReason string    `json:"finish_reason"`
	} `json:"choices"`
	Usage struct {
		In  int `json:"prompt_tokens"`
		Out int `json:"completion_tokens"`
	} `json:"usage"`
	Error *struct {
		Message string `json:"message"`
	} `json:"error"`
}

func strp(s string) *string { return &s }

// toOpenAI turns a Messages-shaped request into a chat completions request.
func toOpenAI(r apiRequest) oaRequest {
	out := oaRequest{Model: r.Model, MaxTokens: r.MaxTokens}
	out.Messages = append(out.Messages, oaMessage{Role: "system", Content: strp(r.System)})
	for _, m := range r.Messages {
		switch m.Role {
		case "assistant":
			am := oaMessage{Role: "assistant"}
			var text []string
			for _, b := range m.Content {
				switch b.Type {
				case "text":
					text = append(text, b.Text)
				case "tool_use":
					var tc oaToolCall
					tc.ID, tc.Type = b.ID, "function"
					tc.Function.Name = b.Name
					tc.Function.Arguments = string(b.Input)
					if tc.Function.Arguments == "" {
						tc.Function.Arguments = "{}"
					}
					am.ToolCalls = append(am.ToolCalls, tc)
				}
			}
			if len(text) > 0 {
				am.Content = strp(strings.Join(text, "\n"))
			}
			out.Messages = append(out.Messages, am)
		default:
			var text []string
			for _, b := range m.Content {
				switch b.Type {
				case "tool_result":
					out.Messages = append(out.Messages, oaMessage{Role: "tool", ToolCallID: b.ToolUseID, Content: strp(b.Content)})
				case "text":
					text = append(text, b.Text)
				}
			}
			if len(text) > 0 {
				out.Messages = append(out.Messages, oaMessage{Role: "user", Content: strp(strings.Join(text, "\n"))})
			}
		}
	}
	for _, t := range r.Tools {
		var ot oaTool
		ot.Type = "function"
		ot.Function.Name, ot.Function.Description, ot.Function.Parameters = t.Name, t.Description, t.InputSchema
		out.Tools = append(out.Tools, ot)
	}
	return out
}

// fromOpenAI turns a chat completions reply into Messages-shaped blocks.
func fromOpenAI(r oaResponse) (apiResponse, error) {
	var out apiResponse
	out.Usage.In, out.Usage.Out = r.Usage.In, r.Usage.Out
	if len(r.Choices) == 0 {
		return out, errors.New("the reply had no choices")
	}
	c := r.Choices[0]
	if c.Message.Content != nil && *c.Message.Content != "" {
		out.Content = append(out.Content, apiBlock{Type: "text", Text: *c.Message.Content})
	}
	for _, tc := range c.Message.ToolCalls {
		in := json.RawMessage(tc.Function.Arguments)
		if !json.Valid(in) {
			in = json.RawMessage("{}")
		}
		out.Content = append(out.Content, apiBlock{Type: "tool_use", ID: tc.ID, Name: tc.Function.Name, Input: in})
	}
	out.StopReason = c.FinishReason
	return out, nil
}

func (c apiClient) messageOpenAI(ctx context.Context, r apiRequest) (apiResponse, error) {
	var zero apiResponse
	body, _ := json.Marshal(toOpenAI(r))
	req, _ := http.NewRequestWithContext(ctx, "POST", strings.TrimRight(c.base, "/")+"/chat/completions", bytes.NewReader(body))
	req.Header.Set("content-type", "application/json")
	if c.key != "" {
		req.Header.Set("authorization", "Bearer "+c.key)
	}
	resp, err := c.http.Do(req)
	if err != nil {
		return zero, err
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(io.LimitReader(resp.Body, 8<<20))
	var oa oaResponse
	if err := json.Unmarshal(raw, &oa); err != nil {
		return zero, fmt.Errorf("bad reply (%d): %.200s", resp.StatusCode, raw)
	}
	if resp.StatusCode != 200 || oa.Error != nil {
		msg := fmt.Sprintf("HTTP %d", resp.StatusCode)
		if oa.Error != nil {
			msg += ": " + oa.Error.Message
		}
		return zero, errors.New(msg)
	}
	return fromOpenAI(oa)
}

func isLocal(base string) bool {
	return strings.Contains(base, "://localhost") || strings.Contains(base, "://127.0.0.1")
}

// newAPIClient builds the client for -api, -api-base and the key in the
// environment variable named by keyEnv. A key is not needed for a local server.
func newAPIClient(style, base, keyEnv string) (apiClient, error) {
	if style != apiAnthropic && style != apiOpenAI {
		return apiClient{}, fmt.Errorf("unknown -api %q (use anthropic or openai)", style)
	}
	if style == apiOpenAI && base == "" {
		return apiClient{}, errors.New("-api openai needs -api-base, for example http://localhost:11434/v1 for a local Ollama")
	}
	if style == apiAnthropic && base == "" {
		base = "https://api.anthropic.com"
	}
	key := os.Getenv(keyEnv)
	if key == "" && !(style == apiOpenAI && isLocal(base)) {
		return apiClient{}, fmt.Errorf("%s is not set", keyEnv)
	}
	return apiClient{style: style, base: base, key: key, http: &http.Client{Timeout: 3 * time.Minute}}, nil
}
