.DEFAULT_GOAL := help
RUNTIME_DIR := apps/runtime
RUNTIME_DATA_DIR := $(CURDIR)/.runtime
RUNTIME_BIN := $(RUNTIME_DATA_DIR)/bin/pai-runtime
PAICTL_BIN := $(RUNTIME_DATA_DIR)/bin/paictl
.PHONY: help install dev kiosk dev-build platform-dev shell clock stopwatch preview-clock preview-stopwatch runtime seed-runtime bootstrap-runtime generate-runtime-schemas test-runtime build-runtime format-runtime build-paictl paictl test build format lint check deploy deploy-plugin
APP ?=
PKG := $(if $(APP),--filter @personal-ai/$(APP),-r)
help:
	@echo "make install | dev | kiosk | shell | clock | runtime | seed-runtime | bootstrap-runtime | test-runtime | build-runtime | build-paictl | paictl | test | build | format | lint | check | deploy | deploy-plugin"
install:
	pnpm install --frozen-lockfile
dev: DEV_TOOLS := true
dev: platform-dev
kiosk: DEV_TOOLS := false
kiosk: platform-dev
generate-runtime-schemas:
	pnpm --filter @personal-ai/contracts build
	pnpm --filter @personal-ai/contracts generate:runtime-schemas
build-paictl: generate-runtime-schemas
	mkdir -p "$(dir $(PAICTL_BIN))"
	cd $(RUNTIME_DIR) && go build -o "$(PAICTL_BIN)" ./cmd/paictl

paictl: build-paictl
	PAI_DATA_DIR="$(RUNTIME_DATA_DIR)" "$(PAICTL_BIN)" $(ARGS)
dev-build:
	pnpm --filter @personal-ai/contracts run build
	pnpm --filter @personal-ai/ui run build
	pnpm --filter @personal-ai/sdk run build
	pnpm --parallel --filter clock --filter stopwatch --filter countdown run build
platform-dev: bootstrap-runtime build-runtime
	@runtime_pid=; shell_pid=; \
	cleanup() { trap - EXIT INT TERM; kill $$shell_pid $$runtime_pid 2>/dev/null || true; wait $$shell_pid $$runtime_pid 2>/dev/null || true; }; \
	trap cleanup EXIT; \
	trap 'exit 130' INT; \
	trap 'exit 143' TERM; \
	PAI_DATA_DIR="$(RUNTIME_DATA_DIR)" "$(RUNTIME_BIN)" & runtime_pid=$$!; \
	VITE_SHOW_DEV_TOOLS=$(DEV_TOOLS) pnpm --dir apps/shell dev & shell_pid=$$!; \
	while kill -0 $$runtime_pid 2>/dev/null && kill -0 $$shell_pid 2>/dev/null; do sleep 1; done; \
	exit 1
shell:
	pnpm --dir apps/shell dev

stopwatch:
	pnpm --dir plugins/stopwatch dev
preview-stopwatch:
	pnpm --dir plugins/stopwatch preview
clock:
	pnpm --dir plugins/clock dev
preview-clock:
	pnpm --dir plugins/clock preview
runtime:
	cd $(RUNTIME_DIR) && PAI_DATA_DIR="$(RUNTIME_DATA_DIR)" go run ./cmd/runtime
seed-runtime: dev-build
	PAI_DATA_DIR="$(RUNTIME_DATA_DIR)" node scripts/seed-runtime.mjs
bootstrap-runtime:
	@if [ ! -f "$(RUNTIME_DATA_DIR)/registry.json" ]; then \
		$(MAKE) seed-runtime; \
	fi
test-runtime: generate-runtime-schemas
	cd $(RUNTIME_DIR) && go test ./...
build-runtime: generate-runtime-schemas
	mkdir -p "$(dir $(RUNTIME_BIN))"
	cd $(RUNTIME_DIR) && go build -o "$(RUNTIME_BIN)" ./cmd/runtime
format-runtime:
	cd $(RUNTIME_DIR) && go fmt ./...
test:
ifeq ($(APP),)
	pnpm test
	$(MAKE) test-runtime
else
	pnpm $(PKG) run test
endif
build:
	pnpm $(PKG) run build
ifeq ($(APP),)
	$(MAKE) build-runtime
endif
format:
	pnpm exec prettier --write .
	$(MAKE) format-runtime
lint:
	pnpm $(PKG) run lint
check: lint test
	pnpm $(PKG) run typecheck
deploy:
	bash deploy/platform.sh
deploy-plugin:
	@test -n "$(PLUGIN)" || { echo "Specify PLUGIN"; exit 1; }
	bash deploy/plugin.sh "$(PLUGIN)"
