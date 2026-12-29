# 字间 · 中文出版排版工作室｜系统架构与技术选型（ARCHITECTURE.md）

---

## 一、核心分页引擎选型比较

根据官方资料与实际 CJK 排版需求，我们对三种成熟候选与「浏览器实测真实 DOM 分页引擎」进行了评估：

| 方案 | 优势 | 针对中文出版/纯前端部署的关键局限 | 结论 |
|---|---|---|---|
| **Paged.js** | 基于 CSS Paged Media 3 polyfill，适合西文报告与杂志 | 架构以水平流为主，对 **`writing-mode: vertical-rl` 竖排分片、复杂标点禁则与双栏跨页**存在已知断页裁切与运行页眉错位问题；对 10 万字实时交互编辑增量取消支持较弱 | 不作为主引擎 |
| **Vivliostyle** | 对 CJK 竖排（`vertical-rl`）、`text-combine-upright` 支持优于 Paged.js | 主要面向完整 CLI / 独立阅读器场景，将其作为**高频可编辑 React 工作台**的实时预览与取消控制引擎集成成本高，且与随机候选批量预览解耦困难 | 参考其 `@page` 与 CSS 竖排思路 |
| **Typst WASM** | 独立 Rust 排版引擎，生成矢量 PDF 极快且确定性强 | 浏览器内需下载大体积 WASM + 完整 CJK 字体文件（数千万字节级），且**原生中文竖排（vertical-rl）与 CLREQ 传统版式仍在 RFC/社区包演进中**；同时无法直接产出可编辑 HTML 富文本预览与微信内联 HTML | 暂不作为首版主引擎（可作为未来可选服务端/高级插件方向） |
| **实测真实 DOM 分页引擎 + 冻结 `LayoutSnapshot` + 原生 `@page` 矢量打印** | 1. 零额外 WASM/重型依赖，首屏秒开；<br>2. **100% 复用浏览器的 CJK 字体塑造、`line-break: strict`、`hanging-punctuation` 与 `writing-mode: vertical-rl`**；<br>3. 天然维护 **源文档稳定 `blockId` ↔ 分页片段 `[start, end)` 台账**，可程序化证明 0 漏字/0 重复/0 乱序；<br>4. **预览与矢量 PDF 打印共享同一份冻结 `LayoutSnapshot`**，所见即所得；<br>5. 支持异步分片、版本号取消与 10 万字进度条 | 浏览器打印矢量 PDF 的页眉/页边距选项仍受用户打印对话框（「背景图形」「页边距：无」）影响；部分老旧 WebKit 对个别属性表现略异 | **首版正式主引擎** |

> 我们始终遵循「不要为赶工或炫技堆砌重型依赖，选择一个统一的主排版引擎，保证预览和导出同一套布局逻辑」。

---

## 二、分层架构

```text
src/
├── model/          # 规范化文档模型（SCHEMA_VERSION = 1）与格式转换器
│   ├── document.ts     # ManuscriptDoc / DocBlock / Footnote / PageType
│   └── converters.ts   # Markdown (unified/remark-gfm)、DOCX (mammoth)、安全 HTML (DOMPurify)、纯文本、Tiptap 双向转换
├── data/           # 原创真实测试稿件（300字 / 8页长文 / 1万字图文 / 3万字 / 10万字 / 边界极端样例）
├── templates/      # 带版本号的 36 套独立模板 Schema 与 6 大风格家族
│   ├── schema.ts       # TemplateConfig / PaperPreset / GridMode / RandomBounds
│   ├── families/       # literary / magazine / oriental / modern / digital / visual
│   └── registry.ts     # 聚合导出、筛选与结构唯一性校验
├── engine/         # 排版核心（无 UI 耦合，可被 Vitest/Node/浏览器共享）
│   ├── fonts.ts        # OFL 1.1 按需子集字体目录 + 本地字体 File 上传注册
│   ├── clreq.ts        # W3C CLREQ 避头尾禁则字符表与安全断点调整算法
│   ├── paginator.ts    # 实测真实 DOM 分页引擎（横排/竖排/双栏/边注/脚注续页/目录两遍回填/异步取消）
│   ├── integrity.ts    # 源文档字符级覆盖校验器（0 漏字 / 0 重复 / 0 乱序审计）
│   └── randomizer.ts   # mulberry32 种子驱动的约束式随机设计生成器（锁定/局部/批量/对比度校验）
├── storage/        # Dexie IndexedDB 多项目管理、自动保存、快照恢复与配额检测
├── export/         # 导出模块（统一消费冻结的 LayoutSnapshot）
│   ├── pdfExport.ts        # @page 精确毫米尺寸矢量打印导出
│   ├── imageExport.ts      # html-to-image 1x/2x/3x 逐页导出、长图自动安全分段、JSZip 打包
│   ├── wechatExport.ts     # 安全内联样式 HTML（零脚本/零外链 CSS/零固定定位）
│   ├── epubExport.ts       # 标准 EPUB 3.0（mimetype 无压缩首项、OPF、NAV、XHTML）
│   └── projectPackage.ts   # 可编辑 .zijian.zip 项目包（manifest.json + 稿件 + 资源 + 随机种子）
├── components/     # 出版工作室 UI
│   ├── PageSheet.tsx       # 统一纸张渲染器（预览、PDF、图片导出共用）
│   ├── EditorPane.tsx      # Tiptap 富文本编辑器（查找替换、导入、快捷插入、安全粘贴）
│   ├── PreviewStage.tsx    # 虚拟化纸张预览（单页/连续/双页跨页、缩放、版心参考线、缩略图）
│   ├── Inspector.tsx       # 属性/版式/随机/目录与完整性检查面板
│   ├── TemplateGallery.tsx # 36 套真实稿件缩略图模板库（搜索/分类/收藏）
│   ├── ProjectModal.tsx    # 长期项目管理与备份迁移
│   └── ExportModal.tsx     # 四格式导出与微信公众号手机预览
└── __tests__/      # Vitest 自动化测试（完整性、转换器、随机、EPUB/微信/项目包、模板唯一性）
```

---

## 三、核心数据流与防异步覆盖保证

1. **源稿件与版式彻底分离**：`ManuscriptDoc`（原文、稳定 `blockId`、图片资源、脚注）与 `TemplateConfig` + `DesignOverrides` + `seed` 独立存储；切换任意模板或随机方案绝不改写原文。
2. **版本号与取消机制**：每次触发分页时递增 `runVersion` 并创建 `AbortController`；快速连续打字（防抖 280ms）、切换模板或连续随机时立即中止上一轮分页，仅允许 `runVersion === latestRunVersion` 的结果写入预览快照。
3. **两遍目录回填**：第一遍完成章节页码测量后，若启用目录且页数/页码偏移变化，立即执行第二遍稳定回填，保证目录页码与最终物理页码完全一致。
4. **导出快照冻结**：点击 PDF / PNG / JPEG 导出时锁定当前已通过校验的 `LayoutSnapshot`，禁止导出途中因后台重排产生错页。
5. **完整性审计（硬性门槛）**：每次分页生成 `IntegrityReport`，逐块比对原文 `[0, text.length)` 与所有渲染片段的区间合并结果，精确报告 `missingChars`、`duplicateChars`、`outOfOrderCount`、`droppedImages`、`droppedFootnotes` 与 `warnings`。

---

## 四、字体加载与许可策略

- **按需加载**：启动时仅使用轻量系统中文衬线/无衬线栈，用户选中模板或字体时才按需注入 jsDelivr Fontsource / Google Fonts 的 `unicode-range` 分片样式表；网络受限或离线时无阻塞回退至本地系统字体，不会白屏或卡死。
- **许可合规**：仅收录 **SIL Open Font License 1.1（OFL-1.1）** 开源字体（思源宋体 `Noto Serif SC`、思源黑体 `Noto Sans SC`、霞鹜文楷 `LXGW WenKai`、Shippori Mincho、`IBM Plex Serif`、`IBM Plex Mono`），绝不未经许可分发商业字体。
- **本地字体支持**：用户可通过浏览器 `FontFace` API 载入本机 `.ttf/.otf/.woff2` 字体文件，仅在本地浏览器中使用。

---

## 五、已知技术边界（诚实标注）

1. **浏览器矢量 PDF**：使用原生 `@page` + `window.print()` 实现**可选择、可搜索的矢量文本 PDF**；不同操作系统/浏览器对 CJK 字体嵌入与打印对话框默认边距存在差异，导出面板提供清晰指引。
2. **服务端无依赖**：本站点为纯静态 GitHub Pages 部署，不依赖任何后端 Chromium；如需服务器端批处理导出 PDF，可后续基于本项目导出的 `.zijian.zip` 与 Playwright 独立部署。
3. **EPUB 3 与公众号**：EPUB 3 默认输出**可重排语义化电子书**（不承诺固定纸页逐行一致）；微信公众号提供安全内联 HTML 与手机预览（外链/本地 base64 图片在粘贴至公众号后台时可能需要按平台提示重新上传）。
4. **竖排复杂性**：`writing-mode: vertical-rl` 在 Chromium 下表现最佳；部分旧版 WebKit 对竖排多栏混排与行尾悬挂标点的呈现存在微小差异，已在测试报告中如实记录。
