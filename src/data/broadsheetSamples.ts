import { MANUSCRIPT_SCHEMA_VERSION, type DocBlock, type FootnoteDef, type ManuscriptDoc } from '../model/document';
import {
  PLATE_ARCH_SHADOW,
  PLATE_BOOKSHOP,
  PLATE_COAST_DUSK,
  PLATE_HARBOR_CRANE,
  PLATE_PORTRAIT_LIGHT,
  PLATE_SQUARE_COURTYARD,
  PLATE_TRAIN_WINDOW,
} from './plates';

const LITERARY_PARAGRAPHS = [
  '退潮后的长堤比白日宽出将近一倍。石缝里的海水还没有完全退出，风从防波堤外侧贴着水面掠进来，把几根系船绳吹出缓慢而均匀的叩击声。站在坡道尽头回望，整座小城刚刚亮起零星的白炽灯，像一排没有排齐的铅字，安静地停在渐暗的天际线底下。',
  '我习惯在傍晚五点半以后走到这里。那时候白天的喧嚣已经收拢，晒网的人把最后一捆尼龙绳扛上电动三轮车，只留下几枚潮湿的脚印和带着咸味的薄雾。在没有急事的时刻，时间不再按照整点划分，而是跟随光线从堤坝一端慢慢移向另一端。',
  '很多人谈起南方海岸，总习惯搬出明亮的蓝、翻涌的白浪和充满戏剧张力的晚霞。可真正长久停留在记忆里的，往往是阴天下午那种灰扑扑的海面——云层压得很低，远处货轮的轮廓模糊得像一层淡淡的铅笔灰，海风吹过耳际时既不喧哗，也不刻意显得浪漫。',
  '在老码头的转角处有一间修了大半辈子钟表的小铺子。玻璃柜台早已磨花，老板总是伏在绿色台灯底下，用放大镜对准一颗极小的齿轮。他从不主动寒暄，只是偶尔抬头看一眼门外潮水退到哪一根木桩，仿佛海水本身就是比墙上挂钟更可靠的刻度。',
  '我曾经带去一块停走了两年的旧机械表。他打开后盖看了一眼，说不过是油泥干了，洗一洗就能继续走。等待的半个钟头里，我坐在门槛旁翻看一本没有封面的地方志。纸页发脆，边角微微卷起，字里行间却仍保留着几十年前码头工人的口吻与度量衡。',
  '真正的写作大抵也是如此。它不需要每一句话都像烟火一样炸开，更重要的是把日常里那些被匆匆略过的声音、湿度、光影与停顿如实记录下来。当你愿意花时间把一个普通的黄昏写清楚，读它的人自然会从字里行间认出自己走过的某条街道。',
  '天色完全沉下去之前，远处的航标灯开始一明一灭地闪烁。堤坝尽头停着两个背着书包的中学生，他们并排坐在水泥护栏上分食一袋烤红薯，说话的声音被海浪吞掉一半，只剩下一阵一阵轻松而断续的笑声。那一刻，我忽然觉得所谓的“乡愁”，其实不过是对这些具体而微小的秩序怀有留恋。',
  '回到住处时，窗外的风更大了一些。我把沾着细盐的鞋放在门廊下，翻开摊在桌上的稿纸。白纸在灯光下显得很安静，第一行墨迹落下去之前，总要停顿两秒钟——就像站在长堤上等下一道浪退去，才看得清石头原本的纹理。',
];

const HUMANITIES_PARAGRAPHS = [
  '一座城市的缓慢气质，往往藏在交通枢纽之外的过渡地带：骑楼二楼半掩的百叶窗、渡口边褪色的时刻表、旧书店里发黄的索引卡片，以及午后四点准时落在水泥廊柱上的那道斜影。人们常常把宏大建设视为城市更新的唯一尺度，却忽略了正是这些低矮而坚固的日常细节，托住了普通人的时间感。',
  '从排版与编辑的视角回头看街景，会发现街道本身就是一张不断重排的大开本报纸。店铺招牌构成大标题，电线杆与屋檐切割出纵横网格，行人在不同时间段的聚散则像正文一样在栏间流动。秩序并非僵化的整齐划一，而是让重要信息与安静留白各自拥有恰当的位置。',
  '在多次沿岸实地走访中，我刻意放弃了预设结论式的采访提纲，转而记录可以核对的物理事实：某条老街在下午三点的日照角度、港口起重机与仓库之间的距离、轮渡甲板在逆风时的震动频率、以及老居民在描述变迁时频繁使用的动词。越是克制的白描，越能抵抗时间流逝带来的失真。',
  '纸质大报之所以在数字时代依然具有不可替代的魅力，正因为它迫使编辑与读者共同面对“全局”。当你把一张六百乘七百五十毫米的报纸完全摊开在桌面上，头版主标、深度长文、侧栏注记与纪实图版同时进入视野——视线不再被迫沿一条狭小瀑布流机械下滑，而是可以自由跳跃、对照与沉思。',
  '阅读密度与留白之间始终存在精妙的平衡。过于稀疏的版面像没有承重墙的空屋，视线无处停靠；过于拥挤的版面又让人产生压迫感。真正出色的报刊网格，会把字号、行距、栏宽、中缝与页边视作同一套建筑比例，让读者在读完两千字长文后依然觉得目光松弛而清晰。',
  '对于中文排印而言，方块字的视觉重心与西文截然不同。它没有高低起伏的升降部，却依赖笔画疏密与标点避头尾规则维持横向节奏。全角逗号与句号占据整字宽度，一旦在窄栏里缺乏禁则处理，行首就会突兀地出现孤零零的标点，破坏整栏的垂直边缘。',
  '在过去一百年的东亚报业史里，横排与竖排之间的反复协商，本身就是现代性进入日常阅读的缩影。竖排副刊保留了古典散文从容的韵律与右起翻阅的礼仪，而现代六栏或八栏横排则极大地提升了数据、外文术语与图文混排的效率。两者并无高下，关键在于版式是否忠实于文字本身的气质。',
];

function buildParagraphSeries(
  targetChars: number,
  chapters: string[],
  pool: string[],
  opts?: {
    prefix: string;
    images?: Array<{ src: string; alt: string; caption: string }>;
    footnotes?: Array<{ id: string; text: string }>;
    includeQuotes?: boolean;
    includeTable?: boolean;
    includePoems?: boolean;
  }
): { blocks: DocBlock[]; footnotes: FootnoteDef[] } {
  const blocks: DocBlock[] = [];
  const footnotes: FootnoteDef[] = [];
  let charCount = 0;
  let bIdx = 0;
  let fnIdx = 0;
  const perChapter = Math.ceil(targetChars / Math.max(1, chapters.length));

  for (let ci = 0; ci < chapters.length; ci++) {
    blocks.push({
      id: `${opts?.prefix}-h-${ci}`,
      kind: 'heading',
      level: 1,
      text: chapters[ci],
    });
    charCount += chapters[ci].length;

    if (opts?.images && opts.images[ci % opts.images.length] && (ci === 0 || ci % 2 === 1 || opts.images.length >= chapters.length)) {
      const img = opts.images[ci % opts.images.length];
      blocks.push({
        id: `${opts?.prefix}-img-${ci}`,
        kind: 'image',
        text: img.caption,
        src: img.src,
        alt: img.alt,
        caption: img.caption,
      });
    }

    let chChars = 0;
    let pLocal = 0;
    while (chChars < perChapter && charCount < targetChars) {
      let text = pool[(ci * 3 + pLocal) % pool.length];
      // Add subtle authentic contextual variation so paragraphs are not verbatim clones
      if (pLocal > 0 && pLocal % 4 === 0) {
        text = `在整理第 ${ci + 1} 节第 ${pLocal + 1} 段札记时，` + text;
      }
      if (opts?.footnotes && opts.footnotes.length && pLocal === 2 && fnIdx < opts.footnotes.length) {
        const def = opts.footnotes[fnIdx++];
        text += `[^${def.id}]`;
        footnotes.push({ id: def.id, number: fnIdx, text: def.text });
      }
      blocks.push({
        id: `${opts?.prefix}-p-${bIdx++}`,
        kind: 'paragraph',
        text,
      });
      chChars += text.length;
      charCount += text.length;
      pLocal++;

      if (opts?.includeQuotes && pLocal === 3 && ci % 2 === 0) {
        const q = '真正出色的版面从不急着炫耀设计感，它只是把每一行字安放到恰当的位置，让阅读本身变得安静而笃定。';
        blocks.push({
          id: `${opts?.prefix}-q-${ci}`,
          kind: 'blockquote',
          text: q,
          cite: '编排札记',
        });
        chChars += q.length;
        charCount += q.length;
      }

      if (opts?.includePoems && pLocal === 5 && ci === 1) {
        const pm = '火车在红树林边缘减速，\n风把未读完的那一页吹向右侧。\n远处的灯塔还没有亮，\n但海面已经替我们记住了天黑的顺序。';
        blocks.push({
          id: `${opts?.prefix}-pm-${ci}`,
          kind: 'poem',
          text: pm,
        });
        chChars += pm.length;
        charCount += pm.length;
      }

      if (opts?.includeTable && pLocal === 4 && ci === 2) {
        blocks.push({
          id: `${opts?.prefix}-tbl-${ci}`,
          kind: 'table',
          text: '开本参考对照',
          rows: [
            ['规格', '尺寸 (mm)', '常用栏数', '说明'],
            ['超大开本', '600 × 750', '6 / 8 / 12 栏', '字间默认展览级大报'],
            ['大报参考', '375 × 600', '6 / 8 栏', '常见对开报刊参考区间'],
            ['A2', '420 × 594', '5 / 6 栏', 'ISO 国际标准尺寸'],
            ['A1', '594 × 841', '6 / 8 栏', '大幅特刊与海报报'],
          ],
        });
      }
    }
  }
  return { blocks, footnotes };
}

/** 样报一：5000 字纯文字文学专题报（无图片） */
export function createSample5kLiterary(): ManuscriptDoc {
  const { blocks, footnotes } = buildParagraphSeries(
    5400,
    ['一、退潮之后的宽堤', '二、老码头与钟表铺', '三、阴天的灰色海面', '四、灯光亮起之前'],
    LITERARY_PARAGRAPHS,
    {
      prefix: 'lit5k',
      includeQuotes: true,
      footnotes: [
        { id: 't1', text: '旧码头木桩上的潮汐刻度按农历初一与十五的涨落幅度人工补漆。' },
      ],
    }
  );
  return {
    schemaVersion: MANUSCRIPT_SCHEMA_VERSION,
    id: 'sample-5k-literary',
    meta: {
      title: '退潮后的长堤',
      subtitle: '五千字纯文字文学专题样报 · 关于海风、钟表铺与慢时间',
      author: '裕野',
      date: '2026-12-29',
      series: '字间文学副刊',
      issue: '第 01 期 · 文学专版',
      publisher: '字间大开本排版工作室',
      epigraph: '把一个普通的黄昏写清楚，读它的人自会认出自己走过的街道。',
      colophon: '本报纯文字样稿共 5,400 余字，用于验证无图大开本纯文字流与栏间阅读秩序。',
    },
    blocks,
    footnotes,
    updatedAt: Date.now(),
  };
}

/** 样报二：10000 字多章节人文专题报 */
export function createSample10kHumanities(): ManuscriptDoc {
  const { blocks, footnotes } = buildParagraphSeries(
    10800,
    [
      '一、城市边缘的过渡地带',
      '二、街道与报纸的网格隐喻',
      '三、骑楼、渡口与旧书架',
      '四、全局视角与大开本阅读',
      '五、中文方块字的避头尾秩序',
      '六、横竖之间的百年协商',
    ],
    HUMANITIES_PARAGRAPHS,
    {
      prefix: 'hum10k',
      includeQuotes: true,
      includeTable: true,
      includePoems: true,
      images: [
        { src: PLATE_ARCH_SHADOW, alt: '午后门廊阴影', caption: '图一：午后四点落在骑楼廊柱上的斜影，成为街道最精确的刻度。' },
        { src: PLATE_BOOKSHOP, alt: '旧书店木架', caption: '图二：窄巷里的木质书架与未拆封的地方文集。' },
        { src: PLATE_TRAIN_WINDOW, alt: '沿海慢车窗外', caption: '图三：列车经过咸水田时，窗框将风景切割成连续图版。' },
      ],
      footnotes: [
        { id: 'h1', text: '依据 W3C 中文排版需求（CLREQ），避头标点（如逗号、句号、右括号）不应出现在行首。' },
        { id: 'h2', text: '不同地区和出版机构的报纸开本差异显著，本文提及尺寸仅作参考，并非全球统一标准。' },
        { id: 'h3', text: '传统竖排文化副刊常采用分栏分段（上下 2–3 段、段内右起竖排）以控制单行阅读长度。' },
      ],
    }
  );
  return {
    schemaVersion: MANUSCRIPT_SCHEMA_VERSION,
    id: 'sample-10k-humanities',
    meta: {
      title: '光影、渡口与缓慢的城',
      subtitle: '一万字多章节人文专题大报 · 空间秩序、纸媒网格与城市观察',
      author: '裕野',
      date: '2026-12-29',
      series: '字间人文周报',
      issue: '专题特刊 · 总第 08 期',
      publisher: '字间大开本排版工作室',
      coverImage: PLATE_COAST_DUSK,
      coverCaption: '暮色中的海面与防波堤。',
      epigraph: '当你把一张六百乘七百五十毫米的报纸完全摊开，视线终于重新获得了自由。',
      colophon: '本辑为万字级多章节人文专题样报，含图文、引语、对照表与注释。',
    },
    blocks,
    footnotes,
    updatedAt: Date.now(),
  };
}

/** 样报三：包含多张图片的摄影文化报 */
export function createSamplePhotoCulture(): ManuscriptDoc {
  const { blocks, footnotes } = buildParagraphSeries(
    4800,
    [
      '一、海岸线与低饱和灰调',
      '二、港区塔吊的几何秩序',
      '三、车窗作为移动取景框',
      '四、影棚里的光束与纸纹',
      '五、庭院方构与时间长影',
      '六、旧书架上的出版物肖像',
    ],
    [
      '摄影并不是对现实的占有，而是在光线恰到好处的那几秒钟停下来，退后半步，留出画面与观者之间的距离。新闻纸低光泽的表面会让高饱和色彩变得收敛，因此适度拉开黑白反差、保留暗部层次，往往比盲目追求艳丽更耐看。',
      '在大开本摄影文化报上，单张图片能够获得接近海报尺度的物理存在感。观者既可以退后一臂距离感受整版构图的重量，也可以俯身贴近纸面，逐字阅读图注里记录的方位、时段与天气条件。',
      '编排多张图片时，最忌讳将所有照片裁成一样大小的方块均匀堆砌。主图与辅图必须有明确的主次比例：有的跨四栏压住视觉中心，有的安静地收进两栏右侧，与正文之间保持清晰一致的基线对齐与中缝间距。',
    ],
    {
      prefix: 'pho',
      includeQuotes: true,
      images: [
        { src: PLATE_COAST_DUSK, alt: '暮色防波堤', caption: '图一（海岸黄昏）：防波堤外最后一层反光与渐暗天色。' },
        { src: PLATE_HARBOR_CRANE, alt: '港区起重机', caption: '图二（工业港区）：阴天散射光下的港口塔吊与灰调水面。' },
        { src: PLATE_TRAIN_WINDOW, alt: '车窗风景', caption: '图三（移动视角）：慢车窗框切出的丘陵与电线杆。' },
        { src: PLATE_PORTRAIT_LIGHT, alt: '影棚窗光', caption: '图四（室内静光）：斜射窗光在暗调空间里勾勒出的几何边界。' },
        { src: PLATE_SQUARE_COURTYARD, alt: '正方庭院', caption: '图五（正方构图）：日照切开墙面与地砖，形成高对比明暗块。' },
        { src: PLATE_BOOKSHOP, alt: '旧书架', caption: '图六（出版档案）：靠墙排开的独立刊物与旧译本。' },
      ],
      footnotes: [
        { id: 'p1', text: '所有示例图版均为项目原创编写的离线矢量场景，无任何第三方版权限制。' },
      ],
    }
  );
  return {
    schemaVersion: MANUSCRIPT_SCHEMA_VERSION,
    id: 'sample-photo-culture',
    meta: {
      title: '海岸与影棚：六帧纪实笔记',
      subtitle: '摄影文化专报 · 大幅图版、新闻纸灰调与图文编排实验',
      author: '裕野',
      date: '2026-12-29',
      series: '字间影像特刊',
      issue: '影像卷 · 03',
      publisher: '字间大开本排版工作室',
      coverImage: PLATE_HARBOR_CRANE,
      coverCaption: '港区起重机与阴天海面。',
      colophon: '本报含六幅不同比例原创图版（3:2 / 16:9 / 1:1 / 3:4），用于验证跨栏图文大报构成。',
    },
    blocks,
    footnotes,
    updatedAt: Date.now(),
  };
}

/** 样报四：连续 8 版长文大报（约 95,000 字，在 600×750mm 六栏 10.2pt 下自然形成 ≥ 8 个完整版面） */
export function createSample8PagesBroadsheet(): ManuscriptDoc {
  const chapters = [
    '第一版专题 · 一条海岸线的十二个切片',
    '第二版 · 清晨六点的渡口与早市',
    '第三版 · 旧铁路沿线的慢速站台',
    '第四版 · 港区灯火与造船厂余音',
    '第五版 · 骑楼老街与手工印刷铺',
    '第六版 · 中学广播室与傍晚操场',
    '第七版 · 书店柜台上的旧地方志',
    '第八版 · 潮水退尽后的长堤终章',
    '附篇 · 海风档案与时间表札记',
    '后记 · 给下一份大开本报纸',
  ];
  const { blocks, footnotes } = buildParagraphSeries(
    96000,
    chapters,
    [...HUMANITIES_PARAGRAPHS, ...LITERARY_PARAGRAPHS],
    {
      prefix: 'b8p',
      includeQuotes: true,
      includeTable: true,
      includePoems: true,
      images: [
        { src: PLATE_COAST_DUSK, alt: '暮色海岸', caption: '图一：傍晚六点防波堤与最后一层退潮反光。' },
        { src: PLATE_HARBOR_CRANE, alt: '港口塔吊', caption: '图二：阴天清晨，货轮进港前的塔吊剪影。' },
        { src: PLATE_TRAIN_WINDOW, alt: '慢车窗外', caption: '图三：沿海慢车穿过浅丘与咸水田。' },
        { src: PLATE_BOOKSHOP, alt: '旧书架', caption: '图四：窄巷书店里保存完好的旧刊。' },
        { src: PLATE_ARCH_SHADOW, alt: '骑楼光影', caption: '图五：午后四点骑楼门廊里的几何长影。' },
      ],
      footnotes: [
        { id: 'b1', text: '本篇约九万六千字，用于严格验证 600×750mm 超大开本在 10.2pt 正文字号下的连续多版分页稳定性。' },
        { id: 'b2', text: '所有章节与段落均带有稳定 blockId 与文本区间映射，分页结束后逐段比对确保 100% 完整率。' },
        { id: 'b3', text: '跨版续文标记（下转第 X 版 / 承上版）由分页引擎根据实际流向自动生成，不篡改原文。' },
        { id: 'b4', text: '报纸规格因地区和出版机构而异；600×750mm 为字间默认自定义超大展览报刊尺寸。' },
      ],
    }
  );
  return {
    schemaVersion: MANUSCRIPT_SCHEMA_VERSION,
    id: 'sample-8pages-long',
    meta: {
      title: '一条海岸线的十二个切片',
      subtitle: '连续八版超大开本长文专题报（600×750mm）· 完整长篇实测样报',
      author: '裕野',
      date: '2026-12-29',
      series: '字间大开本专题报',
      issue: '总第 01 号 · 典藏八版',
      publisher: '字间大开本排版工作室',
      coverImage: PLATE_COAST_DUSK,
      coverCaption: '暮色海面与防波堤。',
      epigraph: '把长文章摊开在一张足够大的纸上，阅读才重新拥有建筑一般的空间秩序。',
      colophon: '本报采用 600×750mm 超大开本六栏网格排印；正文采用思源宋体（SIL OFL 1.1），标题搭配思源宋体/黑体真实字重。',
    },
    blocks,
    footnotes,
    updatedAt: Date.now(),
  };
}
