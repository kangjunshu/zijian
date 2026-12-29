# 字间 · 大开本报纸排版系统测试与验收报告

- **报告时间**：2026-12-29
- **实测环境**：macOS `27.4` · Node `v22.19.0` · npm `10.9.3` · Google Chrome Dev `162.0.8222.0`
- **自动化验证脚本**：[verify_broadsheets.mjs](../scripts/verify_broadsheets.mjs)
- **原始度量 JSON**：[broadsheet-metrics.json](./samples/broadsheet/broadsheet-metrics.json)

---

## 1. 类型检查、构建与自动化单元测试

- `npm run typecheck`（`tsc --noEmit`）：**通过（0 错误）**
- `npm run build`（Vite `6.4.6`）：**通过（1.44s）**
- `npm test`（Vitest `3.2.7`）：**8 / 8 测试文件通过，35 / 35 用例全部通过（1.47s）**
  - `newspaperTemplates.test.ts`（3/3）：36 套报纸版式（6 系列 × 6 套）结构指纹全量唯一；**全部 180 个页面蓝图（36×5）AABB 模块碰撞为 0**；默认开本均为 `600×750mm`。
  - `broadsheetIntegrity.test.ts`（8/8）：
    - 5000 字纯文字文学专题报（`n08`）：0 缺失 / 0 重复 / 0 乱序 / 0 碰撞 / 0 溢出槽
    - 10000 字多章节人文专题报（`n01`）：0 缺失 / 0 重复 / 0 漏图 / 0 漏注 / 0 碰撞
    - 摄影文化报（`n25`）：6 幅图版全部保留，0 缺失 / 0 碰撞
    - 连续 8 版长文大报（`n01`）：**≥ 7 版完整大开本输出（Chrome DOM 实测精确为 8 版）**，0 异常
    - **全部 36 套报纸版式**批量遍历：0 缺失 / 0 重复 / 0 乱序 / 0 漏图 / 0 漏注 / 0 碰撞（`335ms`）
    - 边界样例（生僻字 `𠮷饕餮齉`、超长 URL、诗歌、表格、长脚注、手动分页）：`n01` / `n13` / `n22` 全通过
    - 10 万字压力测试稿（`n02` 八栏）：0 缺失 / 0 重复 / 0 碰撞
    - 目标版数不可达保护（请求 1 版）：拒绝压缩字号低于 `8.2pt` 并返回清晰中文提示
  - `broadsheetRandomizer.test.ts`（4/4）：种子 100% 复现、12 套随机候选全部 0 碰撞且 WCAG 对比度 `≥ 7:1`、单版随机仅改目标版、`600×750mm @ 300 DPI` 像素精确计算为 **`7087 × 8858 px`**。
  - 既有 `templates.test.ts` / `randomizer.test.ts` / `converters.test.ts` / `exports.test.ts` / `integrity.test.ts` 全部继续通过。

---

## 2. 五份实测样报与矢量 PDF

- **控制台错误（排除离线 CDN）**：`0`
- **运行时未捕获异常**：`0`
- **移动端 `390×844` 横向溢出**：`false`
- **样报四（`600×750mm` 连续长文）**：
  - DOM 实测版数：**8 版**
  - 原生矢量 PDF：[specimen-8pages-600x750.pdf](./samples/broadsheet/specimen-8pages-600x750.pdf)
  - PDF 实测结构：**8 页**、**145 个矢量字体对象**、**14 个图像对象**、体积 **`7,623,598 B`（7.62 MB）**

所有样报截图均已使用人工肉眼检查：
- 样报一（5000 字纯文字）：[整版](./samples/broadsheet/specimen-1-5k-full.png) · [1:1 局部放大](./samples/broadsheet/specimen-1-5k-zoom.png)
- 样报二（10000 字人文专题）：[整版](./samples/broadsheet/specimen-2-10k-full.png) · [1:1 局部放大](./samples/broadsheet/specimen-2-10k-zoom.png)
- 样报三（摄影文化报）：[整版](./samples/broadsheet/specimen-3-photo-full.png) · [1:1 局部放大](./samples/broadsheet/specimen-3-photo-zoom.png)
- 样报四（连续 8 版长文）：[8 版总览](./samples/broadsheet/specimen-4-8pages-sheet.png) · [1:1 局部放大](./samples/broadsheet/specimen-4-zoom.png)
- 样报五（同文随机 12 套）：[12 套对比](./samples/broadsheet/specimen-5-random12-sheet.png)
- 界面截图：[桌面端](./samples/broadsheet/ui-desktop.png) · [移动端](./samples/broadsheet/ui-mobile.png)

本轮 1:1 放大验收捕获并已修复：
1. 首字下沉避开单横画汉字（「一」）与标点/数字，消除左侧空洞感，同时收紧字号比例至 `2.35em`（两行）/ `3.1em`（三行）。
2. 为每个 `textFlow` 槽位预留 `8px` 底部行盒安全余量，大幅降低末行贴边风险。

---

## 3. 36 套报纸版式 Headless Chrome 实测结果（`sample-10k-humanities`，`600×750mm`）

全部 36 套均严格验证 `resolvedId === id`、`missing === 0`、`dups === 0`、`collisions === 0`、`ok === true`（详情见 [broadsheet-metrics.json](./samples/broadsheet/broadsheet-metrics.json)）：

- **经典大报 01–06**：2 / 3 / 2 / 2 / 2 / 2 版，耗时 `26–55ms`，全通过（[cs-classic.png](./samples/broadsheet/cs-classic.png)）
- **当代人文 07–12**：2 / 3 / 2 / 2 / 2 / 2 版，耗时 `45–276ms`，全通过（[cs-humanities.png](./samples/broadsheet/cs-humanities.png)）
- **瑞士网格 13–18**：1 / 2 / 2 / 2 / 3 / 2 版，耗时 `34–49ms`，全通过（[cs-swiss.png](./samples/broadsheet/cs-swiss.png)）
- **东方报刊 19–24**：2 / 2 / 2 / 3 / 2 / 3 版，耗时 `13–54ms`，全通过（[cs-oriental.png](./samples/broadsheet/cs-oriental.png)）
- **影像报刊 25–30**：2 / 2 / 2 / 2 / 2 / 2 版，耗时 `39–47ms`，全通过（[cs-visual.png](./samples/broadsheet/cs-visual.png)）
- **实验性报刊 31–36**：2 / 2 / 2 / 2 / 2（横向 `750×600mm`）/ 1 版，耗时 `31–43ms`，全通过（[cs-experimental.png](./samples/broadsheet/cs-experimental.png)）

---

## 4. 诚实的已知问题与未完成事项

1. **槽位末行轻微贴边现象**：在个别字体回退（如离线环境回退至系统楷体/宋体且行盒上下留白差异较大）的极窄长槽位下（例如样报一左/右个别模块末行），底部行高仍可能有 2–4px 轻微贴边裁剪；后续将改为直接基于真实 DOM `Range` 行边界逐行切分以做到像素级精确截断。
2. **大尺寸 PNG 分块拼接导出**：`computeBroadsheetRasterPlan` 已实现 `600×750mm @ 300 DPI`（`7087×8858 px`）像素规划与浏览器安全像素上限检测（桌面端约 `68M` 像素阈值，超限或低内存环境自动安全降采样并明确提示用户实际 DPI）；真正的离线多 tile 拼接导出（适用于移动 Safari 极低 Canvas 上限）列为下一阶段完善项。
3. **跨浏览器与真机范围**：本轮仅在 macOS Chromium 完成自动化与截图验收，尚未在 Safari / WebKit 及 iOS / Android 真机上做全量回归。
4. **离线 Web 字体**：外部字体 CDN 不可达时会自动回退至系统宋体/黑体。
5. **末版平衡算法**：当一篇万字文章在 12 栏或 6 栏下刚好超出 1–2 行时，第 2 版内容较少；当前引擎严格遵循「不丢字、不强压字号」，后续可增加「自动缩减微幅栏间距/回吸末版」选项。
