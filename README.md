# 西游取经路

《西游记》交互导读，面向初中名著阅读，并附高中整本书进阶。按八十一难浏览情节，阅读简繁百回正文，再用闯关、错题、考点简答、初中主题研读和高中四维分析复习。

导读中的现代地名用于地理联想。历史路线请参阅有关玄奘西行的史料。

## 开始使用

第一次打开进入第1难，并显示「从第1难开始」「大闹天宫」「三打白骨精」。再次打开会回到上次读到的难次。可用搜索、底部行程轴或「八十一难」列表进入某一难。首页默认展开导读。顶栏「全文」打开阅读器。

| 页签 | 用途 |
| --- | --- |
| 本难 | 读导读、考点和易混点。高频难主标题用考试通称，并附得分点和「高中进阶」。点「看原文 · 第N回」核对原文。 |
| 闯关 | 练习本难、长征或错题。 |
| 图鉴 | 查阅妖魔、神佛、法宝和人物关系。 |
| 考点 | 识记、排序、人物分析和简答，初中和高中都可以用。简答先自写，再对照得分点。 |
| 复习 | 阶段、专题、初中标签与因果链、高中论述。初中可用 `主题/取经`、`概念/佛教` 等标签，先自己复述再对照得分点。高中按哲学、文学、历史、心理四维阅读，并讨论明代隐喻。回目可直接打开原文。 |
| 人物 | 查阅主要人物的别称、性格和相关难次。 |
| 总览 | 全书结构、离线状态和打印讲义。 |

大闹天宫对应第1至7回，可从开始入口或搜索「大闹天宫」进入复习专题。

| 操作 | 用法 |
| --- | --- |
| 行程 | 点击阶段色条跳读，左右方向键或底部按钮切换难次 |
| 搜索 | 按 `/` 聚焦搜索框，可按难名、专题、回目或考点搜索，支持拼音 |
| 已读 | 从开始入口、搜索、列表、上一难/下一难打开，或勾选列表，都会记为已读。首次打开只展示第1难。拖动滑块用于换页浏览。「上次读到」记录最近一次打开的难次。章节阅读另行记录。「清空已读」清除两类阅读记录 |

学习进度和阅读偏好保存在当前浏览器或应用中。网页、桌面应用和 Android 应用各自保存记录。

## 网页与离线阅读

- **网页版和 PWA**：用支持 PWA 的浏览器打开站点，首次使用时保持联网。在「总览」看到「简繁全文可离线阅读」后即可断网。PWA 需要 HTTPS 或本机 `localhost`。
- **桌面与 Android**：安装包包含导读、许可页和简繁百回正文。逐回的维基文库链接在联网时使用。Windows 电脑初次安装前可能需要准备 WebView2。桌面安装包支持 macOS 和 Windows，Linux 可使用网页版。
- **局域网课堂**：在仓库根目录启动静态服务，同网段设备访问 `http://<主机IP>:8080`，由主机保持服务运行。

```bash
python3 -m http.server 8080 --bind 0.0.0.0
```

本机打开 <http://localhost:8080>。通过局域网的普通 HTTP 地址访问时，请保持设备与主机的连接。

## 打印讲义

Pages 站点的「总览」提供初中精读册、速记册和高中研读册。教师可在浏览器中打开讲义，用打印功能选择 A4 纸张或保存为 PDF。

从源码生成讲义时，在仓库根目录运行 `node scripts/make_handouts.mjs`，再打开 `print/` 下的 `西游记初中精读册.html`、`西游记速记册.html` 和 `西游记高中研读册.html`。`npm run build:pages` 可将带讲义的完整 Pages 站点生成到 `_site/`。

## 原文、导读与引用

正文以维基文库《西游记》百回本为底本。`text/chapters-orig/` 存放繁体归档，`text/chapters/` 为经 OpenCC 转换并整理的简体文本。阅读器逐回提供底本链接，页面历史可查阅贡献记录。[维基文库《西游记》](https://zh.wikisource.org/wiki/西遊記)

第99回原难簿列到第80难，第81难按该回正文补记。陈光蕊与江流儿的故事在本站列为第9回，部分整理本列作第8回后的附录。导读和题目由 AI 辅助整理并对照原文审校。

| 文件 | 内容 |
| --- | --- |
| `js/ordeals.js` | 难名、情节摘要、回目 |
| `js/guide.js`、`js/guide-extra.js`、`js/guide-plus.js` | 全书总览、人物、逐难导读，以及初中得分点与高中进阶 |
| `js/academy.js` | 初中标签、因果链、道德主题，以及高中四维分析、明代隐喻和写作准备 |
| `js/quizbank.js`、`js/study.js` | 手写和自动生成题目、复习、初中研读、考点简答与高中论述 |
| `print/` | 由 `scripts/make_handouts.mjs` 生成的三份 A4 讲义 |
| `js/bestiary.js`、`js/relations.js` | 图鉴、人物关系与原文引证 |
| `text/manifest.json` | 逐回来源清单 |

## 维护指南

以下命令供项目维护及获授权的开发工作使用。先在仓库根目录执行 `npm ci`。

```bash
npm ci
npm test
npm run test:browser
npm run tauri -- dev
```

`npm test` 覆盖正文与题库数据、错题及已读记录、PWA 缓存和打包资源。`npm run test:browser` 使用本机 Chrome 验证界面、交互和停服后重新打开网页。两项测试均在 CI 运行。单独检查内容数据可运行 `node scripts/validate_data.mjs`。

### 构建与发布

桌面构建需要 Node.js、Rust 和相应平台的 Tauri 依赖。Tauri 构建时生成 `dist/`，开发中也可运行 `npm run build:web` 手动刷新资源。[Tauri 构建环境](https://v2.tauri.app/start/prerequisites/)

```bash
# macOS 通用 DMG
rustup target add aarch64-apple-darwin x86_64-apple-darwin
npm run tauri -- build --target universal-apple-darwin --bundles dmg -- --locked

# 在 Windows 上构建 x64 安装程序
npm run tauri -- build --target x86_64-pc-windows-msvc --bundles nsis -- --locked
```

Android 构建需要 JDK 17、Android SDK、NDK 27.2.12479018 和对应的 Rust 目标。用实际安装路径设置 `ANDROID_HOME` 与 `NDK_HOME`。

```bash
rustup target add aarch64-linux-android
npm run tauri -- android dev
npm run tauri -- android build --apk --target aarch64 -- --locked
```

- 桌面安装包位于 `src-tauri/target/<目标>/release/bundle/`，APK 位于 `src-tauri/gen/android/app/build/outputs/apk/universal/`。Android 应用最低支持 Android 7.0。
- Android 生成工程包含本项目的原生界面和签名配置。重新运行 `tauri android init` 前请先备份定制文件。本机没有正式密钥时使用调试签名；换用其他签名后重新安装，可能丢失原有本地记录。
- 桌面发行：标签版本须与 `src-tauri/tauri.conf.json` 一致。推送 `v` 加版本号的标签（例如 `v0.1.0`）后，GitHub Actions 自动构建 macOS 和 Windows 安装包并创建发行草稿，检查后可在 Releases 页面发布。Android 构建可从 Actions 手动运行；正式签名需要下列 Android Secrets。[安装包工作流](.github/workflows/build.yml) · [Pages 工作流](.github/workflows/pages.yml)
- 项目许可、第三方依赖或许可说明更新后，运行 `node scripts/make_licenses.mjs` 重新生成许可页。

Android 正式签名构建使用 `ANDROID_KEYSTORE_BASE64`、`ANDROID_KEYSTORE_PASSWORD`、`ANDROID_KEY_ALIAS` 和 `ANDROID_KEY_PASSWORD` 四项仓库 Secrets。本机正式签名通过 `src-tauri/gen/android/app/keystore.properties` 的 `storeFile`、`storePassword`、`keyAlias`、`keyPassword` 配置。

发版前请在 Android 实机答题，从反馈打开原文后按系统返回键，确认回到导读；在搜索框和简答框调出软键盘，确认输入区可见。桌面端安装后先断网打开，阅读一回并切换简繁，重启检查续读版本和位置；恢复联网后检查逐回来源链接。

### 更新本地正文

```bash
python3 -m venv .venv
.venv/bin/pip install opencc-python-reimplemented

# 按本地繁体归档重建简体、清单和索引
.venv/bin/python scripts/simplify_chapters.py --force

# 从维基文库补抓缺失回目
.venv/bin/python scripts/fetch_wikisource.py
```

`fetch_wikisource.py 59 60 --force` 可重新抓取指定回目。默认保留本地难簿，`--force-nanbu` 会用第99回重新生成 `text/nanbu.txt`。更新后运行数据校验，并核对来源和整理说明。如果简繁正文发生变化，按校验器输出更新 `sw.js` 的 `CHAPTER_VERSION`。修改页面或预缓存资源时更新 `SHELL_VERSION`。

## 许可

本项目原创内容的授权以 [LICENSE](LICENSE) 的条款为准。官方网页和官方安装包允许用于个人学习与课堂教学。公有领域原著、受许可保护的电子整理内容、思源宋体及软件组件各自适用相应条款。[第三方声明](THIRD_PARTY_NOTICES.md) · [随包许可页](licenses.html)
