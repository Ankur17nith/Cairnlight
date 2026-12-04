package main

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// client reads from a Gno node over its JSON-RPC endpoint. It only ever reads;
// writes go through gnokey so this program never holds a key.
type client struct {
	remote string // host:port or a full URL
	pkg    string // realm path, e.g. gno.land/r/ns/cairnlight/v0
	http   *http.Client
}

func newClient(remote, pkg string) *client {
	return &client{remote: remote, pkg: pkg, http: &http.Client{Timeout: 20 * time.Second}}
}

func (c *client) url() string {
	if strings.HasPrefix(c.remote, "http://") || strings.HasPrefix(c.remote, "https://") {
		return c.remote
	}
	return "http://" + c.remote
}

type rpcReply struct {
	Error  *struct{ Message, Data string } `json:"error"`
	Result struct {
		Response struct {
			Base struct {
				Error json.RawMessage `json:"Error"`
				Data  []byte          `json:"Data"`
				Log   string          `json:"Log"`
			} `json:"ResponseBase"`
		} `json:"response"`
	} `json:"result"`
}

// query runs an abci_query and returns the raw response data.
func (c *client) query(path, data string) ([]byte, error) {
	body, _ := json.Marshal(map[string]any{
		"jsonrpc": "2.0", "id": 1, "method": "abci_query",
		"params": map[string]any{"path": path, "data": base64.StdEncoding.EncodeToString([]byte(data)), "height": "0", "prove": false},
	})
	resp, err := c.http.Post(c.url(), "application/json", bytes.NewReader(body))
	if err != nil {
		return nil, fmt.Errorf("cannot reach %s: %w", c.remote, err)
	}
	defer resp.Body.Close()
	raw, err := io.ReadAll(io.LimitReader(resp.Body, 4<<20))
	if err != nil {
		return nil, err
	}
	var r rpcReply
	if err := json.Unmarshal(raw, &r); err != nil {
		return nil, fmt.Errorf("unexpected reply from %s: %.80s", c.remote, raw)
	}
	if r.Error != nil {
		return nil, fmt.Errorf("node error: %s %s", r.Error.Message, r.Error.Data)
	}
	if len(r.Result.Response.Base.Error) > 0 && string(r.Result.Response.Base.Error) != "null" {
		return nil, fmt.Errorf("query failed: %s", firstLine(r.Result.Response.Base.Log))
	}
	return r.Result.Response.Base.Data, nil
}

func firstLine(s string) string {
	if i := strings.IndexByte(s, '\n'); i >= 0 {
		return s[:i]
	}
	return s
}

var stringResult = regexp.MustCompile(`(?s)^\((".*") string\)\s*$`)

// evalString evaluates an expression in the realm that returns one string.
func (c *client) evalString(expr string) (string, error) {
	data, err := c.query("vm/qeval", c.pkg+"."+expr)
	if err != nil {
		return "", err
	}
	m := stringResult.FindSubmatch(data)
	if m == nil {
		return "", fmt.Errorf("unexpected value from realm: %.80s", data)
	}
	s, err := strconv.Unquote(string(m[1]))
	if err != nil {
		return "", fmt.Errorf("cannot read realm string: %w", err)
	}
	return s, nil
}

// quote writes s as a Gno string literal.
func quote(s string) string { return strconv.Quote(s) }

// Card is the JSON the realm's CardJSON returns.
type Card struct {
	ID             uint64   `json:"id"`
	Author         string   `json:"author"`
	Title          string   `json:"title"`
	Explanation    string   `json:"explanation"`
	Broken         string   `json:"broken"`
	Fixed          string   `json:"fixed"`
	Test           string   `json:"test"`
	Fingerprints   []string `json:"fingerprints"`
	Tags           []string `json:"tags"`
	GnoVersion     string   `json:"gnoVersion"`
	ContentHash    string   `json:"contentHash"`
	Status         string   `json:"status"`
	VerdictVersion string   `json:"verdictVersion"`
	ErrNorm        string   `json:"errNorm"`
	Up             int      `json:"up"`
	Down           int      `json:"down"`
}

func (c *client) card(id uint64) (Card, error) {
	s, err := c.evalString(fmt.Sprintf("CardJSON(%d)", id))
	if err != nil {
		return Card{}, err
	}
	if s == "" {
		return Card{}, errors.New("no such card")
	}
	var card Card
	if err := json.Unmarshal([]byte(s), &card); err != nil {
		return Card{}, fmt.Errorf("bad card data: %w", err)
	}
	return card, nil
}

func (c *client) ids(expr string) ([]uint64, error) {
	s, err := c.evalString(expr)
	if err != nil {
		return nil, err
	}
	var ids []uint64
	if err := json.Unmarshal([]byte(s), &ids); err != nil {
		return nil, fmt.Errorf("bad id list: %w", err)
	}
	return ids, nil
}

// byKey lists card ids filed under an errfp key or class.
func (c *client) byKey(key string) ([]uint64, error) { return c.ids("KeyJSON(" + quote(key) + ")") }

// byError lists card ids whose attached error matches the pasted text exactly
// once normalized.
func (c *client) byError(text string) ([]uint64, error) {
	s, err := c.evalString("LookupJSON(" + quote(text) + ")")
	if err != nil {
		return nil, err
	}
	var r struct {
		IDs []uint64 `json:"ids"`
	}
	if err := json.Unmarshal([]byte(s), &r); err != nil {
		return nil, fmt.Errorf("bad lookup data: %w", err)
	}
	return r.IDs, nil
}
