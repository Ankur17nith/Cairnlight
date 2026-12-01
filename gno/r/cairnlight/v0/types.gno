package cairnlight

// Card statuses. Day 4 only creates drafts; the proof protocol that moves a
// card to proven, stale or disputed comes with attestations.
const (
	StatusDraft    = "draft"
	StatusProven   = "proven"
	StatusStale    = "stale"
	StatusDisputed = "disputed"
)

// Limits. Everything a caller sends is capped, because storage on this chain is
// paid for by the byte and a realm that accepts anything accepts abuse.
const (
	maxTitle            = 120
	maxExplanation      = 2000
	maxBody             = 2000
	maxFile             = 4096 // each of broken, fixed and test
	maxErrText          = 512  // raw error text accepted by Ask; normalizing it costs gas per byte
	maxTags             = 8
	maxTagLen           = 32
	maxFingerprints     = 8
	maxFingerprintLen   = 160
	maxVersionLen       = 16
	maxLinksPerQuestion = 20
	maxListLimit        = 100
)

// Card is one error-to-fix card: the broken code, the fixed code and a test that
// passes only on the fixed code.
type Card struct {
	ID           uint64
	Author       address
	Title        string
	Explanation  string
	Broken       string
	Fixed        string
	Test         string
	Fingerprints []string // errfp keys this card answers, e.g. gno:typecheck:1ba61c8e/crossing
	Tags         []string
	GnoVersion   string // the Gno release the card was written against, e.g. v1.8.0
	ContentHash  string // sha256 over Broken, Fixed and Test, so what was posted can be checked later
	Status       string
	Height       int64 // block height when it was posted
}

// Question is an error somebody wants a fix for.
type Question struct {
	ID          uint64
	Author      address
	Title       string
	Body        string
	Normalized  string // the first error line, normalized by errfp on-chain
	NormHash    string // errfp.Hash of Normalized: the same mistake gives the same hash anywhere
	Fingerprint string // errfp class key supplied by the caller, or ""
	Tags        []string
	CardIDs     []uint64 // cards linked as answers
	Height      int64
}
