# Tool bootstrap precedes Task; all project recipes live in Taskfile.yml.
export PATH := $(CURDIR)/.tools/bin:$(CURDIR)/.tools/mise/shims:$(HOME)/.local/share/mise/shims:$(HOME)/.local/bin:$(PATH)
export MISE_DATA_DIR := $(CURDIR)/.tools/mise
TASK := $(shell command -v task 2>/dev/null)
.PHONY: all help bootstrap _check-task
all: help
bootstrap:
	@sh tools/bootstrap-tools.sh
help: _check-task
	@$(TASK) --list
_check-task:
	@if [ -z "$(TASK)" ]; then echo "Task missing: run bobp make bootstrap first"; exit 1; fi
Makefile Taskfile.yml mise.toml: ;
%: _check-task
	@$(TASK) $@ $(if $(ARGS),-- $(ARGS))
