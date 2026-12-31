# 软糖太鼓 · Buns Taiko

延续《珊瑚弹珠》两位主角与软糖小包子画风的 **4 主题音乐节奏游戏**。内置 4 首风格迥异、精准卡拍的原创多轨合成曲 × 3 档难度（松 / 竹 / 梅）共 12 张谱面，支持横竖屏自由切换、多指触控敲鼓、PC 键盘敲击、自动观摩模式与离线游玩。

[打开网页版](https://devilzhu1985.github.io/buns-taiko/) · [下载安卓版 APK](https://github.com/Devilzhu1985/buns-taiko/releases/latest/download/Buns-Taiko.apk)

[<img src="docs/play.png" width="215" alt="扫码打开软糖太鼓网页版">](https://devilzhu1985.github.io/buns-taiko/)

扫码直接打开网页版即玩。Android 手机也可点页内「下载安卓版」或扫描 `docs/android.png` 直接下载最新签名 APK。iPhone 用户可在 Safari 中选择「添加到主屏幕」离线使用。

## 4 大主题舞台与原创曲目

| 曲目 | 舞台主题 | 曲风 / BPM | 时长 |
| --- | --- | --- | --- |
| **花火太鼓祭** | 夏夜祭典灯笼街 | 和风祭典 / 128 BPM | 65s |
| **糖霜马林巴** | 糖果甜品工坊 | 甜系流行 / 116 BPM | 67s |
| **午夜汽水霓虹** | 霓虹屋顶夏夜 | City Pop / 122 BPM | 68s |
| **微风树屋谣** | 阳光森林树屋 | 清新民谣 / 108 BPM | 68s |

## 怎么玩

- **手机 / 平板**：直接点击底部双半圆鼓面（左侧「咔 / 咚」，右侧「咚 / 咔」），支持多指并发敲击与横竖屏自适应。
- **PC 键盘**：`D / K` = 蓝咔（鼓边），`F / J` = 红咚（鼓心），`Esc` = 暂停。
- **特色机制**：
  - 良（±38ms）/ 可（±85ms）/ 不可（>130ms），支持设置页微调判定偏移（`-100 ~ +100 ms`）；
  - 大音符单手可击中，45ms 内双手同按触发双击加成；
  - 金色连打条疯狂敲击加分；
  - Go-Go Time 享受 1.2× 得分加成与全场灯火欢呼；
  - 右上角可随时开启「自动观摩」试听试看全良 AP 演奏，也支持 `0.75×` 练习倍速。

## 替换为 AI 生成音乐（如 `lyria-4`）

每首曲目都在 `songs.js` 中预留了 `audioUrl` 和 `offsetMs` 字段。将生成的 MP3 放入 `assets/` 并填入路径即可自动切换为外部音频播放。

## 开发与校验

```bash
node test.cjs
python -m http.server 8000
```

Android 安装包通过 GitHub Actions 的 `Build Android APK` 工作流构建签名，内置全部资源，首次启动即可离线游玩。
