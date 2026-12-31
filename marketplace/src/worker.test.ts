import { afterEach, describe, expect, it, vi } from "vitest";
import { HOUR } from "./answer";
import worker, { type Env, handle } from "./worker";

const NOW = Date.UTC(2026, 10, 13, 12);

/** An environment whose KV holds `kept` under the key the worker reads, and records what is put. */
function envOf(kept: string | null): Env & { put: [string, string][] } {
  const put: [string, string][] = [];
  return {
    put,
    GITHUB_TOKEN: "secret",
    LISTING: {
      get: async (key: string) => (key === "answer" ? kept : null),
      put: async (key: string, value: string) => void put.push([key, value]),
    },
  };
}

/** A fetch answering GitHub's search with the repository `acme/rigs`. */
const github = async () =>
  new Response(
    JSON.stringify({
      items: [{ full_name: "acme/rigs", description: null, stargazers_count: 1, pushed_at: "", html_url: "https://github.com/acme/rigs" }],
    }),
  );

describe("handle", () => {
  it("answers the page as HTML, listing what GitHub found, and keeps GitHub's answer", async () => {
    const env = envOf(null);
    const response = await handle(new Request("https://marketplace.mblint.shortarrow.jp/"), env, NOW, github);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(await response.text()).toContain("acme/rigs");
    expect(env.put.map(([key]) => key)).toEqual(["answer"]);
  });

  it("serves what it kept from GitHub to a request within the hour, without asking GitHub again", async () => {
    const first = envOf(null);
    await handle(new Request("https://marketplace.mblint.shortarrow.jp/"), first, NOW, github);
    let asked = 0;
    const response = await handle(
      new Request("https://marketplace.mblint.shortarrow.jp/"),
      envOf(first.put[0]![1]),
      NOW + HOUR - 1,
      async () => {
        asked += 1;
        return new Response("", { status: 500 });
      },
    );
    expect(response.status).toBe(200);
    expect(await response.text()).toContain("acme/rigs");
    expect(asked).toBe(0);
  });

  it("asks GitHub signed in with the environment's token", async () => {
    const asked: Request[] = [];
    await handle(new Request("https://marketplace.mblint.shortarrow.jp/"), envOf(null), NOW, async (request) => {
      asked.push(request);
      return github();
    });
    expect(asked[0]!.headers.get("authorization")).toBe("Bearer secret");
  });

  it("narrows the list by the text in the address's q", async () => {
    const response = await handle(new Request("https://marketplace.mblint.shortarrow.jp/?q=zeta"), envOf(null), NOW, github);
    expect(await response.text()).not.toContain("https://github.com/acme/rigs");
  });

  it("answers 503 when the marketplace is busy", async () => {
    const env = envOf(null);
    env.LISTING.get = async () => Promise.reject(new Error("limit"));
    expect((await handle(new Request("https://marketplace.mblint.shortarrow.jp/"), env, NOW, github)).status).toBe(503);
  });

  it("answers its privacy page at /privacy without asking GitHub or the store", async () => {
    const env = envOf(null);
    env.LISTING.get = async () => Promise.reject(new Error("the store was asked"));
    const asked: string[] = [];
    const response = await handle(new Request("https://marketplace.mblint.shortarrow.jp/privacy"), env, NOW, async (request) => {
      asked.push(request.url);
      return github();
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8");
    const html = await response.text();
    expect(html).toContain("<h2>Privacy</h2>");
    expect(html).toContain("Cloudflare Web Analytics");
    expect(html).toContain('href="https://www.cloudflare.com/web-analytics/"');
    expect(html).toContain('href="https://developers.cloudflare.com/web-analytics/data-metrics/dimensions/"');
    expect(html).toContain("fonts.googleapis.com");
    expect(html).toContain("cf_clearance");
    expect(html).toContain('href="https://developers.cloudflare.com/cloudflare-challenges/challenge-types/javascript-detections/"');
    expect(html).not.toContain("<script");
    expect(asked).toEqual([]);
    expect(env.put).toEqual([]);
  });

  it("says GitHub cannot be reached when it has kept no answer and GitHub refuses", async () => {
    const refusing = async () => new Response("", { status: 403 });
    const response = await handle(new Request("https://marketplace.mblint.shortarrow.jp/"), envOf(null), NOW, refusing);
    expect(await response.text()).toContain("GitHub cannot be reached; try again later.");
  });

  it("answers 404 for any other path", async () => {
    expect((await handle(new Request("https://marketplace.mblint.shortarrow.jp/x"), envOf(null), NOW, github)).status).toBe(404);
  });
});

describe("the worker", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("answers at the present time, asking GitHub through the global fetch", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    const asked: Request[] = [];
    vi.stubGlobal("fetch", async (request: Request) => {
      asked.push(request);
      return github();
    });
    const env = envOf(JSON.stringify({ at: NOW - 2 * HOUR, found: [] }));

    await worker.fetch(new Request("https://marketplace.mblint.shortarrow.jp/"), env);

    expect(asked).toHaveLength(1);
    expect(env.put.map(([, kept]) => JSON.parse(kept).at)).toEqual([NOW]);
  });
});
