# 软糖太鼓 · Android 试听 01

[下载已签名的 Android 试听包](https://github.com/Devilzhu1985/buns-taiko/releases/download/android-1.4.0-beta.1/Buns-Taiko-Android-1.4.0-beta.1.apk) · [校验值](SHA256SUMS.txt)

![扫码下载试听包](Android-Audition-01.png)

此目录包含 1.4.0-beta.1 的独立应用。包名为 `io.github.devilzhu1985.bunstaiko.audition`，可以与正式版并排安装，存档独立。仓库根目录的网页版和 `android/app` 仍为 v1.3.0。预发布标签指向原始基线，试听版源码在本分支的 `android/audition` 目录。

## 试听

默认选择 05《雷鸣阵太鼓》。点击「整曲试听」可直接切换到首段齐奏、再燃、独奏或终章。02 至 05 为新生成的完整器乐录音，01《花火太鼓祭》保留上一版编曲作对照。

- `game/assets/audio` 包含各曲的完整混音和轻量混音，两者共用一条时间线。
- `game/songs.js` 包含实际使用的节拍时间、段落和三个难度的谱面。
- `src/MainActivity.java` 负责加载离线游戏资源和区分咚、咔震动。

## 本地检查和构建

在本目录执行以下命令。谱面检查使用 Node.js 18 以上版本，检查音符间隔、拍点、重复乐句和自动演奏结果。

```sh
node check.cjs
python build.py
```

构建需要 Python 3.9 以上版本、JDK 17 和 Android SDK。设置 `JAVA_HOME`、`ANDROID_HOME`，安装 Android 35 平台和 Build Tools 35.0.0。可使用 `BUNS_BUILD_TOOLS` 指定其他已安装的构建工具版本。使用独立工具目录时，设置 `BUNS_ANDROID_TOOLS` 指向包含 android.jar、d8.jar、aapt2 和 zipalign 的目录。

构建结果为 `build/Buns-Taiko-Android-1.4.0-beta.1-unsigned.apk`。本地安装前需用自己的密钥通过 apksigner 签名。不同密钥签名的包无法直接覆盖已安装的试听版。手机试玩建议直接使用上方的已签名包。
