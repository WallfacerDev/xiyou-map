# 第三方声明

项目原创代码、导读、题库及其他原创内容的使用见 [LICENSE](LICENSE)。下列来源和组件适用各自的条款。[许可与来源](licenses.html)列出随网页和安装包提供的许可声明。

## 原文与素材

| 内容 | 来源与使用方式 | 许可 |
| --- | --- | --- |
| 《西游记》原著 | 取自维基文库的电子整理本，阅读器每一回均链接到对应来源页面 | 原著属公有领域 |
| 电子整理、简体转换与难簿 | 本项目抽取离线纯文本，用 OpenCC 转换简体并整理字形和排版。难簿摘自第99回，并按正文补足第81难 | 维基文库受保护的整理内容及本项目对这些内容的修改按 CC BY-SA 4.0 共享 |
| 图标中的「西」字 | 使用 Adobe 思源宋体制作 SVG 轮廓和栅格图标，脚本见 `scripts/make_icons.py` | 字体使用 SIL Open Font License 1.1，成品随项目分发 |

[维基文库《西游记》](https://zh.wikisource.org/wiki/西遊記) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.zh-hans) · [思源宋体](https://github.com/adobe-fonts/source-han-serif) · [SIL OFL 1.1](scripts/licenses/OFL-SourceHanSerif.txt)

网页使用设备的系统字体。

## 软件组件

| 平台或用途 | 组件及说明 |
| --- | --- |
| macOS、Windows 与 Android 安装包 | Tauri、用于打开来源网页的 Tauri Opener 及其 Rust 依赖。组件版本、许可与上游源码链接见随包许可页 |
| Android 安装包 | 包含 AndroidX、Material Components、Kotlin 与 Jackson 等组件。相应 Apache-2.0 声明见随包许可页 |
| Windows 安装包 | Microsoft WebView2 SDK 加载器适用其随附条款 |
| Android 构建工具 | 仓库中的 Gradle Wrapper 按 Apache-2.0 提供，用于构建 |

采用 MPL-2.0 的组件使用上游源码，随包许可页列出版本和源码地址。[完整组件清单和许可全文](licenses.html#software)

## 维护许可页

更新根目录的 `LICENSE`、第三方依赖或许可说明后，运行 `node scripts/make_licenses.mjs` 重新生成 `licenses.html`。生成脚本使用 `src-tauri/Cargo.lock` 对应的依赖解析结果，网页与安装包分发同一份许可页。
