# Tiny Dent UI 视觉改版说明（给 Claude Code）

> 版本：2026-11-30 · 来源：和 daisy 一起评审的 5 个预览页（开场页、星系界面、D 精调、居民对话、方向总览）
> 范围：**只改视觉**（CSS、SVG、图标、版式、动效、字体）。不改游戏逻辑、状态、事件、数据流、按钮触发条件。


## 1. 总原则

1. **纸白底 + 星球印章色**：底色和墨色沿用游戏现在的 paper / card / ink。“强调色”跟着当前星球的材质走（岩石、金属、塑料、绒毛、冰晶各一种）。开场页、星系界面这类不属于某颗星球的地方，用首页黄 `#f0b93a`。
2. **少字多图标**：长句改成“图标 + 两三个词”的小标签，完整句子放进 `title` 悬停提示。
3. **一个主按钮**：每个画面最多一个**黄色蜡笔胶囊**，就是我们希望玩家点的那个。其他选项（Visit worlds、Back、Skip、Leave them be、What else?）都是**没有底色、没有边框的文字按钮**。
4. **只有真正的控件才描边**：输入框、关闭 X、色块、开关、小图标按钮。纯展示的东西不加框。
5. **统一的关闭键**：所有 Put away / Close / Shrink × / Exit / 细圈 × 都换成**右上角同一个方形 X**。
6. **手绘感**：边框用粗糙墨线（SVG `#rough` 滤镜），主按钮用蜡笔毛边（SVG `#crayon` 滤镜），标题条用笔刷条。
7. **游戏手感**：可点击的东西悬停时弹性放大，按下时轻轻压扁。鼠标是一把会铲土的小铲子。

---

## 2. 设计令牌

### 2.1 颜色（加到 `src/style.css` 的 `:root`）

```css
:root {
  /* 沿用 */
  --paper: #F3F1EB; --card: #FBFAF6; --ink: #353632; --ink-soft: #62635c; --graphite: #454641; --rust: #a4533a;
  /* 新增 */
  --gold: #f0b93a;        /* 首页黄：主按钮、开场页和星系界面的强调色 */
  --gold-hover: #f5c352;
  --gold-ink: #2f2a1c;    /* 黄色上的字 */
  --dash: rgba(53,54,50,.3);   /* 虚线格、分隔线 */
  --shadow-paper: 4px 6px 0 rgba(53,54,50,.14);  /* 纸片投影：实心、不模糊 */
  --stamp: var(--gold);   /* 当前强调色，星球上会被下面的 data-surface 覆盖 */
  --stamp-ink: #fff;
}
```

### 2.2 五个星球的印章色

在星球场景的根节点加一个属性 `data-surface={world.surface}`。这是唯一要加的“数据”，只用于样式，不碰逻辑。然后：

| 星球 | data-surface | 印章色 `--stamp` | 印章上的字 `--stamp-ink` | 辅助色 | 高亮 | 变好（上升） | 变差（下降） |
|---|---|---|---|---|---|---|---|
| 岩石 Rock | `rock` | `#857f74` | `#fff` | `#5c5170` | `#cfa726` | `#6f8a3a` | `#a4533a` |
| 金属 Metal | `metal` | `#5f6a75` | `#fff` | `#4d5964` | `#9fc7bf` | `#4f8a7c` | `#c8702a` |
| 塑料 Plastic | `plastic` | `#c4200e` | `#fff` | `#1a48bd` | `#e29400` | `#008a74` | `#c4200e` |
| 绒毛 Fur | `fur` | `#d8ad6e` | `#353632` | `#7d643c` | `#ecd3b3` | `#7d8a4a` | `#b8664a` |
| 冰晶 Ice | `ice` | `#4d94b8` | `#fff` | `#3f6f80` | `#a9d7e8` | `#3f9a8a` | `#c9604a` |

```css
[data-surface=rock]    { --stamp:#857f74; --stamp-ink:#fff; --up:#6f8a3a; --down:#a4533a; }
[data-surface=metal]   { --stamp:#5f6a75; --stamp-ink:#fff; --up:#4f8a7c; --down:#c8702a; }
[data-surface=plastic] { --stamp:#c4200e; --stamp-ink:#fff; --up:#008a74; --down:#c4200e; }
[data-surface=fur]     { --stamp:#d8ad6e; --stamp-ink:#353632; --up:#7d8a4a; --down:#b8664a; }
[data-surface=ice]     { --stamp:#4d94b8; --stamp-ink:#fff; --up:#3f9a8a; --down:#c9604a; }
```

颜色都取自 `config/palette.ts` 的地表色，**不是**居民的颜色。不要用紫色。

### 2.3 字体

| 用途 | 字体 | 变量 |
|---|---|---|
| 所有大标题：Logo、页面大标题、居民名、星球名、模式横幅、到站卡、Welcome、引导卡标题 | **Black Ops One** | `--font-title` |
| 小标题、按钮、数字 | Outfit（已有） | `--font-display` |
| 正文 | Bricolage Grotesque（已有） | `--font-ui` |

- 安装：`npm i @fontsource/black-ops-one`，在入口文件里 `import '@fontsource/black-ops-one'`。
- 改 `--font-title: 'Black Ops One', 'Outfit Variable', ui-sans-serif, sans-serif;`。
- Black Ops One 只有 400 一个字重。用它的地方都要设 `font-weight: 400`，否则浏览器会伪造粗体。
- 标题里那个 “t” 是铲子 SVG 叠在透明字上（`.opening-title-t`）。换字体以后只微调 `.opening-title-t svg` 的 `margin-left`、`margin-right`、`top`，让铲子仍然正好盖住 t。**铲子保持原来的像素铲、`rotate(9 …)` 的角度，不要换图形。** `OpeningTitle.tsx:284` 用它的尾部像素对齐右边，那段逻辑不动。

### 2.4 形状、线和投影

| 元素 | 规格 |
|---|---|
| 面板 / 纸片 | 圆角 14–16px，背景 `--card`，**3px 粗糙墨线框**（`#rough`），实心纸片投影 `--shadow-paper` |
| 虚线格（展示用的小格子） | `2px dashed var(--dash)`，圆角 4–12px，不加实线框 |
| 笔刷标题条 `.banner` | 墨色或印章色底，反白字，`clip-path` 做出不齐的笔刷边（见附录 A） |
| 心情章 / 状态章 | 小胶囊，纸白底，粗糙墨线框，彩色字 + 图标 |
| 图标 | 24×24 线性图标，`stroke-width: 2.2`，圆头圆角，`currentColor` |

---

## 3. 通用组件

预览图：`img/d2-rock-4.jpg`（组件小样）

### 3.1 主按钮：黄色蜡笔胶囊 `.btn-primary`

- 胶囊形，高 54–58px（小号 44px），左右留白 24–36px，字用 Outfit 800、18–22px，字色 `--gold-ink`。
- **底色画在 `::before` 上并加 `filter:url(#crayon)`**，按钮本身透明、没有 `box-shadow`、没有边框。这样边缘有蜡笔涂出来的毛边，字仍然清楚。
- 悬停时底色变成 `--gold-hover`。
- 每个画面只放一个。
- “按住才触发”的按钮（Ready to go、Hold to travel）的进度填充放在一个子元素里，同样加 `#crayon`，不要用 `overflow:hidden`，会把毛边裁掉。
- Ready to go 里**不要**放铲子图标，按钮里只有文字。

### 3.2 次级按钮：文字按钮 `.btn-quiet`

没有底色、没有边框。Outfit 700，墨色或 `--ink-soft`，可以带一个小箭头或图标。用于 Visit worlds、Back、Skip、Leave them be、What else?、Cancel。

### 3.3 描边控件

输入框、色块、开关、小图标按钮用 3px 粗糙墨线框。色块用**浅灰细框**（`1.5px solid #d6d3ca`），选中的那块框变粗、变成墨色，右上角加一个浅灰的勾。Reply 是放在输入框里的黄色蜡笔胶囊，**没有白色或奶油色的外框**。

### 3.4 关闭键 X `.close-x`（一种，全局通用）

- 44×44 的方形印章，圆角 3px，底色 `--stamp`（星球上是印章色，开场页和星系界面是 `--gold`），白色粗 X（`stroke-width: 3.4`），外面一圈粗糙墨线。
- 位置永远在面板**右上角内侧**：`top: 14px; right: 14px`。不压在角上，也不出框。
- 小卡片（Field card、对话工单）用 32–40px 的缩小版。
- 原来的 Esc 关闭、点外面关闭都保留。

**要替换的地方（逻辑不动，只换外观和文字）：**

| 位置 | 现在 | 改成 |
|---|---|---|
| `ui/PlanetBoard.tsx:139` | `Put away` 文字按钮 | `<CloseX>`，`aria-label="Put away"` |
| `ui/manual/ManualDesigns.tsx:15` `.rm-close` | 24px 细圈 × | `<CloseX>`，移到书页右上角内侧。书签 tab 挪到书的外侧，不和 X 抢位置 |
| `ui/WorldMap.tsx:85` `.map-close` | `Shrink ×` | `<CloseX>`，`aria-label` 保持 “Shrink back to the small map” |
| `ui/WorldDialogs.tsx:128` `.world-dialog-quiet` | `Close` | `<CloseX>` 放在对话框右上角 |
| `ui/FieldCardPanel.tsx:8` | `×` | `<CloseX size="sm">` |
| `ui/ResidentEncounter.tsx:47` | `&times;` | `<CloseX size="sm">`，放在选项工单右上角 |
| `ui/ContractorSetup.tsx:145` | `Exit` / `Cancel` 文字 | `<CloseX>`（黄色），`aria-label` 用原来的 Exit / Cancel |

“Return to orbit” 是切换视图，不是关闭，所以**不改成 X**（见 5.8）。

### 3.5 动效（所有可点击元素）

```css
.clickable { transition: scale .22s cubic-bezier(.34,1.56,.64,1), translate .22s cubic-bezier(.34,1.56,.64,1); }
.clickable:hover  { scale: 1.07; }   /* 大卡片、格子用 1.03–1.04 */
.clickable:active { scale: .95; transition-duration: .08s; }
```

用 CSS 的 `scale` 和 `translate` 属性，**不要用 `transform`**，这样不会和元素已有的 transform 冲突。主按钮悬停时可以再上移 2px。需要尊重 `prefers-reduced-motion`。

### 3.6 鼠标：墨线小铲子 `<ShovelCursor/>`

- 隐藏系统鼠标（在游戏根节点上 `cursor: none`），用一个跟随鼠标的 42×42 SVG。墨线描边，黄色手柄，灰色铲面，**没有白边**。热点在铲尖（距左上角 9px、33px）。
- **点一下**：铲子做一次铲土动作，0.32 秒。
- **按住超过 260ms**：一直连续铲，每 300ms 从铲尖飞出 3–6 个**小方块碎石**，边长 2–4px，颜色是地表的灰褐色系。碎石按抛物线飞出、旋转、淡出。
- 只是视觉效果，不拦截事件（`pointer-events: none`），不改变任何点击逻辑。
- 完整代码见附录 C。

### 3.7 图标小标签 `.chip`

高 30px，`2px dashed var(--dash)` 框，图标 16px + 两三个词，`--ink-soft` 色。风险提示用 `--rust` 色，框也用锈红色的虚线。

---

## 4. 两个 SVG 滤镜（全局挂一次）

在 App 根部渲染一个隐藏的 `<svg width="0" height="0" style="position:absolute">`，里面放 `#rough` 和 `#crayon` 两个 filter（代码见附录 A）。

- 粗糙边框只加在 `::after` 伪元素的边框上，**不要**加在含文字的元素上，否则字会变形。
- 蜡笔滤镜只加在主按钮的 `::before` 底色上。

---

## 5. 逐页说明

### 5.1 标题页 `ui/OpeningTitle.tsx` → `img/entry-title.jpg`

- Logo “Tiny Dent” 用 Black Ops One，t 仍然是原来那把像素铲（角度不变）。
- **Ready to go**：圆形胶囊、黄色蜡笔毛边，按钮里**去掉铲子图标**（`.opening-shovel`），旁边也不放铲子。按住时，一道半透明的蜡笔亮色从左往右填满（沿用现有的 hold 进度，只换样式）。
- **Visit other worlds**：文字按钮，没有底色和边框，前面一个地球小图标。
- 不加公司章，右上角的声音和设置保持原样，只用线性图标。

### 5.2 承包人设置·名字 `ui/ContractorSetup.tsx` → `img/entry-name.jpg`

- 保留夜空背景和原来的布局。左上角 “Tiny Dent” 用 Black Ops One。
- 右上角 Exit 改成黄色 X（3.4）。
- 大标题（Hello, contractor.）用 Black Ops One。
- 只有输入框有粗糙墨线框。**Reply 是框内的黄色蜡笔胶囊，没有白色外框。**
- 8 把小铲子的进度条保持原样。Skip 是右下角的文字按钮。
- 去掉其他多余的框。

### 5.3 承包人设置·颜色 → `img/entry-color.jpg`

- 色块用浅灰细框，选中的那块框变粗并加一个浅灰的勾。
- Back 是文字按钮（没有框），Reply 是黄色主按钮。

### 5.4 欢迎页 `ui/ArrivalGuide.tsx`（phase = welcome）→ `img/entry-welcome.jpg`

- `FIRST FOOTPRINTS`（`.arrival-eyebrow`）改成墨色笔刷标题条。
- “Welcome, Contractor.” 用 Black Ops One，**居中排成一行**。玩家名字下面垫一块首页黄、稍微歪一点（-1.5°）。
- **Take a look around** 是底部居中的黄色蜡笔胶囊。
- 右上角什么都不加，也不加章。

### 5.5 新手引导卡 `ui/ArrivalGuide.tsx` → `img/entry-guide.jpg`

- 卡片是纸片（粗糙墨线框 + 纸片投影），带一个尖角指向要看的地方。目标处画一圈黄色虚线。
- `.arrival-hand` 小手换成小铲子。三步进度 `.arrival-shovels` 仍用小铲子。
- 标题用 Black Ops One。正文压成一句，再加两个图标小标签（拖动旋转、点击挖）。
- Skip guide 是带下划线的文字按钮，Next / Let’s begin / Switch to Auto 是黄色主按钮。

### 5.6 星球主界面（左右面板）→ `img/d2-rock-0.jpg`

背景和 3D 不动，只改面板。

- **顶栏**：墨色条，Logo 用 Black Ops One，右侧换装、设置、视图用线性图标按钮。
- **时钟** `WorldClock`：小胶囊纸片，左边一个图标。
- **左面板**（`AutopilotPanel`、`ModeSwitch`、`AutopilotLever`）：
  - 顶部贴一条墨色的 “Crew” 笔刷标题条。
  - Auto / Manual 开关保留，只换成纸片风格。
  - 每个机器人一行虚线格：颜色方块里放机器人图标，加名字，右侧是状态图标 + 状态词。
  - 底部计数（矿、植物、天线、地形、信号、钱）改成 3×2 的图标格，只显示图标和数字，完整说明放进 `title`。
  - 去掉 “Left click the surface…” 这类长说明，或者放进悬停提示。
- **右面板**（`PlanetBoard`、`MiniMap`）：
  - 顶部贴 “Planet” 笔刷标题条。小地图套粗糙墨线框。
  - Handbook 是带书本图标的按钮。
  - 星球日志 `.planet-log` 每条一行：左边印章色小方块里放图标，加一句短文字。重要的条目（比如钱不够）用锈红色。
- **底部键位提示**：保持一行，键帽用粗糙墨线框。

### 5.7 星球手册 Handbook（`PlanetBoard` 里的 `.planet-handbook`）→ `img/d2-rock-3.jpg`

- 右上角 X（印章色）。
- 星球小球 + 星球名（Black Ops One，印章色笔刷标题条）+ 材质小标签。
- **去掉 “Empty. Awaiting development.” 这一行**（`content/surfaces.ts:63` 的 `company.line`）。不要显示它，数据可以留着。
- 4 个大数字格：资金、植物、洞、居民，图标 + 数字 + 小字。
- 3 个地面属性：挖掘速度、噪音、根系，用 3 格刻度表示。
- 能长的 3 种植物：图标 + 名字。
- 底部原住民条：头像、名字、“Native · 12 here”，右边是印章色的 Manual 胶囊按钮。

### 5.8 居民手册 `ui/ResidentGuidePanel.tsx` + `ui/manual/*` → `img/d2-rock-1.jpg`、`img/d2-rock-2.jpg`

- 一本摊开的书：两页纸，粗糙墨线框。右上角内侧是 X。
- 左侧原来的书签换成书**外侧**的一列图标 tab（眼睛、对话、心、笑脸、调色板、卷轴），当前那个是印章色。
- 角色页：居民大头像在圆框里，名字用 Black Ops One 印章色笔刷标题条，下面材质小标签、性格小标签（印章色底）、一句引言（左边一条黄色竖线）。右页 3 个虚线格：图标 + 一句话 + 小字说明。
- 心情页：两张头像（Happy / Scared）下面挂心情章，加 “Here now · 82%” 进度条。右页是 “Happier when” 和 “Sadder when” 两组 2×2 图标格，分别用 `--up` 和 `--down` 色的小标题。悬停任一格，显示原文整句。
- 翻页：左右两个方形箭头按钮，中间小圆点。
- 文字全部来自 `content/residentGuide.ts`，只是拆成标签。

### 5.9 居民对话 `ui/ResidentEncounter.tsx` → `img/enc-ask.jpg`、`img/enc-quiet.jpg`、`img/enc-reply.jpg`

把对话从一张卡改成**两张贴在场景里的纸条 + 一张选项工单**。逻辑（page、reply、choosingCrew、send、reduce）全部不变。

- **你的纸条**（`.encounter-you`）：纸白、粗糙墨线框、手绘小尾巴指向机器人。左上角贴一条墨色笔刷标签 “You”（Black Ops One）。
- **居民纸条**：同样的纸条，尾巴指向居民。左上角标签是 “{物种名} · No. {n}”，用**居民所在星球的印章色**。右上角挂一个心情章：`Very unhappy`（锈红、皱眉图标）/ `Hopeful`（绿色、笑脸图标）。正文下面一个原因小标签（`reason.label`：Home / Quiet / Plants，配图标）。有多个原因时，右下角用小圆点表示第几个。
- **选项工单**（`.encounter-choices`，在画面下方居中，宽约 560px）：
  - 左上角放居民小头像和 “What will you do?”，右上角放 X。
  - 能解决问题的那个选项（Send a Leveler… / Add a tree-planting robot / Reduce robots）是**唯一的黄色蜡笔胶囊**，前面加图标，按钮里可以带花费小标签。
  - `.encounter-hint` 的长句拆成 2–3 个图标小标签（比如 Uses stored fill、Makes noise、May block burrows），有风险的那个用锈红色。原句放进 `title`。
  - 一条虚线分隔，下面是文字按钮：What else is troubling you?（可以显示成 “What else?”），Leave them be 靠右、颜色更浅。
- **召回机器人**（choosingCrew）：每种机器人一张小卡（4 种：Miner、Gardener、Rigger、Leveler）。左上角是颜色点，中间是机器人图标和名字，右上角是在场数量，下面一个小的 “−1” 蜡笔胶囊。数量为 0 或 disabled 的整张变淡。底部是 Back 文字按钮。
- **回复后**（reply）：心情章变成 Hopeful，居民旁边盖一个歪着的绿色 “{Crew} on the way” 章。工单只剩 “Back to the planet” 一个黄色主按钮，加两个小标签说明派了谁、去哪儿。
- 出现动画：纸条从下往上弹出（弹性 0.5s），居民纸条晚 0.18s，工单晚 0.3s 升起。
- Field card（`FieldCardPanel.tsx`）用同一套纸片样式：小号 X，facts 改成图标行，`.field-card-points` 的上升和下降用 `--up`、`--down` 色。

### 5.10 星系界面 `SystemLabels` / `SystemCaption` / `HoldToTravel` / `LogisticsPanel` → `img/sys-overview.jpg`、`img/sys-focus.jpg`、`img/sys-trains.jpg`

强调色用首页黄。每颗星球自己的东西用它的印章色。

- **不要在星球外面画圈**。星球结构线变细（约 1.2px），航线用手绘感的虚线（`#sketch` 滤镜，见附录 A），开通后变成印章色实线。
- **星球标签** `.system-tag`：纸白小牌子，左边一个星球印章色小方块。没去过的星球用虚线牌 + 信号图标。当前星球上方斜贴一个黄色 “You are here” 章。
- **模式横幅**：左上角墨色笔刷条 “System”（Black Ops One），旁边写当前状态。
- **选中星球**：旁边弹出星球身份卡，包括星球名（Black Ops One、印章色笔刷条）、材质、“Not visited” 章、4 个图标刻度（大小、地形、矿产、居民）和原住民头像。卡片右上角是 X。原来底部那句 describePlanet 放进悬停提示。
- **Hold to travel** `.hold-travel`：星球下方的黄色蜡笔胶囊，深色字，左边一个圆形进度环，环的底色是浅色，进度是目标星球的印章色。旁边两个小标签：“Home site pauses”、“₡276 comes with you”。
- **Return to orbit** `.system-return`：左下角带 Esc 键帽的 “Orbit” 按钮。这是切换视图，不用 X。
- **Trains 面板** `LogisticsPanel`：两个复选框改成带图标的开关，车站状态一张小卡，航线每条一行（星球色块 + 名字 + 价格）。开通按钮是黄色蜡笔胶囊。
- **到站提示**：原来底部的 “Arrived at …” 改成顶部一张斜贴的到站卡，用目的地的印章色，标题用 Black Ops One。

---

## 6. 建议的实施顺序

1. 全局：颜色令牌、`data-surface`、Black Ops One、两个 SVG 滤镜、`.clickable` 动效、`<CloseX/>`、`<ShovelCursor/>`、按钮基础类（`.btn-primary`、`.btn-quiet`）。
2. 开场流程：标题页 → 承包人设置 → 欢迎页 → 引导卡。
3. 星球主界面：左右面板、时钟、键位提示。
4. 星球手册、居民手册。
5. 居民对话、Field card。
6. 星系界面、Trains 面板、到站卡。
7. 世界地图、Visit worlds 对话框：只换 X 和按钮样式。

每一步做完都在浏览器里打开游戏，和 `img/` 里对应的图对照。

## 7. 验收清单

- [ ] 没有任何 `Put away`、`Close`、`Shrink ×`、`Exit` 文字关闭按钮，也没有细圈 ×，全部是右上角的方形 X。
- [ ] 每个画面最多一个黄色蜡笔胶囊，次级按钮都没有底色和边框。
- [ ] 胶囊按钮边缘有蜡笔毛边，Reply 没有白边。
- [ ] 所有大标题都是 Black Ops One，字重 400。
- [ ] 标题里的 t 铲子是原来的像素铲，角度不变。
- [ ] Ready to go 里没有铲子图标。
- [ ] 换到 5 种星球时，印章色跟着变，没有紫色。
- [ ] 鼠标是墨线铲子：点击铲一次，按住连续铲并飞出小方块碎石。
- [ ] 悬停放大 1.07，按下 0.95。
- [ ] 星系界面星球外面没有圈，航线是手绘虚线。
- [ ] 手册里不显示 “Empty. Awaiting development.”。
- [ ] 所有原有功能和快捷键照常工作：Esc 关闭、长按、拖拽、键盘操作。

---

## 附录 A：SVG 滤镜和笔刷条

```html
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <filter id="rough"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="2.6"/></filter>
  <filter id="sketch"><feTurbulence type="fractalNoise" baseFrequency="0.025" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="4"/></filter>
  <filter id="crayon" x="-8%" y="-30%" width="116%" height="160%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="3" result="w"/>
    <feDisplacementMap in="SourceGraphic" in2="w" scale="5" xChannelSelector="R" yChannelSelector="G" result="d"/>
    <feGaussianBlur in="d" stdDeviation="1.4" result="b"/>
    <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="11" result="g"/>
    <feColorMatrix in="g" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.2 0 0 0 -0.1" result="ga"/>
    <feComposite in="b" in2="ga" operator="arithmetic" k2="1" k3="0.8" k4="-0.45" result="m"/>
    <feComponentTransfer in="m" result="t"><feFuncA type="linear" slope="7" intercept="-2.6"/></feComponentTransfer>
    <feComponentTransfer in="ga" result="tex"><feFuncA type="linear" slope="0.35" intercept="0.72"/></feComponentTransfer>
    <feComposite in="t" in2="tex" operator="in" result="t2"/>
    <feComposite in="d" in2="t2" operator="in"/>
  </filter>
</svg>
```

```css
/* 粗糙墨线框：加在面板上 */
.rb { position: relative; }
.rb::after { content: ''; position: absolute; inset: 0; border: 3px solid var(--ink); border-radius: inherit; filter: url(#rough); pointer-events: none; }

/* 笔刷标题条 */
.banner { display: inline-block; background: var(--ink); color: var(--card); padding: 3px 14px 2px;
  font: 400 16px/1.5 var(--font-title); letter-spacing: .03em;
  clip-path: polygon(0 8%,4% 0,30% 6%,58% 0,100% 5%,97% 50%,100% 96%,70% 100%,40% 94%,6% 100%,2% 60%); }
.banner.stamp { background: var(--stamp); color: var(--stamp-ink); }
```

## 附录 B：按钮和 X

```css
.btn-primary { position: relative; isolation: isolate; display: inline-flex; align-items: center; gap: 12px;
  height: 56px; padding: 0 28px; border: 0; border-radius: 999px; background: transparent; box-shadow: none;
  color: var(--gold-ink); font: 800 19px var(--font-display); }
.btn-primary::before { content: ''; position: absolute; inset: 0; z-index: -1; border-radius: 999px;
  background: var(--gold); filter: url(#crayon); transition: background .16s; }
.btn-primary:hover::before { background: var(--gold-hover); }

.btn-quiet { border: 0; background: none; padding: 0 10px; min-height: 40px; display: inline-flex; align-items: center; gap: 6px;
  font: 700 16px var(--font-display); color: var(--ink); }

.close-x { position: absolute; top: 14px; right: 14px; width: 44px; height: 44px; display: grid; place-items: center;
  border: 0; border-radius: 3px; background: var(--stamp); color: var(--stamp-ink); outline: 3px solid var(--ink); outline-offset: -3px; filter: url(#rough); z-index: 3; }
.close-x svg { width: 20px; height: 20px; stroke: currentColor; stroke-width: 3.4; stroke-linecap: round; fill: none; }
.close-x.sm { width: 32px; height: 32px; top: 8px; right: 8px; }
```

X 图标：`<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>`

## 附录 C：铲子鼠标（可直接改写成 React 组件）

```html
<style>
.game-root, .game-root * { cursor: none !important; }
#digcur{position:fixed;left:0;top:0;width:42px;height:42px;pointer-events:none;z-index:9999;opacity:0;transition:opacity .12s}
#digcur.on{opacity:1}
#digcur .tool{position:absolute;inset:0;width:42px;height:42px;transform-origin:78% 22%}
#digcur.dig .tool{animation:dig1 .32s cubic-bezier(.3,.7,.4,1)}
#digcur.digging .tool{animation:dig1 .34s cubic-bezier(.3,.7,.4,1) infinite}
@keyframes dig1{0%{transform:none}38%{transform:rotate(-16deg) translate(-2px,3px)}72%{transform:rotate(12deg) translate(1px,-3px)}100%{transform:none}}
.pebble{display:block;position:fixed;left:0;top:0;pointer-events:none;z-index:9998}
@media (prefers-reduced-motion: reduce){#digcur .tool{animation:none!important}}
</style>
<div id="digcur" aria-hidden="true"><svg class="tool" viewBox="0 0 42 42"><g transform="rotate(45 21 21)" stroke="#353632" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round">
<path d="M14.6 4.3c2.2-.5 7.4-.7 12.6.1.7.9.6 2.4-.2 3.1-3.9.5-8.6.4-12.3-.1-.8-.8-.9-2.3-.1-3.1z" fill="#f0b93a"/>
<path d="M19.4 7.8l-.3 16.4M22.6 7.7l.2 16.6" fill="none"/>
<path d="M13.6 24.6c4.6-.9 10-.8 14.7.2.4 4.3-.3 8.4-2.6 11.3-1.6 2-3.3 3.4-4.8 4.1-1.8-.8-3.6-2.3-5-4.4-2-2.9-2.6-7-2.3-11.2z" fill="#8f8a80"/>
<path d="M17.2 28.4c.3 2.6 1.1 4.7 2.6 6.4" fill="none" stroke="#c9c3b6" stroke-width="1.6"/></g></svg></div>
<script>
(() => {
  const s = document.getElementById('digcur'), HX = 9, HY = 33
  let x = 0, y = 0, down = false, holdT = 0, pebT = 0
  addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; s.style.transform = `translate(${x - HX}px,${y - HY}px)`; s.classList.toggle('on', !!e.target.closest?.('.game-root')) }, { passive: true })
  document.documentElement.addEventListener('pointerleave', () => s.classList.remove('on'))
  const cols = ['#8a7f6e', '#a89c86', '#6b6357', '#c9b99a', '#4f4a42', '#b5a58a']
  const pebble = () => {
    const p = document.createElement('i'), sz = 2 + Math.round(Math.random() * 2.4)
    p.className = 'pebble'; p.style.cssText = `width:${sz}px;height:${sz}px;background:${cols[Math.random() * cols.length | 0]}`
    document.body.appendChild(p)
    const vx = (Math.random() - .35) * 140, vy = -(90 + Math.random() * 110), g = 520, T = .5 + Math.random() * .25, r = (Math.random() - .5) * 540
    const kf = []; for (let i = 0; i <= 8; i++) { const t = T * i / 8; kf.push({ transform: `translate(${x - 4 + vx * t}px,${y - 2 + vy * t + g * t * t / 2}px) rotate(${r * i / 8}deg)`, opacity: i < 6 ? 1 : 1 - (i - 5) / 3 }) }
    p.animate(kf, { duration: T * 1000, easing: 'linear' }).onfinish = () => p.remove()
  }
  const burst = () => { for (let i = 0; i < 3 + (Math.random() * 4 | 0); i++) pebble() }
  addEventListener('pointerdown', e => {
    if (!e.target.closest?.('.game-root')) return
    down = true; s.classList.remove('dig'); void s.offsetWidth; s.classList.add('dig')
    holdT = setTimeout(() => { if (!down) return; s.classList.remove('dig'); s.classList.add('digging'); burst(); pebT = setInterval(burst, 300) }, 260)
  })
  const up = () => { down = false; clearTimeout(holdT); clearInterval(pebT); s.classList.remove('digging') }
  addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('blur', up)
  s.addEventListener('animationend', () => s.classList.remove('dig'))
})()
</script>
```

改成 React 时：用 `useEffect` 绑定和解绑事件，用 `ref` 代替 `getElementById`，碎石可以继续直接 append 到 `document.body`。触屏设备（`pointerType === 'touch'`）不显示铲子，只保留碎石或者都不显示。

## 附录 D：参考图和预览页

| 图 | 内容 |
|---|---|
| `img/entry-title.jpg` | 标题页 |
| `img/entry-name.jpg` / `entry-color.jpg` | 承包人设置 |
| `img/entry-welcome.jpg` / `entry-guide.jpg` | 欢迎页 / 引导卡 |
| `img/d2-rock-0.jpg` / `d2-ice-0.jpg` | 星球主界面（岩石 / 冰晶配色） |
| `img/d2-rock-1.jpg` / `d2-rock-2.jpg` | 居民手册·角色页 / 心情页 |
| `img/d2-rock-3.jpg` | 星球手册 |
| `img/d2-rock-4.jpg` | 组件小样 |
| `img/enc-ask.jpg` / `enc-quiet.jpg` / `enc-reply.jpg` | 居民对话三个状态 |
| `img/sys-overview.jpg` / `sys-focus.jpg` / `sys-trains.jpg` | 星系界面三个状态 |

可交互的预览页（会动、有悬停效果）：
- 开场页：https://claude.ai/artifact/G7mz9sVyqTkbHz2yipLSvU
- 星系界面：https://claude.ai/artifact/YFAkvAXPa39Excv8pxns9H
- D 精调（主界面、手册、组件）：https://claude.ai/artifact/VC3f9M54idJ6UVVargb8Fh
- 居民对话：https://claude.ai/artifact/JHLygp7A5WGpPPCp4WeeUW

注意：参考图里的截图字体是本地的替代字体，以本文写的字体为准。
