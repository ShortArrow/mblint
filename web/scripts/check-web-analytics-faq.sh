#!/usr/bin/env bash
# Reads Cloudflare's FAQ on Web Analytics, as Markdown, on standard input, and fails unless it still says that Web Analytics does not log query strings, which the privacy pages cite.
set -euo pipefail
if tr -s '[:space:]' ' ' | grep -qi "do not log query strings"; then
  echo "Cloudflare's FAQ on Web Analytics still says it does not log query strings."
else
  echo "::error::Cloudflare's FAQ on Web Analytics (https://developers.cloudflare.com/web-analytics/faq/) no longer says it does not log query strings. Review the privacy pages that cite it: marketplace/src/page.ts, web/public/privacy.html and web/.storybook/public/privacy.html."
  exit 1
fi
