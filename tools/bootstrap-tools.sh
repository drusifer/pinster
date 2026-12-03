#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
case "$(uname -sm)" in
  'Linux x86_64') ;;
  *) echo 'Automatic tool bootstrap currently supports Linux x86_64 only.' >&2; exit 1 ;;
esac
mkdir -p .tools/bin
if [ ! -x .tools/bin/mise ]; then
  tool_tmp=$(mktemp -d)
  trap 'rm -rf "$tool_tmp"' EXIT HUP INT TERM
  curl --fail --location --proto '=https' --tlsv1.2 \
    https://github.com/jdx/mise/releases/download/v2026.12.1/mise-v2026.12.1-linux-x64 \
    --output "$tool_tmp/mise"
  tool_hash=$(sha256sum "$tool_tmp/mise")
  case "$tool_hash" in
    54d8ad3a649752eebefb30d4e9bc6febc9f158fc6f472ff51a38e6a777c3a610*) ;;
    *) echo 'mise checksum mismatch' >&2; exit 1 ;;
  esac
  install -m 755 "$tool_tmp/mise" .tools/bin/mise
fi
export MISE_DATA_DIR="$PWD/.tools/mise"
.tools/bin/mise trust mise.toml
.tools/bin/mise install
.tools/bin/mise reshim
.tools/bin/mise --version
