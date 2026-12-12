---
name: theme-governance
description: "颜色主题、语义 Design Tokens 与明暗模式治理规范（仅启用 theme 增强的项目生效）。约束 UI 组件与页面严禁硬编码原始黑白灰类或十六进制散色，强制统一消费语义 Token、首屏防闪烁初始化与明暗双模式对比度验收。触发词：主题、暗黑模式、深色模式、浅色模式、Design Token、换肤、颜色变量。"
metadata:
  applicable_flavors: "all"
---

# Theme Governance（颜色主题与语义 Token 治理规范）

> 本 Skill 仅在 `.agents/stack-profile.json` 启用 `theme` 增强或 `theme.enabled: true` 时生效。固定单主题项目无需加载。

## 1. 五条不可违背的主题红线

1. **语义 Token 唯一真源**：所有画布、表面、文字、边框、品牌主色与语义状态色必须在统一令牌文件（如 `tokens.css`）定义 `:root`（浅色）与 `.dark`（深色）变量，并映射为语义样式类（如 `bg-canvas` / `bg-surface` / `bg-surface-muted` / `text-ink` / `text-ink-muted` / `border-line` / `bg-brand`）。
2. **禁止散写原始黑白灰与硬编码十六进制色值**：在 UI 组件与页面中严禁直接写死 `bg-white`、`bg-black`、`bg-slate-*`、`bg-gray-*`、`text-slate-*`、`border-slate-*` 或内联 `#hex` 散色，严禁靠满屏手写 `dark:*` 补丁堆砌暗色模式。
3. **首屏零白屏闪烁（Anti-FOUC）**：HTML 入口在客户端水合前须执行轻量同步初始化脚本，按 `localStorage` → `prefers-color-scheme` 立即写入 `document.documentElement.classList`（`dark`）与 `colorScheme`，杜绝深色模式下刷新页面闪白。
4. **三档偏好与跨端一致**：支持 `light`（浅色）/ `dark`（深色）/ `system`（跟随系统）三档切换并监听系统主题变更；共享组件库（如 `packages/ui`）所有原语默认自动适配明暗主题，零业务覆盖成本。
5. **明暗双模式对比度与视觉验收**：暗色模式严禁纯黑 `#000000` 配刺眼纯白；须在浅色与深色模式下均验证文本对比度 ≥ 4.5:1、弹窗遮罩/边框层级清晰、焦点环清晰可见。

## 2. 例外与豁免边界

- **允许写原始色值的位置**：仅限 Design Token 真源文件（如 `tokens.css`）、图标 SVG 品牌徽标与数据可视化色板定义文件。
- **单行豁免**：极少数照片叠加蒙层或固定高对比场景可在该行添加 `// theme-ignore`（或 `/* theme-ignore */`），禁止全局关停检查。

## 3. 交付前自检清单

- [ ] 新增/修改的 UI 组件是否已全部消费语义 Token，零硬编码 `bg-white` / `slate-*` / `#hex`？
- [ ] `light` / `dark` / `system` 切换与刷新持久化是否无白屏闪烁（FOUC）？
- [ ] 是否在浏览器中实际验证浅色与深色模式下的可读性、边框层次与零 Console 报错？
