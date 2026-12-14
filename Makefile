.DEFAULT_GOAL := help
.PHONY: help install dev kiosk dev-build platform-dev shell clock runtime test build format lint check deploy deploy-plugin
APP ?=
PKG := $(if $(APP),--filter @personal-ai/$(APP),-r)
help:
	@echo "make install | dev | kiosk | shell | clock | runtime | test | build | format | lint | check | deploy | deploy-plugin"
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
platform-dev: dev-build
	@VITE_SHOW_DEV_TOOLS=$(DEV_TOOLS) pnpm --dir apps/shell dev & shell_pid=$$!; \
	pnpm --parallel --filter clock --filter stopwatch run preview & plugin_pid=$$!; \
	trap 'kill $$shell_pid $$plugin_pid 2>/dev/null || true' INT TERM EXIT; \
	wait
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
	cd apps/runtime && go run .
test:
	pnpm $(PKG) run test
ifeq ($(APP),)
	cd apps/runtime && go test ./...
endif
build:
	pnpm $(PKG) run build
ifeq ($(APP),)
	mkdir -p dist
	cd apps/runtime && go build -o ../../dist/runtime .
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
