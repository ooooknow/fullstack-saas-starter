#!/usr/bin/env node
/**
 * post-edit-check.mjs — 多技术栈自适应 PostToolUse Hook
 *
 * 所有具体框架标识符来自 .agents/presets/flavor-patterns.json，按 stack-profile.flavors 合并。
 * 未安装对应 flavor 时该规则不启用，消除纯 Web / 后端仓库误报。
 * 通用规则（生成物手改 / as any / 高风险链路）始终启用。
 */
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { recordEvents } from './lib/metrics.mjs';
import { loadStackPatterns } from './lib/stack-patterns.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..', '..');

function runGit(args) {
  try {
    return execSync(`git ${args}`, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] });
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

function readFile(relPath) {
  try {
    return readFileSync(relPath, 'utf-8');
  } catch {
    return '';
  }
}

const SCAN_PREFIXES = ['src/', 'apps/', 'packages/', 'server/', 'web/', 'mcp_server/'];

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
  const violations = [];
  const codeFiles = files.filter(isScannable);

  for (const f of files) {
    const n = norm(f);
    // 通用：生成物禁手改（具体清单由 flavor 注入）
    if (patterns.generatedFiles.some(g => n.includes(g))) {
      violations.push({
        rule: '生成文件手改',
        file: n,
        msg: `[生成文件] ${n}：禁止直接手改，请修改源定义后重跑生成脚本`,
      });
    }
  }

  for (const f of codeFiles) {
    const content = readFile(f);
    if (!content) continue;
    const n = norm(f);

    // 通用：禁止无意义 as any
    if (/\.(ts|tsx|js|jsx)$/.test(n) && /\bas\s+any\b/.test(content)) {
      violations.push({ rule: 'as-any', file: n, msg: `[类型] ${n}：检测到 \`as any\`，请使用精确类型或收窄` });
    }

    // 配置驱动：组件脚本写法（仅装了对应组件栈时）
    if (patterns.componentExt && n.endsWith(patterns.componentExt) && patterns.componentScriptStyle
        && !content.includes(patterns.componentScriptStyle)) {
      violations.push({
        rule: 'component-script-style',
        file: n,
        msg: `[组件规范] ${n}：应使用 ${patterns.componentScriptStyle}`,
      });
    }

    // 配置驱动：禁止页面直连平台请求 API
    for (const src of patterns.forbiddenDirectApis) {
      if (new RegExp(src).test(content)) {
        violations.push({ rule: 'forbidden-direct-api', file: n, msg: `[跨层调用] ${n}：禁止页面直连底层请求 API（${src}）` });
      }
    }

    // 配置驱动：平台专属全局对象必须隔离
    if (patterns.browserGlobals.length) {
      const bridge = patterns.nativeBridgeDir ? patterns.nativeBridgeDir : '__no_native_bridge__';
      for (const g of patterns.browserGlobals) {
        if (new RegExp(`\\b${escapeRe(g)}\\b`).test(content) && !n.includes(bridge)) {
          violations.push({
            rule: 'platform-global-not-isolated',
            file: n,
            msg: `[平台兼容] ${n}：检测到 ${g}，需在能力收敛层隔离`,
          });
        }
      }
    }

    // 通用：异步函数内同步阻塞调用
    if (/\.py$/.test(n) && /async\s+def\s+/.test(content) && /\b(?:requests\.(?:get|post|put|delete)|time\.sleep)\s*\(/.test(content)) {
      violations.push({
        rule: 'python-async-blocking',
        file: n,
        msg: `[异步阻塞] ${n}：async 中使用同步 requests/time.sleep，请改用异步客户端 / asyncio.sleep`,
      });
    }

    // 配置驱动：高风险链路（迁移目录 / ORM 文件 / SQL）
    if (patterns.migrationDirs.some(d => n.includes(d)) || patterns.ormExts.some(e => n.endsWith(e)) || n.endsWith('.sql')) {
      violations.push({
        rule: 'High Risk',
        file: n,
        msg: `[High Risk] ${n}：命中迁移 / SQL / ORM 链路，交付时标记 High Risk 并列出验证与人工复核重点。`,
      });
    }
  }

  // 配置驱动：新增页面是否登记路由配置源
  if (patterns.pageDirs.length && patterns.routeConfigFiles.length) {
    const pageFiles = codeFiles.filter(f => patterns.pageDirs.some(d => norm(f).includes(d)) && /\.vue$|\.nvue$|\.tsx?$/.test(norm(f)));
    if (pageFiles.length > 0 && !files.some(f => patterns.routeConfigFiles.some(rc => norm(f).endsWith(rc)))) {
      violations.push({
        rule: '页面未登记路由配置源',
        msg: `[路由] 新增/改动页面 ${pageFiles.length} 个，请确认是否需同步登记 ${patterns.routeConfigFiles.join(' / ')}`,
      });
    }
  }

  recordEvents('PostToolUse', violations.map(v => ({ rule: v.rule, file: v.file, detail: v.detail })));

  if (violations.length > 0) {
    console.warn('\n⚠️  AI Hook [PostToolUse] 质量检测提示：\n');
    for (const v of violations) console.warn(`  - ${v.msg}`);
  }
  process.exit(0);
}

main();
