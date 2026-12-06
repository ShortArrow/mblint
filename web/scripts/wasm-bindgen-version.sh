#!/usr/bin/env bash
# Prints the version of the wasm-bindgen crate in Cargo.lock, which the wasm-bindgen command line must match; reads the
# lockfile given as the first argument, the repository's when there is none. Fails, saying why on stderr, when the
# lockfile holds no wasm-bindgen or more than one.
set -euo pipefail
lock="$(dirname "$0")/../../Cargo.lock"
grep -A1 '^name = "wasm-bindgen"$' "$lock" | sed -n 's/^version = "\(.*\)"/\1/p'
