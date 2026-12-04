import { expect, test } from "@playwright/test";
import { LinkChecker, LinkState } from "linkinator";

test.describe("generated site links", () => {
  test("resolves internal links, fragments and CSS references", async ({
    baseURL,
  }) => {
    const checker = new LinkChecker();
    const result = await checker.check({
      path: baseURL as string,
      recurse: true,
      // The preview server drops connections above a few dozen parallel requests.
      concurrency: 10,
      checkFragments: true,
      checkCss: true,
      sitemap: true,
      markdown: true,
      urlRewriteExpressions: [
        { pattern: /http:\/\/localhost:4321/, replacement: baseURL as string },
      ],
    });

    const broken = result.links
      .filter((link) => link.state === LinkState.BROKEN)
      .map((link) => `${link.status} ${link.url}`);

    expect(broken, "Broken links in the generated site").toEqual([]);
  });
});
