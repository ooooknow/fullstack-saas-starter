#!/usr/bin/env node
/**
 * contract-check.mjs — 契约字典/枚举 vs 前端类型 的四态 diff（fail loud）
 *
 * 来自生产项目验证的核对机制：
 *   一致 / 出入 / 子集视图 / 已知分歧
 *   - 「实现有·契约无」= 前端造了后端没有的值 → 恒红（最危险）
 *   - 解析失败 exit 2，禁止静默跳过
 *   - subsetAllowed / knownDivergence 按配置降级
 *
 * 用法：
 *   node scripts/contract-check.mjs --config scripts/contract-check.manifest.json
 *   node scripts/contract-check.mjs --config <manifest> --scope admin --json
 *
 * manifest 形态：
 * {
 *   "pairs": [
 *     { "name": "订单状态", "side": "admin",
 *       "contractType": "ts-dict", "contract": "src/contracts/literals.ts",
 *       "contractDict": "OrderStatus", "ts": "src/types/order.d.ts",
 *       "tsType": "OrderStatus", "subsetAllowed": true }
 *   ]
 * }
 * 默认形态：contract 指向 md，enumKey 为捕获值列表的正则（捕获组 1）。
 */
import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

function arg(name, fallback = null) {
  const i = process.argv.indexOf(name);
  return i !== -1 ? process.argv[i + 1] : fallback;
}
const CONFIG = arg('--config', 'scripts/contract-check.manifest.json');
const SCOPE = arg('--scope', null);
const JSON_OUT = process.argv.includes('--json');

function fail(msg, code = 2) {
  console.error(`[contract-check] ${msg}`);
  process.exit(code);
}

function valuesFromLiteralBlock(src, key) {
  // export const Key = { A: 'a', B: 'b' } as const / export enum Key { A = 'a' }
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(
    `(?:export\\s+)?(?:const|enum|type)\\s+${escaped}\\s*(?::[^=]+)?=\\s*\\{([\\s\\S]*?)\\}|enum\\s+${escaped}\\s*\\{([\\s\\S]*?)\\}`,
    'm'
  );
  const m = re.exec(src);
  if (!m) return null;
  const body = m[1] ?? m[2] ?? '';
  const vals = [...body.matchAll(/[:=]\s*['"`]([^'"`]+)['"`]|(?:^|[,{\s])([A-Z][A-Z0-9_]*)\s*(?=[,}\s=])/gm)]
    .map(x => x[1] ?? x[2])
    .filter(Boolean);
  return vals.length ? [...new Set(vals)] : null;
}

function valuesFromUnion(src, typeName) {
  const short = typeName.split('.').pop();
  const escaped = short.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?:export\\s+)?type\\s+${escaped}\\s*=\\s*([^;]+);?`, 'm');
  const m = re.exec(src);
  if (!m) return null;
  const vals = [...m[1].matchAll(/['"`]([^'"`]+)['"`]/g)].map(x => x[1]);
  return vals.length ? [...new Set(vals)] : null;
}

function readValues(pair, kind) {
  const isContract = kind === 'contract';
  const file = resolve(ROOT, isContract ? pair.contract : pair.ts);
  if (!existsSync(file)) fail(`文件不存在: ${file}`, 2);
  const src = readFileSync(file, 'utf-8');

  if (!isContract) {
    const vals = valuesFromUnion(src, pair.tsType) ?? valuesFromLiteralBlock(src, pair.tsType);
    if (!vals) fail(`无法解析实现值域: ${pair.ts} :: ${pair.tsType}`, 2);
    return vals;
  }

  if (pair.contractType === 'ts-dict') {
    const vals = valuesFromLiteralBlock(src, pair.contractDict);
    if (!vals) fail(`无法解析契约字典: ${pair.contract} :: ${pair.contractDict}`, 2);
    return vals;
  }

  if (!pair.enumKey) fail(`${pair.name}: md 形态必须提供 enumKey 正则`, 2);
  const re = new RegExp(pair.enumKey, 'm');
  const m = re.exec(src);
  if (!m || !m[1]) fail(`enumKey 未捕获到值列表: ${pair.name}`, 2);
  const vals = [...m[1].matchAll(/['"`]?([A-Za-z0-9_.-]+)['"`]?/g)].map(x => x[1]).filter(Boolean);
  if (!vals.length) fail(`enumKey 捕获为空: ${pair.name}`, 2);
  return [...new Set(vals)];
}

if (!existsSync(resolve(ROOT, CONFIG))) {
  console.log(`[contract-check] 未配置契约 manifest（${CONFIG}），跳过。这是 opt-in 门禁，非失败。`);
  process.exit(0);
}
let manifest;
try { manifest = JSON.parse(readFileSync(resolve(ROOT, CONFIG), 'utf-8')); }
catch (e) { fail(`manifest 解析失败: ${e.message}`, 2); }

const pairs = (manifest.pairs || []).filter(p => !SCOPE || !p.side || p.side === SCOPE);
if (!pairs.length) {
  console.log(`[contract-check] 没有匹配 --scope=${SCOPE ?? '全部'} 的对比项，跳过（请在 manifest.pairs 配置）。`);
  process.exit(0);
}

const rows = [];
let drift = 0;
for (const p of pairs) {
  const contract = new Set(readValues(p, 'contract'));
  const impl = new Set(readValues(p, 'impl'));
  const implOnly = [...impl].filter(v => !contract.has(v));
  const contractOnly = [...contract].filter(v => !impl.has(v));
  let state;
  if (p.knownDivergence) state = 'known';
  else if (!implOnly.length && !contractOnly.length) state = 'consistent';
  else if (!implOnly.length && contractOnly.length && p.subsetAllowed) state = 'subset';
  else state = 'divergence';

  if (state === 'divergence') drift++;
  rows.push({
    name: p.name,
    state,
    side: p.side ?? '-',
    implOnly,
    contractOnly,
    note: p.knownNoise ?? '',
  });
}

if (JSON_OUT) {
  console.log(JSON.stringify(rows, null, 2));
} else {
  console.log('=== 契约四态 diff ===');
  console.log('| 对比项 | 端 | 状态 | 实现有·契约无 | 契约有·实现无 | 备注 |');
  console.log('| :--- | :--- | :--- | :--- | :--- | :--- |');
  for (const r of rows) {
    console.log(`| ${r.name} | ${r.side} | ${r.state} | ${r.implOnly.join(', ') || '-'} | ${r.contractOnly.join(', ') || '-'} | ${r.note} |`);
  }
  console.log(`\n共 ${rows.length} 项，漂移 ${drift} 项。`);
}

if (drift > 0) {
  console.error(`[contract-check] fail loud: ${drift} 项契约漂移，禁止静默跳过。`);
  process.exit(1);
}
console.log('[contract-check] ✓ 契约一致。');
