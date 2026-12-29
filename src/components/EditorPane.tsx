import React, { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import Link from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import {
  Bold,
  ChevronDown,
  ChevronUp,
  FilePlus2,
  FileText,
  Heading1,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Search,
  SeparatorHorizontal,
  Undo2,
  Upload,
} from 'lucide-react';
import {
  docxToManuscript,
  htmlToManuscriptBlocks,
  manuscriptToHtml,
  markdownToManuscript,
  plainTextToManuscript,
} from '../model/converters';
import { countChars, type ManuscriptDoc, type ManuscriptMeta } from '../model/document';
import { SAMPLE_LIBRARY } from '../data/samples';
import {
  createSample10kHumanities,
  createSample5kLiterary,
  createSample8PagesBroadsheet,
  createSamplePhotoCulture,
} from '../data/broadsheetSamples';

const BROADSHEET_SAMPLE_ITEMS = [
  { id: 'bs-8pages', label: '样报四 · 一条海岸线的十二个切片（连续八版）', create: createSample8PagesBroadsheet },
  { id: 'bs-5k-lit', label: '样报一 · 退潮后的长堤（5000 字纯文学）', create: createSample5kLiterary },
  { id: 'bs-10k-hum', label: '样报二 · 光影渡口与缓慢的城（1 万字人文）', create: createSample10kHumanities },
  { id: 'bs-photo', label: '样报三 · 海岸与影棚（摄影文化报）', create: createSamplePhotoCulture },
  ...SAMPLE_LIBRARY,
];

export interface EditorPaneProps {
  doc: ManuscriptDoc;
  pageCount: number;
  widthPx: number;
  hiddenMobile: boolean;
  onDocChange: (next: ManuscriptDoc) => void;
  onLoadSample: (sampleId: string) => void;
  onNotify: (msg: string) => void;
}

export const EditorPane: React.FC<EditorPaneProps> = ({
  doc,
  pageCount,
  widthPx,
  hiddenMobile,
  onDocChange,
  onLoadSample,
  onNotify,
}) => {
  const [showMeta, setShowMeta] = useState(false);
  const [showFind, setShowFind] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imgInputRef = useRef<HTMLInputElement | null>(null);
  const lastDocIdRef = useRef<string>(doc.id);
  const syncingRef = useRef(false);
  const docRef = useRef(doc);
  docRef.current = doc;

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Image.configure({ inline: false, allowBase64: true }),
      Link.configure({ openOnClick: false }),
      Placeholder.configure({
        placeholder: '在此输入或粘贴长文，也可点击上方「导入稿件」导入 Markdown / TXT / DOCX…',
      }),
    ],
    content: manuscriptToHtml(doc),
    onUpdate: ({ editor: ed }) => {
      if (syncingRef.current) return;
      const html = ed.getHTML();
      const { blocks } = htmlToManuscriptBlocks(html);
      const cur = docRef.current;
      onDocChange({
        ...cur,
        blocks,
        updatedAt: Date.now(),
      });
    },
  });

  // Reset editor content only when switching to a different manuscript ID
  useEffect(() => {
    if (!editor) return;
    if (lastDocIdRef.current !== doc.id) {
      lastDocIdRef.current = doc.id;
      syncingRef.current = true;
      editor.commands.setContent(manuscriptToHtml(doc), false);
      syncingRef.current = false;
    }
  }, [doc, editor]);

  const handleMetaChange = <K extends keyof ManuscriptMeta>(key: K, value: ManuscriptMeta[K]) => {
    onDocChange({
      ...doc,
      meta: { ...doc.meta, [key]: value },
      updatedAt: Date.now(),
    });
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    try {
      let imported: ManuscriptDoc;
      if (ext === 'docx') {
        const res = await docxToManuscript(file, file.name.replace(/\.docx$/i, ''));
        imported = res.doc;
      } else if (ext === 'md' || ext === 'markdown') {
        const text = await file.text();
        imported = markdownToManuscript(text, { title: file.name.replace(/\.(md|markdown)$/i, '') });
      } else {
        const text = await file.text();
        imported = plainTextToManuscript(text, { title: file.name.replace(/\.[^.]+$/, '') });
      }
      onDocChange(imported);
      onNotify(`已导入「${imported.meta.title}」（${countChars(imported).toLocaleString()} 字）`);
    } catch (err) {
      onNotify(`导入失败：${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleInsertImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editor) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const caption = window.prompt('请输入图注（可留空）', file.name.replace(/\.[^.]+$/, '')) || '';
      editor.chain().focus().setImage({ src: dataUrl, alt: caption, title: caption }).run();
    };
    reader.readAsDataURL(file);
  };

  const handleInsertFootnote = () => {
    if (!editor) return;
    const text = window.prompt('输入脚注内容');
    if (!text?.trim()) return;
    const nextNum = doc.footnotes.length + 1;
    const id = `n${nextNum}`;
    const updatedFn = [...doc.footnotes, { id, number: nextNum, text: text.trim() }];
    editor.chain().focus().insertContent(`[^${id}]`).run();
    onDocChange({ ...docRef.current, footnotes: updatedFn, updatedAt: Date.now() });
    onNotify(`已插入脚注 [${nextNum}]`);
  };

  const handleReplaceAll = () => {
    if (!findQuery) return;
    let count = 0;
    const nextBlocks = doc.blocks.map(b => {
      if (b.text && b.text.includes(findQuery)) {
        const parts = b.text.split(findQuery);
        count += parts.length - 1;
        return { ...b, text: parts.join(replaceText) };
      }
      return b;
    });
    if (count === 0) {
      onNotify(`未找到「${findQuery}」`);
      return;
    }
    const nextDoc = { ...doc, blocks: nextBlocks, updatedAt: Date.now() };
    onDocChange(nextDoc);
    if (editor) {
      syncingRef.current = true;
      editor.commands.setContent(manuscriptToHtml(nextDoc), false);
      syncingRef.current = false;
    }
    onNotify(`已替换 ${count} 处`);
  };

  const charTotal = countChars(doc);

  return (
    <section
      className={`editor-pane ${hiddenMobile ? 'mobile-hidden' : ''}`}
      style={{ width: `${widthPx}px` }}
      aria-label="稿件编辑区"
    >
      <div className="editor-header">
        <select
          aria-label="切换测试样稿"
          className="ui-btn is-sm"
          style={{ maxWidth: '175px' }}
          value=""
          onChange={e => {
            if (e.target.value) onLoadSample(e.target.value);
          }}
        >
          <option value="">切换样稿…</option>
          {BROADSHEET_SAMPLE_ITEMS.map(s => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>

        <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
          <button
            type="button"
            className={`ui-btn is-sm ${showMeta ? 'is-active' : ''}`}
            onClick={() => setShowMeta(v => !v)}
          >
            {showMeta ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            书目信息
          </button>
          <button
            type="button"
            className="ui-btn is-sm"
            onClick={() => fileInputRef.current?.click()}
            title="导入 Markdown / TXT / DOCX"
          >
            <Upload size={14} />
            导入
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.markdown,.txt,.docx"
            hidden
            onChange={handleFileImport}
          />
          <input
            ref={imgInputRef}
            type="file"
            accept="image/*"
            hidden
            onChange={handleInsertImage}
          />
        </div>
      </div>

      {showMeta && (
        <div className="editor-meta-drawer">
          <div className="meta-field is-full">
            <label>书名 / 标题</label>
            <input
              value={doc.meta.title}
              onChange={e => handleMetaChange('title', e.target.value)}
            />
          </div>
          <div className="meta-field is-full">
            <label>副标题</label>
            <input
              value={doc.meta.subtitle || ''}
              onChange={e => handleMetaChange('subtitle', e.target.value)}
            />
          </div>
          <div className="meta-field">
            <label>作者</label>
            <input
              value={doc.meta.author || ''}
              onChange={e => handleMetaChange('author', e.target.value)}
            />
          </div>
          <div className="meta-field">
            <label>日期</label>
            <input
              value={doc.meta.date || ''}
              onChange={e => handleMetaChange('date', e.target.value)}
            />
          </div>
          <div className="meta-field">
            <label>系列 / 丛书名</label>
            <input
              value={doc.meta.series || ''}
              onChange={e => handleMetaChange('series', e.target.value)}
            />
          </div>
          <div className="meta-field">
            <label>出品 / 出版社</label>
            <input
              value={doc.meta.publisher || ''}
              onChange={e => handleMetaChange('publisher', e.target.value)}
            />
          </div>
          <div className="meta-field is-full">
            <label>封面题记</label>
            <textarea
              value={doc.meta.epigraph || ''}
              onChange={e => handleMetaChange('epigraph', e.target.value)}
            />
          </div>
          <div className="meta-field is-full">
            <label>自序</label>
            <textarea
              value={doc.meta.preface || ''}
              onChange={e => handleMetaChange('preface', e.target.value)}
            />
          </div>
          <div className="meta-field is-full">
            <label>后记</label>
            <textarea
              value={doc.meta.afterword || ''}
              onChange={e => handleMetaChange('afterword', e.target.value)}
            />
          </div>
          <div className="meta-field is-full">
            <label>版权页说明</label>
            <textarea
              value={doc.meta.colophon || ''}
              onChange={e => handleMetaChange('colophon', e.target.value)}
            />
          </div>
        </div>
      )}

      {/* Rich text toolbar */}
      <div className="editor-toolbar" role="toolbar" aria-label="编辑工具栏">
        <button
          type="button"
          className="ui-btn is-ghost is-icon"
          title="撤销"
          onClick={() => editor?.chain().focus().undo().run()}
          disabled={!editor?.can().undo()}
        >
          <Undo2 size={14} />
        </button>
        <button
          type="button"
          className="ui-btn is-ghost is-icon"
          title="重做"
          onClick={() => editor?.chain().focus().redo().run()}
          disabled={!editor?.can().redo()}
        >
          <Redo2 size={14} />
        </button>
        <span className="tb-sep" />
        <button
          type="button"
          className={`ui-btn is-ghost is-icon ${editor?.isActive('heading', { level: 1 }) ? 'is-active' : ''}`}
          title="一级标题"
          onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
        >
          <Heading1 size={14} />
        </button>
        <button
          type="button"
          className={`ui-btn is-ghost is-icon ${editor?.isActive('heading', { level: 2 }) ? 'is-active' : ''}`}
          title="二级标题"
          onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
        >
          <Heading2 size={14} />
        </button>
        <button
          type="button"
          className={`ui-btn is-ghost is-icon ${editor?.isActive('heading', { level: 3 }) ? 'is-active' : ''}`}
          title="三级标题"
          onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
        >
          <Heading3 size={14} />
        </button>
        <span className="tb-sep" />
        <button
          type="button"
          className={`ui-btn is-ghost is-icon ${editor?.isActive('bold') ? 'is-active' : ''}`}
          title="加粗"
          onClick={() => editor?.chain().focus().toggleBold().run()}
        >
          <Bold size={14} />
        </button>
        <button
          type="button"
          className={`ui-btn is-ghost is-icon ${editor?.isActive('italic') ? 'is-active' : ''}`}
          title="斜体"
          onClick={() => editor?.chain().focus().toggleItalic().run()}
        >
          <Italic size={14} />
        </button>
        <button
          type="button"
          className={`ui-btn is-ghost is-icon ${editor?.isActive('blockquote') ? 'is-active' : ''}`}
          title="引用"
          onClick={() => editor?.chain().focus().toggleBlockquote().run()}
        >
          <Quote size={14} />
        </button>
        <button
          type="button"
          className={`ui-btn is-ghost is-icon ${editor?.isActive('codeBlock') ? 'is-active' : ''}`}
          title="诗歌块（保留换行）"
          onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
        >
          <FileText size={14} />
        </button>
        <button
          type="button"
          className={`ui-btn is-ghost is-icon ${editor?.isActive('bulletList') ? 'is-active' : ''}`}
          title="无序列表"
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
        >
          <List size={14} />
        </button>
        <button
          type="button"
          className={`ui-btn is-ghost is-icon ${editor?.isActive('orderedList') ? 'is-active' : ''}`}
          title="有序列表"
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered size={14} />
        </button>
        <span className="tb-sep" />
        <button
          type="button"
          className="ui-btn is-ghost is-icon"
          title="插入分割线"
          onClick={() => editor?.chain().focus().setHorizontalRule().run()}
        >
          <Minus size={14} />
        </button>
        <button
          type="button"
          className="ui-btn is-ghost is-icon"
          title="插入手动分页符"
          onClick={() => editor?.chain().focus().insertContent('<p>---pagebreak---</p>').run()}
        >
          <SeparatorHorizontal size={14} />
        </button>
        <button
          type="button"
          className="ui-btn is-ghost is-icon"
          title="插入图片"
          onClick={() => imgInputRef.current?.click()}
        >
          <ImagePlus size={14} />
        </button>
        <button
          type="button"
          className="ui-btn is-ghost is-icon"
          title="插入脚注"
          onClick={handleInsertFootnote}
        >
          <FilePlus2 size={14} />
        </button>
        <button
          type="button"
          className={`ui-btn is-ghost is-icon ${showFind ? 'is-active' : ''}`}
          title="查找与替换"
          onClick={() => setShowFind(v => !v)}
        >
          <Search size={14} />
        </button>
      </div>

      {showFind && (
        <div className="editor-find-bar">
          <input
            placeholder="查找…"
            value={findQuery}
            onChange={e => setFindQuery(e.target.value)}
          />
          <input
            placeholder="替换为…"
            value={replaceText}
            onChange={e => setReplaceText(e.target.value)}
          />
          <button type="button" className="ui-btn is-sm" onClick={handleReplaceAll}>
            全部替换
          </button>
        </div>
      )}

      <div className="editor-scroll">
        <div className="tiptap-editor-wrap">
          <EditorContent editor={editor} />
        </div>

        {doc.footnotes.length > 0 && (
          <div className="editor-footnotes-box">
            <h4>脚注管理（{doc.footnotes.length}）</h4>
            {doc.footnotes.map((fn, i) => (
              <div className="editor-fn-row" key={fn.id}>
                <span style={{ color: 'var(--ui-accent)', minWidth: '28px' }}>[{fn.number}]</span>
                <input
                  value={fn.text}
                  onChange={e => {
                    const nextFns = doc.footnotes.map((item, idx) =>
                      idx === i ? { ...item, text: e.target.value } : item
                    );
                    onDocChange({ ...doc, footnotes: nextFns, updatedAt: Date.now() });
                  }}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="editor-footer">
        <span>正文 {charTotal.toLocaleString()} 字 · {doc.blocks.length} 块</span>
        <span>{pageCount} 页 · 脚注 {doc.footnotes.length}</span>
      </div>
    </section>
  );
};
