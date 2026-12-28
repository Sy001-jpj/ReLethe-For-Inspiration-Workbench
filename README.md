# ReLethe（洄川） For Inspiration Workbench

[![Release](https://img.shields.io/github/v/release/Sy001-jpj/ReLethe-For-Inspiration-Workbench?color=2C67C5&label=release)](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/releases)
[![License](https://img.shields.io/github/license/Sy001-jpj/ReLethe-For-Inspiration-Workbench?color=2C67C5)](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/blob/main/LICENSE)
[![Publish ReLethe](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/actions/workflows/release.yml/badge.svg)](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/actions/workflows/release.yml)
[![Platform](https://img.shields.io/badge/platform-Windows%20x64-2C67C5)](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/releases)
[![WebView2](https://img.shields.io/badge/runtime-WebView2-2C67C5)](https://developer.microsoft.com/microsoft-edge/webview2/)
[![Tests](https://img.shields.io/badge/tests-Node%2022%2B-2C67C5)](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/tree/main/tests)

**管理零散的灵感，使其变成做得出来的作品。**

ReLethe 是一款面向独立创作者的本地灵感工作台。开发游戏、剪辑视频、撰写论文、设计UI界面时，可以把想法、笔记、素材和参考文献放进同一个工作台，再从卡片里的「下一步」开始行动。

## 为什么叫 ReLethe

Lethe 是希腊神话里的遗忘之川，渡过它的灵魂会忘掉一切。Re 取「再、回、重新取回」。合起来是「从遗忘里把东西取回来」。中文名「洄川」，洄是逆流而上，川是河流——灵感逆流而归。

记录下来从来不难，难的是那些碎片最后能不能变成作品。ReLethe 把灵感、素材、参考文献和下一步动作放进同一个工作台，让你随时看得见手上这堆东西该往哪儿走。

[下载 Windows x64 桌面版](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/releases/download/v1.0.2/ReLethe-v1.0.2-Windows-x64.zip) · [查看 v1.0.2 发布说明](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/releases/tag/v1.0.2) · [反馈问题](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/issues)

<p align="center">
  <img src="documents/snapshots/Light.png" width="49%" alt="ReLethe 工作台 · 浅色主题">
  <img src="documents/snapshots/Dark.png" width="49%" alt="ReLethe 工作台 · 深色主题">
</p>

## v1.0.2 更新

| 功能 | 使用方法 |
| --- | --- |
| 桌面更新 | 在「个人空间 → 检测新版本」查看 GitHub 正式版。选择「下载并校验」，验证通过后点「安装并重启」。 |
| 统一收藏 | 在「UI Blocks」下方打开「收藏」，集中查看星标想法、分享库、Prompt、Skill、Design、网址和视频链接。 |
| 悬浮速记 | 在设置中开启悬浮球，最小化后左击青色纸船球，点「记录灵感瞬间」打开速记框。 |
| 工作台恢复 | 在设置中导入整库 JSON，确认覆盖前可以核对内容数量。也可从「备份历史」中恢复。 |
| 自动备份 | 每个有修改的日期保留最新一份，最多 7 份，另存最近 3 份恢复前副本。 |
| 本地数据目录 | 桌面版优先使用 `D:\ReLetheData`，可以查看当前目录、打开文件夹或更改保存位置。 |
| 窗口与显示 | 桌面版支持按显示器缩放调整显示、固定启动窗口大小和匹配 Codex 窗口尺寸。界面字号可选紧凑、标准或大号。 |

## 快速开始

### Windows 桌面版

1. 在 [Releases](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/releases) 下载 `ReLethe-v1.0.2-Windows-x64.zip`，完整解压到有写入权限的独立目录，再双击 `ReLethe.exe`。
2. 首次打开默认显示英文。进入 **Personal space → Settings → Interface language**，选择「中文」。已有语言偏好会保留。
3. 可以在设置里按照个人喜好打开创建桌面快捷方式、添加桌面悬浮球、添加后台提醒、打开自动备份等。
4. 个人数据默认保存在D盘：D:\ReLetheData下，可根据需要手动修改。

### 从源码运行网页版

本仓库提供 Web 客户端、前端测试、UI Blocks 预览工具、文档和 GitHub Pages 工作流。Windows 原生程序与安装器单独通过 Releases 分发，源码包不包含桌面工程。

在包含 `dist/` 的目录运行以下命令，无需先执行 npm 构建。

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

### 记录第一条灵感

1. 在侧栏新建工作台，给当前作品起一个名字。还没确定归属的内容可以放进灵感池。
2. 从首页导入笔记碎片、保存链接，或直接新建想法。首页最多推荐三个工作台。
3. 在卡片里补充正文、标签和下一步。通过「思路笔记」展开细节，再用「索引关联」连接相关想法和素材。

## 桌面版更新

**个人空间 → 检测新版本** 会查询 [GitHub 最新正式版](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/releases/latest)。检测只读取公开发布信息，不需要个人访问令牌，也不会上传工作台、对话或备份。

1. **检测**　比较三段式版本号，跳过草稿和预发布版。仅提供比当前版本更新的 Windows x64 包。
2. **下载**　点「下载并校验」查看进度。安装开始前可取消。
3. **校验**　核对下载大小、GitHub 提供的 SHA-256、压缩包结构、程序平台、版本号以及文件清单。验证失败会停止安装。
4. **安装**　先保存未提交的编辑并等待对话结束，点「安装并重启」。安装器会先备份原程序，等待工作台退出，再替换清单内的文件。
5. **重启**　新版会从原目录重新打开。程序文件替换失败或新版在确认启动前退出时，安装器会尝试回退并重开旧版。

如果程序目录只读、文件被修改或更新包缺失，请保留旧文件夹，从 Releases 下载完整桌面包并解压到新目录。若提示 GitHub 限流，请稍后重试。更新包完整性校验不能代替发布者的数字签名。

## 自动备份与整库恢复

进入 **个人空间 → 设置 → 数据存储与备份**。

| 操作 | 用途 |
| --- | --- |
| 自动备份 | 默认开启。保存修改并短暂停顿后自动写入，同一天只更新当天的记录。 |
| 导出数据备份 | 将完整工作台保存为 JSON，适合换电脑、迁移到另一端或制作异盘副本。 |
| 导入备份恢复 | 选择洄川整库 JSON，核对当前与备份内容数量，点「确认恢复」。 |
| 备份历史 | 查看时间、类型和大小，导出历史文件或直接恢复。选错备份时，可以恢复最近的「恢复前副本」。 |
| 导出想法 Markdown | 用于阅读或整理文字与正文图片。恢复完整工作台请使用 JSON。 |

恢复会**替换全部工作台**。即使已关闭自动备份，恢复前也会先保存一份当前工作台。若当前副本无法保存、备份损坏或附件写入失败，应用会停止切换。导入后需要重新授权外部文件夹，AI 对话会切回本地模式。

整库 JSON 包含工作台、想法、笔记、正文图片、附件副本、制作记录、索引、收藏、UI Blocks 源码、日历、对话和评估记录。只记录了路径的外部文件需要单独备份。分享库 JSON、组件库 JSON 和单篇 Markdown 各有用途，请勿作为整库备份导入。

> [!WARNING]
> 备份是明文 JSON，可能包含个人内容。请定期导出到另一块磁盘，勿把备份、数据目录或个人附件提交到公开仓库。只恢复自己信任的文件。

## 收藏

打开侧栏 **UI Blocks** 下方的 **收藏**，可以统一检索星标想法、分享库和手动保存的资料。

| 分类 | 可以保存的内容 |
| --- | --- |
| Prompt | 提示词正文，保留换行与缩进 |
| Skill | 技能说明、操作步骤、来源链接 |
| Design | 设计参考、样式说明、作品链接 |
| 网址收藏 | 常用网站与工具链接 |
| 视频链接 | 视频地址和观看笔记 |

点「新增收藏」填写标题、正文或链接，可添加彩色索引标签和注释。卡片支持直接复制正文或链接。在「全部」里搜索标题、内容、网址、标签、注释或分享人，再按类别和标签缩小范围。

点「收藏分享库」可以粘贴链接或导入分享库 JSON。导入的分享内容可只读查看。星标想法仍指向原卡片，修改会同步到原仓库，取消星标会保留原卡片。

## 核心功能

- **灵感池与仓库卡片**　每个工作台可以围绕一件作品组织想法与参考资料。卡片布局随主面板宽度调整，最多每行四张。首页小日历可以折叠，为灵感回顾留出更多空间。

- **日历与归档库**　日历支持日、周、月视图，可以管理待办、日程和笔记。归档库可保存文件副本或只记录本地路径。

- **快捷导航**　灵感池、日历、归档库等入口从原来的「更多」移到最左侧深色栏。点击侧栏 ReLethe 旁的箭头可以收起右侧导航。

- **思路笔记**　进入仓库，点「想法」右侧的「思路笔记」。在「新建笔记」里新建文件夹或页面，「选择笔记」可以切换、重命名或删除，删除文件夹会保留页面并移到「未分类」。在卡片正文旁点「写笔记」，可以把尚未保存的图文带到主面板。点「保存笔记」或按 `Ctrl + S` 或 `⌘ + S`，标题与正文会同步回原想法，解除关联仍保留原卡片。直接创建的独立页面不计入想法，可在「清理空间」的回收站还原。

- **代码块与图片**　在 Insert image 右侧点 Insert code 插入代码，选中一段正文再点击可把选区转成代码，支持选择语言、修改、复制、移除和撤销移除。保存时保留缩进与换行，代码以 Markdown 围栏形式存进正文，不会在笔记中运行。正文里按 Ctrl+V 可直接粘贴截图。

- **素材库与参考文献**　素材库支持新建、编辑、删除知识库以及批量移动素材。工作台 → 参考文献 → 从本地导入，可以选择多个文件或文件夹，再选知识库。卡片 → 索引关联里两组候选项各显示至多三行，可分别滚动。

- **UI Blocks 组件库**　在 Materials 下方打开组件库，用 Import block 导入本地源码，或直接粘贴代码。以 Bencho 组件为例，一起选择组件的 `.tsx`、对应的 `.css` 和需要的 `tokens.css`，链接字段只记录来源。选择入口文件后可点 Preview 试用可信组件，或点 Save block 保存到当前工作台，示例组件与个人收藏分开存放。预览支持 React（TSX、JSX）和 HTML，内置 React、React DOM、Framer Motion 和 Lucide React，可引用同一组件内的本地源码和样式。预览在独立沙箱中进行，不自动安装第三方依赖，需要额外依赖、构建插件、远程资源或后端的组件可能无法完整显示，但仍可保存和下载源码。

- **组件迁移与备份**　点 Download source 下载单个源码文件或多文件 ZIP，点 Export 导出一个组件，或用 Export library 导出整个组件库。把 `.uiblocks.json` 重新导入即可恢复组件、文件名、入口和来源，同名副本自动编号。导入时每个组件最多 64 个文件、合计 2 MB 的 UTF-8 文本，组件库 JSON 最大 24 MB。

- **对话与模型**　对话、大纲和教程每次使用一个模型，开关控制 AI 对话的候选列表。日常使用不需要填写模型密钥，默认使用本地规则，配置远程模型后才会在调用时发送相关上下文。

- **对话完成提醒**　在「个人空间 → 设置 → 对话完成提醒」预览和开关提醒。桌面版在当前显示器工作区左下角显示提醒，点「查看详情」可恢复工作台并定位到对应回复。浏览器系统通知的位置由操作系统决定。

- **中英双语界面**　首次打开默认英文，前往 Personal space → Settings → Interface language 选择「中文」即可切换，已有偏好会保留。设置页和浏览器页签同步显示英文名 ReLethe For Inspiration Workbench 或中文名「洄川 · 灵感工作台」，侧栏标志始终为 ReLethe。内置示例和新生成的关键词标签跟随界面语言，切换语言会保留导入的文件名、自定义标签和手动修改的内容。

- **单篇笔记下载**　在「思路笔记」点击卡片底部的下载图标，或在编辑页点 Download Markdown。独立页面和关联想法都支持下载，编辑页会导出当前内容，包括还没保存的文字、代码块和粘贴的图片，图片嵌在同一个 UTF-8 `.md` 文件中。下载不会修改笔记或同步想法，仍需点「保存笔记」保留编辑。

- **自定义下载目录**　在支持文件选择的浏览器中默认每次询问保存位置。想用固定目录，可在编辑页底部的 Note downloads 点 Choose folder 并授权。该设置按仓库保存，与图片目录分开，重名副本自动加编号，可「更换文件夹」或「恢复默认」。浏览器不支持目录访问时，可在浏览器的下载设置里开启每次询问保存位置。

  

## 社区与反馈

欢迎在 [Issues](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/issues) 提交建议或问题。请附上版本号、使用平台、复现步骤、出现频率和报错信息。截图前请遮盖个人资料、私密内容和密钥。

## 致谢

感谢每一位使用、反馈和提交改动的同学。

## License

MIT. See [LICENSE](LICENSE), [Web notices](dist/licenses.txt) and [UI Blocks notices](dist/ui-licenses.txt). The Windows package includes the WebView2 notices.
