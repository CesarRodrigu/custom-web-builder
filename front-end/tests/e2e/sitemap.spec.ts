import { expect, test } from "@playwright/test";

test.describe("sitemap", () => {
  test("serves the generated sitemap index at the conventional path", async ({
    request,
    baseURL,
  }) => {
    const conventional = await request.get(`${baseURL}/sitemap.xml`);
    const generated = await request.get(`${baseURL}/sitemap-index.xml`);

    expect(conventional.status()).toBe(200);
    expect(conventional.headers()["content-type"]).toContain("xml");
    expect(await conventional.text()).toBe(await generated.text());
  });
});
