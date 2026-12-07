import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const web = join(import.meta.dirname, "..");
const FAQ = "https://developers.cloudflare.com/web-analytics/faq/";

/** The text of the paragraph of the page at `path`, under `web`, that links to `href`, with its white space collapsed; null when none does. */
function paragraphLinking(path: string, href: string): string | null {
  const html = readFileSync(join(web, path), "utf8");
  const paragraph = html.match(/<p>[\s\S]*?<\/p>/g)?.find((p) => p.includes(`href="${href}"`));
  return paragraph === undefined ? null : paragraph.replace(/<[^>]+>/g, "").replace(/\s+/g, " ");
}

describe("the privacy pages", () => {
  it("say, citing Cloudflare, that Web Analytics does not log the query, which names what the simulator opens", () => {
    const said = paragraphLinking("public/privacy.html", FAQ);
    expect(said).toContain("does not log the query");
    expect(said).toContain("the GitHub folder and the rig the simulator opens");
    expect(said).toContain("the text the marketplace's list is narrowed by");
  });

  it("say on the Storybook's page, citing Cloudflare, that Web Analytics does not log the query, which names the story shown", () => {
    const said = paragraphLinking(".storybook/public/privacy.html", FAQ);
    expect(said).toContain("does not log the query");
    expect(said).toContain("the story shown");
  });
});
