import { renderToStaticMarkup } from "react-dom/server";
import { readFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { Invitation } from "../../features/invitation/engine/renderer";
import { registry } from "../../features/invitation/templates/registry";
import type { Template } from "../../features/invitation/schemas/template";

export async function render(template: Template, file: string) {
  const art = registry.get(template.metadata.id).media.background;
  if (template.media.background !== art)
    throw new Error("unexpected-background");
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    env: { PATH: process.env.PATH, HOME: process.env.HOME },
  });
  try {
    const page = await browser.newPage({
      javaScriptEnabled: false,
      viewport: { width: 520, height: 800 },
      reducedMotion: "reduce",
    });
    const css = (await readFile("app/globals.css", "utf8")).replace(
      '@import "tailwindcss";',
      "",
    );
    const html = renderToStaticMarkup(<Invitation template={template} />);
    const fonts = ["dm-sans", "cormorant-garamond"]
      .map(
        (name, i) =>
          `@font-face{font-family:"${i ? "Cormorant Garamond Variable" : "DM Sans Variable"}";src:url("/${name}.woff2");font-weight:100 900}`,
      )
      .join("");
    await page.route("**/*", (route) => {
      const url = route.request().url();
      if (url === "http://offline.invalid/")
        return route.fulfill({
          contentType: "text/html",
          body: `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none';img-src 'self';font-src 'self';style-src 'unsafe-inline'"><style>*{box-sizing:border-box;margin:0;padding:0}${css}${fonts}</style><main class="preview" style="width:520px">${html}</main>`,
        });
      if (url === "http://offline.invalid" + art)
        return route.fulfill({ path: "public" + art });
      for (const font of ["dm-sans", "cormorant-garamond"])
        if (url === "http://offline.invalid/" + font + ".woff2")
          return route.fulfill({
            path:
              "node_modules/@fontsource-variable/" +
              font +
              "/files/" +
              font +
              "-latin-wght-normal.woff2",
          });
      return route.abort();
    });
    await page.goto("http://offline.invalid/", { waitUntil: "networkidle" });
    await page
      .locator(".paper")
      .screenshot({ path: file, animations: "disabled" });
  } finally {
    await browser.close();
  }
}
