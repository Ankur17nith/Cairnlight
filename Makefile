# Cairnlight dev tasks. Run `make help`.

GNO_VERSION ?= v1.8.0
TOOLS       := $(CURDIR)/.tools

.PHONY: help toolchain gnokey gno-deps gno-integration cli-integration cards-check templates coverage gno-port test gate corpus web-install web-dev web-build clean-tools

help:
	@echo "toolchain    build gno $(GNO_VERSION) into .tools/bin"
	@echo "corpus       regenerate the error corpus with the pinned gno"
	@echo "gnokey       build gnokey (needed to deploy)"
	@echo "gno-deps     fetch the realm's Gno dependencies from onyx-1"
	@echo "gno-integration run the account-level scripts on a local gno.land node"
	@echo "gno-port     regenerate the Gno copy of errfp and run its tests under the Gno VM"
	@echo "templates    re-extract error templates from gno and its Go toolchain"
	@echo "test         go test ./..."
	@echo "gate         everything a commit has to pass"
	@echo "web-install  npm ci in web/"
	@echo "web-dev      run the site locally"
	@echo "web-build    production build of the site"

# The pinned toolchain. GNOROOT points at the checkout so stdlibs resolve.
toolchain: $(TOOLS)/bin/gno

$(TOOLS)/bin/gno:
	mkdir -p $(TOOLS)/bin
	test -d $(TOOLS)/gno || GIT_LFS_SKIP_SMUDGE=1 git clone --depth 1 --branch $(GNO_VERSION) \
		https://github.com/gnolang/gno $(TOOLS)/gno
	cd $(TOOLS)/gno && go build -o $(TOOLS)/bin/gno ./gnovm/cmd/gno
	@echo "built gno $(GNO_VERSION)"

corpus: toolchain
	python3 -I scripts/corpus/build.py

# The key tool, for deploying. Needs the checkout that `make toolchain` makes.
gnokey: toolchain $(TOOLS)/bin/gnokey

$(TOOLS)/bin/gnokey:
	cd $(TOOLS)/gno && go build -o $(TOOLS)/bin/gnokey ./gno.land/cmd/gnokey

# Fetches the Gno packages the realm depends on from onyx-1 into .tools/gnohome.
gno-deps: toolchain
	bash scripts/gno-deps.sh

# Calls made by real accounts, with coins, on an in-memory node.
gno-integration: toolchain
	bash scripts/gno-integration.sh

# Runs every card under cards/ on the pinned gno: broken must reproduce, fixed must pass.
cards-check: toolchain
	go run ./cmd/cairnlight seed -dir cards -gno-bin .tools/bin/gno -gnoroot .tools/gno -gnohome .tools/gnohome

# The command line against a throwaway gnodev node: post, attest, why.
cli-integration: toolchain
	bash scripts/cli-integration.sh

# Regenerates the Gno copy of p/errfp and its parity test, then runs them.
gno-port:
	go run ./cmd/gen-gno
	cd gno/p/errfp/v0 && ../../../../scripts/gno.sh test .

# Walks the gno checkout and the Go toolchain it was built with.
templates: toolchain
	go run ./cmd/gen-templates -gno .tools/gno -goroot "$$(cd .tools/gno && go env GOROOT)"

# The narrative is written by hand; the tables are generated.
coverage:
	{ cat docs/fingerprint-coverage.intro.md; echo; \
	  go run ./cmd/errfp-report -corpus testdata/corpus -title "Tuning set"; echo; \
	  go run ./cmd/errfp-report -corpus testdata/heldout -title "Held-out set"; } > docs/fingerprint-coverage.md

test:
	go test ./...

gate:
	bash scripts/gate.sh

web-install:
	cd web && npm ci

web-dev:
	cd web && npm run dev

web-build:
	cd web && npm run build

clean-tools:
	rm -rf $(TOOLS)
