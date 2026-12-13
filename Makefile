.DEFAULT_GOAL := help
.PHONY: help install dev shell clock runtime test build format lint check deploy deploy-plugin
APP ?=
PKG := $(if $(APP),--filter @personal-ai/$(APP),-r)
help:
	@echo "make install | dev | shell | clock | runtime | test | build | format | lint | check | deploy | deploy-plugin"
install:
	pnpm install --frozen-lockfile
dev: shell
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
