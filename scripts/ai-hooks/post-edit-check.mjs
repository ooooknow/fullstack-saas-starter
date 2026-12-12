#!/usr/bin/env node
/**
 * post-edit-check.mjs — 多技术栈自适应 PostToolUse Hook（Warn / Block 双级门禁）
 *
 * 硬阻断（exit 2，除非传 --warn-only）：
 *   1. 明文密钥 / 私钥 / API Key / JWT 泄露（含 .env.production）
 *   2. 手改生成物文件（由 stack-profile + flavor-patterns 驱动）
 *   3. 迁移或 SQL 中含未带 `-- allow-destructive` 豁免的破坏性 DDL（DROP TABLE/COLUMN / TRUNCATE）
 *   4. 传 --strict-contract 时契约同步漂移
 *
 * 软提醒（exit 0）：
 *   - `as any`、Python async 阻塞调用、已装 flavor 专属规范、High Risk 链路提醒
 */
import { execSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { recordEvents } from './lib/metrics.mjs';
import { loadStackPatterns } from './lib/stack-patterns.mjs';
import { CODE_SENSITIVE_PATTERNS, findDestructiveDdl, findSensitiveHits } from './lib/sensitive-patterns.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const CWD_ARG = process.argv.find(a => a.startsWith('--cwd='))?.slice('--cwd='.length);
const ROOT = CWD_ARG ? resolve(CWD_ARG) : resolve(join(__dirname, '..', '..'));
const WARN_ONLY = process.argv.includes('--warn-only');
const STRICT_CONTRACT = process.argv.includes('--strict-contract');

function runGit(args) {
  try {
    return execSync(`git ${args}`, { cwd: ROOT, encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] });
  } catch {
    return '';
  }
}

function getChangedFiles() {
  const out = [
    runGit('diff --name-only --cached'),
    runGit('diff --name-only'),
    runGit('ls-files --others --exclude-standard'),
  ].join('\n');
  return [...new Set(out.split('\n').map(f => f.trim()).filter(Boolean))];
}

function readRel(relPath) {
  try {
    return readFileSync(join(ROOT, relPath), 'utf-8');
  } catch {
    return '';
  }
}

const SCAN_PREFIXES = ['src/', 'apps/', 'packages/', 'server/', 'web/', 'mcp_server/', 'gateway-java/', 'eval/', 'migrations/', 'prisma/', 'drizzle/', 'db/'];
const SECRET_SKIP_RE = /(?:^|\/)(?:sensitive-patterns\.mjs|.*\.example|.*\.md|.*\.lock)$|\.test\.|\.spec\./i;

function norm(f) {
  return f.replace(/\\/g, '/');
}

function isScannable(f) {
  const n = norm(f);
  if (n.includes('node_modules/') || n.includes('/dist/') || n.includes('/.next/')) return false;
  return SCAN_PREFIXES.some(p => n.startsWith(p));
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function main() {
  const files = getChangedFiles();
  if (files.length === 0) process.exit(0);

  const patterns = loadStackPatterns(ROOT);
  const blocks = [];
  const warnings = [];
  const codeFiles = files.filter(isScannable);

  for (const f of files) {
    const n = norm(f);

    // Block 1: 生成物禁手改
    if (patterns.generatedFiles.some(g => n.includes(g))) {
      blocks.push({
        level: 'block',
        rule: '生成文件手改',
        file: n,
        msg: `[生成文件] ${n}：禁止直接手改，请修改源定义后重跑生成脚本`,
      });
    }

    // Block 2: .env.production 或明文密钥/私钥泄露
    if (/(?:^|\/)\.env\.production(?:\.local)?$/i.test(n)) {
      blocks.push({
        level: 'block',
        rule: '敏感信息',
        file: n,
        detail: '.env.production',
        msg: `[密钥红线] ${n}：严禁修改或提交生产环境变量文件`,
      });
    } else if (!SECRET_SKIP_RE.test(n) && !n.includes('node_modules/')) {
      const content = readRel(n);
      if (content) {
        const secretHits = findSensitiveHits(content, CODE_SENSITIVE_PATTERNS);
        for (const hit of secretHits) {
          blocks.push({
            level: 'block',
            rule: '敏感信息',
            file: n,
            detail: hit,
            msg: `[密钥红线] ${n}：检测到 ${hit}，禁止将明文凭证写入仓库`,
          });
        }
      }
    }

    // Block 3: SQL / 迁移中的未豁免破坏性 DDL
    if (n.endsWith('.sql') || patterns.migrationDirs.some(d => n.includes(d))) {
      const content = readRel(n);
      if (content) {
        const ddlHits = findDestructiveDdl(content);
        for (const hit of ddlHits) {
          blocks.push({
            level: 'block',
            rule: '破坏性DDL',
            file: n,
            detail: `L${hit.line}`,
            msg: `[破坏性DDL] ${n}:${hit.line}：检测到未豁免破坏性语句（${hit.text}）。请改用 Expand-Contract，或经人工评审后在该行/前一行添加 \`-- allow-destructive\` 豁免注释`,
          });
        }
      }
    }
  }

  // Block 4（可选严格模式）：契约漂移
  if (STRICT_CONTRACT) {
    const contractScript = join(ROOT, 'scripts', 'contract-sync.mjs');
    const manifest = join(ROOT, 'scripts', 'contract-sync.manifest.json');
    if (existsSync(contractScript) && existsSync(manifest)) {
      const r = spawnSync(process.execPath, [contractScript, '--check', '--strict'], { cwd: ROOT, encoding: 'utf8' });
      if (r.status !== 0) {
        blocks.push({
          level: 'block',
          rule: '契约漂移',
          detail: 'contract-sync --check --strict',
          msg: '[契约红线] 检测到共享契约与副本存在漂移，请运行 `npm run sync:contract` 同步后再继续',
        });
      }
    }
  }

  // Warn 级别检查（不打断心流）
  for (const f of codeFiles) {
    const content = readRel(f);
    if (!content) continue;
    const n = norm(f);

    if (/\.(ts|tsx|js|jsx)$/.test(n) && /\bas\s+any\b/.test(content)) {
      warnings.push({ level: 'warning', rule: 'as-any', file: n, msg: `[类型] ${n}：检测到 \`as any\`，请使用精确类型或收窄` });
    }

    if (patterns.componentExt && n.endsWith(patterns.componentExt) && patterns.componentScriptStyle
        && !content.includes(patterns.componentScriptStyle)) {
      warnings.push({
        level: 'warning',
        rule: 'component-script-style',
        file: n,
        msg: `[组件规范] ${n}：应使用 ${patterns.componentScriptStyle}`,
      });
    }

    for (const src of patterns.forbiddenDirectApis) {
      if (new RegExp(src).test(content)) {
        warnings.push({ level: 'warning', rule: 'forbidden-direct-api', file: n, msg: `[跨层调用] ${n}：禁止页面直连底层请求 API（${src}）` });
      }
    }

    if (patterns.browserGlobals.length) {
      const bridge = patterns.nativeBridgeDir || '__no_native_bridge__';
      for (const g of patterns.browserGlobals) {
        if (new RegExp(`\\b${escapeRe(g)}\\b`).test(content) && !n.includes(bridge)) {
          warnings.push({
            level: 'warning',
            rule: 'platform-global-not-isolated',
            file: n,
            msg: `[平台兼容] ${n}：检测到 ${g}，需在能力收敛层隔离`,
          });
        }
      }
    }

    if (/\.py$/.test(n) && /async\s+def\s+/.test(content) && /\b(?:requests\.(?:get|post|put|delete)|time\.sleep)\s*\(/.test(content)) {
      warnings.push({
        level: 'warning',
        rule: 'python-async-blocking',
        file: n,
        msg: `[异步阻塞] ${n}：async 中使用同步 requests/time.sleep，请改用异步客户端 / asyncio.sleep`,
      });
    }

    if (/\.java$/.test(n) && /\b(?:Mono|Flux|ServerSentEvent)\b/.test(content) && /\.block\s*\(/.test(content)) {
      warnings.push({
        level: 'warning',
        rule: 'java-webflux-blocking',
        file: n,
        msg: `[WebFlux阻塞] ${n}：响应式链路中检测到 .block()，禁止阻塞 Reactor 事件循环线程`,
      });
    }

    if (patterns.migrationDirs.some(d => n.includes(d)) || patterns.ormExts.some(e => n.endsWith(e)) || n.endsWith('.sql')) {
      warnings.push({
        level: 'warning',
        rule: 'High Risk',
        file: n,
        msg: `[High Risk] ${n}：命中迁移 / SQL / ORM 链路，交付时标明 High Risk 并附验证与回滚重点`,
      });
    }
  }

  if (patterns.pageDirs.length && patterns.routeConfigFiles.length) {
    const pageFiles = codeFiles.filter(f => patterns.pageDirs.some(d => norm(f).includes(d)) && /\.vue$|\.nvue$|\.tsx?$/.test(norm(f)));
    if (pageFiles.length > 0 && !files.some(f => patterns.routeConfigFiles.some(rc => norm(f).endsWith(rc)))) {
      warnings.push({
        level: 'warning',
        rule: '页面未登记路由配置源',
        msg: `[路由] 新增/改动页面 ${pageFiles.length} 个，请确认是否同步登记 ${patterns.routeConfigFiles.join(' / ')}`,
      });
    }
  }

  recordEvents('PostToolUse', [...blocks, ...warnings].map(v => ({ level: v.level, rule: v.rule, file: v.file, detail: v.detail })));

  if (warnings.length > 0) {
    console.warn('\n⚠️  AI Hook [PostToolUse] 质量检测提示：\n');
    for (const v of warnings) console.warn(`  - ${v.msg}`);
  }

  if (blocks.length > 0) {
    console.error('\n⛔ AI Hook [PostToolUse] 触发硬门禁阻断：\n');
    for (const b of blocks) console.error(`  - ${b.msg}`);
    process.exit(WARN_ONLY ? 0 : 2);
  }

  process.exit(0);
}

main();
