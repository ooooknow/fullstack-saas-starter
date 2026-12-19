#!/usr/bin/env node
/**
 * Block personal or infrastructure identifiers from leaking into documentation.
 *
 * The repository is public-facing; docs must use placeholders such as
 * `<workbench-host>` instead of real LAN/Tailscale addresses, personal
 * mailboxes, account IDs or credentials.
 *
 * Usage:
 *   node scripts/check-docs-sanitize.mjs
 *   node scripts/check-docs-sanitize.mjs --self-test
 */

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const ALLOWED_EMAIL_DOMAINS = new Set(["example.com", "example.org", "example.net", "yourdomain.com", "monoops.local", "starter.local"]);
const DISALLOWED_EMAIL_TLDS = new Set(["png", "jpg", "jpeg", "gif", "svg", "webp", "ico", "js", "css", "json", "md"]);
const ALLOWED_CIDRS = new Set([
  "10.0.0.0/8",
  "172.16.0.0/12",
  "192.168.0.0/16",
  "100.64.0.0/10",
  "169.254.0.0/16",
  "fc00::/7",
  "fe80::/10",
]);

const CHECKS = [
  {
    name: "private-ip",
    pattern:
      /\b(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|100\.(?:6[4-9]|[7-9]\d|1[0-1]\d|12[0-7])\.\d{1,3}\.\d{1,3}|169\.254\.\d{1,3}\.\d{1,3}|f[cd][0-9a-f]{2}:[0-9a-f:]+|fe[89ab][0-9a-f]:[0-9a-f:]+)\b/gi,
    hint: "use <workbench-host> instead of LAN/Tailscale addresses",
    allow: (match, line) => [...ALLOWED_CIDRS].some((cidr) => cidr.startsWith(`${match}/`) && line.includes(cidr)),
  },
  {
    name: "personal-domain",
    pattern: /\bowenyuan\.dev\b/gi,
    hint: "use <workbench-host> / <public-host> placeholders",
  },
  {
    name: "personal-email",
    pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    hint: "use <workbench-mailbox> / user@example.com instead of a real mailbox",
    allow: (match) => {
      const domain = match.split("@")[1]?.toLowerCase() ?? "";
      const tld = domain.split(".").pop() ?? "";
      if (domain === "github.com" || DISALLOWED_EMAIL_TLDS.has(tld)) return true;
      return [...ALLOWED_EMAIL_DOMAINS].some(
        (allowed) => domain === allowed || domain.endsWith(`.${allowed}`),
      );
    },
  },
  {
    name: "account-id",
    pattern: /\b[0-9a-f]{32}\b/gi,
    hint: "replace Cloudflare account/tunnel IDs with placeholders",
  },
  {
    name: "secret",
    pattern:
      /\b(?:sk-(?:live|test|proj)-[A-Za-z0-9_-]{12,}|sk_live_[A-Za-z0-9]{12,}|whsec_[A-Za-z0-9+/=]{16,}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|re_[A-Za-z0-9]{20,}|tskey-[A-Za-z0-9-]{12,}|xox[baprs]-[A-Za-z0-9-]{10,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})\b/g,
    hint: "remove credentials; document only the env var name",
  },
  {
    name: "private-key",
    pattern: /-----BEGIN (?:PGP PRIVATE KEY BLOCK|(?:[A-Z0-9 ]+ )?PRIVATE KEY)-----/g,
    hint: "never commit PEM private keys",
  },
];

export function scanText(text) {
  const findings = [];
  const lines = text.split("\n");
  for (const [index, line] of lines.entries()) {
    for (const check of CHECKS) {
      check.pattern.lastIndex = 0;
      for (const match of line.matchAll(check.pattern)) {
        const value = match[0];
        if (check.allow?.(value, line)) continue;
        findings.push({ line: index + 1, rule: check.name, value, hint: check.hint });
      }
    }
  }
  return findings;
}

const EXCLUDED_PREFIXES = [".agents/", ".claude/", ".codebuddy/", ".cursor/", ".trae/"];

function listFiles() {
  return execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], {
    encoding: "utf8",
  })
    .split("\n")
    .filter((file) => /\.(?:md|mdx)$/.test(file))
    .filter((file) => !EXCLUDED_PREFIXES.some((prefix) => file.startsWith(prefix)));
}

function runSelfTest() {
  const jwtSample = ["eyJhbGciOiJIUzI1NiJ9", "eyJzdWIiOiIxMjM0NTY3ODkwIn0", "signature123"].join(".");
  const cases = [
    ["http://192.168.1.10:3100", "private-ip"],
    ["http://100.71.109.3/api", "private-ip"],
    ["http://[fd00::1]:3100", "private-ip"],
    ["http://192.168.1.10/80 is not a CIDR", "private-ip"],
    ["mail alice@personal.test", "personal-email"],
    ["site https://monoops.owenyuan.dev", "personal-domain"],
    ["token 0123456789abcdef0123456789abcdef", "account-id"],
    ["key sk-proj-abcdefghijklmnop", "secret"],
    ["key github_pat_abcdefghijklmnopqrst", "secret"],
    [`key ${jwtSample}`, "secret"],
    ["-----BEGIN ENCRYPTED PRIVATE KEY-----", "private-key"],
  ];
  for (const [text, rule] of cases) {
    if (!scanText(text).some((finding) => finding.rule === rule)) {
      console.error(`Self-test failed: ${rule} did not match ${text}`);
      process.exit(1);
    }
  }
  const safeCases = [
    "hello@example.com",
    "user@sub.example.net",
    "icon@2x.png",
    "noreply@github.com",
    "http://<workbench-host>:3100",
    "10.0.0.0/8 is a documentation CIDR",
    "order 1234567890123456",
  ];
  for (const safe of safeCases) {
    if (scanText(safe).length > 0) {
      console.error(`Self-test failed: ${safe} should be allowed`);
      process.exit(1);
    }
  }
  console.log("docs-sanitize self-test passed");
}

function main() {
  if (process.argv.includes("--self-test")) {
    runSelfTest();
    return;
  }

  const files = listFiles();
  let violationCount = 0;
  for (const file of files) {
    const findings = scanText(readFileSync(file, "utf8"));
    if (findings.length === 0) continue;
    for (const finding of findings) {
      console.error(
        `${file}:${finding.line} [${finding.rule}] ${finding.value} — ${finding.hint}`,
      );
      violationCount += 1;
    }
  }

  if (violationCount > 0) {
    console.error(`\nDocumentation sanitize check failed: ${violationCount} issue(s).`);
    console.error("Replace identifiers with placeholders before committing.");
    process.exit(1);
  }
  console.log(`Documentation sanitize check passed (${files.length} files).`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
