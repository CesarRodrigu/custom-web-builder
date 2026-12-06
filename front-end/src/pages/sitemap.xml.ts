import type { APIRoute } from "astro";

/**
 * Serves the conventional sitemap path from the generated sitemap index.
 * @param context Astro endpoint context.
 * @returns The rewritten `sitemap-index.xml` response.
 */
export const GET: APIRoute = (context) => {
  const response = context.redirect("/sitemap-index.xml");
  response.headers.set("Content-Type", "text/html; charset=utf-8");
  return response;
};
