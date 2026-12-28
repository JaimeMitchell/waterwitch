#!/bin/sh
set -eu
cd "$(dirname "$0")/.."

# Create a private, local configuration once. Re-running setup preserves edits.
if [ ! -e .env ]; then
  (umask 077 && set -C && printf '%s\n' 'LOCATIONIQ_API_KEY=' > .env)
fi

if [ ! -x .venv/bin/python ]; then
  python3.11 -m venv .venv
fi
.venv/bin/python -m pip install -r water_witch_back/requirements.txt
yarn --cwd water_witch_front install --frozen-lockfile
