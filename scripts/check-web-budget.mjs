#!/usr/bin/env node
/**
 * check-web-budget.mjs — Web/Admin gzip 体积预算门禁。
 * 需先执行 `pnpm build`，再运行本脚本。
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const WEB_DIRS = ["apps/web/.next/static"];
const ADMIN_DIRS = ["apps/admin/dist/assets"];
const BUDGETS_KB = {
  "web:js-total": 700,
  "admin:js-total": 220,
};

function listJsFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...listJsFiles(full));
    else if (entry.name.endsWith(".js")) files.push(full);
  }
  return files;
}

function gzipKb(file) {
  return zlib.gzipSync(fs.readFileSync(file)).length / 1024;
}

function totalKb(dirs) {
  return dirs.flatMap(listJsFiles).reduce((sum, file) => sum + gzipKb(file), 0);
}

const webKb = totalKb(WEB_DIRS);
const adminKb = totalKb(ADMIN_DIRS);
const rows = [
  ["web:js-total", webKb],
  ["admin:js-total", adminKb],
];

let failed = false;
for (const [name, actual] of rows) {
  const budget = BUDGETS_KB[name];
  const ok = actual <= budget;
  if (!ok) failed = true;
  console.log(`${ok ? "✓" : "✗"} ${name}: ${actual.toFixed(1)} KB / ${budget} KB`);
}

if (webKb === 0 && adminKb === 0) {
  console.error("Missing build output. Run `pnpm build` first.");
  process.exit(1);
}

if (failed) process.exit(1);
