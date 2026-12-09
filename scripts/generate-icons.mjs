// Gera os ícones PNG da PWA a partir dos SVG em public/icons. Uso: node scripts/generate-icons.mjs public/icons
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
const dir = process.argv[2];
const b = await chromium.launch();
const p = await b.newPage({ deviceScaleFactor: 1 });
for (const [src, out, size] of [["icon.svg","icon-192.png",192],["icon.svg","icon-512.png",512],["icon-maskable.svg","icon-maskable-512.png",512],["icon-maskable.svg","apple-touch-icon.png",180],["icon.svg","favicon-32.png",32]]) {
  const svg = readFileSync(`${dir}/${src}`, "utf8");
  await p.setViewportSize({ width: size, height: size });
  await p.setContent(`<html><body style="margin:0;background:transparent">${svg.replace("<svg ", `<svg width="${size}" height="${size}" `)}</body></html>`);
  await p.screenshot({ path: `${dir}/${out}`, omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
}
await b.close();
