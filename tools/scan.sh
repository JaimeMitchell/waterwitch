#!/bin/sh
set -eu
cd "$(dirname "$0")/.."

# Reject local configuration and nested repositories even when force-added.
blocked=$(git ls-files --cached --ignored --exclude-from=.gitignore)
gitlinks=$(git ls-files --stage | sed -n 's/^160000 [^[:space:]]* [0-3][[:space:]]//p')
if [ -n "$gitlinks" ]; then
  printf 'Remove nested repositories from the Git index\n%s\n' "$gitlinks" >&2
  exit 1
fi
if [ -n "$blocked" ]; then
  printf 'Remove these local files from the Git index\n%s\n' "$blocked" >&2
  exit 1
fi

gitleaks git --redact --no-banner --pre-commit --staged
gitleaks git --redact --no-banner --log-opts=--all
