#!/usr/bin/env node
/**
 * Audit installed dependency licenses from pnpm's lockfile graph.
 *
 * Policy: the MonoOps core is MIT. Strong copyleft (AGPL/GPL/SSPL) is not
 * allowed in the dependency tree. LGPL is reported as a warning because it is
 * dynamically linked; AGPL sidecars must stay external containers.
 */

import { execFileSync } from "node:child_process";

const DENIED_PATTERN = /(^|[^L])GPL|SSPL/i;
const WARN_PATTERN = /LGPL|MPL|EPL|CDDL/i;

function isDenied(license) {
  return DENIED_PATTERN.test(license);
}

function isWarned(license) {
  return WARN_PATTERN.test(license);
}

function readLicenses() {
  try {
    const output = execFileSync("pnpm", ["licenses", "list", "--json"], {
      encoding: "utf8",
      maxBuffer: 32 * 1024 * 1024,
    });
    return JSON.parse(output);
  } catch (error) {
    console.error("Unable to read pnpm license inventory. Run pnpm install first.");
    throw error;
  }
}

const inventory = readLicenses();
const denied = [];
const warned = [];
let packageCount = 0;

for (const [license, packages] of Object.entries(inventory)) {
  for (const pkg of packages) {
    packageCount += 1;
    const entry = `${pkg.name}@${pkg.versions.join(",")} (${license})`;
    if (isDenied(license)) denied.push(entry);
    else if (isWarned(license)) warned.push(entry);
  }
}

console.log(`Audited ${packageCount} dependency entries across ${Object.keys(inventory).length} license groups.`);

if (warned.length > 0) {
  console.warn("\nWeak-copyleft / notice-required dependencies:");
  for (const entry of warned) console.warn(`  ⚠ ${entry}`);
}

if (denied.length > 0) {
  console.error("\nStrong-copyleft dependencies are not allowed in the MIT core:");
  for (const entry of denied) console.error(`  ✗ ${entry}`);
  console.error("\nMove the dependency behind an isolated service boundary before release.");
  process.exit(1);
}

console.log("\n✓ No AGPL / GPL / SSPL dependency in the core graph.");
