# i18n — 多语言与国际化文案治理增强包（可选开关）

> **仅多语言 / 全球化产品启用**；单语言内部系统或纯后端项目请勿安装，避免产生无意义噪声。

## 1. 一键安装 / 升级启用

```bash
# 新建项目或升级已有项目时开启
node init-template.mjs /path/to/project --upgrade --enhancement=i18n --setup --yes
```

安装后会自动完成三件事：
1. 将一级平铺 Skill 写入 `.agents/skills/i18n-governance/SKILL.md` 并登记到根 `AGENTS.md`；
2. 在 `.agents/stack-profile.json` 写入 `"enhancements": ["i18n"]` 与 `"i18n": { "enabled": true, "strict": false }`；
3. 自动激活 `scripts/ai-hooks/post-edit-check.mjs` 中的硬编码 UI 文案扫描规则（未启用本增强的项目零触发）。

## 2. 开关配置（`.agents/stack-profile.json`）

```json
{
  "enhancements": ["i18n"],
  "i18n": {
    "enabled": true,
    "strict": false,
    "ignorePaths": ["/i18n/", "/locales/", "/messages/"]
  }
}
```

- `enabled`：`true` 启用检测，`false` 可随时临时关闭而无需卸载增强包；
- `strict`：默认 `false`（软提醒，不阻断编辑心流）；设为 `true` 后，检测到未走 i18n 的硬编码可见文案直接触发硬门禁阻断（exit 2）；
- `ignorePaths`：额外跳过扫描的词典目录或路径片段（默认已跳过 `/i18n/`、`/locales/`、`/messages/`、测试与 Storybook 文件）；
- 单行豁免：极少数专有名词可在该行添加 `// i18n-ignore` 或 `/* i18n-ignore */` 注释。
