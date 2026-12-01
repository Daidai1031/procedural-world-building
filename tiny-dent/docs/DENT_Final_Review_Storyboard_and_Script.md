# DENT — 3:30 Final Review 分镜与现场讲稿

版本：制作脚本 v5（技术段全部为动态 3D 动画；手绘仅为 UI 风格）。1920 × 1080，16:9，总长 210 秒。背景音乐固定为 Exploration Theme — Cleyton Kauffman，repo 文件 `music/reserve/exploration-theme.ogg`。

## 全片结构

带着机器人改造星球，也逐渐认识住在这里的生命。

| 模块 | 全片时间 | 内容 | 素材形式 |
| --- | --- | --- | --- |
| A01 | 00:00–00:10 | 宇宙漂浮、发现星球、召唤机器人 | 用游戏资产编排的 cinematic |
| A02 | 00:10–00:30 | 地表探索、认识居民、请 Gardener 帮忙 | 用游戏资产编排的 cinematic；成长过程压缩 |
| B01 | 00:30–01:00 | 星球初始生成 | 参数驱动的动态 3D 星球生成＋手绘风格 UI |
| B02 | 01:00–01:40 | Miner／Leveler／Gardener／Rigger 四种原理 | 动态 3D 检测、选址与作业＋手绘风格 UI |
| B03 | 01:40–02:10 | Resident 响应 | 动态 3D 环境变化与居民回应＋手绘风格 UI |
| B04 | 02:10–02:30 | 初始变体与前后结果 | 五个真实 seed 的动态 3D 实例与三维状态比较 |
| C01 | 02:30–03:20 | 完整游玩体验 | 纯实际游戏交互录屏 |
| C02 | 03:20–03:30 | 从漂浮到停留、片尾署名 | 单独编排的结尾运镜＋标题／credits |

中间两分钟围绕三个主系统：星球初始生成、玩家与机器人改造、Resident。B04 是结果对比，不另立第四个主系统。现场播放视频并讲解；视频默认不烧录英语旁白。

## 全片摄影约定

以下数值是制作建议，不是已经在场景中测量的参数。人物和星球大小优先以屏幕占比描述，便于不同世界尺寸复用。

- 屏幕坐标：左上是 (0%, 0%)，右下是 (100%, 100%)。星球近侧是朝向镜头的一面。
- 宇宙背景沿用游戏浅纸色星空。星点、光照、角色和材质沿用游戏资产。
- A01 的总体方向：机器人在画面左侧／Drifter 身后，星球在画面右侧。Drifter 始终是带队者。机器人飞行总体由左向右，不绕到旅人前方遮挡主体。
- 地表行进总体由左向右。镜头围绕同一行动轴工作；视线反打尽量保持在轴线同侧。局部“竖直”跟随星球表面法线，机位不穿地、不贴到坑壁里面。
- 普通透视镜头可从 40–45° FOV 起调。推拉优先移动相机，保持 FOV；不同时叠加大幅变焦和绕行。
- A01 快节奏揭示，每次运镜只服务一个新对象。A02 主要是平移跟随与短切镜头。技术 UI 出现时相机稳定，世界与角色持续运动；稳定机位不等于冻结场景。C01 直接保留真实游戏镜头与正常 UI；C02 才单独设计结尾机位。
- 解释箭头：实线表示直接决定动作／执行步骤；虚线表示因素对评价或行为的影响。扫描边界、工作区边界单独标注，不能把它们误当因果箭头。
- 关键动作先让人看清再切。相机移动末尾稍减速；UI 在稳定构图下依次出现，3D 动作继续播放。不给每个镜头都加转场。

`/` 表示讲稿轻停顿，`//` 表示稍长停顿；这些符号不显示在画面中。下方为八块独立讲稿，先按自然语速排练，再微调镜头内部时长。

## A01 — 00:00–00:10｜宇宙中的相遇

**这一块的叙事**：Drifter 发现一个有生命的小星球，招呼身后的四个机器人一起去。四个机器人使用已有的 Miner、Leveler、Gardener、Rigger 资产与角色卡。

| 镜头 | 时间 | 景别、构图与运镜 | 角色／世界动作 | 剪辑与声音 |
| --- | --- | --- | --- | --- |
| A01-01 | 0.0–2.2s | Drifter 近景，头与上身占画高约 45%；放在 x=43%、y=50%。相机近乎静止，只有很轻的侧向漂移，浅纸色星空留白。 | 披风与身体轻轻漂浮；0.9s 左右注意力转向右侧，头先动、上身随后转。不要全身持续自转。 | 0–0.5s 保留一点环境声；Exploration Theme 淡入。DENT 可于 0.6–2.0s 放在右侧留白中，随后淡出。 |
| A01-02 | 2.2–4.3s | 连续后拉到中景，同时少量向右平移／调整朝向。Drifter 从画高约 45% 缩到 25%，落在左中 x≈35%；Rock 星球从右边缘被镜头揭示，中心最终在 x≈72%。星球本体不横向滑行。 | Drifter 完成朝向星球的转身。四个机器人从左侧依次跟上，在他身后分两层停住，轮廓彼此分开。 | 延续上一镜头；机器人入画间隔约 0.1–0.15s，不同时挤进一团。背景星点仅产生轻微视差。 |
| A01-03 | 4.3–5.9s | 沿星球方向推近，星球近侧表面占画面约 65%，一组坑口位于中间。推镜头至约 4.7s 后停稳，保留少量星球弧面用于辨认尺度。 | 四只 Facet Pebble 约在 4.45、4.65、4.85、5.05s 依次冒头，各自轻弹一下再落稳；随后错开向左右看，最后一只稍慢。不是四只同步点头。 | 这四只坑居居民在开头承担发现生命的镜头。种植求助的居民可在 A02 另选实际喜欢植被的一只。极轻的几声 pebble／瓶盖质感声，音量低。 |
| A01-04 | 5.9–7.5s | 切回 Drifter 与机器人中景，从同一行动轴一侧拍。Drifter 位于画面中右，机器人在左后方；星球右侧边缘留在背景，维持空间关系。相机轻微弧移，约 5–8°，然后停稳。 | 6.0s Drifter 朝左后方转头并挥手。机器人依次亮灯、轻跳回应。Drifter 只招呼一次；7.3s 最前方机器人前倾蓄力，其他跟随。 | 7.3–7.5s 与“回应”重叠的是起飞预备动作，不是已经飞出画面。挥手和亮灯无需大音效。 |
| A01-05 | 7.3–8.9s（动作层） | 7.5s 正式切到略俯视的中广景，镜头轻随机器人向右平移；四条飞行路径分开，星球近侧四个落点都可见。 | 四个机器人由回应轻跳接成起飞，展开扇形，以约 0.1s 间隔出发。扇形从旅人身后向星球展开；不交叉穿过 Drifter 或 Pebble。末尾减速、悬停或接地。 | 7.3–7.5s 只作上一镜头的蓄力叠层；正式飞行镜头为 7.5–8.9s。使用轻短气流声。 |
| A01-06 | 8.9–10.0s | 选择近侧一个落点，顺势下移到地表斜俯视，镜头末尾朝 A02 的降落区域对齐。其余机器人留在不同深度，前景机器人最清晰。 | 机器人接地后开始已有的作业动作；展示第一处实际地形变化或工具接触即可，不要求 1.1 秒完成全套改造。Drifter 开始向表面下降。 | 用接地／工具轻响承接飞行；10.0s 匹配切到 Drifter 落地，不额外黑场。 |

**现场讲稿**

> This is DENT. / You travel with a robot crew, / reshape small planets, / and meet the creatures living there.

**关键帧交付**：0.0s Drifter 近景；4.3s Drifter＋左后方四机器人＋右侧星球；5.9s 四坑／四 Pebble；7.5s 机器人起飞预备；8.9s 四落点；10.0s 接 A02 的落地区域。

## A02 — 00:10–00:30｜探索、发现需求、请 Gardener 帮忙

用户提出的故事全部保留。00:10–00:16 用快速观察镜头展示探索；00:16–00:30 展开环境观察与求助。坑和植被信息在这段只显示一行类型／特征，长文本阅读留给 C01。

| 镜头 | 时间 | 景别、构图与运镜 | 角色／世界动作 | 剪辑、信息与声音 |
| --- | --- | --- | --- | --- |
| A02-01 | 10.0–12.0s | 从 A01 落点匹配切入地表中景；相机位于 Drifter 左后侧约 30–40°，保持其全身与前方地面可见。先跟随下降，再沿地表切线平移。Drifter 在 x≈38%，给右侧行进方向留空间。 | 0.4s 内完成轻落地，随后向右走。落地后不站着等相机。 | 一声轻落地与两三步脚步；音乐保持轻。 |
| A02-02 | 12.0–13.6s | 切侧面中全景，机位略低，可辨认坑沿。平移速度与 Drifter 接近，保持坑口在其前方。 | Drifter 接近坑沿，压低重心，跳过一个小坑，落在对岸。跳跃弧度小，落地缓冲清晰。 | 起跳前留约 0.2s 看见坑，落地后留约 0.2s 再切。不要在空中突然切走。 |
| A02-03 | 13.6–14.8s | 越肩插入镜头，前景保留一点肩部，坑在中间；短推近后锁定。 | Drifter 回头看刚跨过的坑，选中坑口。 | 信息只保留一条：坑的类型／结构，采用实际信息或简短后期标签。选中提示音一次。 |
| A02-04 | 14.8–16.0s | 同侧切到植被的观察近景。植被在 x≈60%，Drifter 的肩／手在左侧。相机不旋转，保持两次查看是连续动作。 | 视线从坑转到植被，选中并观察。 | 显示一条植被名称／状态，末尾关掉信息。此处是观察速写，不要求观众读一整张卡。 |
| A02-05 | 16.0–18.5s | 切回 Drifter 中景，视线引导镜头向右平移，先看到远处工作机器人，再停在前景的植被上。不要同时大幅推拉。 | Drifter 左右张望；远处机器人继续工作，一株已有植被展开／长大，建立世界自行运转的感觉。 | 成长可压缩展示，不用突然爆出整片森林。尾帧让居民出现在视线方向。 |
| A02-06 | 18.5–22.0s | 中近双人构图，Drifter 在左、居民在右，二者之间留一块稀疏地面。相机缓慢推近约 10%，21s 后停稳供阅读。 | Drifter 走近；居民通过已有动作／声音表达需求。视线与一条短信息引导到植被稀少的地面。 | 19.5–22s 保持一条核心意思，例如实际请求“需要更多植物”。优先实际台词，现场讲解负责补意思。只响一次短交流声。 |
| A02-07 | 22.0–24.0s | 切同侧稍宽的三分构图：Drifter 左下、居民右侧、空地在中间；镜头固定。左后方留出 Gardener 的入场空间。 | Drifter 招呼一台 Gardener；它从左后方进入，在两者之间的空地前停住。居民看向它。 | 和 A01 挥手呼应，但动作更短。召唤提示轻微，不能盖住讲解。 |
| A02-08 | 24.0–27.5s | 低斜俯视中景，Gardener 和目标地面同时入画，居民保留在背景。先跟随一次播种／栽植动作，随后相机停住。 | Gardener 完成一次已有的种植动作；一棵树或现有植物资产从幼苗长到可辨认的状态。生长在本镜头压缩。 | 只演示一个清晰的种植过程。若用时间跳跃，使用轻叠化或小字 Time compressed；不要让树无来源地凭空出现。 |
| A02-09 | 27.5–30.0s | 切回居民中近景，与 A02-06 接近的角度。先看反应，再轻拉开，让新植被进入同框。镜头最后锁住主星球上的这块区域。 | 在真实规则支持下显示满意度／状态改善；居民高兴回应，然后转身走向植被或自己的去处。画面只需看到它开始愉快离开。 | 不加虚构的百分比。30s 保持世界活动，镜头开始后拉，衔接 B01 的动态 3D 生成演示。 |

**现场讲稿**

> Here, the traveller notices a resident needs more plants, / calls over a Gardener, / and watches the place begin to change. // I want these small encounters / to connect reshaping a planet / with getting to know the lives already there.

**导演说明**：A01/A02 是概念 cinematic。种植请求选择实际具有植被偏好的居民；A01 出现的四只 Facet Pebble 不自动等于这个求助者。如果当前版本不支持这类请求／即时回应，开场按概念场景编排，B03/C01 使用实际条件与真实反应，不把 cinematic 中的导演动作当成运行证据。若 1.2s 信息镜头实测难读，可只留选中高亮和一行后期关键词。

## 视频 UI 与系统焦点

技术段统一为：**现有游戏资产组成的动态 3D 场景＋真实参数／规则驱动的动画＋手绘风格 UI**。星球、地形、资源、机器人、居民与植被都保持三维体积、材质、光照和动作。手绘仅用于滑块、标签、边框、图标、状态条和辅助指示，不把世界改画成铅笔插画，不用截图或白板流程图代替技术动画。

视频 UI 的名称、信息结构、角色图标与交互反馈与游戏对应；在该结构上使用轻微手绘质感。仅 UI 层可以有不规则笔触。本轮更新的是制作脚本，没有修改游戏 UI 或实现新的游戏控件。

- 参数演示沿用当前参数控件的布局和数值范围。Size、Resources 可表现为连续拖动；Shape、Material 是离散选择，用游戏原有选择器／分档轨道呈现。手绘可以描出轨道和滑块运动，但不把离散选项画成连续混合。
- 星球旁保持同一套手绘风格参数面板，当前行使用游戏对应的选中色。每次只改当前参数，再复位；三维网格、材质与资源数据实际更新。控件停留供阅读时，星球仍可极慢转动，场景继续渲染。
- 机器人显示名称统一为 **Miner / Leveler / Gardener / Rigger**。`Leveler` 对应代码 `builder`，片中角色卡与讲稿使用游戏显示名 Leveler。
- 系统焦点建议：主系统保持原色／完整对比；直接相关的输入与结果保持约 65–75% 的视觉强度；无关系统降到约 35–45%。这些是合成试听起点，不是游戏内设定值。
- 淡化优先使用后期蒙版、降低饱和度／对比和轻薄纸白覆盖，不直接把整片地形设成半透明。地表轮廓、地平线和必需的交互 UI 仍清晰。
- Robot 段：突出当前机器人、工作区域、候选点和作业结果；居民、无关植被、其他三个机器人和附属 UI 稍淡。切下一机器人时，用约 0.3s 平滑交换强调对象。
- Resident 段：突出居民、它的信息卡、当前重点环境因素和反应；机器人、资源点、其他 UI 稍淡。Gardener 是本例输入时，它保持次重点，完成干预后再淡下。
- 居民因素用虚线表达影响；机器人执行步骤用实线表达直接选择／动作。工作区的边界圈是范围标记，另行标注。
- 最后游戏录屏恢复完整原始画面与正常 UI；系统淡化只用于技术展示，不改变模拟状态或居民评分。

## B01 — 00:30–01:00｜动态 3D 星球生成：四个参数各五秒

章名：**01 / Generating a planet**。星球始终是三维网格和真实材质，参数面板采用配套的手绘风格 UI。相机在演示参数时保持稳定，场景持续渲染。四个参数分别占完整五秒。

| 镜头 | 时间 | 三维场景动画与运镜 | 手绘风格 UI |
| --- | --- | --- | --- |
| B01-01 | 30–35s | 从 A02 地表后拉，顺势让场景淡入同一 seed 的初始三维世界；用网格可见性从局部向全貌展开，完成一次生成结果的动态揭示。显现是呈现动画，几何来自真实生成器。 | 显示 Seed 和 Initial state，右侧配套参数面板淡入。整个世界不转换成纸面插画，也不定格成截图。 |
| B01-Size | **35–40s** | 相机距离、FOV 与比例固定，滑块移动时重新生成不同半径的三维星球。尺寸由小到大，最后保持结果约 1s，仍保留轻微观察旋转。其他参数固定。 | Size 行突出，手绘风格滑块拖动，数值读取实际配置。没有手绘星球轮廓。 |
| B01-Shape | **40–45s** | Size 复位，沿真实档位切换两到三个三维形状，保留真实凹凸与阴影。采用实际重生成结果，选项间可短暂淡接；不模拟不存在的连续形态融合。 | Shape 的游戏配套选择器／分档轨道移动，每次切换对应真实形状名。 |
| B01-Material | **45–50s** | 基准几何、机位和光照不变，三维星球切换两到三种真实材质。轻微观察旋转让反光、粗糙度、毛绒或透明感可见。 | Material 行突出，选项名称采用 Rock / Metal / Plastic / Fur / Ice 的实际名称。 |
| B01-Resources | **50–55s** | 基准材质复位，改变资源配置，三维资源簇随参数更新。用实际三维剖切／裁剪体显示内部，资源点保持在真实三维坐标；外壳轮廓和深度关系保留。 | Resources 滑块由低到高；显示资源层的开关／标记。只展示有依据的数量，零资源可保持为空。 |
| B01-06 | 55–60s | 三维裁剪开口短暂扩大，露出可编辑体积；随后关闭裁剪，恢复完整表面，相机向工作区缓慢推近。星球全程持续渲染。 | 只出现简短标签 Editable terrain / 3D cutaway，之后 UI 收起，衔接机器人动画。 |

**现场讲稿**

> Each planet starts from a seed. / Size sets its scale. / Shape changes its outline. / Material changes its surface and properties. / Resources controls the mineral distribution. // These controls update the three-dimensional world. / Its editable terrain field / allows the robots to reshape the ground.

**关键帧**：35s 初始三维世界；40s Size 结果；45s Shape 结果；50s Material 结果；55s 三维资源层；60s 实际工作区。关键帧只用于制作定位，成片主体持续三维渲染。

## B02 — 01:00–01:40｜四个机器人的工作原理

章名：**02 / Autonomous work**。四个机器人各约 9 秒：条件检测约 3 秒、目标选择约 3 秒、执行与结果约 3 秒。全程使用动态 3D 世界；候选点、扫描范围和实际操作目标锚定真实三维位置，手绘风格仅用于角色卡、状态词与辅助 UI。三步是讲解结构，不是声称完整状态机只有三个状态。

| 镜头 | 时间 | 相机、主次与画面动作 | 要讲清的原理／UI 反馈 |
| --- | --- | --- | --- |
| B02-Intro | 60–63s | 全星球斜俯视中景，游戏四个角色卡保持原顺序与图标。先看一次玩家设置工作范围，随后 Miner 卡成为重点。其他系统开始轻淡。 | 共同输入：选择角色、限定工作区、启动；各机器人随后依据自己的规则循环工作。 |
| B02-Miner | **63–72s** | 63–66s 聚焦 Miner 与工作区，扫描层显露已知资源；66–69s 机位稳定，候选点保持三维位置，UI 距离指示强调最近的合格已知目标；69–72s 机器人飞向目标并实际挖掘／收集，体积地形动态改变。 | **局部扫描 → 选择最近的合格已知资源 → 挖掘／收集 → 再检测。** 工作圈与扫描范围单独标；循环回箭头表示继续选择，线不冒充导航算法。卸货等状态可保留实际状态词，不需在九秒讲完。 |
| B02-Leveler | **72–81s** | 72–75s 同侧短平移到局部坑洼，其他角色淡下。稳定斜俯视，地表三维采样点逐个亮起；75–78s 以贴合实际地面的 UI 高度指示强调低坑／局部凸起；78–81s Leveler 移动并实际填补／削平，地形表面逐步更新。 | **采样周围地面 → 识别局部低坑／凸起 → 修补并复查。** 局部高度参考通过三维地表上的辅助 UI 显示，不把地形替换成二维截面，也不使用贯穿整星球的绝对水平面。受保护的居民／设施附近不作为施工示例；填土使用实际材料库存。 |
| B02-Gardener | **81–90s** | 81–84s 镜头沿地表移向种植区，候选点以浅灰显现；84–87s 稳定机位，坡度与间距的 UI 标记跟随真实三维候选点，合格平缓点变亮；87–90s Gardener 飞近并播种／栽植，三维植物展开生长。 | **检查地面与间距 → 选择合格且较平缓的位置 → 种植并继续。** 沿用游戏植物资产与实际选址规则。本片主例选普通种植，Fur 的剪毛模式不在九秒内另开支线。 |
| B02-Rigger | **90–99s** | 90–93s 镜头抬到能比较高低的斜侧视，出现几个候选地面点；93–96s 沿候选点当地径向显示高度 UI 标记，最高的合格候选点变亮；96–99s Rigger 移动到该点并搭建三维天线，机器人、地面与天线同框。 | **检查可建造地面 → 选择区域内合格候选中的高处 → 搭建天线。** 沿用实际高度选择与可建造检查。搭建完成不自动等于广播或发现新星球，片中不凭空播放自动发现事件。 |
| B02-Out | 99–100s | 四个角色卡短暂同亮，回到共享星球画面；轻平移接居民区域。 | 收束为“同一世界，不同判断规则”。不添加第五个机器人。 |

**现场讲稿**

> Each robot follows its own rules. / The Miner scans for known resources, / chooses the nearest eligible target, / and excavates. // The Leveler compares nearby ground, / fills local holes, / and trims bumps. // The Gardener checks slope and spacing / before planting. // The Rigger selects suitable high ground / for an antenna. // I define their work areas, / and they repeat these decisions / as the world changes.

**画面焦点**：四个机器人依次突出，其他三个只作淡背景。主角名称、操作状态、实际目标和作业结果始终清楚。Leveler 的显示名称以 `content/crew.ts` 为准，代码路径仍为 `systems/builder.ts`。

## B03 — 01:40–02:10｜Resident 响应：让其他系统退后

章名：**03 / Residents respond**。开始时将居民、家园与条件卡恢复完整对比；机器人、资源叠加层和无关 UI 淡下。主例延续植被因素。

| 镜头 | 时间 | 构图、运镜与强调顺序 | 画面／信息 |
| --- | --- | --- | --- |
| B03-01 | 100–106s | 从地面以一次短平移找到居民，中近景固定，居民偏右、条件卡在左侧留白。住处与周边植物保持正常对比，远处机器人变淡。 | 播放居民当前真实行为；卡片与游戏里的居民信息结构、图标、状态词一致。 |
| B03-02 | 106–115s | 机位稳定但居民持续活动；Material、Shelter、Disturbance、Neighbours、Plants 在手绘风格条件面板中依次强调，辅助虚线属于 UI。之后只让 Plants 保持重点，其余项转浅。 | 因素总览之后只追踪一个变量。手绘风格标签与状态条解释原理，数值、表情与世界变化保持实时对应。 |
| B03-03 | 115–122s | 保持相同机位，Gardener 暂时作为次重点完成种植；居民、增加的植物与条件卡是主重点。其他系统仍淡。 | 植物变化通过虚线连接到相应评价项；展示实际状态更新，等待需要缩时则标倍率。 |
| B03-04 | 122–130s | Gardener 再淡下，保留居民与植物完整对比。先锁镜看实际回应，最后三秒轻拉宽。末尾所有层渐恢复，为比较段过渡。 | 展示真实 comfort／情绪／移动等可观察变化，不预填满意度百分比。 |

**现场讲稿**

> Residents have their own preferences. / I bring their surroundings into focus: / material, shelter, disturbance, neighbours, and plants. // Here, more planting changes one condition. / The resident's actual response / shows how that change matters. / Different species give these conditions different importance, / so the same intervention can lead to different responses.

## B04 — 02:10–02:30｜五个真实 seed 的星球

章名：**Different beginnings, different outcomes**。纸白背景排列五个真实生成的三维星球，五个都保持实时渲染和极慢、同方向的观察旋转。样本从游戏筛选，覆盖大小、形状和材质差异；优先涵盖 Rock、Metal、Plastic、Fur、Ice 五种实际表面。这里的五个实例是待录制样本，不填入虚构 seed 数字。

| 镜头 | 时间 | 构图、运镜与线条顺序 | 画面／信息 |
| --- | --- | --- | --- |
| B04-01 | **130–137s** | 固定纸白画面，一行五个星球，中心建议位于 x=12%、31%、50%、69%、88%，y≈48%。130–132s 依次显现，随后完整保持至 137s。相机与光照基准一致，五个三维模型同步极慢旋转，让材质与体积持续可见；模型不会变成平面卡片。 | 使用统一世界比例，保留大小差别；最大样本放得下每个槽位。每个下方显示实际 seed 与材质名。选样时至少包含不同尺寸与多个形状，而不是只给同一球体换色。 |
| B04-02 | 137–145s | 从五个三维样本中强调主星球，切到其真实初始与改造后两份三维状态并排展示，采用相同缩放、光照与同步缓慢旋转。UI 标 Before / After，最后保留约 2s 供比较。 | 不把初始 seed 变体混同玩家改造结果。手绘风格 UI 只标一到两个真实改变的位置；两边都继续三维渲染。 |
| B04-03 | 145–150s | 比较用的 UI 标签淡出，保留动态三维主星球。以干净切镜进入正常游戏录屏，150s 起保持游戏自己的镜头与 UI。 | 不给 C01 设计额外的自由相机动画；技术展示到此结束。 |

**现场讲稿**

> These five planets come from real seeds. / Their sizes, shapes, and materials differ. // Playing then creates another kind of variation. / Here is one planet before and after the robots' work. / Shared rules produce different worlds / and different results over time.

## C01 — 02:30–03:20｜完整游玩体验：直接游戏录屏

此段全部采用实际游戏操作录屏，使用正常游戏镜头、UI、状态反馈和已有音效。技术段的手绘风格 UI 覆盖层、系统淡化、参数面板演示全部撤去。下表是选素材的节奏建议，不是要求重做镜头或编排一段 cinematic。

| 时间 | 实际游戏录屏内容 | 剪辑节奏 |
| --- | --- | --- |
| 150–158s | 正常降落或已经在地表的探索；保留正常视角与控制反馈。 | 从一次清楚的移动开始，不录长加载／菜单等待。 |
| 158–166s | 查看坑、植物或居民的真实信息。 | 信息打开后稳定操作，关键内容留至少 3s 阅读。 |
| 166–177s | 选择一个机器人、设工作范围、开始任务。 | 保留完整输入与反馈；只剪反复尝试和冗余等待。 |
| 177–190s | 看机器人实际作业、植物变化、居民活动。 | 需要压缩等待时标注倍率；不添加后期导演动作。 |
| 190–200s | 继续走动、互动或观察结果，以旅人在地表的一帧结束。 | 最后 2s 尽量操作平稳，方便与 C02 结尾场景匹配。 |

**现场讲稿**

> This is the game as it is played. / I explore, inspect the world, / and give the robots a task. // Their work continues while I move around. / I can check the residents, / observe what has changed, / and decide what to do next.

可在操作期间说完讲稿，然后留出数秒听游戏声音。若实录顺序略有变化，内部剪辑跟随真实内容；不为配讲稿添加不存在的交互。

## C02 — 03:20–03:30｜结尾：从漂浮到停留

呼应开场：开头 Drifter 在宇宙中漂浮，结尾他已经站在自己参与改变的星球上，与居民和机器人共处。仅结尾采用一小段单独编排的 cinematic，不改变 C01 的纯录屏性质。

| 镜头 | 时间 | 相机位置、运动与目标 | 角色／场景与字幕 |
| --- | --- | --- | --- |
| C02-01 | **200–202.5s** | 与 C01 最后一帧的人物朝向匹配切镜。相机在 Drifter 左后方低位中景，肩背在画面偏左，视线越过人物看到新植物、一个居民与仍工作的机器人。先小幅向上抬。 | Drifter 停下，轻抬头看星空；居民继续轻微活动，机器人保持原有工作。可以使用已有站立／观察动作，不新增必须的坐姿或特殊互动。 |
| C02-02 | **202.5–206.5s** | 沿局部地表法线先升高，再向外后退，逐渐露出完整星球弧面。FOV 保持，look-at 从旅人附近平滑移向星球中心；相机不穿地，不做 360° 旋转。最后让星球位于 x≈68%、y≈58%，左侧留白。 | 旅人从清楚的人物缩成星球表面的小小身影；能看见几处工作或植被，纸色星空在周围展开。205s 左侧 DENT 标题缓慢出现。 |
| C02-03 | **206.5–210s** | 后拉减速至停稳。保持右侧星球与左侧留白的构图；只保留场景自身很轻的运动。210s 结束，无额外尾巴。 | 左侧固定显示 Dingran Dai · Cornell Tech · MSIS '27；下方 Exploration Theme · Music by Cleyton Kauffman。207s 起音乐三秒淡出。完整素材来源仍放视频说明／项目 credits。 |

**现场讲稿**

> DENT is about shaping a world, / and finding your place among the lives within it.

**结束关键帧**：200s 同向匹配地表旅人；202.5s 旅人与居民／植被同框；206.5s 完整星球在右、标题在左；210s 保持构图结束。最后画面强调“在这里停留”，避免旅人再离开星球而削弱首尾关系。


## 动态 3D 技术动画与手绘风格 UI 交付

- 每个镜头分别记录：全片时间、相机起点与终点、look-at 对象、主体屏幕占比、动作关键时间、结束构图。
- 位移和朝向分别设关键帧，look-at 目标也要平滑移动。切换对象时通过剪辑或平滑过渡，不瞬时跳转朝向。
- 每镜头输出起／中／末三张关键帧，再做动作；多镜头共享 A01 星球、落点、角色与植物位置。
- 场景保持游戏三维材质与纸色星空／背景。只有 UI 使用深灰手绘轮廓、低饱和强调色；1080p 线宽约 3–4 px。章名字号约 44–52 px，标签约 30–36 px。
- 技术相机在 UI 讲解时保持稳定，动态 3D 场景继续运行。控件、标签和状态条顺次出现，留出阅读时间。UI 影响箭头用虚线，直接决定／执行用实线；不把场景整体冻结成绘图画布。
- 技术主体复用游戏的生成、选址、作业与居民系统，摄影时间线编排镜头、演示参数与焦点淡化。精确 UI 使用矢量／界面组件与关键帧，读取实际状态；所有星球、候选点、动作与结果仍在三维场景中。
- 若使用压缩编排的 World Systems replay，仍标 Illustrative model；三维剖切标 3D cutaway。规则与数据来源必须与实际代码对应。本文修改了动画脚本，未生成动画或执行游戏。

### 分块动画输入模板

每段给制作工具：角色／世界参考图、起始关键帧、结束关键帧、本表该行时间与动作、下面的共用约束。不要把整段 30s 的复杂镜头压成一次无参考生成。

> Use the supplied DENT scene assets and reference frames. Preserve the pale paper-coloured star field, existing character silhouettes, rock material, crater positions, and relative scale. Follow the shot's specified camera start, end, look-at target, screen composition, and timed actions. Animate only the actions specified for this shot. Keep screen direction and spatial continuity with the neighbouring shots. No extra robots or creatures, no new user interface, no invented statistics, no camera passing through terrain. Hold the specified end composition for editing. Add labels in post-production.

所有技术动画的附加约束：

> Keep the world fully three-dimensional and animated throughout every technical segment. Use the existing DENT meshes, materials, lighting, procedural generation, robot logic, and resident behaviour. Hand-drawn styling applies only to UI: sliders, panel borders, icons, labels, state indicators, and auxiliary markers anchored to 3D objects. Parameter changes update actual 3D geometry, materials, and resource distributions. Keep camera motion restrained while UI is read, but never freeze the world into a screenshot, pencil illustration, whiteboard diagram, or 2D cross-section. Use actual 3D clipping for any cutaway. Five-seed comparisons remain live 3D renders. Preserve the game UI names and information structure. No invented statistics or decorative equations.

## 录制／编排准备

1. 选同一主星球，保存初始与改造后的真实世界状态／三维网格数据以供动态对比，不把截图作为技术动画主体；另选四个真实 seed，记录配置，供五个三维实例比较。
2. A01 摆定 Drifter、四机器人、四坑和四 Pebble；确认各落点、飞行路径不遮挡居民和旅人。
3. A02 选一个确有植被偏好的求助居民，固定空地、Gardener 入场侧与植物位置。信息插入镜头只放一行。
4. 实录 Miner、Leveler、Gardener、Rigger 各自的检测、选择与作业结果，以及一个居民干预前后条件；B03 和 C01 的结果以录制为准。
5. C01 全部使用实际游戏录屏和正常 UI；读卡留至少 3s，只剪重复操作和等待，缩时做标记。系统淡化与手绘风格解释 UI 只用于 B 段。
6. 英文讲稿按八块试读。若需要压缩，先减装饰停顿与重复动作，不挤掉读卡时间或种植与反应之间的因果。


## 音乐与混音


**确定曲目：Exploration Theme — Cleyton Kauffman**

- 使用 repo 已有文件：`music/reserve/exploration-theme.ogg`。
- Artist website：https://soundcloud.com/cleytonkauffman
- 全片沿用这首音乐，让实际脚步、机器人和居民声音承担角色个性。
- 依据实际音频长度和乐句剪成 210 秒；如需延长，在适合的乐句边界交叉淡化衔接。此脚本未试听源文件，不指定尚未核对的歌曲时间点。

| 视频时间 | 音乐安排 |
| --- | --- |
| 00:00–00:30 | 开头 3–4 秒缓慢淡入，保持轻音量，先建立世界氛围。 |
| 00:30–02:30 | 同一首曲目继续；以开场响度为参考，再降低约 4–6 dB 作为试听起点，给技术讲解留空间。 |
| 02:30–03:20 | 缓慢回升到接近开场的响度；保留脚步、机器人与居民声音，适当留出不讲话的时刻。 |
| 03:20–03:30 | 片尾保持轻音量，03:27 开始三秒淡出，03:30 结束。 |

相对音量仅是剪辑起点，依据原音源和现场播放音量调整。若录屏已经包含这首游戏 BGM，剪辑时只保留一份音乐轨，避免叠加；尽量单独录制游戏音效。

视频说明／完整 credits：

> Exploration Theme
> Music by Cleyton Kauffman
> Artist website: https://soundcloud.com/cleytonkauffman

片尾精简行：Exploration Theme · Music by Cleyton Kauffman。

音乐署名采用用户提供的信息；许可信息沿用 repo 内原有的对应记录。

其他声音沿用游戏已有的低音量风格：脚步、机器人与居民交流只在相应镜头稍微突出；鸟瞰保持很轻。素材库与 AI 生成声音按实际来源记入现有 Audio credits，不凭空写工具名称或许可。


## 技术核对来源


- https://github.com/Daidai1031/procedural-world-building/blob/main/tiny-dent/src/world/planet.ts ：seed hashing、独立配置、形状场、分形噪声。
- https://github.com/Daidai1031/procedural-world-building/blob/main/tiny-dent/src/systems/miner.ts ：局部扫描、合格已知目标、最近优先、持续状态更新。
- https://github.com/Daidai1031/procedural-world-building/blob/main/tiny-dent/src/systems/migration.ts ：物种权重、材质、家园有效性、扰动、邻居、植物与 comfort 更新。
- https://github.com/Daidai1031/procedural-world-building/blob/main/tiny-dent/docs/world-systems-implementation.md ：World Systems 的真实复用与 Illustrative model 编排边界。

- https://github.com/Daidai1031/procedural-world-building/blob/main/tiny-dent/src/content/crew.ts ：四个游戏显示名称，Leveler 对应 builder。
- https://github.com/Daidai1031/procedural-world-building/blob/main/tiny-dent/src/systems/builder.ts ：局部地面采样、保护检查、填补／削平。
- https://github.com/Daidai1031/procedural-world-building/blob/main/tiny-dent/src/systems/gardener.ts ：种植机器人职责。
- https://github.com/Daidai1031/procedural-world-building/blob/main/tiny-dent/src/systems/rigger.ts ：天线机器人职责、选择合格高处。
- https://github.com/Daidai1031/procedural-world-building/blob/main/tiny-dent/src/systems/placer.ts ：Gardener 的坡度选择与 Rigger 的高度选择，共享可建造检查。
- https://github.com/Daidai1031/procedural-world-building/blob/main/tiny-dent/src/content/surfaces.ts ：Rock／Metal／Plastic／Fur／Ice 五种实际表面。

仓库 design.md 存在部分旧设定与新状态混杂的段落。本片主题遵循已确认的“探索、改造、认识居民”，不重新采用旧的公司讽刺或恐怖主线。
