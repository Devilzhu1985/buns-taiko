# 软糖太鼓 · 开发与发布交接

**当前手机正式版为 [v1.27.0 · One More Stop](https://github.com/Devilzhu1985/buns-taiko/releases/tag/v1.27.0)**。后续交接先核对 `git status -sb`、`git log -1 --oneline` 和 [Latest Release](https://github.com/Devilzhu1985/buns-taiko/releases/latest)，主分支可能比手机安装包更新。

[Android 安装包](https://github.com/Devilzhu1985/buns-taiko/releases/latest/download/Buns-Taiko.apk) · [iPhone / iPad 主屏幕版](https://devilzhu1985.github.io/buns-taiko/ios/) · [PC 经典版](https://devilzhu1985.github.io/buns-taiko/?classic) · [各版变更](README.md) · [旧版手册存档](https://github.com/Devilzhu1985/buns-taiko/blob/5e5ccc581cc89de5d53438a768562d29d38e6f6d/HANDOFF.md)

[本地运行](#本地打开与检查) · [源码地图](#改动入口) · [音色方案码](#音色配方与工作台) · [曲库与谱面](#曲库与改谱流程) · [发版清单](#验证与发布)

## 接手先看

- **手机是主版本。** Android 与 iPhone、iPad 共用 [手机游戏目录](android/app/src/main/assets/)。下文没有目录前缀的游戏脚本均在这里。仓库根目录保留 v1.3.0 经典网页版，只有 5 首、3 档。只改根目录脚本，手机上看不到变化。
- **默认鼓组与分曲鼓组并存。** 17 首采用玩家在本地工作台挑选的方案。《别眨眼》和《One More Stop》分别使用专属变调鼓组。《渡江令》保留专属音色，双人合奏保留声部，听歌模式不叠鼓。后续带 MV 的新曲也要单独设计打击乐音色与变调走向。
- **工作台留在本地。** 调音、试听、编辑和试谱工具不随游戏发布。手机发布只带确认过的配置、资源和玩法。不要把未确认的工作台试谱当成正式谱。
- **保留正式谱文件。** 在 v1.26.0 上，旧的 `android/score/compose.cjs` 不能还原正式谱。不要在主工作区直接运行它。下文有验证结果和安全改谱流程。
- **保持升级兼容。** 沿用 Android 包名与签名、主屏幕版网址、本地存档键和已有榜单标识。仅更新文档时不升版本、不改缓存、不发 APK。

## 本地打开与检查

从仓库根目录运行。基础检查只需要 Node.js，CI 使用 Node 22。

```sh
node test.cjs
node android/check.cjs
node tools/apple-shell.cjs --check
node tools/arrange-master.cjs --check
python -m http.server 8000 --bind 127.0.0.1
```

| 打开地址 | 适用范围 |
| --- | --- |
| [主屏幕版](http://127.0.0.1:8000/ios/) | 检查手机布局、音频、缓存和离线模式，首次播放先点屏幕 |
| [Android 共用页面](http://127.0.0.1:8000/android/app/src/main/assets/) | 快速检查手机游戏逻辑，不包含原生桥接、安装更新和局域网服务 |
| [经典版](http://127.0.0.1:8000/?classic) | 检查旧版兼容性。根地址在移动设备上会跳转到主屏幕版 |

请从仓库根目录起 HTTP 服务，`ios/` 会引用同仓库的手机资源。摄像头、体感和离线缓存需要在适用的安全上下文中验证。真机优先使用 HTTPS 正式地址或安装包。

## 改动入口

| 要改什么 | 先读哪些文件 | 要保留的行为 |
| --- | --- | --- |
| 选曲、设置、触摸、成绩 | [app.js](android/app/src/main/assets/app.js) · [engine.js](android/app/src/main/assets/engine.js) | `getSong` 选谱，`createSession` 管判定，`lessonFor` 截取练习 |
| 鼓声、音量、时间同步 | [drum-profiles.js](android/app/src/main/assets/drum-profiles.js) · [audio.js](android/app/src/main/assets/audio.js) | 音色按曲目选取。手打、观摩、练习示范共用同一套声音 |
| 难度与玩法变体 | [grooves.js](android/app/src/main/assets/grooves.js) · [progression.js](android/app/src/main/assets/progression.js) · [arrangements.js](android/app/src/main/assets/arrangements.js) | 先生成变体，再做难度衔接，再准备合奏声部。保留 [脚本顺序](android/app/src/main/assets/index.html) |
| 鼓面、角色、表现反馈 | `style.css`、`night.css`、`art.js`、`river.js`、`film.js` | 角色和天气随持续表现渐变，掉帧优先减粒子和背景效果 |
| 听歌与歌词 | `player.js`、`player.css`、`lyrics.js` | 20 首可听，8 首有逐句歌词，《气泡快递》另有口技字幕。支持拖动、跳段、顺播和循环 |
| 摇摆、双人、档案 | `sway.js`、`duel.js`、`pair.js`、`players.js` | 体感是额外奖励。双人在游戏内配对。好友榜由玩家主动分享成绩 |
| Android 宿主 | [Java 目录](android/app/src/main/java/io/github/devilzhu1985/bunstaiko/) | `MainActivity` 加载本地资源并桥接原生接口，`LanRoom` 管局域网，`AppUpdater`、`UpdateRelease` 管更新 |
| iPhone / iPad | [ios/](ios/) · [apple-shell.cjs](tools/apple-shell.cjs) | `ios/index.html` 是生成文件。改手机页面或生成器后执行 `node tools/apple-shell.cjs`。平台特有行为在 `apple.js`、`apple.css` 和 `sw.js` |

## 音色配方与工作台

### 恢复 v1.27.0 的试听配置

本机的 `软糖太鼓-鼓点工作台.html` 位于仓库外，使用 64 种音色。入口为「挑音色 → 方案码 → 复制方案码」。以下是玩家确定的原始参数，保留供还原。正式游戏读取已打包的配置，没有方案码输入框。

```text
BTK2.-1,110,0/-1,100,0/45,93,-3/-2,100,0/-2,100,0/3,105,-2/50,80,-3/-2,84,1,165/-2,118,0,145/0,1,0,0,32,30,1/8,1,0,0,32,30,0
```

| 符号 | 对应操作 | 标准配方 |
| --- | --- | --- |
| `d` | 红 · 咚 | 每首歌原有的咚，音量 110% |
| `w` | 蓝 · 咔 | 每首歌原有的鼓边，100% |
| `q` | 金 · 叮 | 45 号牛铃，93%，降 3 个半音 |
| `D` | 大咚 | 3 号低沉框鼓，105%，降 2 个半音，只响一声 |
| `W`、`Wt` | 大咔 | 50 号铃鼓，降 3 个半音。第一声 80%，第二声 118%，间隔 1/8 拍 |
| `X`、`Y` | 红蓝、红金 | `d+w`、`d+q` 分层播放，红手系数 0.81，右手 0.90。两手顺序可交换，已响的第一手不能重放 |

大咔以四分音符为一拍，间隔毫秒数为 `song.beatMs / 8 / speed`。120 BPM、原速时相隔 62.5 ms，半速时为 125 ms。方案码中的旧毫秒值不控制这次间距。标准大音符在按下时起音，划击完成仍参与判定，不额外补尾音。

[frame-bells.wav](android/app/src/main/assets/assets/audio/frame-bells.wav) 为 32 kHz、单声道、16 位 PCM。按 `[5,45,3,50]` 顺序拼成 4 段，每段 640 ms。工作台编号从 0 开始，对应[采样清单](android/score/SAMPLES.md)的 6、46、4、51。更换采样时同步核对授权、顺序、分段长度、离线缓存和加载测试。

### MV 曲目专属打击乐

- 《渡江令》继续走原有的低鼓、清鼓与古琴路径。《别眨眼》注册为 `rain`，短鼓、合掌与马林巴在天台段从第 556 个八分位升半音。《One More Stop》注册为 `windowLight`，低鼓、木箱鼓与软槌颤音琴每两拍回应钢琴。
- 后续 MV 先听原录音，核对低音、和弦、换调与弱起，再编写 `score` 的分句表。击打按音符自身的 `beat` 查表，空敲按音频时间查同一个网格。不要逐击随机转调。按键、示范、双鼓和短划要用同一个配方，听歌保持原录音。
- 静音视频与原曲分开，练习画面使用 `mediaTime` 跟随循环。打包素材与来源见[采样清单](android/score/SAMPLES.md)。更新 `ios/sw.js` 清单和版本，检查断网时能否开打。

### 给下一首歌配独立鼓组

1. 在 `drum-profiles.js` 定义命名配方，注册到 `profiles`。保留通用配方，单独复制要修改的 `hits`、`gapBeats`、`layers`、`padNames` 等嵌套字段，避免改到其他歌。
2. 在 `bySong` 将唯一的 `song.id` 指向配方。当前 `forSong` 先排除双人 `partRole`，再查指定配方，最后按 `drumKit` 回退。`native` 表示走原有渲染器。保留 `river → native` 和 `drumKit === 'river'` 的保护。
3. **注意同 ID 的录音。** 经典曲库和新曲特辑的前五首共用 ID。只想改其中一版时，先增加按录音区分的查找，例如按 `audioUrl` 优先匹配，再回退到 `id`。同一录音的不同玩法可用 `board` 区分。不要只按显示名或列表序号匹配。
4. 如需新增采样，检查 `audio.js` 中的 `prepareProfile`、`sound`、`original`、`accent`、`attackBig`、`finishBig` 和 `demonstrate`。补齐 `ios/sw.js` 和采样清单。检查 `ios/check.cjs` 对标准鼓组使用牛铃的断言，按配方分别验证。
5. 试听目标曲、同名另一版、默认曲、《渡江令》和合奏。逐项验证单击、双鼓两种手序、短划、变速、观摩和听歌。工作台更新只带走用户选定的内容，本次没有导入本地《Side Step》试谱。

## 曲库与改谱流程

**20 首录音，24 组单人玩法，四档共 96 张谱。** 听歌模式按录音计数。律动和齐舞复用已有音频，有各自的谱与成绩。

| 数据入口 | 内容 |
| --- | --- |
| [songs.js](android/app/src/main/assets/songs.js) | 经典 5 首。`matsuri` 花火太鼓祭、`candy` 糖霜马林巴、`neon` 午夜汽水霓虹、`forest` 微风树屋谣、`odaiko` 雷鸣阵太鼓 |
| [suno/charts.js](android/app/src/main/assets/suno/charts.js) | 新曲前五首使用同一组 ID，录音为 `01.mp3` 到 `05.mp3`，首曲为《灯笼巷大游行》。另有 `sidestep` Side Step 和 `bell` 我来撞钟 |
| [suno/encore.js](android/app/src/main/assets/suno/encore.js) | `river` 渡江令、`rooftop` 屋顶闪电 |
| [suno/voices.js](android/app/src/main/assets/suno/voices.js) | `popbox` 气泡快递、`ticket` 蓝色车票、`relay` 黎明接力、`sleeve` 多留一寸 |
| [suno/blink.js](android/app/src/main/assets/suno/blink.js) | `blink` 别眨眼，另带竖屏 MV 与静态封面 |
| [suno/train.js](android/app/src/main/assets/suno/train.js) | `train` One More Stop，三连音律动。四档手编，`handGraded` 保留分层落点 |
| [grooves.js](android/app/src/main/assets/grooves.js) | Side Step、我来撞钟、蓝色车票各有律动谱。Side Step 另有齐舞谱 |

### 先理解生成顺序

1. **仓库里的正式数据。** 用实际发版录音核对起音、低音、强拍、弱起和段落边界。按波形找候选位置，再听乐句确认。工作台事件 `[timeMs,k,velocity,tune,endMs]` 用绝对毫秒，需转换成游戏音符对象，不能把数组直接覆盖进歌曲脚本。
2. **离线编排。** [arrange-master.cjs](tools/arrange-master.cjs) 从已有挑战谱生成极档并更新星级，处理前四个歌曲文件。它不覆盖 `blink.js`、`train.js` 和 `grooves.js`。改动相关源谱时先在分支或副本中生成，逐曲审查差异。仅检查用 `node tools/arrange-master.cjs --check`。
3. **运行时分级。** `progression.js` 从极往下简化到梅、竹、松，再给弱段留空。低档要保留下一档会用到的手位、起音与短句。只改静态 `easy` 数组可能看不到预期结果。对照最终游戏中的谱，双鼓会计为两击，数组长度不能直接当敲击数。
4. **合奏与练习。** `arrangements.js` 编排独立声部。单人结算有失误或「可」时可练两小节，示范一次后跟打持续循环。`practiceLayer` 只截取一次，音频时钟连续递增。引擎保留当前和下一轮音符，跨界的提前击打和滑动不能丢失。测试跳过、再听、暂停、恢复和挑战整首。练习不写成绩。

> **历史脚本的已知差异**
>
> 在 `5e5ccc5` 上运行 `node android/score/compose.cjs --check` 会报 `songs.js needs rebuilding`。在独立副本先执行 `compose.cjs`，再执行 `arrange-master.cjs`，`songs.js`、`suno/charts.js`、`suno/encore.js` 和 `suno/voices.js` 仍与发行版不同。旧编谱文件可供查阅节奏、分句和时间表。若要恢复全量重建，先逐曲对齐现有谱与星级，并核对难度继承和合奏结果。不要为了清除提示而重写全库。

### 编排与操作约定

- 松 `easy` 给清楚的主节奏，竹 `normal` 引入短接句，梅 `hard` 加强双手和短划，极 `master` 增加切分与变化。让玩家能靠记住乐句打下一段。高潮要有参与感，慢段、间奏和收尾允许休息。
- 左手红鼓，右手蓝鼓和金鼓。同拍允许红蓝、红金，不安排蓝金同时敲。右拇指可按住滑入另一只鼓，停住不连打。金圈大音符按下再短划。键盘 `F/J` 咚、`D/K` 咔、空格叮、`Esc` 暂停，键盘大音符沿用按住。
- 休闲判定的三档时间阈值为 65 / 130 / 185 ms，休闲松档额外宽限 15 ms，单音错色可降为「可」。街机为 42 / 95 / 140 ms。双鼓的两手间隔上限分别为休闲松 130 ms、其他休闲 105 ms、街机 65 ms。
- 《Side Step》齐舞段在 49.736 秒预告，51.862 秒开始左右交替 8 次，56.080 秒起倒数四拍，58.200 秒红蓝回鼓。体感不可用时可左右滑舞台。只在适合的段落单独加摇摆，不挤占普通音符轨道。
- 《渡江令》保留低鼓、清鼓、古琴及对应图形。琴音按乐句在 E、D 之间变化，晴雨渐变。用后段蓝金连续切换检查滑击。《别眨眼》MV 静音跟随音频，自动观摩可切纯享，减少动态效果时显示剧照。

## 音画同步、双人与存档

**排查卡顿时分开检查音乐、输入和画面。** `audio.js` 的 `heardTime`、`getSongTimeMs` 用于定位音乐。输入对照音频时钟。`engine.js` 的 `createLaneClock` 只平滑谱道显示。先录下设备、浏览器或 APK 版本、输出设备、曲目、难度、速度、具体秒数和偏早偏晚，再比较同一处的观摩与手打。

- 外放先用「设置 → 恢复外放默认」。仅在 Android 确认蓝牙路由或当次手动选蓝牙时使用耳机校准。不能凭延迟大小判断设备。校准可以对齐提示和判定，无法消除按下后耳机自身的传输时间。
- 蓝牙的三组本机预设分别保存画面和总判定时间。跟拍 8 下取中位数，手调画面后再校准只改变判定。判定只再补两值之差并按倍速换算。单人智能模式在画面补偿达到 100 ms 后关闭手打声，仍可手选原声。手动蓝牙只对本次启动生效。
- 若音乐与判定正常但音符跳动，先查刷新间隔、视频跳转、模糊和粒子开销。遇到 MV 掉帧，不要移动整首歌的谱或全局判定时间。
- 两台 Android 在同一可信 Wi-Fi 或热点内，一台建房，另一台在游戏里扫码加入。含 iPhone 或 iPad 时用 WebRTC 互扫邀请和回执。网络需允许设备互访，切后台会断开。Android 本地房间走局域网明文 HTTP，不向公网转发。
- 合奏由主拍端播放伴奏与低鼓，应答端只放自己的声部。两部手机靠近外放，检查有没有双份伴奏。对战则两人打同一张谱。
- 本机 `localStorage` 主存档为 `bunstaiko-save-1`。检查 `app.js` 的 `recKey`、`legacyChart` 和 `priorKey`。新谱成绩前缀为 `ladder1:`，变体使用独立 `board`。不要用清空应用数据或网站数据作为常规更新办法。好友榜依赖主动分享，没有全服排名服务。

## 验证与发布

### 本版本的检查基线

| 检查 | v1.27.0 验证范围 |
| --- | --- |
| [test.cjs](test.cjs) | PC 经典版 15 张谱、判定与自动演奏 |
| [android/check.cjs](android/check.cjs) | 96 张单人谱、5,749 次蓝金滑入、890 次短划、三处练习各循环六遍。合计跑过 352 个单人、练习和双人声部用例 |
| `node tools/arrange-master.cjs --check` | 现有极档与编排脚本一致，覆盖范围见上文 |
| `node tools/apple-shell.cjs --check` | 生成的 iOS 页面与模板一致 |
| [Apple WebKit 工作流](.github/workflows/apple.yml) | 按工作流安装指定 Playwright 和 WebKit，运行 `node ios/check.cjs`，覆盖触摸、Web Audio、离线播放。[运行记录](https://github.com/Devilzhu1985/buns-taiko/actions/workflows/apple.yml) |

**下次发版前优先真机复测**。自动化通过仍需留意以下体验。

- [ ] Android 从旧包覆盖安装，设置页版本正确，旧成绩可见。外放、蓝牙、断开耳机后各测一次，检查按下反馈和判定。
- [ ] 真机低速与原速试听大咔两击、大咚单击。核对《渡江令》独立声音、双鼓次序、蓝金连续滑入和练习示范。
- [ ] iPhone、iPad 用 Safari 添加到主屏幕，确认首次触摸有声，缓存完成后断网冷启动。检查听歌、歌词、切到后台再恢复以及《别眨眼》手打帧率。
- [ ] 两部真机分别检查 Android 单次扫码、跨平台互扫、热点建房、合奏分声部和退房重连。

### 发布手机游戏时

1. **统一版本。** 改 [android/app/build.gradle](android/app/build.gradle) 的 `versionName` 与 `versionCode`，以及手机 `index.html` 页脚和设置页的两处版本号。正式标签使用 `v主.次.补丁`。版本码为 `主 × 10000 + 次 × 100 + 补丁`，次和补丁各限 0 到 99。本版为 `12700`。
2. **同步主屏幕版。** 检查 [ios/sw.js](ios/sw.js) 的 `shell` 和 `audio`，新增脚本、采样、歌曲、视频或封面要加入相应清单。当前音视频共 26 项，含经典配套音轨和两个视频。同步检查离线进度提示和测试。更新 `REV`（本版 `1.26.0-apple1`），运行 `node tools/apple-shell.cjs`。
3. **验收并推送。** 跑上面四项基础检查，审查 `git diff --check` 和提交清单，更新 README 与交接基线后推到 `main`。Apple 工作流按路径触发，只改共享目录时记得手动触发。检查 GitHub Pages 的页面、版本、缓存和新增资源。
4. **构建 Android。** 在 [Build Android APK](https://github.com/Devilzhu1985/buns-taiko/actions/workflows/android.yml) 对已确认的提交运行工作流，勾选 `sign=true`。该工作流只自动跑经典版 `test.cjs`，手机测试需另外执行。包名 `io.github.devilzhu1985.bunstaiko`，最低 SDK 26，编译和目标 SDK 35，Java 17，Gradle 8.11.1。使用仓库已配置的发布签名。
5. **核验安装包。** 下载 `Buns-Taiko-Android` 构建产物，核对两个 APK 文件摘要一致。用 `apksigner verify --verbose --print-certs` 比较本版与上一正式版的签名证书，检查包名、版本和内置资源。签名缺失或不同就停止发布。
6. **发布与复核。** 让标签指向通过检查的提交。创建稳定 GitHub Release，上传 `Buns-Taiko.apk`、`Buns-Taiko-版本号.apk` 和 `SHA256SUMS.txt`，确认已成为 Latest。核对两个下载和 GitHub 返回的 SHA-256 摘要。旧版应用的「检查更新」应识别更大的版本码，下载后由系统确认安装。单独 push 代码不会生成正式 APK。

### 历史核对值 · v1.26.0

[Android 构建记录](https://github.com/Devilzhu1985/buns-taiko/actions/runs/53258745804) · [v1.26.0 固定安装包](https://github.com/Devilzhu1985/buns-taiko/releases/download/v1.26.0/Buns-Taiko-1.26.0.apk)

- 两个发布文件均为 115,391,521 字节，与 v1.25.0 签名一致。
- SHA-256 为 `bb33c7ddf68c36801177216e46d71ad94aeb0281b367e5fb202e013b79b71c6a`。
- 若手机仍见旧版，先区分 APK、主屏幕版和经典网页版。APK 检查 Latest、包名、签名、版本码和摘要。主屏幕版检查站点的 `REV`、缓存下载和仍打开的旧窗口。
- 出现回归时，从已知正常的标签恢复目标改动，再以更高版本码发布修复包。主屏幕版也要推进缓存版本。保留用户成绩和现有标签。

## 后续维护

- 优先补齐从源谱到发行谱的可复现流程。受影响的四个数据文件已经在上文列出。修复前保留正式数据作为对照。
- 新增专属鼓组时，加上按录音选择的回归测试，特别覆盖同 ID 的两版曲目和合奏的例外路径。
- 公开仓库只提交可分发的成品、所需代码和来源说明。工作台、个人原始照片、制作草稿、密钥、账号凭据与本地发布脚本留在仓库外。涉及音乐下载额度时先确认用量。
