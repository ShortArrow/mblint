import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { experimental_readRawConfig } from "wrangler";

const CONFIG = fileURLToPath(new URL("../wrangler.jsonc", import.meta.url));

describe("marketplace/wrangler.jsonc", () => {
  it("turns Workers Logs off, so Cloudflare keeps no log of the requests the privacy page says the marketplace keeps nothing of", () => {
    const { rawConfig } = experimental_readRawConfig({ config: CONFIG });
    expect(rawConfig.observability).toEqual({ enabled: false });
  });
});
