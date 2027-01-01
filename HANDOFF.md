# 软糖太鼓 · v1.3.0 鼓手上场

本节优先于旧版记录。五首歌全部换成无鼓编曲。保留原来的曲名、速度、主题舞台和本机记录。新谱面分数与旧版不宜直接比较。

- `songs.js` 的每句有 16 个八分音符位置。大写 D/K 是基础主拍，d/k 和 x/y 依次增加两个难度的演奏音。每个位置都对应同一首曲子的旋律音级。三段热演、渐强、独奏和升调从 sections 读取。节奏由起点和拍号计算，避免累计舍入误差。
- 五对 MP3 只包含有音高的乐器。手动模式和试听均无领鼓，只有自动观摩向独立的鼓声通道排程。重新打开默认手动。声音设置中拉低鼓声音量即可确认伴奏与玩家声部分离。
- `node test.cjs` 检查难度间的落点继承、每个谱面事件对应的旋律、三段热演、分数和自动通关。`python tools/check_sync.py` 通过滑窗频谱变化估计音头与图谱时间的差异。此测量不包括实体设备的输出延迟。
- 进入独奏后灯光收起，升调收尾前留出空拍。配乐层次按玩家表现交叉渐变，曲式与手动鼓声互相独立。旧版的装饰乐器采样和领奏定时器已退出播放路径。

---

# 软糖太鼓 · v1.2.0 节拍回响

当前版本为 5 首曲目、15 张谱面。旧版本记录和原始制作日志保留在下方。游戏继续使用原存档键，原先的最高分来自较短的谱面。

- 第五首《雷鸣阵太鼓》为原创和太鼓组奏。四下鼓棒数拍后，两小节的主题连续演奏四遍，中后段再现两组各两遍。舞台使用单独的 `assets/odaiko.webp`，其余四首使用四格舞台图集。
- `songs.js` 的 grid 是录音中的八分音符位置，单位为毫秒。每组节奏型用 16 格表示。reprises 记录主题小节，编号从零开始，第一小节用来预备。更高难度保留主题中低难度的落点与颜色。替换录音要重测拍点、重做对应的 core 音轨并一起升级缓存。
- `audio.js` 在同一个 Web Audio 时钟上播放等长的节奏混音与完整混音，分层加入打击乐。试听随难度切换领奏，实玩时领奏减弱，自动观摩使用完整击鼓采样。轻奏、合奏、华丽可固定，也可由 `engine.js` 的 energy 驱动。失误时短暂显示提前、滞后或错色提醒。配乐变化不会改变分数规则、音符位置或速度。
- 触屏只保留左咚右咔。Android 通过限本地来源的 BunsHaptic 接收两种敲鼓消息。支持振幅控制的设备使用衰减波形，其余设备按时长区分，浏览器回退到可用的震动接口。
- 使用 `node test.cjs` 检查谱面、主题回归、难度继承、升降级、判定与自动通关。发布时同步修改 Gradle、首页和 sw.js 的版本。网页由 main 部署，Android 手动触发签名工作流并核对签名与资源，再发布固定文件名和版本文件名的 APK。

---

# 软糖太鼓 · v1.1.0 增补交接

**以下增补覆盖 v1.0.1 旧记录。** 本版已用四首 Sound 原创器乐录音替换实时合成音乐，并重做 12 张谱面、击打采样、祭典画面和角色动画。旧记录中的合成器、旧部署命令、曲目时长与表格数字仅供历史参考。

- `assets/audio/` 存放四首 MP3 和两组鼓声各两次采样。`songs.js` 的 `grid` 以毫秒记录每个八分音符位置，`strength` 记录对应起音。编谱依据四段频带的瞬态强度，在实测相位周边 30 ms 内寻找起音。休止位置不放普通音符。首个小节用于准备，下一小节开始击打。
- `audio.js` 等录音和鼓声全部解码后才开始。伴奏、自动击打共用音频硬件时间线。判定和动画读取输出时钟，暂停时先保存进度再静音，切歌取消旧的解码请求。休闲与街机窗口沿用旧版，个人偏移可通过跟拍或滑杆设置。自动演奏忽略个人偏移，且不写成绩。
- `assets/poster.webp` 为封面，`stages.webp` 为 2×2 舞台图集，`cast.webp` 为 3×2 透明动作图集。上排三个鼓手姿势，下排是女孩的待机、欢呼和哭泣。角色、判定圈与飞散效果在 `art.js`，选曲与鼓面在 `style.css`。
- 使用 README 中的本地服务运行。先跑 `node test.cjs`，再验证实际播放、手动命中、0.75 倍速、暂停恢复、切歌、缓存后离线重开，以及不同设备的输出延迟。模拟全良用来测规则，音画同步还需要监听和设备测试。
- Android 版本码为 10100。工作流从 Gradle 读取版本名。下次改版本时同步更新 Gradle、设置页、首页与 Service Worker。保留原包名和签名，发布前核对 APK 内音频与网页文件一致。旧版的网页、APK 存档键均保留，历史最高分来自旧谱面。

---

# 软糖太鼓 · Buns Taiko 制作与交接手册

**交接基线 v1.0.1**　｜　2026-12-31　｜　Git `main` · [1ca033c](https://github.com/Devilzhu1985/buns-taiko/tree/1ca033c3d2d33cc117e9d20c3b722a2f13e177b7)　｜　Android `10001`

这是一款延续《珊瑚弹珠》两位主角与软糖小包子画风、改用 4 套非海底手绘舞台的太鼓类音乐节奏游戏。玩家跟随节奏敲击红咚（鼓心）与蓝咔（鼓边），在 4 首原创多轨合成曲 × 3 档难度（松 / 竹 / 梅）共 12 张谱面中累积连击、点亮魂槽，支持手机横竖屏触控、PC 键盘和自动观摩模式。

**接手时先记住两件事。** 第一，手机端默认采用「休闲宽松」判定（良 ±65ms / 可 ±130ms / 过关线 70%）且「松 · 轻松」难度按错红蓝不断连，适合直接用手机触屏轻松上手；老手可在设置里切回「街机标准」。第二，目前 4 首背景曲由内置 Web Audio 多轨引擎实时合成（100% 精准卡拍、体积小），每首歌均已在 `songs.js` 预留 `audioUrl` 与 `offsetMs`，后续配好 `GEMINI_API_KEY` 用 `lyria-4` 生成 MP3 后可零代码改造成品音乐。

[直接玩网页版](https://devilzhu1985.github.io/buns-taiko/) · [GitHub 仓库](https://github.com/Devilzhu1985/buns-taiko) · [固定版本 v1.0.1](https://github.com/Devilzhu1985/buns-taiko/releases/tag/v1.0.1) · [最新 Android 安装包](https://github.com/Devilzhu1985/buns-taiko/releases/latest/download/Buns-Taiko.apk) · [网页分享二维码](https://devilzhu1985.github.io/buns-taiko/docs/play.png) · [安卓直链二维码](https://devilzhu1985.github.io/buns-taiko/docs/android.png)

---

## 一、游戏是怎样做出来的

### 从《珊瑚弹珠》延续到 4 主题太鼓节奏游戏

首版沿用《珊瑚弹珠》经验证的纯原生技术路线（无打包 HTML/CSS/JS + Canvas 2D + Web Audio + Android WebView 封装），完整保留戴黑框眼镜与耳机的 Q 版主角及红衣樱桃小女孩五官神态，并基于两者补充绘制了「站在日式太鼓后举槌敲击」的主角立绘与「双手挥舞迷你鼓摇铃助威」的小伙伴立绘，同时用 4 套全新的非海底 2.5D 厚涂手绘场景对应 4 种不同音乐曲风。

首次手机试玩暴露出四个核心痛点：竖屏下 4 张大卡片把「开始敲鼓」和难度按钮挤到了两屏以下导致找不到入口；游戏循环里误传了 `session.song`（实际在 `session.state.song`）导致对局背景未绘制；移动端 `AudioContext` 挂起时单一音频时钟会停在 0；原街机式 ±38ms 判定窗口对手机触屏过于严苛。v1.0.1 已一次性完成全部重构并发布网页版与新版签名 APK。

### 提交演进记录

| 版本与提交 | 当时的问题或目标 | 做了什么 |
| --- | --- | --- |
| v1.0.0 · `ef4e84d` | 完成首版可玩 4 主题太鼓游戏、GitHub Pages 与 Android 签名发布 | 补画太鼓鼓手与应援小伙伴立绘并做透明抠图，制作 4 套非海底 2.5D 背景与 4 首多轨合成曲 × 12 张谱面，接通软糖音符渲染、双半圆触控鼓面、二维码分享、GitHub Actions 签名与 Release 发布。 |
| v1.0.1 · `e7445e0` | 手机上背景不显示、音频挂起卡死、旧 WebView 崩溃、缓存难更新 | 修复 `stage.draw(session.state.song, ...)`；音频改为双时钟防冻结 + 手势栈同步解锁 + 兼容旧 WebKit `OfflineAudioContext`；替换 `ctx.roundRect` 为 `roundRectPath`；移除 `window.blur` 误暂停改 `visibilitychange`；`sw.js` 代码文件改为 Network-First 并升至 `bunstaiko-v1.0.1`。 |
| v1.0.1 · `1ca033c` | 手机找不到开始键、需要可调难度且提高容错率 | 选歌页改为 `100dvh` 三段式布局（顶部栏 / 中间可滚 2×2 曲库 / 底部常驻控制坞固定展示松竹梅难度与超大「▶ 开始敲鼓」按钮）；暂停页支持一键换难度重开；新增「休闲宽松（默认）/ 街机标准」两套判定预设与松难度错色不断连；放缓手机音符滚速。 |

### 三个值得保留的设计决定

- **底部控制坞常驻，开始键与难度永远可见。** `.menu-screen` 锁定 `100dvh`，只有中间 `.song-scroll` 区域滚动，底部 `.menu-launch-bar` 永不滚出视野。首次打开默认选中「松 · 轻松」难度和「休闲宽松」判定，同时在暂停菜单里也能直接切换松/竹/梅重开本曲。
- **双时钟音频架构，绝不因浏览器拦截音频而卡死。** `audio.js` 在移动端手势栈内同步解锁 `AudioContext`；当 `ctx.state === 'running'` 时以采样级 `ctx.currentTime` 为准，若被系统静音策略暂时挂起则无缝使用 `performance.now()` 推进时间并在下次敲鼓时重新尝试唤醒。
- **原角色神态不变，立绘与表情图集联动。** 舞台左侧用透明抠图的 `drummer-taiko.png` 随拍弹跳，右侧用 `cherry-cheer.png` 跳跃助威，桌面/宽屏下同时保留《珊瑚弹珠》原版 `cherry-q.webp` 3×2 表情图集在小伙伴右上气泡中按待机/专注/漏击/告急/Go-Go 欢呼/失败哭泣实时切换。请继续沿用已生成素材，避免向公开仓库上传个人原始照片。

---

## 二、现行曲库、规则与调参入口

### 4 首原创主题曲与 12 张谱面（`songs.js`）

每首曲目时长 65–68 秒，包含完整 前奏 → 主歌 → 过渡 → 副歌（Go-Go Time 1）→ 间奏 → 终段副歌（Go-Go Time 2）→ 尾声。

| 曲目 ID / 曲名 | 舞台背景 | 曲风 / BPM | 音符数（松 / 竹 / 梅） | 合成配器 |
| --- | --- | --- | --- | --- |
| `matsuri` · 花火太鼓祭 | `bg-matsuri.webp`（夏夜祭典灯笼街） | 和风祭典 / 128 BPM | 83 / 133 / 245 | 三味线弹拨、筱笛、大太鼓、缔太鼓、拍子木、暖垫音 |
| `candy` · 糖霜马林巴 | `bg-candy.webp`（糖果甜品工坊） | 甜系流行 / 116 BPM | 73 / 120 / 230 | 木质马林巴、八音盒钢片琴、弹跳合成贝斯、响指流行鼓 |
| `neon` · 午夜汽水霓虹 | `bg-neon.webp`（霓虹屋顶夏夜） | City Pop / 122 BPM | 82 / 137 / 276 | Rhodes 电钢爵士和弦、切分合成贝斯、80s 铜管主奏与电子鼓 |
| `forest` · 微风树屋谣 | `bg-forest.webp`（阳光森林树屋） | 清新民谣 / 108 BPM | 54 / 89 / 143 | 木吉他分解和弦、卡林巴、陶笛、低音提琴、沙锤与木箱鼓 |

### 判定容错率与规则入口（`engine.js`）

改判定手感先找 `engine.js` 顶部的 `JUDGMENTS` 与 `createSession`。

| 判定模式（设置页可切） | 良 `great` | 可 `good` | 不可 `miss` | 过关魂槽 `soulPass` | 漏击扣魂系数 | 适用人群 |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| 休闲宽松 `relaxed`（默认） | ±65 ms（松难度 ±80 ms） | ±130 ms（松难度 ±145 ms） | ±185 ms（松难度 ±200 ms） | 70% | 0.72× | 手机触屏与休闲玩家 |
| 街机标准 `arcade` | ±42 ms | ±95 ms | ±140 ms | 80% | 1.05× | 追求精准卡拍的音游玩家 |

| 机制 | 当前行为 | 修改入口 |
| --- | --- | --- |
| 松难度新手保护 | `relaxed` + `easy` 下判定再加 `+15 ms`，按错红/蓝颜色降级为「可（good）」且不断连；`normal` / `hard` 保持严格红咚蓝咔分色。 | `engine.js`：`anyColorEasy`、`hit` |
| 大音符双击加成 | 单手命中即给 `1.35×` 分，65ms 内双手同按同色再触发 `bigBonus` 额外加分与星光。 | `engine.js`：`DOUBLE_BIG_MS`、`_pendingBig` |
| 金色连打条 | 进入 `[time - 30, endTime + 45]` 区间内按任意咚/咔每次加 150 分（Go-Go 下 1.2×）并加 0.45 魂槽，不断连。 | `engine.js`：`getActiveRoll`、`hit` |
| 连击与 Go-Go Time | 10 / 30 / 50 / 100 连分档提升倍率（1.1× → 1.8×）；副歌 Go-Go 区间得分 ×1.2。 | `engine.js`：`comboMultiplier`、`isGogo` |
| 魂槽与评级 | 全良约可累积 118% 魂槽（封顶 100%）。全良或达过关线且准度 ≥95% 得 `S`，≥84% 得 `A`，达线得 `B`，以下为 `C / D`。 | `engine.js`：`soulPerGreat`、`calcGrade` |
| 音符滚动速度 | 手机窄屏（`W < 620`）为 `2150 ms`（松）/ `1950 ms`（竹梅）；宽屏为 `2400 ms` / `2200 ms`。 | `art.js`：`getLaneMetrics` |
| 自动观摩与倍速 | 选歌底栏可切 `自动观摩`（0ms 精准全良演示）和 `0.75× / 1.0×` 倍速；观摩模式不写入个人最高分。 | `engine.js`：`autoPlay`；`app.js`：`finishSong` |

**验收例子**　选择默认「松 · 轻松」与「休闲宽松」判定，遇到红咚时故意敲蓝咔，应判「可」并保持连击加 1；切到「竹 · 标准」重复同样操作，应判「不可」并断连。这两个用例可直接验证新手保护与分色规则没有回归。

---

## 三、架构、美术与音频实现

全站采用传统 `<script>` 顺序加载（无打包器、无 CORS 障碍，双击 `index.html` 与部署到 HTTP/APK 均可运行）：

| 文件 | 核心职责 |
| --- | --- |
| `songs.js` | 4 首曲目的和弦/旋律/鼓组音乐事件 `musicEvents`、小节线 `barTimesMs`、Go-Go 区间与 12 张谱面。 |
| `engine.js` | 纯规则引擎（兼容浏览器与 Node.js），无 DOM 依赖，负责判定窗口、得分、魂槽、自动演奏与结算汇总。 |
| `audio.js` | Web Audio 主控压缩器 + 轻空间延迟总线、离屏预渲染零延迟鼓声（`don`/`ka`）、24ms Lookahead 合成调度器、双时钟与外部音频 `audioUrl` 播放。 |
| `art.js` | 沿用《珊瑚弹珠》`bakeBun` 高清预烘焙软糖包子（红心/蓝菱/金星）、Canvas 分层舞台绘制、击中抛物线飞入魂槽、兼容 `roundRectPath` 与画布尺寸自愈。 |
| `app.js` | 选歌大厅、三段式底栏交互、多指 `pointerdown`（带 `touchstart` 回退）敲鼓、PC `D/F/J/K` 与 `Esc`、暂停切难度、设置弹窗、扫码分享弹窗及 `localStorage` 存档。 |
| `sw.js` | 离线缓存（`bunstaiko-v1.0.1`），HTML/JS/CSS 走 Network-First 保证热更新，图片素材走 Cache-First。 |
| `android/` | Android WebView 壳（`WebViewAssetLoader` 挂载 `/game-10001/`，设置 `no-store` 与 `MediaPlaybackRequiresUserGesture(false)`），支持 `bunstaiko://check` 与 `bunstaiko://share-qr`。 |

### 美术资产制作与抠图说明

- **补充角色立绘**：`assets/drummer-taiko.png` 与 `assets/cherry-cheer.png` 基于原版 `diver-q.webp` / `cherry-q.webp` 补充生成，并用 Python Pillow **四边连通 BFS 泛洪**去除纯白背景（外缘 1–2px 抗锯齿柔化，并精准清理鼓环、鞋间与手绳孔洞），完整保留眼白、缺牙笑、奶油鼓面与高光；原图与深蓝底抠图验收图保留在本次会话的 `art-pack/` 目录。
- **4 套舞台背景**：`assets/bg-matsuri.webp`、`bg-candy.webp`、`bg-neon.webp`、`bg-forest.webp` 均为 1280×720（单张 73–98 KB），四周为高饱和手绘装饰，中段 35%–65% 水平带刻意留出深沉低干扰背景以保证音符清晰。
- **应用图标与二维码**：`icon-192.png`、`icon-512.png`、`android/app/src/main/res/drawable/app_icon.png` 由主角鼓手立绘合成；`docs/play.png`（网页版）与 `docs/android.png`（最新 APK 直链）使用标准 `qrcode` 高容错级别 `H` 生成。

### 以后接入 `lyria-4` 生成真人质感 BGM 的方法

本机目前已安装 **Gemini API 插件**（但尚未安装 `gemini-api` CLI 与配置 `GEMINI_API_KEY`）。后续想把某首合成曲换成 `lyria-4` 生成的 48 kHz 立体声成品音乐：

1. 安装 `gemini-api` CLI 并配置 `GEMINI_API_KEY`（或执行 `gemini-api configure --api-key "..."`）；
2. 用 `gemini-api music "<曲风与固定 BPM 提示词>" --out assets/music/matsuri.mp3` 生成音频；
3. 在 `songs.js` 对应曲目对象里填上 `audioUrl: './assets/music/matsuri.mp3'` 并微调 `offsetMs` 对齐首拍，同时将该 MP3 加入 `sw.js` 的 `FILES` 列表即可无缝切换，`audio.js` 会自动优先播放外部音频。

---

## 四、拿到代码后怎样复现与验证

**目录位置。** 本机正式 Git 仓库在 `C:\Users\hongczhu\.gemini\antigravity\scratch\buns-taiko`（如需与《珊瑚弹珠》统一存放，也可 `git clone` 一份到 `E:\LocalAIProject\gamedev\buns-taiko`）。网页无需 npm 安装或构建。

```powershell
Set-Location -LiteralPath 'C:\Users\hongczhu\.gemini\antigravity\scratch\buns-taiko'
git status --short --branch
git log -3 --oneline
node --check songs.js
node --check engine.js
node --check audio.js
node --check art.js
node --check app.js
node --check sw.js
node test.cjs
python -m http.server 8000 --bind 127.0.0.1
```

打开 `http://127.0.0.1:8000/` 试玩，按 `Ctrl+C` 停止。

### 交接基线验证记录（v1.0.1 · `1ca033c`）

- **本地校验**：Node.js `v24.13.1`。6 个 JS 文件 `node --check` 全部通过；`node test.cjs` 通过全部 12 张谱面单调性/密度/连打合法性检查、全部 `relaxed / easySoft / arcade / Go-Go / BigBonus / Roll` 判定断言，以及 4 首困难谱面 Auto-Play 全良 AP 模拟（全部 `S` 级、100% 魂槽）。
- **云端构建与验签**：GitHub Actions [Run #53052839139](https://github.com/Devilzhu1985/buns-taiko/actions/runs/53052839139) 通过（含 `node test.cjs`、`gradle -p android assembleRelease --no-daemon` 与 Android Build Tools 35 `apksigner verify --verbose --print-certs`）。
- **线上探活**：`https://devilzhu1985.github.io/buns-taiko/` 返回 `200 OK` 且包含 `v1.0.1` 标记；`sw.js` 为 `bunstaiko-v1.0.1`；`https://github.com/Devilzhu1985/buns-taiko/releases/latest/download/Buns-Taiko.apk` 正常 `302` 重定向至 `v1.0.1/Buns-Taiko.apk`。
- **手机竖屏实测（`390×844` 浏览器）**：
  - 首屏无需滚动即可完整看到全部 4 首 2×2 曲目卡片、松/竹/梅难度切换以及底部大号 `▶ 开始敲鼓 · 花火太鼓祭` 按钮。
  - 点击切换难度状态正常；进入游戏后夏夜祭典背景、鼓手、应援小伙伴、软糖小包子音符与飞入魂槽动效全部正常渲染。
  - 底部 4 枚鼓面（`咔 D` / `咚 F` / `咚 J` / `咔 K`）完整落于视口内，敲击反馈正常（分数与魂槽实时上涨），全程无控制台/页面 JS 报错。
  - **已知小瑕疵（待下版顺手优化）**：选中卡片带历史最高分时，右下角的黄色「已选」角标会轻微盖住 `最高 XX,XXX` 文字。

### 每次改动后至少走一遍的回归清单

| 场景 | 操作与通过标准 |
| --- | --- |
| 手机首屏布局 | 竖屏（390×844 及小屏 360×640）打开，不滚动即可看到 4 首曲目缩略图、松/竹/梅按钮与底部「▶ 开始敲鼓」大按钮。 |
| 难度与容错 | 默认松难度下故意敲错红蓝，判定为「可」且不断连；暂停页切到竹难度重开，敲错红蓝应判「不可」断连；设置页切「街机标准」后魂槽及格线应变为 80%。 |
| 画面与连打 | 4 首歌均显示对应非海底背景（无纯黑背景）、主角与小伙伴随节拍弹跳；进入金色连打条疯狂敲击不报错、连打数递增。 |
| 音频与延迟 | iPhone Safari / Android Chrome / 微信首次点击「开始敲鼓」有清晰伴奏与鼓声；拖动设置页判定偏移后生效；切后台回来自动暂停且可继续。 |
| 离线与安装 | 网页缓存完成后断网重开可玩；Android APK 首次断网启动可玩，点击「检查更新」与「扫码分享」正常呼出。 |

---

## 五、发布、签名、升级与存档

### 网页（GitHub Pages）

1. 修改代码后递增 `sw.js` 的 `CACHE`（如 `bunstaiko-v1.0.2`），增删素材同步维护 `FILES`。
2. 跑通 `node test.cjs` 后推送到 `main`，GitHub Pages 自动部署至 `https://devilzhu1985.github.io/buns-taiko/`。由于 `sw.js` 对 HTML/JS/CSS 使用 Network-First，手机刷新一次即可拿到新版。

### Android APK（GitHub Actions 自动签名流水线）

1. **保持应用 ID 与独立密钥不变**：包名固定 `io.github.devilzhu1985.bunstaiko`，本机专属签名密钥保存在 `E:\LocalAIProject\gamedev\.android-signing\bunstaiko.p12`（口令经 Windows DPAPI 保护存于 `bunstaiko-password.dpapi`），与 `coral-pop`、`pocket-2048` 完全隔离。对应 GitHub Secrets 为 `ANDROID_KEYSTORE_BASE64` 与 `ANDROID_KEYSTORE_PASSWORD`。
2. **递增版本**：更新 `android/app/build.gradle` 的 `versionName` 与 `versionCode`（公式 `X × 10000 + Y × 100 + Z`），并同步更新 `.github/workflows/android.yml` 中的版本化文件名（例如 `Buns-Taiko-1.0.2.apk`）。
3. **触发签名构建与发布**：在 GitHub Actions 手动运行 `Build Android APK`（勾选 `sign: true`），或调整 `build_sign_release.py` 中的 `VERSION` 直接一键触发构建、下载验签产物、归档到本地并发布 `vX.Y.Z` Latest Release（同时上传 `Buns-Taiko.apk`、`Buns-Taiko-X.Y.Z.apk` 与 `SHA256SUMS.txt`）。

**v1.0.1 校验基准**　本地归档：`E:\LocalAIProject\gamedev\apk-releases\buns-taiko\1.0.1\Buns-Taiko-1.0.1.apk`（3,013,405 字节）

```text
319197dd295c1ec2628a27e8cb055c1329ecda97b4530592d91322c578058aa4
```

### 常见排查表

| 现象 | 先查什么 |
| --- | --- |
| 手机网页还是旧界面（没看到底部固定开始键） | 下拉刷新 1–2 次让 `bunstaiko-v1.0.1` Service Worker 接管；若微信内置浏览器缓存顽固，点右上角菜单「刷新」或清理缓存重扫 `docs/play.png`。 |
| 手机能玩但没声音 | 检查手机侧边静音拨片（iPhone 静音模式下 Safari Web Audio 会静音）及设置页伴奏/鼓声音量；敲一次鼓面会触发 `Audio.unlock()` 兜底唤醒。 |
| 蓝牙耳机觉得鼓点慢半拍 | 在设置页将「判定偏移」向正值微调（如 `+30 ms` ~ `+80 ms`），设置会自动保存到本机。 |
| 存档位置与隔离 | 存档键 `bunstaiko-save-1`，保存选曲、难度、判定模式、音量、偏移、动效开关及各曲目最高分/评级/全连纪录。网页版与 APK 各自独立存档，不做云同步。 |

---

## 六、下一位接手者的优先工作

- [ ] **顺手修掉小视觉重叠**：把选歌卡「已选」角标（`.song-selected-tag`）移到缩略图左下角或上方，避免与 `最高 XX,XXX` 文字重叠。
- [ ] **真机手感与音频验收**：用 iPhone（Safari + 添加到主屏幕）和 Android（Chrome + 微信 + 安装 `Buns-Taiko-1.0.1.apk`）各打完 2 首歌，记录双指连打跟手度、默认「休闲宽松」判定是否舒适，以及鼓声/伴奏音量比例是否需要微调。
- [ ] **横竖屏旋转测试**：演奏途中旋转手机或 iPad，检查画布比例、角色是否压住轨道、底部 4 枚鼓面触控区域是否顺手。
- [ ] **（可选升级）接入 `lyria-4` 成品音乐**：配置 `GEMINI_API_KEY` 后，使用 `gemini-api music` 为 4 个舞台生成更丰满的成品 MP3，填入 `songs.js` 的 `audioUrl` 并校准首拍 `offsetMs` 与谱面。
- [ ] **（可选拓展）自动读取 APK 版本号**：将 `android.yml` 中的版本化文件名改为自动读取 `android/app/build.gradle` 的 `versionName`，减少发版时手改处。
