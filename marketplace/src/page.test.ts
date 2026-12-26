// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { HOUR } from "./answer";
import { renderPage, renderPrivacy } from "./page";

const NOW = Date.UTC(2026, 10, 13, 12);

/** The page for the repositories `names`, each with a description, taken `age` before `NOW`. */
function pageOf(names: string[], text = "", age = 0): Document {
  const found = names.map((name, i) => ({
    full_name: name,
    description: `About ${name}`,
    stargazers_count: names.length - i,
    pushed_at: "2026-11-01T09:00:00Z",
    html_url: `https://github.com/${name}`,
  }));
  const html = renderPage({ kind: "answer", at: NOW - age, found }, [], text, NOW);
  return new DOMParser().parseFromString(html, "text/html");
}

describe("renderPage", () => {
  it("links to the marketplace's own privacy page below the list, also when there is no list", () => {
    const privacy = 'footer a[href="/privacy"]';
    expect(pageOf(["acme/rigs"]).querySelector(privacy)!.textContent).toBe("Privacy");
    const busy = new DOMParser().parseFromString(renderPage({ kind: "busy" }, [], "", NOW), "text/html");
    expect(busy.querySelector(privacy)).not.toBeNull();
  });

  it("shows each repository with a link to it on GitHub and a link opening it in the simulator", () => {
    const entry = pageOf(["acme/rigs"]).querySelector(".repositories > li")!;
    expect(entry.querySelector('a[href="https://github.com/acme/rigs"]')!.textContent).toBe("acme/rigs");
    expect(entry.querySelector('a[href="https://mblint.shortarrow.jp/?github=acme/rigs"]')).not.toBeNull();
    expect(entry.textContent).toContain("About acme/rigs");
    expect(entry.textContent).toContain("2026-11-01");
  });

  it("shows only the repositories the text narrows to, and keeps the text in the field", () => {
    const page = pageOf(["acme/rigs", "zeta/boards"], "zeta");
    expect([...page.querySelectorAll(".repositories > li a:first-child")].map((link) => link.textContent)).toEqual(["zeta/boards"]);
    expect(page.querySelector<HTMLInputElement>('input[name="q"]')!.value).toBe("zeta");
  });

  it("says how old the answer is when it is an hour old or older", () => {
    expect(pageOf(["acme/rigs"], "", 3 * HOUR).body.textContent).toContain("3 hours ago");
    expect(pageOf(["acme/rigs"], "", HOUR - 1).body.textContent).not.toContain("ago");
  });

  it("shows text from GitHub as text, never as HTML", () => {
    const html = renderPage(
      {
        kind: "answer",
        at: NOW,
        found: [{ full_name: "a/b", description: "<img src=x>", stargazers_count: 0, pushed_at: "", html_url: "https://github.com/a/b" }],
      },
      [],
      '"><script>',
      NOW,
    );
    const page = new DOMParser().parseFromString(html, "text/html");
    expect(page.querySelector("img")).toBeNull();
    expect(page.querySelector("script")).toBeNull();
  });

  it("shows a description holding markup and a reference as the characters it holds", () => {
    const description = "<img src=x> a &lt; b";
    const html = renderPage(
      { kind: "answer", at: NOW, found: [{ full_name: "a/b", description, stargazers_count: 0, pushed_at: "", html_url: "https://github.com/a/b" }] },
      [],
      "",
      NOW,
    );
    const page = new DOMParser().parseFromString(html, "text/html");
    expect(page.querySelector("img")).toBeNull();
    expect(page.querySelector(".repositories > li p")!.textContent).toBe(description);
  });

  it("keeps text holding a quote and markup in the field as the characters it holds", () => {
    const text = '"><img src=x>';
    const page = pageOf(["acme/rigs"], text);
    expect(page.querySelector("img")).toBeNull();
    expect(page.querySelector<HTMLInputElement>('input[name="q"]')!.value).toBe(text);
  });

  it("shows each repository's stars", () => {
    expect(pageOf(["acme/rigs"]).querySelector(".repositories > li")!.textContent).toContain("★ 1");
  });

  it("leaves out a repository the excluded names hold", () => {
    const found = [{ full_name: "acme/rigs", description: null, stargazers_count: 1, pushed_at: "", html_url: "https://github.com/acme/rigs" }];
    const page = new DOMParser().parseFromString(renderPage({ kind: "answer", at: NOW, found }, ["acme/rigs"], "", NOW), "text/html");
    expect(page.querySelectorAll(".repositories > li")).toHaveLength(0);
  });

  it("is an English page titled as the marketplace, sized to the device, narrowed by a GET", () => {
    const page = pageOf([]);
    expect(page.documentElement.lang).toBe("en");
    expect(page.title).toBe("mblint marketplace");
    expect(page.querySelector('meta[name="viewport"]')).not.toBeNull();
    expect(page.querySelector("form")!.getAttribute("method")).toBe("get");
  });

  it("links back to the simulator from its header", () => {
    expect(pageOf([]).querySelector('header a[href="https://mblint.shortarrow.jp/"]')).not.toBeNull();
  });

  it("lists the steps for publishing a rig, whether or not the list of repositories could be shown", () => {
    const steps = [
      "Make a public repository on GitHub, for example from the template ShortArrow/mblint-rigs.",
      "Put the files of a rig exported from the simulator at the root of its default branch.",
      "Add the topic mblint-rig to the repository: on its GitHub page, choose the gear beside About, enter it under Topics and choose Save changes, or run gh repo edit <owner>/<repo> --add-topic mblint-rig.",
      "Wait up to an hour for the marketplace to list it.",
    ];
    for (const html of [renderPage({ kind: "answer", at: NOW, found: [] }, [], "", NOW), renderPage({ kind: "busy" }, [], "", NOW)]) {
      const section = new DOMParser().parseFromString(html, "text/html").querySelector("section#publish")!;
      expect(section.querySelector("h2")!.textContent).toBe("Publish your rig");
      expect([...section.querySelectorAll("ol > li")].map((step) => step.textContent)).toEqual(steps);
      expect(section.querySelector('ol > li:first-child a[href="https://github.com/ShortArrow/mblint-rigs"]')!.textContent).toBe("ShortArrow/mblint-rigs");
    }
  });

  it("says the marketplace is busy and to try again later", () => {
    expect(renderPage({ kind: "busy" }, [], "", NOW)).toContain("busy");
  });

  it("says GitHub cannot be reached and to try again later", () => {
    expect(renderPage({ kind: "unreachable" }, [], "", NOW)).toContain("GitHub cannot be reached");
  });
});

describe("renderPrivacy", () => {
  it("is titled as the marketplace's privacy page and links back to the marketplace", () => {
    const privacy = new DOMParser().parseFromString(renderPrivacy(), "text/html");
    expect(privacy.title).toBe("mblint marketplace privacy");
    expect(privacy.querySelector('a[href="/"]')).not.toBeNull();
  });

  it("says, citing Cloudflare, that Web Analytics does not log the query that carries the text the list is narrowed by", () => {
    const privacy = new DOMParser().parseFromString(renderPrivacy(), "text/html");
    const faq = privacy.querySelector('a[href="https://developers.cloudflare.com/web-analytics/faq/"]')!;
    const said = faq.closest("p")!.textContent!.replace(/\s+/g, " ");
    expect(said).toContain("does not log the query");
    expect(said).toContain("the text you narrow the list by");
  });
});
