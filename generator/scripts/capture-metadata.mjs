/**
 * Product-focused metadata reconnaissance of the configuration generator.
 *
 * The script opens the Spanish editor, adds several products with varied data,
 * captures every metadata channel Playwright can expose at each step, and
 * downloads and extracts the resulting configuration ZIP in both JSON and
 * YAML formats. Results are written to `metadata-output/` at the root of this
 * package.
 *
 * Run it from `generator/` with `pnpm metadata`. Set `BASE_URL` to reuse an
 * already running server instead of starting an Astro dev server.
 */
import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "@playwright/test";
import JSZip from "jszip";

const PACKAGE_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const OUTPUT_ROOT = path.resolve(PACKAGE_ROOT, "metadata-output");
const STEPS_DIR = path.resolve(OUTPUT_ROOT, "screenshots");
const DOWNLOADS_DIR = path.resolve(OUTPUT_ROOT, "downloads");
const EXTRACTED_DIR = path.resolve(OUTPUT_ROOT, "extracted");

const PORT = Number(process.env.METADATA_PORT ?? 5004);
const HOST = "127.0.0.1";
let BASE_URL = process.env.BASE_URL ?? "";

/**
 * Builds a placehold.co image URL with an explicit size, format and label.
 * @param {string} size Image size in `widthxheight` form.
 * @param {string} format Image format extension.
 * @param {string} text Text rendered on the placeholder image.
 * @returns {string} Absolute placeholder image URL.
 */
function placeholder(size, format, text) {
  const label = encodeURIComponent(text).replace(/%20/g, "+");
  return `https://placehold.co/${size}/${format}?text=${label}`;
}

/** Products entered during the walk, with deliberately varied field data. */
const PRODUCTS = [
  {
    name: "Tarta de manzana",
    price: "19,99",
    shortDescription: "Tarta casera de manzana con canela.",
    longDescription:
      "Elaborada con manzanas de temporada sobre una base de masa quebrada.",
    sku: "",
    stock: "12",
    status: "Recomendado",
    images: [
      placeholder("600x400", "png", "Tarta de manzana"),
      placeholder("1200x800", "jpg", "Tarta de manzana - detalle"),
    ],
    categories: ["Tartas", "Postres"],
  },
  {
    name: "Pan de masa madre",
    price: "3,50",
    shortDescription: "Pan de fermentación lenta y corteza crujiente.",
    longDescription: "",
    sku: "PAN-MASA-MADRE-001",
    stock: "24",
    status: "",
    images: [placeholder("800x600", "webp", "Pan de masa madre")],
    categories: ["Panes"],
  },
  {
    name: "Crêpe de frambuesa",
    price: "8,75",
    shortDescription: "Crêpe fina con frambuesas frescas.",
    longDescription: "Se sirve con azúcar glas y unas gotas de limón.",
    sku: "",
    stock: "0",
    status: "Recomendado",
    images: [placeholder("500x500", "svg", "Crêpe de frambuesa")],
    categories: ["Postres"],
  },
  {
    name: "Café de especialidad",
    price: "2,20",
    shortDescription: "Café molido de tueste medio.",
    longDescription: "",
    sku: "CAFE-ESPECIALIDAD-001",
    stock: "",
    status: "",
    images: [placeholder("640x360", "jpeg", "Café de especialidad")],
    categories: ["Bebidas"],
  },
];

/** Report assembled while the generator is walked. */
const report = {
  startedAt: new Date().toISOString(),
  baseURL: BASE_URL || null,
  environment: {
    node: process.version,
    platform: process.platform,
    userAgentHint: "Chromium driven by Playwright",
  },
  inputProducts: PRODUCTS,
  events: {
    console: [],
    pageErrors: [],
    requests: [],
    responses: [],
    requestFailures: [],
    dialogs: [],
    popups: [],
    crashes: [],
    downloads: [],
  },
  actions: [],
  steps: [],
  archives: [],
  browserMetrics: [],
};

/**
 * Records one attempted interaction, keeping the walk usable when a selector
 * no longer matches the current editor markup.
 * @param {string} label Human readable name of the interaction.
 * @param {function(): Promise<object>} action Async interaction to run.
 * @returns {Promise<object|undefined>} The action result, or undefined when it failed.
 */
async function attempt(label, action) {
  try {
    const value = await action();
    report.actions.push({ label, ok: true, at: new Date().toISOString() });
    return value;
  } catch (error) {
    report.actions.push({
      label,
      ok: false,
      at: new Date().toISOString(),
      error: String(error),
    });
    return undefined;
  }
}

/**
 * Turns a step label into a file name safe for every supported platform.
 * @param {string} label Human readable step label.
 * @returns {string} A lower case slug with no whitespace.
 */
function toSlug(label) {
  return label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Waits until the configuration editor island becomes interactive.
 * @param {object} page Playwright page showing the generator.
 * @returns {Promise<void>}
 */
async function waitForEditorHydration(page) {
  await page.waitForFunction(
    () => document.querySelectorAll("astro-island:not([ssr])").length > 0,
  );
}

/**
 * Collects the document level metadata of the current page.
 * @returns {object} DOM, meta tag, link, landmark and storage metadata.
 */
function readDocumentMetadata() {
  const elements = (selector) =>
    Array.from(document.querySelectorAll(selector));
  return {
    readyState: document.readyState,
    url: location.href,
    title: document.title,
    language: document.documentElement.lang,
    characterSet: document.characterSet,
    documentMode: document.compatMode,
    viewport: {
      width: window.innerWidth,
      height: window.innerHeight,
      devicePixelRatio: window.devicePixelRatio,
    },
    userAgent: navigator.userAgent,
    metaTags: elements("meta").map((element) => ({
      name: element.getAttribute("name"),
      property: element.getAttribute("property"),
      httpEquiv: element.getAttribute("http-equiv"),
      content: element.getAttribute("content"),
    })),
    links: elements("link").map((element) => ({
      rel: element.getAttribute("rel"),
      href: element.getAttribute("href"),
      hreflang: element.getAttribute("hreflang"),
      type: element.getAttribute("type"),
    })),
    headings: elements("h1, h2, h3, h4").map((element) => ({
      level: element.tagName,
      text: element.textContent?.trim() ?? "",
    })),
    landmarks: elements("header, nav, main, aside, footer").map((element) => ({
      tag: element.tagName.toLowerCase(),
      label: element.getAttribute("aria-label"),
    })),
    counts: {
      buttons: elements("button").length,
      inputs: elements("input, textarea, select").length,
      links: elements("a").length,
      images: elements("img").length,
      islands: elements("astro-island").length,
      hydratedIslands: elements("astro-island:not([ssr])").length,
    },
    theme: {
      rootClass: document.documentElement.className,
      colorScheme: getComputedStyle(document.documentElement).colorScheme,
      storedPreference: localStorage.getItem("theme"),
    },
    localStorage: Object.fromEntries(
      Object.keys(localStorage).map((key) => [key, localStorage.getItem(key)]),
    ),
    sessionStorage: Object.fromEntries(
      Object.keys(sessionStorage).map((key) => [
        key,
        sessionStorage.getItem(key),
      ]),
    ),
    visibleText: document.body.innerText.slice(0, 4000),
  };
}

/**
 * Collects navigation, resource and paint timing metadata.
 * @returns {object} Performance entries summarized for the report.
 */
function readPerformanceMetadata() {
  const navigation = performance.getEntriesByType("navigation")[0];
  const resources = performance.getEntriesByType("resource");
  const paints = performance.getEntriesByType("paint");
  return {
    navigation: navigation
      ? {
          name: navigation.name,
          type: navigation.type,
          redirectCount: navigation.redirectCount,
          responseEnd: navigation.responseEnd,
          domContentLoaded: navigation.domContentLoadedEventEnd,
          loadEvent: navigation.loadEventEnd,
          duration: navigation.duration,
        }
      : null,
    resourceCount: resources.length,
    resourcesByInitiatorType: resources.reduce((totals, entry) => {
      totals[entry.initiatorType] = (totals[entry.initiatorType] ?? 0) + 1;
      return totals;
    }, {}),
    slowestResources: [...resources]
      .sort((first, second) => second.duration - first.duration)
      .slice(0, 10)
      .map((entry) => ({
        name: entry.name,
        duration: entry.duration,
        transferSize: entry.transferSize,
      })),
    paint: paints.map((entry) => ({
      name: entry.name,
      startTime: entry.startTime,
    })),
    memory: performance.memory
      ? {
          usedJSHeapSize: performance.memory.usedJSHeapSize,
          totalJSHeapSize: performance.memory.totalJSHeapSize,
          jsHeapSizeLimit: performance.memory.jsHeapSizeLimit,
        }
      : null,
  };
}

/**
 * Captures one labelled snapshot of the editor with all its metadata.
 * @param {object} page Playwright page showing the generator.
 * @param {object} context Browser context that owns the page.
 * @param {string} label Human readable name of the captured step.
 */
async function captureStep(page, context, label) {
  const step = {
    label,
    capturedAt: new Date().toISOString(),
    url: page.url(),
  };
  try {
    step.document = await page.evaluate(readDocumentMetadata);
    step.performance = await page.evaluate(readPerformanceMetadata);
    step.accessibility = await page.locator("body").ariaSnapshot();
    step.storageState = await context.storageState();
    step.screenshot = path
      .relative(OUTPUT_ROOT, path.resolve(STEPS_DIR, `${toSlug(label)}.png`))
      .split(path.sep)
      .join("/");
    await page.screenshot({
      path: path.resolve(STEPS_DIR, `${toSlug(label)}.png`),
      fullPage: true,
    });
  } catch (error) {
    step.error = String(error);
  }
  report.steps.push(step);
}

/**
 * Subscribes to every runtime channel that can describe the generator.
 * @param {object} page Playwright page to observe.
 */
function observe(page) {
  page.on("console", (message) => {
    report.events.console.push({
      at: new Date().toISOString(),
      type: message.type(),
      text: message.text(),
      location: message.location(),
    });
  });
  page.on("pageerror", (error) => {
    report.events.pageErrors.push({
      at: new Date().toISOString(),
      message: error.message,
      stack: error.stack,
    });
  });
  page.on("request", (request) => {
    report.events.requests.push({
      at: new Date().toISOString(),
      url: request.url(),
      method: request.method(),
      resourceType: request.resourceType(),
      headers: request.headers(),
      postData: request.postData()?.slice(0, 2000) ?? null,
    });
  });
  page.on("response", (response) => {
    report.events.responses.push({
      at: new Date().toISOString(),
      url: response.url(),
      status: response.status(),
      statusText: response.statusText(),
      resourceType: response.request().resourceType(),
      fromServiceWorker: response.fromServiceWorker(),
      headers: response.headers(),
    });
  });
  page.on("requestfailed", (request) => {
    report.events.requestFailures.push({
      at: new Date().toISOString(),
      url: request.url(),
      method: request.method(),
      resourceType: request.resourceType(),
      failure: request.failure()?.errorText ?? null,
    });
  });
  page.on("dialog", (dialog) => {
    report.events.dialogs.push({
      at: new Date().toISOString(),
      type: dialog.type(),
      message: dialog.message(),
      default: dialog.defaultValue(),
    });
    void dialog.dismiss();
  });
  page.on("popup", (popup) => {
    report.events.popups.push({
      at: new Date().toISOString(),
      url: popup.url(),
    });
  });
  page.on("crash", () => {
    report.events.crashes.push({ at: new Date().toISOString() });
  });
  page.on("download", (download) => {
    report.events.downloads.push({
      at: new Date().toISOString(),
      url: download.url(),
      suggestedFilename: download.suggestedFilename(),
    });
  });
}

/**
 * Downloads the configuration ZIP and extracts every entry to disk.
 * @param {object} page Playwright page showing a valid export view.
 * @param {string} label Label used to name the extraction folder.
 * @returns {Promise<object>} Metadata of the archive and of each entry.
 */
async function captureArchive(page, label) {
  const downloadPromise = page.waitForEvent("download", { timeout: 20000 });
  await page
    .getByRole("button", {
      name: /descargar configuración|download configuration/i,
    })
    .first()
    .click();
  const download = await downloadPromise;
  const fileName = download.suggestedFilename();
  const archivePath = path.resolve(DOWNLOADS_DIR, `${label}-${fileName}`);
  await download.saveAs(archivePath);

  const archive = await JSZip.loadAsync(await readFile(archivePath));
  const extractionRoot = path.resolve(EXTRACTED_DIR, label);
  const entries = [];
  for (const [entryName, entry] of Object.entries(archive.files)) {
    if (entry.dir) {
      continue;
    }
    const segments = entryName
      .split("/")
      .filter((part) => part !== ".." && part !== ".");
    const target = path.resolve(extractionRoot, ...segments);
    if (!target.startsWith(extractionRoot)) {
      continue;
    }
    const content = await entry.async("nodebuffer");
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, content);
    entries.push({
      name: entryName,
      size: content.length,
      extractedTo: path.relative(OUTPUT_ROOT, target).split(path.sep).join("/"),
    });
  }

  const result = {
    label,
    suggestedFilename: fileName,
    archive: path.relative(OUTPUT_ROOT, archivePath).split(path.sep).join("/"),
    extractedFolder: path
      .relative(OUTPUT_ROOT, extractionRoot)
      .split(path.sep)
      .join("/"),
    entries,
  };
  report.archives.push(result);
  return result;
}

/**
 * Enters one product with a varied set of values through the editor.
 * @param {object} page Playwright page showing the editor.
 * @param {object} product Product data to enter.
 * @param {boolean} continueAfter Whether to open the next empty product.
 * @returns {Promise<void>}
 */
async function addProduct(page, product, continueAfter) {
  await page.getByLabel(/nombre del producto|product name/i).fill(product.name);
  await page.getByLabel(/precio|price/i).fill(product.price);
  await page
    .getByLabel(/descripción corta|short description/i)
    .fill(product.shortDescription);
  if (product.longDescription) {
    await page
      .getByLabel(/descripción larga|long description/i)
      .fill(product.longDescription);
  }
  if (product.stock) {
    await page.getByLabel(/stock/i).fill(product.stock);
  }
  if (product.sku) {
    await page.getByLabel(/código \(sku\)|sku/i).fill(product.sku);
  }
  if (product.status) {
    await page.getByRole("combobox", { name: /estado|status/i }).click();
    await page
      .getByRole("option", { name: product.status, exact: true })
      .click();
  }
  if (product.images.length > 0) {
    await page
      .getByLabel(/galería de imágenes|image gallery/i)
      .fill(product.images.join("\n"));
    await page
      .getByLabel(/imagen principal|main image/i)
      .fill(product.images[0]);
  }
  for (const category of product.categories) {
    const input = page.getByLabel(/categoría|category/i).first();
    const escaped = category.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    await input.click();
    await input.fill(category);
    await page
      .getByRole("option", { name: new RegExp(escaped) })
      .first()
      .click();
  }
  if (continueAfter) {
    await page
      .getByRole("button", { name: /añadir y continuar|add and continue/i })
      .click();
  }
}

/**
 * Checks whether an HTTP endpoint answers successfully.
 * @param {string} url Candidate server URL.
 * @returns {Promise<boolean>} True when the endpoint answers successfully.
 */
async function isReachable(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(1500) });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Reuses a running server or starts an Astro dev server for the walk.
 * @returns {Promise<object|null>} Server handle and log, or null when reusing one.
 */
async function startServer() {
  if (BASE_URL) {
    return null;
  }
  for (const candidate of [`http://localhost:4321`, `http://${HOST}:4321`]) {
    if (await isReachable(candidate)) {
      BASE_URL = candidate;
      report.baseURL = BASE_URL;
      return null;
    }
  }
  BASE_URL = `http://${HOST}:${PORT}`;
  report.baseURL = BASE_URL;
  const child = spawn(
    "pnpm",
    ["dev", "--port", String(PORT), "--host", HOST, "--force"],
    {
      cwd: PACKAGE_ROOT,
      shell: true,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  const log = [];
  child.stdout.on("data", (chunk) => log.push(chunk.toString()));
  child.stderr.on("data", (chunk) => log.push(chunk.toString()));
  for (let attempt = 0; attempt < 90; attempt += 1) {
    if (await isReachable(BASE_URL)) {
      return { child, log };
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`The dev server did not start at ${BASE_URL}`);
}

/**
 * Stops the dev server started by this script.
 * @param {object} server Server handle returned by startServer.
 */
async function stopServer(server) {
  if (!server) {
    return;
  }
  await writeFile(path.resolve(OUTPUT_ROOT, "server.log"), server.log.join(""));
  if (process.platform === "win32") {
    spawn("taskkill", ["/PID", String(server.child.pid), "/T", "/F"], {
      shell: true,
      stdio: "ignore",
    });
    return;
  }
  server.child.kill("SIGTERM");
}

/**
 * Walks the generator, adds the products and writes the metadata report.
 */
async function main() {
  await mkdir(STEPS_DIR, { recursive: true });
  await mkdir(DOWNLOADS_DIR, { recursive: true });
  await mkdir(EXTRACTED_DIR, { recursive: true });

  const server = await startServer();
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ baseURL: BASE_URL });
  const page = await context.newPage();
  observe(page);
  let jsonArchive;
  let yamlArchive;

  try {
    await attempt("open the Spanish editor", async () => {
      await page.goto("/es/", { waitUntil: "networkidle" });
      await waitForEditorHydration(page);
    });
    await captureStep(page, context, "editor before adding products");

    await attempt("fill the site configuration", async () => {
      await page.getByLabel(/nombre del sitio/i).fill("Panadería María");
      await page
        .getByLabel(/correo electrónico de contacto/i)
        .fill("hola@panaderia.com");
    });

    await attempt("open the first product", async () => {
      await page
        .getByRole("button", { name: /añadir producto/i })
        .first()
        .click();
    });

    for (const [index, product] of PRODUCTS.entries()) {
      const continueAfter = index < PRODUCTS.length - 1;
      await attempt(`add product ${index + 1}: ${product.name}`, () =>
        addProduct(page, product, continueAfter),
      );
      await captureStep(page, context, `product ${index + 1}: ${product.name}`);
    }

    await attempt("open the export view", async () => {
      await page
        .getByRole("button", { name: /exportar/i, exact: true })
        .first()
        .click();
    });
    jsonArchive = await attempt("download and extract the JSON ZIP", () =>
      captureArchive(page, "json"),
    );
    await captureStep(page, context, "after JSON ZIP download");

    await attempt("switch the export format to YAML", async () => {
      await page.getByLabel(/formato|format/i).click();
      await page.getByRole("option", { name: /yaml/i }).click();
    });
    yamlArchive = await attempt("download and extract the YAML ZIP", () =>
      captureArchive(page, "yaml"),
    );
    await captureStep(page, context, "after YAML ZIP download");

    const client = await context.newCDPSession(page);
    await client.send("Performance.enable");
    const metrics = await client.send("Performance.getMetrics");
    report.browserMetrics.push({
      capturedAt: new Date().toISOString(),
      metrics: metrics.metrics,
    });
  } finally {
    report.finishedAt = new Date().toISOString();
    await writeFile(
      path.resolve(OUTPUT_ROOT, "report.json"),
      `${JSON.stringify(report, null, 2)}\n`,
    );
    await browser.close();
    await stopServer(server);
  }

  const failedActions = report.actions.filter((action) => !action.ok);
  const failedSteps = report.steps.filter((step) => step.error);
  console.log(
    `Metadata report: ${path.relative(process.cwd(), path.resolve(OUTPUT_ROOT, "report.json"))}`,
  );
  console.log(
    `Screenshots: ${report.steps.length}, console messages: ${report.events.console.length}, requests: ${report.events.requests.length}`,
  );
  console.log(
    `Archives: ${report.archives.length} (${report.archives.map((item) => item.suggestedFilename).join(", ")})`,
  );
  console.log(
    `Failed actions: ${failedActions.length}, failed steps: ${failedSteps.length}`,
  );
  for (const action of failedActions) {
    console.warn(`  action failed: ${action.label}: ${action.error}`);
  }
  for (const step of failedSteps) {
    console.warn(`  step failed: ${step.label}: ${step.error}`);
  }
  if (!jsonArchive || !yamlArchive) {
    console.warn("At least one configuration ZIP could not be captured.");
  }
}

await main();
