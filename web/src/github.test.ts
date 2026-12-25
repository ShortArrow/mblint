import { describe, expect, it } from "vitest";
import { fetchRoot, MAX_ROOT_FILES, parseAddress, readLink, rootOf, withRepository, writeLink } from "./github";

describe("parseAddress", () => {
  it("reads a repository's default branch", () => {
    expect(parseAddress("https://github.com/acme/rigs")).toEqual({ owner: "acme", repo: "rigs", ref: null, path: "" });
    expect(parseAddress(" https://github.com/acme/rigs.git/ ")).toEqual({ owner: "acme", repo: "rigs", ref: null, path: "" });
  });

  it("reads a folder at a branch, tag or commit", () => {
    expect(parseAddress("https://github.com/acme/rigs/tree/v1/data/home")).toEqual({
      owner: "acme",
      repo: "rigs",
      ref: "v1",
      path: "data/home",
    });
    expect(parseAddress("https://github.com/acme/rigs/tree/main")).toEqual({ owner: "acme", repo: "rigs", ref: "main", path: "" });
  });

  it("refuses an address that is not a repository on github.com", () => {
    expect(parseAddress("https://gitlab.com/acme/rigs")).toBeNull();
    expect(parseAddress("https://github.com/acme")).toBeNull();
    expect(parseAddress("https://github.com/acme/rigs/blob/main/a.toml")).toBeNull();
    expect(parseAddress("http://github.com/acme/rigs")).toBeNull();
    expect(parseAddress("https://github.com/acme/../rigs")).toBeNull();
  });
});

describe("rootOf", () => {
  it("is the repository a path was loaded from", () => {
    expect(rootOf("github/acme/rigs/rigs/home.toml")).toBe("github/acme/rigs/");
    expect(rootOf("local/rig.toml")).toBe("");
  });
});

describe("withRepository", () => {
  it("replaces the files loaded from the same repository before, keeping every other", () => {
    const files = { "boards/b.toml": "b", "github/acme/rigs/old.toml": "old", "github/acme/other/x.toml": "x" };

    expect(withRepository(files, "github/acme/rigs/", { "github/acme/rigs/new.toml": "new" })).toEqual({
      "boards/b.toml": "b",
      "github/acme/other/x.toml": "x",
      "github/acme/rigs/new.toml": "new",
    });
  });
});

/** A fetch answering each URL from `routes`, with 404 for any other. */
function fakeFetch(routes: Record<string, { status?: number; json?: unknown; text?: string; headers?: Record<string, string> }>) {
  const asked: string[] = [];
  const fetch = async (url: string) => {
    asked.push(url);
    const route = routes[url];
    return new Response(route?.json !== undefined ? JSON.stringify(route.json) : (route?.text ?? ""), {
      status: route ? (route.status ?? 200) : 404,
      headers: route?.headers,
    });
  };
  return { fetch, asked };
}

const API = "https://api.github.com/repos/acme/rigs";
const RAW = "https://raw.githubusercontent.com/acme/rigs";

describe("fetchRoot", () => {
  it("takes every TOML file in the folder and below, keyed under the repository by its path from the folder", async () => {
    const { fetch } = fakeFetch({
      [API]: { json: { default_branch: "main" } },
      [`${API}/git/trees/main?recursive=1`]: {
        json: {
          truncated: false,
          tree: [
            { path: "data/rigs/a/rig.toml", type: "blob", size: 10 },
            { path: "data/rigs/b/rig.toml", type: "blob", size: 10 },
            { path: "data/README.md", type: "blob", size: 10 },
            { path: "data/rigs", type: "tree" },
            { path: "other/x.toml", type: "blob", size: 10 },
            { path: "data/big.toml", type: "blob", size: 2 * 1024 * 1024 },
          ],
        },
      },
      [`${RAW}/main/data/rigs/a/rig.toml`]: { text: "a" },
      [`${RAW}/main/data/rigs/b/rig.toml`]: { text: "b" },
    });

    const root = await fetchRoot({ owner: "acme", repo: "rigs", ref: null, path: "data" }, fetch);

    expect(root).toEqual({
      files: { "github/acme/rigs/rigs/a/rig.toml": "a", "github/acme/rigs/rigs/b/rig.toml": "b" },
      skipped: [{ path: "data/big.toml", reason: "it is longer than 1 MiB" }],
    });
  });

  it("leaves out a file whose path could escape an unpacked archive, naming it", async () => {
    const unsafe = ["a\\..\\..\\evil.toml", "c:evil.toml", "bad\u0001name.toml"];
    const { fetch, asked } = fakeFetch({
      [`${API}/git/trees/v1?recursive=1`]: {
        json: {
          truncated: false,
          tree: [{ path: "ok.toml", type: "blob", size: 1 }, ...unsafe.map((path) => ({ path, type: "blob", size: 1 }))],
        },
      },
      [`${RAW}/v1/ok.toml`]: { text: "ok" },
    });

    expect(await fetchRoot({ owner: "acme", repo: "rigs", ref: "v1", path: "" }, fetch)).toEqual({
      files: { "github/acme/rigs/ok.toml": "ok" },
      skipped: unsafe.map((path) => ({ path, reason: "its path holds \\, : or a control character" })),
    });
    expect(asked.filter((url) => url.startsWith(RAW))).toEqual([`${RAW}/v1/ok.toml`]);
  });

  it("reads the ref the address names without asking for the default branch", async () => {
    const { fetch, asked } = fakeFetch({
      [`${API}/git/trees/v1?recursive=1`]: { json: { truncated: false, tree: [{ path: "a.toml", type: "blob", size: 1 }] } },
      [`${RAW}/v1/a.toml`]: { text: "a" },
    });

    expect(await fetchRoot({ owner: "acme", repo: "rigs", ref: "v1", path: "" }, fetch)).toEqual({
      files: { "github/acme/rigs/a.toml": "a" },
      skipped: [],
    });
    expect(asked).not.toContain(API);
  });

  it("refuses a repository GitHub does not show, a folder without TOML files or with too many", async () => {
    const tree = (count: number) => ({
      [`${API}/git/trees/main?recursive=1`]: {
        json: { truncated: false, tree: Array.from({ length: count }, (_, i) => ({ path: `${i}.toml`, type: "blob", size: 1 })) },
      },
    });
    const at = { owner: "acme", repo: "rigs", ref: "main", path: "" };

    expect(await fetchRoot(at, fakeFetch({}).fetch)).toEqual({ refused: expect.stringMatching(/no public repository/) });
    expect(await fetchRoot(at, fakeFetch(tree(0)).fetch)).toEqual({ refused: expect.stringMatching(/no TOML file/) });
    expect(await fetchRoot(at, fakeFetch(tree(MAX_ROOT_FILES + 1)).fetch)).toEqual({
      refused: expect.stringMatching(/more than 200/),
    });
  });

  it("refuses when GitHub says the page asked too often", async () => {
    const { fetch } = fakeFetch({ [API]: { status: 403, json: {}, headers: { "x-ratelimit-remaining": "0" } } });

    expect(await fetchRoot({ owner: "acme", repo: "rigs", ref: null, path: "" }, fetch)).toEqual({
      refused: expect.stringMatching(/too often/),
    });
  });

  it("refuses with the same words when GitHub answers 429 without the rate limit header", async () => {
    const { fetch } = fakeFetch({ [API]: { status: 429, json: {} } });

    expect(await fetchRoot({ owner: "acme", repo: "rigs", ref: null, path: "" }, fetch)).toEqual({
      refused: expect.stringMatching(/too often/),
    });
  });

  it("refuses with the status when GitHub answers any other failure", async () => {
    const { fetch } = fakeFetch({ [`${API}/git/trees/main?recursive=1`]: { status: 500, json: {} } });

    expect(await fetchRoot({ owner: "acme", repo: "rigs", ref: "main", path: "" }, fetch)).toEqual({
      refused: "GitHub answered 500.",
    });
  });

  it("refuses a listing GitHub cut short, however few TOML files it shows", async () => {
    const { fetch, asked } = fakeFetch({
      [`${API}/git/trees/main?recursive=1`]: { json: { truncated: true, tree: [{ path: "a.toml", type: "blob", size: 1 }] } },
      [`${RAW}/main/a.toml`]: { text: "a" },
    });

    expect(await fetchRoot({ owner: "acme", repo: "rigs", ref: "main", path: "" }, fetch)).toEqual({
      refused: expect.stringMatching(/more than 200/),
    });
    expect(asked.filter((url) => url.startsWith(RAW))).toEqual([]);
  });

  it("takes no file when GitHub refuses one of them", async () => {
    const { fetch } = fakeFetch({
      [`${API}/git/trees/main?recursive=1`]: {
        json: { truncated: false, tree: [{ path: "a.toml", type: "blob", size: 1 }, { path: "b.toml", type: "blob", size: 1 }] },
      },
      [`${RAW}/main/a.toml`]: { text: "a" },
      [`${RAW}/main/b.toml`]: { status: 500, text: "" },
    });

    expect(await fetchRoot({ owner: "acme", repo: "rigs", ref: "main", path: "" }, fetch)).toEqual({
      refused: "GitHub answered 500.",
    });
  });
});

describe("readLink", () => {
  it("reads the folder and the rig a page's query names", () => {
    expect(readLink("?github=acme/rigs/tree/v1/data&rig=rigs/b.toml")).toEqual({
      address: { owner: "acme", repo: "rigs", ref: "v1", path: "data" },
      rig: "rigs/b.toml",
    });
  });

  it("reads a folder without a rig, the root of the default branch", () => {
    expect(readLink("?github=acme/rigs")).toEqual({ address: { owner: "acme", repo: "rigs", ref: null, path: "" }, rig: null });
  });

  it("reads nothing from a query without github", () => {
    expect(readLink("")).toBeNull();
    expect(readLink("?rig=rigs/b.toml")).toBeNull();
  });

  it("reads the address github names as unreadable when it names no folder", () => {
    expect(readLink("?github=acme")).toEqual({ address: null, rig: null });
  });
});

describe("writeLink", () => {
  it("names the folder and the rig, keeping their slashes", () => {
    expect(writeLink({ owner: "acme", repo: "rigs", ref: "v1", path: "data" }, "rigs/b c.toml")).toBe(
      "?github=acme/rigs/tree/v1/data&rig=rigs/b%20c.toml",
    );
  });

  it("names the root of the default branch by the repository alone, and leaves out a rig that is not", () => {
    expect(writeLink({ owner: "acme", repo: "rigs", ref: null, path: "" }, null)).toBe("?github=acme/rigs");
  });

  it("is read back as what it names", () => {
    const address = { owner: "acme", repo: "rigs", ref: "main", path: "a/b" };
    expect(readLink(writeLink(address, "rigs/x&y.toml"))).toEqual({ address, rig: "rigs/x&y.toml" });
  });
});
