import { type Kept, type Store, currentAnswer } from "./answer";
import { EXCLUDED } from "./excluded";
import { renderPage, renderPrivacy } from "./page";
import { searchTopic } from "./search";

/** The marketplace's bindings: the KV namespace that keeps GitHub's answer, and the token for GitHub. */
export type Env = {
  LISTING: { get(key: string): Promise<string | null>; put(key: string, value: string): Promise<void> };
  GITHUB_TOKEN: string;
};

const KEY = "answer";

/** `html` as a response with `status`, typed as an HTML page. */
function page(html: string, status = 200): Response {
  return new Response(html, { status, headers: { "content-type": "text/html; charset=utf-8" } });
}

/** The store of GitHub's answer under `KEY` in `kv`. */
function storeIn(kv: Env["LISTING"]): Store {
  return {
    get: async () => {
      const text = await kv.get(KEY);
      return text === null ? null : (JSON.parse(text) as Kept);
    },
    keep: (kept) => kv.put(KEY, JSON.stringify(kept)),
  };
}

/**
 * Serves the marketplace at `/`, filtered by `q`, and the privacy page at `/privacy`.
 * Queries GitHub through `fetch` when the cached answer is due for a refresh or missing.
 * Returns 503 if the store cannot be read or a search fails without a cached answer.
 * Returns 404 for other paths.
 */
export async function handle(
  request: Request,
  env: Env,
  now: number,
  fetch: (request: Request) => Promise<Response>,
): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname === "/privacy") return page(renderPrivacy());
  if (url.pathname !== "/") return new Response("Not found", { status: 404 });
  const answer = await currentAnswer(now, storeIn(env.LISTING), () => searchTopic(env.GITHUB_TOKEN, fetch));
  return page(renderPage(answer, EXCLUDED, url.searchParams.get("q") ?? "", now), answer.kind === "answer" ? 200 : 503);
}

export default {
  fetch: (request: Request, env: Env) => handle(request, env, Date.now(), (outgoing) => fetch(outgoing)),
};
