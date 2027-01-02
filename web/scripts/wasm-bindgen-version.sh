#!/usr/bin/env bash
# Prints the version of the wasm-bindgen crate in Cargo.lock, which the wasm-bindgen command line must match; reads the
# lockfile given as the first argument, the repository's when there is none. Fails, saying why on stderr, when the
# lockfile holds no wasm-bindgen or more than one.
set -euo pipefail
lock="${1:-$(dirname "$0")/../../Cargo.lock}"
versions="$(sed -n '/^name = "wasm-bindgen"$/{n;s/^version = "\(.*\)"$/\1/p;}' "$lock")"
if [ -z "$versions" ]; then
  echo "$lock holds no wasm-bindgen" >&2
  exit 1
fi
if [ "$(printf '%s\n' "$versions" | wc -l)" -ne 1 ]; then
  echo "$lock holds more than one wasm-bindgen:" $versions >&2
  exit 1
fi
printf '%s\n' "$versions"
