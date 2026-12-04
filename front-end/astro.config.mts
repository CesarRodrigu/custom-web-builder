// @ts-check
import { copyFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import { loadEnv } from "vite";
import { defaultLocale, hreflangCodes, locales } from "@/config/site";
import {
  buildMarkdownPageUrls,
  listProductIds,
  sitemapChunks,
} from "@/config/sitemap";
import type { AstroIntegration } from "astro";
import tailwindcss from "@tailwindcss/vite";

const isDevelopment = process.argv.includes("dev");

const env = loadEnv(
  isDevelopment ? "development" : "production",
  process.cwd(),
  "SITE_URL",
);
const site =
  isDevelopment || !env.SITE_URL ? "http://localhost:4321" : env.SITE_URL;

const sitemapAlias: AstroIntegration = {
  name: "sitemap-alias",
  hooks: {
    "astro:build:done": async ({ dir, logger }) => {
      const outputDir = fileURLToPath(dir);
      await copyFile(
        join(outputDir, "sitemap-index.xml"),
        join(outputDir, "sitemap.xml"),
      );
      logger.info("`sitemap.xml` copied from `sitemap-index.xml`");
    },
  },
};

export default defineConfig({
  experimental: {
    incrementalBuild: true,
  },
  site,
  i18n: {
    locales,
    defaultLocale,
    routing: {
      prefixDefaultLocale: true,
      redirectToDefaultLocale: false,
    },
  },

  output: "static",

  integrations: [
    react(),
    sitemap({
      i18n: {
        defaultLocale,
        locales: hreflangCodes,
      },
      xslURL: "/sitemap.xsl",
      customPages: buildMarkdownPageUrls(site, listProductIds(), locales),
      chunks: sitemapChunks,
    }),
    sitemapAlias,
  ],

  vite: {
    plugins: [tailwindcss()],
  },
});
