# 字间 · 大开本报纸排版系统

面向大开本报纸、独立文化报刊、人文专题报刊与专业 Editorial Design 的纯前端本地排版工作室。

- **线上地址**：<https://kangjunshu.github.io/zijian/>
- **源码仓库**：<https://github.com/kangjunshu/zijian>
- **调研档案**：[30 份真实完整报纸版面调研 NEWSPAPER_RESEARCH.md](./NEWSPAPER_RESEARCH.md)

## 核心特征

- **超大开本默认规格**：默认 **`600 × 750 mm`** 自定义超大报纸版面；同时提供大报参考规格（`375 × 600 mm`）、`A2`（`420 × 594 mm`）、`A1`（`594 × 841 mm`）、`A0`（`841 × 1189 mm`）与自定义尺寸，支持竖向/横向及双版并列预览。（注：报纸实际规格因地区和出版机构而异，并非全球统一标准。）
- **真正的模块级报纸网格系统**：支持 `4 / 5 / 6 / 7 / 8 / 10 / 12` 栏与不等宽轨道（`trackRatios`）、基线网格、跨栏主标/图版/引文、辅助导览栏与多区域连续文字流；内置 AABB 数学碰撞检测与无图/无引文自动回收机制，**绝不编造假新闻或填充空框**。
- **6 大系列共 36 套独立报纸版式**：每套具备独立网格拓扑、报头风格、标题构成与字体比例（`newspaperStructuralSignature` 全量去重），并且每套至少包含**头版、普通内版、章节内版、图文内版、结束版**五种页面构成。
- **长文连续排版与 100% 完整性核验**：支持自然分页与目标版数适配（不强行缩小文字），自动生成真实续文标记（「下转第 X 版」/「承上版」），每次分页逐块校验字符区间、图片、脚注、碰撞与溢出。
- **约束式随机报纸生成引擎**：支持一键随机整份报纸、同系列随机、**单版随机重排**、属性锁定、批量生成 `4 / 6 / 9 / 12` 套方案、历史收藏与种子 100% 复现；自动淘汰不满足 WCAG `≥ 7:1` 或存在模块碰撞的方案。
- **高分辨率导出**：支持原始物理尺寸可选择可搜索**矢量 PDF**（多版合并 / 单版独立 / 屏幕阅读缩小版）、`150 / 200 / 300 DPI` 高清 PNG / 批量 ZIP（`600×750mm @ 300 DPI = 7087 × 8858 px`，含浏览器画布安全内存检测）、以及 `.zijian.zip` 项目源文件包。
- **长期本地项目**：保留 Tiptap 富文本编辑、Markdown / TXT / DOCX 导入、Dexie IndexedDB 多项目自动保存、快照与撤销/重做，无需登录或上传文章。

## 五份实测样报（整版 + 1:1 放大细节）

| 样报 | 预览图 | 1:1 局部放大 |
| --- | --- | --- |
| 样报一：5000 字纯文字文学专题报 | [整版](./docs/samples/broadsheet/specimen-1-5k-full.png) | [局部放大](./docs/samples/broadsheet/specimen-1-5k-zoom.png) |
| 样报二：10000 字多章节人文专题报 | [整版](./docs/samples/broadsheet/specimen-2-10k-full.png) | [局部放大](./docs/samples/broadsheet/specimen-2-10k-zoom.png) |
| 样报三：摄影文化报（6 幅图版） | [整版](./docs/samples/broadsheet/specimen-3-photo-full.png) | [局部放大](./docs/samples/broadsheet/specimen-3-photo-zoom.png) |
| 样报四：连续 **8 版** `600×750mm` 长文大报 | [8 版总览](./docs/samples/broadsheet/specimen-4-8pages-sheet.png) | [局部放大](./docs/samples/broadsheet/specimen-4-zoom.png) · [8 版矢量 PDF](./docs/samples/broadsheet/specimen-8pages-600x750.pdf) |
| 样报五：同文随机 **12 套**不同版式 | [12 套对比](./docs/samples/broadsheet/specimen-5-random12-sheet.png) | — |

## 全部 36 套报纸版式联系表

- [经典大报系列 01–06](./docs/samples/broadsheet/cs-classic.png)
- [当代人文系列 07–12](./docs/samples/broadsheet/cs-humanities.png)
- [瑞士网格系列 13–18](./docs/samples/broadsheet/cs-swiss.png)
- [东方报刊系列 19–24](./docs/samples/broadsheet/cs-oriental.png)
- [影像报刊系列 25–30](./docs/samples/broadsheet/cs-visual.png)
- [实验性报刊系列 31–36](./docs/samples/broadsheet/cs-experimental.png)

## 本地运行与验证

```bash
npm install
npm run dev
npm run typecheck
npm test
npm run build
node scripts/verify_broadsheets.mjs
```

更多细节：[36 套报纸版式清单 docs/TEMPLATES.md](./docs/TEMPLATES.md) · [测试与验收报告 docs/TEST_REPORT.md](./docs/TEST_REPORT.md) · [字体与依赖授权 docs/LICENSES.md](./docs/LICENSES.md)。
