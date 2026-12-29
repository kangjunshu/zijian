import { MANUSCRIPT_SCHEMA_VERSION, type ManuscriptDoc } from '../model/document';
import { markdownToManuscript } from '../model/converters';
import {
  PLATE_ARCH_SHADOW,
  PLATE_BOOKSHOP,
  PLATE_COAST_DUSK,
  PLATE_TRAIN_WINDOW,
} from './plates';

const SHORT_300_MD = `
# 梅雨季的旧书摊

六月的雨总是停得很突然。午后三点，巷口的塑料篷布还往下滴着水，卖旧书的老周已经把木板架推了出来，用干布仔细擦去最外侧那一排书脊上的潮气。

那张窄桌上压着泛黄的八十年代译本、边角微卷的文学月刊，以及几本没有腰封的诗集。纸张吸了海风，翻动时会发出一点闷钝的声响，像远处低低驶过的渡轮。

我买走一本夹着旧车票的散文集。车票是二十年前从湛江开往北海的慢车，日期已经淡得几乎看不清，只在背面留下一行铅笔小字：“天黑以前能看见海。”
`;

const ESSAY_8P_MD = `
# 沿海慢车：从南到北的六个黄昏

## 一、站台上的咸风

出发那天下午，雨刚好停在站台顶棚的外沿。塑料雨棚上还挂着细碎的水珠，风从南面的防波堤吹过来，先经过铁轨旁几株低矮的木麻黄，再把一点带着盐味的潮气推进候车室。我站在二号站台的黄色安全线后面，手里捏着一张淡蓝色的硬纸车票。车票边角略微发软，油墨印出的发车时间被汗水蹭淡了半分。

这趟沿海慢车没有流线型的车头，也没有能把窗外压缩成一道色带的速度。它每逢小站便要停上五六分钟，有时只是为了避让对面开来的货运列车，有时连广播里也不解释原因，只任由蝉鸣和远处的汽笛一阵一阵钻进车窗。邻座的老人拎着一只鼓鼓囊囊的藤编菜篮，篮口盖着湿毛巾，里面大概是刚从早市带回来的海鸭蛋和几把空心菜。

> 慢车最大的好处，是它愿意把时间还给窗外那些原本会被忽略的细节：晒在屋顶上的渔网、褪色的渡口路牌，以及傍晚五点半才慢慢亮起来的杂货店灯管。

列车启动时发出一声沉闷的金属顿响。站台上的柱子一根接一根往后退去，直到铁轨两侧再没有成排的楼房，只剩下大片被阳光照得发白的咸水田。我把笔记本摊在靠窗的小桌板上，窗框的漆面剥落了几块，正好可以抵住钢笔滚动的笔帽。

![靠窗座位的黄昏与电线杆](${PLATE_TRAIN_WINDOW} "图一：傍晚五点，列车穿过咸水田与低矮丘陵。")

在这样的速度里，观察一座城市不需要任何宏大的理论。你只需要看它的电线杆有多密集，看小站出口处有没有一棵足够遮阴的大榕树，看放学的中学生是不是把书包反背在胸前。许多被宏大叙事筛掉的日常，恰恰就在这些漫长的停靠间隙里显露出原本的质地。

## 二、铁轨与海平线之间

午后四点半，列车向东绕过一道缓坡，海水毫无征兆地贴近了车窗右侧。那不是明信片里饱和过度的深蓝，而是一种混着云影与浅滩泥沙的灰青色。退潮时，裸露出来的礁石缝隙里停着几只白色水鸟，列车轰鸣着经过，它们甚至懒得扇动翅膀，只在原地微微侧过身。

我在车厢连接处停了几分钟，扶着晃动的金属扶手听车轮碾过轨缝的节奏[^rhythm]。两短一长，偶尔夹杂着一阵低沉的风声，像某种古老而耐心的打拍器。前排车厢的门半掩着，飘出一阵淡淡的茉莉花茶香气。

\`铁轨与海\` 这四个字写在我的页边。很多年前，我以为离开一座城市的方式必须是彻底切断联系，把旧车票和笔记本一起塞进箱底；后来才明白，真正的移动是允许自己带着前一个黄昏的光线，慢慢走入下一个清晨。

\`\`\`poem
火车在红树林的边缘减速，
风把未读完的那一页吹向右侧。
远处的灯塔还没有亮，
但海面已经替我们记住了天黑的顺序。
\`\`\`

傍晚六点十分，列车停在名叫“沙湾”的小站。站台上只有一盏白炽灯和一块掉了半边漆的木质时刻表。两个背着画夹的年轻人下了车，沿着石子路朝海边走去，影子被斜阳拉得很长，一直越过低矮的矮墙。我突然想起读过的某段札记，写旅途中最珍贵的并非抵达，而是那些“既不在此处，也尚未到达彼处”的悬浮时刻。

## 三、旧书店与晚雨

第三天傍晚，我在途经的一座滨海县城下车借宿。车站对面是一条骑楼老街，水泥柱面爬满深浅不一的苔痕，二楼的百叶窗多半半掩着。拐进第二条窄巷，我在一家没有霓虹招牌的旧书店门前停住脚步。

店面不过二十来平方米，木质书架从地面一直顶到发黄的天花板。空气里混合着陈纸、樟脑与刚刚落地的雨味。老板是个话不多的中年人，正戴着老花镜在柜台后用透明胶修补一本散页的地方志。看到我进来，他只抬了抬眼皮，轻轻点了点头。

![骑楼窄巷里的旧书与木架](${PLATE_BOOKSHOP} "图二：靠墙排开的旧刊与未拆封的地方文集。")

我在文学架的最底层翻出一本上世纪九十年代印刷的散文选。书页已经泛出温和的米色，版心排得极规整，天头留白克制，地脚略宽，翻开时手指正好落在不会遮住正文的位置[^margins]。那一刻我忽然意识到，一本真正耐读的书，从不急着向你展示它的“设计感”——它只是把每一行字安放到最恰当的地方，让阅读本身变得安静而笃定。

> 好的版面像一间通风良好的房间：光线从侧窗落下来，桌椅各有位置，你走进去不会觉得拥挤，也不会因为过度空旷而无所适从。

我在那家店里坐到八点半，门外的雨由急转缓。老板泡了一壶微苦的六堡茶，顺手递给我一只厚壁白瓷杯。我们没有聊太多关于文学的大词，只是说起那条沿海铁路今年又要提速，明年也许就不再保留凌晨发车的那一班慢车了。他用指腹拂过书脊上的灰尘，低声说：“慢一点的东西，总是先被改掉的。”

## 四、灯光亮起之前

第五个黄昏来临时，列车已经驶离海岸，进入连绵的浅丘地带。田野里的晚稻刚开始抽穗，被落日照出一层极薄的暖金色。车厢里的乘客换了一批又一批，唯有靠窗那层薄薄的灰尘还在随着光线的角度时隐时现。

我合上已经写满大半的笔记本，尝试在心里清点这趟漫长路程里真正留下的东西：不是照片数量，也不是打卡清单，而是一只缺了一角却温热的白瓷杯、两句在车厢连接处记下的短诗、一双沾了红泥的旧帆布鞋，还有几段在陌生小站听见的、带着海风口音的普通对话。

![暮色中的海面与防波堤](${PLATE_COAST_DUSK} "图三：天色将暗未暗时，防波堤外最后一层反光。")

抵达终点站的广播在八点一刻响起。站台比出发时宽阔得多，灯火也更加明亮刺眼。走出检票口的那一瞬间，我下意识回头看了一眼那节墨绿色的车厢——它静静地停在月台尽头，像一段刚刚完成排版、等待装订的书稿。

回到住处后，我把所有零散的笔记重新摊开在书桌上。那些当时看似毫无关联的片段、被雨淋湿的车票、突然想起的旧句子，在灯光下慢慢显露出一条清晰的线索。我们记录并不仅仅是为了留住过去，更是为了给未来的某一天留下一扇可以重新推开的窗。

---pagebreak---

## 尾声：给下一段路程

夜已经很深，窗外偶尔传来远道货车的低鸣。我把笔记本最后一页留成空白，只在右下角写下当天的日期和一行很小的注记。有些文字不必急着说完，有些版面也不必塞满每一毫米——只要留出足够的呼吸，风自然会从字与字之间穿过去。

[^rhythm]: 沿海慢车多采用传统接缝钢轨，列车在低速通过时呈现出明显的周期性撞击声，通常为每秒两到三次。
[^margins]: 经典书籍设计常遵循“订口小于天头、天头小于切口、切口小于地脚”的边距递增原则，便于双页展开阅读与拇指持握。
`;

const ILLUSTRATED_10K_CORE = `
## 观察与光影的尺度

当我们谈论一座城市的气质时，往往先想起它的地标与天际线；但真正决定一个人是否愿意长久居住下去的，常常是下午四点半落在行道树上的影子，是便利店门口那两把微微生锈的折叠椅，是公交站牌背面用胶带反复贴过的手写线路变动通知。

![光影落入建筑门廊](${PLATE_ARCH_SHADOW} "门廊与长影：建筑在午后四点成为时间的刻度。")

摄影与写作在这里拥有相似的伦理：它们都不是为了占有或美化对象，而是学会在恰当的距离停下来，等一束光自己走进取景框里。过于迫近容易显得冒犯，过于疏离又会失去体温。

> 真正有生命力的出版物，从来不是把图片当成文字的壁纸，而是让图像拥有自己的停顿、页码与呼吸。
`;

function buildIllustrated10k(): ManuscriptDoc {
  const parts: string[] = [
    '# 光影与纸面：城市阅读笔记',
    '## 引言：把视线放低三十厘米',
    '在屏幕滚动越来越快的年代，一本需要亲手翻页、甚至需要停下来辨认图注的小册子，反而成为了一种稀缺的慢速度。我们整理了六段关于城市光线、旧书架、铁轨与印刷纸张的长文观察，尝试在统一的编辑网格里安排文字与图像的对话。',
  ];
  const titles = [
    '第一节、午后的骑楼与廊柱',
    '第二节、海岸线的灰调与湿度',
    '第三节、站台上的时间差',
    '第四节、纸张纤维与墨色深浅',
    '第五节、夜读时的台灯距离',
    '第六节、未寄出的明信片与回声',
  ];
  const imgs = [PLATE_ARCH_SHADOW, PLATE_COAST_DUSK, PLATE_TRAIN_WINDOW, PLATE_BOOKSHOP];
  for (let i = 0; i < titles.length; i++) {
    parts.push(`## ${titles[i]}`);
    parts.push(
      `这一节记录的是我在不同季节里反复走过的路线。清晨六点的光偏冷，墙面上的水痕还没干透；午后三点的阴影则变得利落而明确，恰好切开人行道与车行道之间的边界。每次举起相机之前，我都会先在原地站上两分钟，数清经过这个路口的自行车和行人的方向。[^city-${i + 1}]`
    );
    parts.push(`![城市光线记录 ${i + 1}](${imgs[i % imgs.length]} "图 ${i + 1}：不同时段下的建筑与海面灰度层次。")`);
    parts.push(ILLUSTRATED_10K_CORE.trim());
    for (let j = 0; j < 4; j++) {
      parts.push(
        `在整理第 ${i + 1} 组底片与文字稿（段落 ${j + 1}）时，我刻意删掉了那些过度煽情的形容词，只保留可以核对的天气、方位、声音和材料细节。纸张一旦承载了过多空洞的感叹，留白便会失去意义；反之，当陈述足够克制，读者自会在句子停顿的地方补上自己的记忆。与此同时，中西文混排如 ISO 400、f/2.8、35mm 与 \`Noto Serif SC\` 等标识，也需要通过清晰的字距与行高保持视觉稳定。`
      );
    }
    parts.push(`[^city-${i + 1}]: 第 ${i + 1} 节采样于 2025 至 2026 年间不同阴晴条件的沿海街区观察记录。`);
  }
  const doc = markdownToManuscript(parts.join('\n\n'), {
    title: '光影与纸面：城市阅读笔记',
    subtitle: '一万字图文专题样稿',
    author: '裕野',
    date: '2026-12',
    series: '字间城市档案 · 02',
    publisher: '字间出版工作室',
    preface: '本辑收录六段关于城市光线、空间与纸质阅读的图文观察，用于验证图文混排、长文分页与跨页连续性。',
    afterword: '所有图片均由本地矢量场景生成，确保离线环境下亦可稳定预览与导出。',
    colophon: '版式：字间排版工作室\n用纸参考：100g 暖白胶版纸\n字体：思源宋体 / 思源黑体（OFL 1.1）',
    coverImage: PLATE_ARCH_SHADOW,
  }, 'sample-illustrated-10k');
  return doc;
}

function buildLongBook(targetChars: number, id: string, title: string, chapterCount: number): ManuscriptDoc {
  const baseParagraphs = [
    '在漫长的写作与编辑过程中，我们逐渐学会把一本书看作一件缓慢生长的器物。它并不在敲下最后一个句号时完成，而是在字号、行距、版心、留白与纸张触感彼此妥协又彼此成就的那一刻，才真正获得独立于屏幕的呼吸。',
    '清晨翻开一页排得恰到好处的散文，视线几乎感受不到纸张边界的阻力。标点符号安静地待在它该在的位置，既没有孤零零掉到下一行的开头，也没有把前一句拉扯得松松垮垮；中西文数字与汉字肩并肩排在一起，像两群相处融洽的邻居。',
    '很多人误以为排版只是给文字“穿衣裳”，其实它更像建筑里的采光与通风设计。相同的砖石与木材，在不同的开间比例与窗户朝向下，会呈现出完全不同的情绪。文学随笔需要疏朗耐读的节奏，深度报道需要清晰高效的层级，诗集则必须无条件保护每一次换行的停顿。',
    '每当我整理长达数万字的旧稿，总要先删除重复的形容与多余的装饰线，把核心论点、引文与事实细节一一归位。只有确认每一个字都没有丢失、没有乱序、也没有被遮挡时，设计上的克制与优雅才真正站得住脚。',
    '窗外的云影慢慢挪过桌角，桌面上的校样已经叠起厚厚一沓。页码连续而克制地落在纸面下沿，提示着这场文字旅行的进度。读到这里的你，也许正好可以端起手边那杯已经温凉的茶，再翻过下一页。',
  ];
  const blocks: ManuscriptDoc['blocks'] = [];
  let charSum = 0;
  let ch = 1;
  let idx = 0;
  const perChapter = Math.ceil(targetChars / chapterCount);

  while (charSum < targetChars && ch <= chapterCount) {
    const chTitle = `第${ch}章　关于阅读秩序与时间的笔记`;
    blocks.push({ id: `lb-h-${idx++}`, kind: 'heading', level: 1, text: chTitle });
    charSum += chTitle.length;
    let chChars = 0;
    let sub = 0;
    while (chChars < perChapter && charSum < targetChars) {
      if (sub > 0 && sub % 10 === 0) {
        const subTitle = `${ch}.${Math.floor(sub / 10)} 细节与边界的平衡`;
        blocks.push({ id: `lb-sh-${idx++}`, kind: 'heading', level: 2, text: subTitle });
        charSum += subTitle.length;
        chChars += subTitle.length;
      }
      const pText = baseParagraphs[(ch + sub) % baseParagraphs.length];
      blocks.push({ id: `lb-p-${idx++}`, kind: 'paragraph', text: pText });
      charSum += pText.length;
      chChars += pText.length;
      sub++;
    }
    ch++;
  }

  return {
    schemaVersion: MANUSCRIPT_SCHEMA_VERSION,
    id,
    meta: {
      title,
      subtitle: `约 ${Math.round(charSum / 1000) * 1000} 字多章节验证稿`,
      author: '裕野',
      date: '2026-12',
      series: '字间长文压力样本',
      publisher: '字间出版工作室',
      coverImage: PLATE_COAST_DUSK,
      colophon: '仅供分页性能、完整性与长期项目管理压力测试使用。',
    },
    blocks,
    footnotes: [],
    updatedAt: Date.now(),
  };
}

const EDGE_CASES_MD = `
# 排版边界与极端样例检验

## 一、连续标题与孤行寡行控制

### 1.1 二级标题紧接三级标题

这一段紧随两个连续标题之后，用来验证分页引擎是否保证标题不会孤立在页底，并且能够顺利与后续正文同行。连续出现的短标题在真实书稿中并不少见，必须稳妥处理。

## 二、中西文混排、生僻字与超长 URL

在中文出版物中常出现混合字符，例如：ISO/IEC 27001 标准、W3C CLREQ（Requirements for Chinese Text Layout）2024 草案、以及 19.5pt / 1.82em 等参数。生僻字与扩展区汉字回退检验：𠮷野家、饕餮、齉、龘、爔、鬱、龜。

超长网址安全换行测试：https://www.w3.org/TR/clreq/documentation/chinese-text-layout/requirements/very-long-unbreakable-identifier-string-for-overflow-verification-2026-edition/index.html

## 三、诗歌换行保留

\`\`\`poem
风从没有名字的站台吹过来，
纸页在指尖轻响两声。
有些句子不必解释，
只需留一行空白。
\`\`\`

## 四、引用块、列表与表格

> 引用块应当保留完整的语境与来源标记，在跨页处优先保持整体或按清晰规则断开，绝不丢失任何字符。

- 第一项：中文标点避头尾禁则（“”、《》、，。；：？！）
- 第二项：图文关联与超大图片等比缩放
- 第三项：异步重排取消与冻结布局快照导出

| 检测项目 | 期望结果 | 校验方式 |
| --- | --- | --- |
| 正文字符完整性 | 零缺失、零重复 | 稳定 ID 区间合并审计 |
| 标题与后续正文 | 不孤立在页底 | 实测高度预留检查 |
| 竖排标点方向 | 随竖排旋转对位 | CSS Writing Modes 3 |

## 五、超大图像与超长脚注

![超大比例场景检验](${PLATE_COAST_DUSK} "验证超大图像在版心内等比缩放并始终与图注同行。")

正文在这里引用了一条超长脚注[^longnote]，用来验证脚注区域不会挤压正文至死循环，也不会导致文本被静默裁切。当单个脚注超出单页允许高度时，引擎应明确分页续排或发出提示。

---pagebreak---

## 六、手动分页符之后的新章节

这一段位于显式手动分页符 \`---pagebreak---\` 之后，必须从新的一页顶端开始。

[^longnote]: 这是一条专门用于验证长脚注容错边界的测试注释。第一段：当学术专著或人文观察文章中出现较长的考据说明时，页面底部的脚注区域不能无限膨胀盖住正文，也不应导致整个排版循环陷入无限拆分。第二段：合理的做法是设定每页脚注区域最大高度占比，在安全字符位置（遵循 CLREQ 避头尾规则）将其拆分并在下一页脚注区继续呈现，并附加续注提示标记。第三段：同时所有脚注片段必须被纳入完整性审计，确保正文与注释均无遗漏。
`;

export function createSampleShort300(): ManuscriptDoc {
  return markdownToManuscript(SHORT_300_MD, {
    title: '梅雨季的旧书摊',
    subtitle: '短文样稿',
    author: '裕野',
    date: '2026-12',
    series: '字间短篇 · 01',
    publisher: '字间出版工作室',
    coverImage: PLATE_BOOKSHOP,
    epigraph: '天黑以前能看见海。',
  }, 'sample-short-300');
}

export function createSampleEssay8p(): ManuscriptDoc {
  return markdownToManuscript(ESSAY_8P_MD, {
    title: '沿海慢车：从南到北的六个黄昏',
    subtitle: '一段关于铁轨、海风与旧书店的慢速记录',
    author: '裕野',
    date: '2026 年冬',
    series: '字间文集 · 第一辑',
    issue: 'No. 01',
    publisher: '字间出版工作室',
    preface:
      '这篇文章写于一趟没有赶时间的沿海慢车上。我将它拆成四节、配以三幅傍晚的光影画面与两条脚注，希望在 A5 书页里留住一点缓慢、清晰而耐读的呼吸。',
    afterword:
      '感谢你读到最后一页。如果你也珍视一篇几千字的长文，可以把正文直接粘贴到左侧编辑器，切换任意版式，排成属于你自己的小书。',
    colophon:
      '书名：沿海慢车：从南到北的六个黄昏\n作者：裕野\n出版：字间出版工作室（独立排版样稿）\n字体：思源宋体 / 思源黑体（SIL OFL 1.1）\n排版时间：2026 年 12 月',
    coverImage: PLATE_COAST_DUSK,
    coverCaption: '傍晚的北部湾防波堤',
    epigraph: '慢一点的东西，总是先被改掉的。',
    epigraphCite: '海边旧书店店主',
  }, 'sample-essay-8p');
}

export function createSampleIllustrated10k(): ManuscriptDoc {
  return buildIllustrated10k();
}

export function createSampleBook30k(): ManuscriptDoc {
  return buildLongBook(30000, 'sample-book-30k', '纸页间的呼吸：三十章散文长稿', 12);
}

export function createSampleStress100k(): ManuscriptDoc {
  return buildLongBook(100000, 'sample-stress-100k', '十万字书稿排版压力测试本', 24);
}

export function createSampleEdgeCases(): ManuscriptDoc {
  return markdownToManuscript(EDGE_CASES_MD, {
    title: '排版边界与极端样例检验',
    subtitle: '生僻字、超长 URL、诗歌、表格、脚注与手动分页',
    author: '字间测试组',
    date: '2026-12',
    publisher: '字间出版工作室',
    coverImage: PLATE_TRAIN_WINDOW,
  }, 'sample-edge-cases');
}

export function createSamplePoem(): ManuscriptDoc {
  return {
    schemaVersion: MANUSCRIPT_SCHEMA_VERSION,
    id: 'sample-poem',
    meta: {
      title: '给海边的三首短诗',
      subtitle: '诗笺与竖排样稿',
      author: '裕野',
      date: '2026-12',
      publisher: '字间出版工作室',
      epigraph: '愿风经过你未读完的那一页。',
    },
    blocks: [
      { id: 'pm-h1', kind: 'heading', level: 1, text: '一、退潮之后' },
      {
        id: 'pm-1',
        kind: 'poem',
        text: '退潮之后\n石头比白天更安静\n盐粒留在旧鞋边\n像一句没说出口的再见\n\n我们沿着堤岸数灯\n从最远的那一盏\n一直数到天亮之前',
      },
      { id: 'pm-h2', kind: 'heading', level: 1, text: '二、靠窗的座位' },
      {
        id: 'pm-2',
        kind: 'poem',
        text: '玻璃上有一点雾\n写下的名字很快淡去\n列车穿过两座山洞\n黄昏就在耳边换了颜色\n\n我没有合上书\n只把车票夹进第三十页',
      },
      { id: 'pm-h3', kind: 'heading', level: 1, text: '三、夜深时' },
      {
        id: 'pm-3',
        kind: 'poem',
        text: '楼下最后一家面馆拉下卷帘\n风沿着窗缝进来\n把桌角的便签轻轻翻了一面\n\n明天依然很远\n但灯还亮着',
      },
    ],
    footnotes: [],
    updatedAt: Date.now(),
  };
}

export const SAMPLE_LIBRARY = [
  { id: 'essay-8p', label: '沿海慢车（约 8 页长文样稿）', create: createSampleEssay8p },
  { id: 'short-300', label: '梅雨季的旧书摊（短文 300 字）', create: createSampleShort300 },
  { id: 'poem', label: '给海边的三首短诗（诗歌 / 竖排）', create: createSamplePoem },
  { id: 'illustrated-10k', label: '光影与纸面（1 万字图文）', create: createSampleIllustrated10k },
  { id: 'edge-cases', label: '边界与极端样例（表格/长 URL/脚注）', create: createSampleEdgeCases },
  { id: 'book-30k', label: '三十章散文长稿（3 万字）', create: createSampleBook30k },
  { id: 'stress-100k', label: '十万字书稿压力测试本', create: createSampleStress100k },
] as const;
