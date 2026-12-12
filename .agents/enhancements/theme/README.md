# theme — 颜色主题与明暗模式治理增强包（可选开关）

> **仅需浅色/深色主题切换或多主题换肤的产品启用**；固定单色主题项目请勿安装，避免产生无意义噪声。

## 1. 一键安装 / 升级启用

```bash
# 单独启用主题治理，或与 i18n 组合启用
node init-template.mjs /path/to/project --upgrade --enhancement=theme --setup --yes
node init-template.mjs /path/to/project --upgrade --enhancement=i18n,theme --setup --yes
```

安装后会自动完成三件事：
1. 将一级平铺 Skill 写入 `.agents/skills/theme-governance/SKILL.md` 并登记到根 `AGENTS.md`；
2. 在 `.agents/stack-profile.json` 写入 `"enhancements": [..., "theme"]` 与 `"theme": { "enabled": true, "strict": false }`；
3. 自动激活 `scripts/ai-hooks/post-edit-check.mjs` 中的硬编码色值扫描规则（未启用本增强的项目零触发）。

## 2. 开关配置（`.agents/stack-profile.json`）

```json
{
  "enhancements": ["theme"],
  "theme": {
    "enabled": true,
    "strict": false,
    "ignorePaths": ["/tokens", "/theme/"]
  }
}
```

- `enabled`：`true` 启用检测，`false` 可随时临时关闭而无需卸载增强包；
- `strict`：默认 `false`（软提醒）；设为 `true` 后，检测到硬编码原始灰阶/黑白类或十六进制色值直接触发硬门禁阻断（exit 2）；
- 单行豁免：极少数媒体叠加层或固定高对比图示可在该行添加 `// theme-ignore` 或 `/* theme-ignore */` 注释。
