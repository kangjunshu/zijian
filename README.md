# 字间 · 中文出版排版工作室

纯前端、本地处理的中文长文与独立出版排版工作室。输入文章或导入 Markdown / TXT / DOCX，即可在浏览器内完成真实分页、36 套独立出版版式切换、约束式可复现随机排版，并导出 **可搜索矢量 PDF**、**高清图片（PNG/JPEG ZIP）**、**微信公众号安全内联 HTML**、**EPUB 3.0** 与 **可编辑项目包（`.zijian.zip`）**。

- 在线地址：<https://kangjunshu.github.io/zijian/>
- 源码仓库：<https://github.com/kangjunshu/zijian>

## 核心特性

- **内容完整性优先**：以 `ManuscriptDoc` 规范化块结构与稳定 ID 为单一数据源；每次分页自动执行 `auditLayoutIntegrity` 核验源文与渲染区间，实时检查缺失字符、重复字符、乱序、遗漏图片、遗漏脚注与溢出。
- **真实分页引擎（依据 W3C CLREQ）**：支持标点避头尾、标题与后续正文同页保护、孤行寡行控制（默认 ≥ 2 行）、诗歌保留换行、图文原子绑定缩放、脚注续页保护、双栏流动、右起竖排（`vertical-rl`）、两遍精确目录回填、左右页镜像边距与异步版本号取消机制。
- **36 套独立版式模板**：涵盖文学与书籍（01–06）、杂志与期刊（07–12）、东方与竖排（13–18）、现代与极简（19–24）、数字与传播（25–30）、影像与专题（31–36）；每套具有独立网格、开本、标题构成与字体搭配（结构指纹去重验证）。
- **约束式可复现随机生成器**：基于 `mulberry32` 种子 PRNG，支持整体随机、同风格随机、局部随机、属性锁定、批量生成 4/6/9/12 套候选、历史收藏与 WCAG 对比度（≥ 7:1）检查。
- **本地长期项目管理**：基于 Dexie（IndexedDB）保存多项目、快照与随机历史，内置存储配额提醒及 `.zijian.zip` 导入导出迁移。
- **独立移动端适配**：桌面端提供可拖拽折叠三栏工作台；移动端（≤ 860px）采用「编辑 / 预览 / 版式 / 导出」底部导航与底部属性抽屉。

## 本地开发与构建

```bash
npm install
npm run dev        # 启动开发服务器（127.0.0.1:5179/zijian/）
npm run typecheck  # TypeScript 严格类型检查
npm test           # 运行 Vitest 自动化测试
npm run build      # 构建生产包至 dist/
```

## 目录结构

```
src/
├── model/          # 规范化文档模型、Markdown / TXT / DOCX / HTML 转换与清洗
├── engine/         # CLREQ 断行、字体按需加载、真实 DOM 分页器、完整性审计、随机生成器
├── templates/      # 模板 schema 与 6 大家族共 36 套独立版式定义
├── storage/        # Dexie IndexedDB 多项目、快照、配额检测
├── export/         # 矢量 PDF、高清图片 ZIP、微信公众号 HTML、EPUB 3.0、.zijian.zip
├── data/           # 内置离线矢量配图与 7 份原创中文测试稿件（300 字～10 万字）
├── components/     # PageSheet / EditorPane / PreviewStage / Inspector / Gallery / Modals
├── styles/         # pages.css（物理纸张与打印）/ app.css（工作室界面）
└── __tests__/      # Vitest 自动化测试套件
scripts/
└── verify_studio.mjs  # Headless Chrome 全 36 模板验证、联系表与矢量 PDF 生成脚本
docs/
├── TEMPLATES.md    # 36 套模板矩阵与新增模板开发指南
├── LICENSES.md     # 字体与开源依赖授权清单
├── TEST_REPORT.md  # 实测测试数据、PDF 验证与已知限制
└── samples/        # 联系表、代表性跨页样稿与 3 份 8 页级矢量 PDF
```

## 延伸文档

- [设计调研记录 DESIGN_RESEARCH.md](./DESIGN_RESEARCH.md)
- [架构设计与引擎对比 ARCHITECTURE.md](./ARCHITECTURE.md)
- [36 套版式矩阵与开发指南 docs/TEMPLATES.md](./docs/TEMPLATES.md)
- [字体与依赖授权清单 docs/LICENSES.md](./docs/LICENSES.md)
- [测试报告与已知限制 docs/TEST_REPORT.md](./docs/TEST_REPORT.md)

## 样稿预览

- [文学与书籍联系表](./docs/samples/contact-sheet-literary.png)
- [杂志与期刊联系表](./docs/samples/contact-sheet-magazine.png)
- [东方与竖排联系表](./docs/samples/contact-sheet-oriental.png)
- [现代与极简联系表](./docs/samples/contact-sheet-modern.png)
- [数字与影像联系表](./docs/samples/contact-sheet-digital-visual.png)
- 矢量 PDF 样稿：[01 当代散文](./docs/samples/sample-01-prose-8p.pdf) · [14 传统竖排](./docs/samples/sample-14-vertical-8p.pdf) · [19 瑞士网格](./docs/samples/sample-19-swiss-8p.pdf)

## 隐私与许可

所有稿件处理、分页、存储与导出均在用户浏览器本地完成，不会向任何第三方服务器上传文章内容。本项目为纯静态前端应用，无登录、无后端、无付费 API。
