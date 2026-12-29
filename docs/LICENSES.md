# 字体与开源依赖授权清单

本文档记录「字间 · 中文排版工作室」所使用的全部外部字体来源、许可协议与核心 npm 依赖授权，确保不含未经许可的商业字体或版权素材。

## 1. 字体清单

| 字体 ID | 名称 | 来源 | 授权协议 | 加载方式 |
| --- | --- | --- | --- | --- |
| `noto-serif-sc` | 思源宋体（Noto Serif SC） | Google Fonts / Fontsource | SIL Open Font License 1.1 | 按需异步注入 CSS |
| `noto-sans-sc` | 思源黑体（Noto Sans SC） | Google Fonts / Fontsource | SIL Open Font License 1.1 | 按需异步注入 CSS |
| `lxgw-wenkai` | 霞鹜文楷（LXGW WenKai） | jsDelivr `lxgw-wenkai-webfont@1.7.0` | SIL Open Font License 1.1 | 按需异步注入 CSS |
| `shippori-mincho` | 志保明朝（Shippori Mincho） | Google Fonts | SIL Open Font License 1.1 | 按需异步注入 CSS |
| `ibm-plex-mono` | IBM Plex Mono | Google Fonts | SIL Open Font License 1.1 | 按需异步注入 CSS |
| `system-serif` | 系统宋体回退 | 操作系统本地（Songti SC / STSong / SimSun） | 系统内置 | 本地回退 |
| `system-sans` | 系统黑体回退 | 操作系统本地（PingFang SC / Microsoft YaHei） | 系统内置 | 本地回退 |
| 用户导入字体 | 本地 `.ttf` / `.otf` / `.woff` / `.woff2` | 用户本地设备通过 `FontFace` 加载 | 由用户自行承担授权 | 仅当前浏览器会话，不上传 |

> 注：在离线或外部字体 CDN 不可达的环境下，引擎会在超时（默认 4.5s）后平滑回退至系统宋体/黑体并继续排版，不阻塞编辑与导出。

## 2. 示例配图

内置的 4 幅示例编辑配图（`src/data/plates.ts`）均为项目原创编写的纯矢量 SVG 场景图，无任何第三方摄影素材版权风险，可在离线与导出 PDF/EPUB 环境下正常渲染。

## 3. 核心生产依赖

| 依赖包 | 用途 | 许可协议 |
| --- | --- | --- |
| `react` / `react-dom` | UI 框架 | MIT |
| `@tiptap/react` / `starter-kit` / 扩展 | 富文本编辑核心 | MIT |
| `@tanstack/react-virtual` | 预览台虚拟滚动 | MIT |
| `unified` / `remark-parse` / `remark-gfm` | Markdown 解析 | MIT |
| `mammoth` | DOCX 客户端导入 | BSD-2-Clause |
| `dompurify` | 富文本粘贴 HTML 安全清洗 | MPL-2.0 / Apache-2.0 |
| `dexie` | IndexedDB 本地多项目持久化 | Apache-2.0 |
| `jszip` | EPUB 3.0 / 图片包 / `.zijian.zip` 打包与解压 | MIT OR GPL-3.0-or-later（本项目采用 MIT） |
| `html-to-image` | 页面快照高清 PNG/JPEG 渲染 | MIT |
| `lucide-react` | 界面线性图标 | ISC |

## 4. 构建与测试依赖

| 依赖包 | 用途 | 许可协议 |
| --- | --- | --- |
| `vite` / `@vitejs/plugin-react` | 构建与开发服务 | MIT |
| `typescript` | 严格类型检查 | Apache-2.0 |
| `vitest` | 自动化单元测试 | MIT |
| `jsdom` | Node 测试环境 DOM 模拟 | MIT |
