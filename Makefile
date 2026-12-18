.DEFAULT_GOAL := help
.PHONY: help install dev kiosk dev-build platform-dev shell clock stopwatch preview-clock preview-stopwatch runtime seed-runtime test-runtime build-runtime test build format lint check deploy deploy-plugin
APP ?=
PKG := $(if $(APP),--filter @personal-ai/$(APP),-r)
help:
	@echo "make install | dev | kiosk | shell | clock | runtime | seed-runtime | test-runtime | build-runtime | test | build | format | lint | check | deploy | deploy-plugin"
install:
	pnpm install --frozen-lockfile
dev: DEV_TOOLS := true
dev: platform-dev
kiosk: DEV_TOOLS := false
kiosk: platform-dev
dev-build:
	pnpm --filter @personal-ai/contracts run build
	pnpm --filter @personal-ai/ui run build
	pnpm --filter @personal-ai/sdk run build
	pnpm --parallel --filter clock --filter stopwatch run build
platform-dev: seed-runtime build-runtime
	@runtime_pid=; shell_pid=; \
	cleanup() { trap - EXIT INT TERM; kill $$shell_pid $$runtime_pid 2>/dev/null || true; wait $$shell_pid $$runtime_pid 2>/dev/null || true; }; \
	trap cleanup EXIT; \
	trap 'exit 130' INT; \
	trap 'exit 143' TERM; \
	PAI_DATA_DIR="$(CURDIR)/.runtime" ./dist/runtime & runtime_pid=$$!; \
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
runtime: seed-runtime build-runtime
	PAI_DATA_DIR="$(CURDIR)/.runtime" ./dist/runtime
seed-runtime: dev-build
	node scripts/seed-runtime.mjs
test-runtime:
	go -C apps/runtime test ./...
build-runtime:
	mkdir -p dist
	go -C apps/runtime build -o ../../dist/runtime ./cmd/runtime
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
	cd apps/runtime && go fmt ./...
lint:
	pnpm $(PKG) run lint
check: lint test
	pnpm $(PKG) run typecheck
deploy:
	bash deploy/platform.sh
deploy-plugin:
	@test -n "$(PLUGIN)" || { echo "Specify PLUGIN": exit 1; }
	bash deploy/plugin.sh "$(PLUGIN)"
