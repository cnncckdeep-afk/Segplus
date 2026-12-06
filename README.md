# Segplus

一个基于 uni-app 的轻量代码阅读器：导入源码后自动按函数/类分割，并提供多语言语法高亮。

## 功能

- **导入**：H5 端支持拖入文件或整个文件夹、文件/文件夹选择；其他端支持文件选择与粘贴源码。
- **IDE 式资源管理器**：左侧目录树逐级展开，按扩展名显示文件图标，选中文件显示路径面包屑。
- **自动分割**：C 系语言按顶层函数、结构体、全局声明、函数原型切段；Python 按顶层 `def` / `class` 切段；标题与说明自动取自注释和文档字符串。
- **多语言高亮**：C/C++、Java、C#、JavaScript/TypeScript、Go、Rust、PHP、Python、Ruby、Shell、SQL、Lua、Swift、Kotlin、Scala、Dart、Objective-C、Perl、R、PowerShell、Julia、Haskell、汇编、Groovy，以及 HTML/XML、CSS/SCSS/LESS、JSON、Markdown、YAML、TOML、INI。
- **阅读体验**：段落默认收起、点击展开；代码字号 `A−` / `A+` 调节；一键复制代码；行号与原文件对应。
- **纯本地处理**：不上传代码，导入内容不持久化、不写缓存。

## 运行

使用 HBuilderX 打开本目录，运行到浏览器（H5）或 App / 小程序。

> 拖拽与文件夹选择依赖浏览器能力，仅在 H5 端启用；App / 小程序端使用文件选择或粘贴导入。

## 目录

```
pages/index/index.vue   主页面（资源管理器 + 分段阅读）
common/languages.js     扩展名 -> 语言识别
common/highlight.js     多语言语法高亮
common/auto-split.js    自动分割（C 系 / Python）
```

## License

MIT
