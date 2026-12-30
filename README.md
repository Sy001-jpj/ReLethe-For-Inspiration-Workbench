<h1 align="center"><img src="./dist/relethe-boat.webp" width="6.5%" alt=""> ReLethe（洄川）</h1>

<p align="center">
  <a href="https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/releases"><img src="https://img.shields.io/github/v/release/Sy001-jpj/ReLethe-For-Inspiration-Workbench?color=2C67C5&amp;label=release" alt="Release"></a>
  <a href="https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/blob/main/LICENSE"><img src="https://img.shields.io/github/license/Sy001-jpj/ReLethe-For-Inspiration-Workbench?color=2C67C5" alt="License"></a>
  <a href="https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/actions/workflows/release.yml"><img src="https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/actions/workflows/release.yml/badge.svg" alt="Publish ReLethe"></a>
  <a href="https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/releases"><img src="https://img.shields.io/badge/platform-Windows%20x64-2C67C5" alt="Platform"></a>
  <a href="https://developer.microsoft.com/microsoft-edge/webview2/"><img src="https://img.shields.io/badge/runtime-WebView2-2C67C5" alt="WebView2"></a>
  <a href="https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/tree/main/tests"><img src="https://img.shields.io/badge/tests-Node%2022%2B-2C67C5" alt="Tests"></a>
</p>

<p align="center">
  <a href="./README.en.md">English</a> &nbsp;|&nbsp; <strong><a href="./README.md">简体中文</a></strong>
  &emsp; <a href="https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/releases/download/v1.0.5/ReLethe-v1.0.5-Windows-x64.zip" title="下载 Windows x64 桌面版">下载桌面版</a>
  &emsp; <a href="https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/releases/tag/v1.0.5" title="查看 v1.0.5 发布说明">v1.0.5&nbsp;发布说明</a>
  &emsp; <a href="https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/issues" title="反馈问题">反馈问题</a>
</p>

<p align="center"><strong>管理零散的灵感，使其变成做得出来的作品。</strong></p>

## 什么是 ReLethe？

平时总有一堆要做的事，也有一堆想法。事情和想法越积越多，乱七八糟地挤在一起，反而不知道该从哪里开始。

ReLethe 是一款面向ADHD独立创作者的本地优先灵感工作台。当你在开发游戏、剪辑视频、撰写论文、vibe coding、创作数字交互产品设计或是给正在看的书籍、电影、音乐剧写评论时，都可以把一瞬间想法、笔记、素材和参考文献放进同一个工作台，加上标签，建立索引关联，再从卡片里的「下一步」开始行动。当你在配色选择、提示词设计等方面拿不定主意时，也可以回头看看写下的东西和整理的素材。

下次打开工作台，顺着标签和索引，就能很快想起当时的思路。翻看旧想法和素材时，你还可能发现之前没留意的联系，从中得到新的灵感。

![日间首页，回顾灵感、安排日程和继续创作](./documents/snapshots/v1.0.4/home.png)

## ReLethe（洄川）是什么意思？

Lethe 意为「遗忘之川」。我们在它前面加上 Re，表示对「遗忘」的否定，寓意是**让流入忘川的灵感逆流而归**。

洄川的视觉形象是一艘白色纸船，在青色的遗忘之川上漂泊，打捞灵感。

## 自动备份与整库恢复

### 操作方法

打开 **个人空间 → 设置 → 数据存储与备份**。

| 操作 | 使用方法 |
| --- | --- |
| 自动备份 | 默认开启。保存修改后自动备份，每天只留最新一份，最多保留 7 份。 |
| 导出数据备份 | 把全部工作台、收藏图片和配色显示设置一起导出为一个 JSON 文件。 |
| 导入备份恢复 | 选择整库 JSON 文件，核对恢复前后的内容数量，再点「确认恢复」。 |
| 备份历史 | 按时间选择备份，直接恢复或导出。选错备份时，可以找回最近的「恢复前副本」。 |

> [!WARNING]
> **恢复会覆盖当前的全部工作台。** 即使关闭了自动备份，恢复前也会自动保存一份副本，最近 3 份可在「备份历史」中找到。
>
> 备份是明文 JSON，可能包含个人内容。请只恢复可信文件，定期把备份另存到其他磁盘，勿将备份或数据目录上传到公开仓库。仅记录了路径的外部文件需要单独备份。

### 数据存储位置

| 位置 | 保存的内容 |
| --- | --- |
| `D:\ReLetheData\WebView2` | 桌面版工作台数据、设置和本地文件副本 |
| `D:\ReLetheData\Backups` | 自动备份与恢复前副本 |
| `%LOCALAPPDATA%\ReLethe` | 原数据目录和当前路径记录。首次启动时若 D 盘不可用，默认使用此处。 |
| 浏览器当前站点 | 网页版工作台数据与备份历史。清除站点数据前请先导出备份。 |

桌面版和网页版分别保存数据。需要迁移时，先从原来的一端导出整库 JSON，再到另一端导入。

## 核心功能

### 新版本通知与应用内更新 · v1.0.5

ReLethe 启动时会检查正式版，持续使用期间每 6 小时再检查一次。有新版时，首页铃铛会显示红点。点开通知可以查看更新，也可以选「稍后再说」。在 **个人空间 → 设置 → 软件更新** 里，可以手动「检测新版本」或关闭自动检测。

Windows 桌面版由你点击「下载并校验」后才下载。校验通过后，保存手头的内容，点击「安装并重启」。应用会重新打开，保留原来的工作台。网页版在你确认后从当前站点加载新版。

如果检测超时，点「在浏览器中查看发布页」就能直接查看正式版本。应用内下载失败时，可用浏览器下载对应版本的 Windows x64 ZIP，保留压缩包，在更新窗口点「选择已下载的 ZIP」。只有拿到发布包的校验信息，洄川才会提供这个选项。

如果旧版桌面程序无法连接 GitHub，请先导出备份，完全退出旧版，把新版桌面包完整解压到新文件夹，再打开其中的 `ReLethe.exe`。之后就能使用新版的检测和提醒功能。

### 收藏 · v1.0.4

把 Prompt、Skill、设计参考、网址和视频链接放在一起。星标想法和收藏的分享库也在这里。按标签找到卡片，直接复制正文或链接。

![v1.0.4 收藏库，Design 卡片在标题下显示配色圆点，正文下显示图片缩略图](./documents/snapshots/v1.0.4/favorites.png)

**显示配色**　打开 Design 卡片，点击来源链接右侧的「显示配色」。正文里的 HEX 和 RGB 色值会按顺序变成标题下方的圆点。同一种颜色只显示一次。点击详情里的圆点就能复制色号。

**添加图片**　编辑收藏时，点来源链接上方的 **＋** 选择图片，也可以直接粘贴或拖入。加号会一直留在缩略图末尾，方便继续添加。

<p align="center">
  <a href="./documents/snapshots/v1.0.4/show-palette.png"><img align="middle" width="62%" src="./documents/snapshots/v1.0.4/show-palette.png" alt="Design 详情，来源链接右侧的「显示配色」按钮"></a>
  <a href="./documents/snapshots/v1.0.4/add-images.png"><img align="middle" width="35%" src="./documents/snapshots/v1.0.4/add-images.png" alt="编辑收藏，来源链接上方并排显示两张缩略图和一个方形加号"></a>
</p>

左图是收藏库原始测试图，右图是开启配色后的卡片。每张 Design 卡片都能单独显示或隐藏配色。

<p align="center">
  <a href="./documents/snapshots/v1.0.4/favorites-test.webp"><img align="middle" width="51%" src="./documents/snapshots/v1.0.4/favorites-test.webp" alt="收藏库原始测试图，樱粉与冰青、海松与浅紫色"></a>
  <a href="./documents/snapshots/v1.0.4/design.png"><img align="middle" width="47%" src="./documents/snapshots/v1.0.4/design.png" alt="开启配色的 Design 卡片，重复的 HEX 和 RGB 值合并成同一个圆点"></a>
</p>

### 灵感池与悬浮速记

暂时没想好放在哪个项目的点子，先记进灵感池。在设置里开启悬浮球，最小化窗口后，左击小球就能打开「记录灵感瞬间」。

![灵感池里尚未分配工作台的想法](./documents/snapshots/v1.0.4/inbox.png)

<p align="center">
  <a href="./documents/snapshots/v1.0.4/ball.png"><img align="middle" width="44%" src="./documents/snapshots/v1.0.4/ball.png" alt="左击悬浮球后出现「记录灵感瞬间」"></a>
  <a href="./documents/snapshots/v1.0.4/capture.png"><img align="middle" width="49%" src="./documents/snapshots/v1.0.4/capture.png" alt="悬浮速记，写下想法后选择保存位置"></a>
</p>

### 工作台与思路笔记

为每件作品建一个工作台。用卡片整理想法、记录进度，在思路笔记里分文件夹保存分镜、提纲和草稿。

<p align="center">
  <a href="./documents/snapshots/v1.0.4/workbench.png"><img align="middle" width="49%" src="./documents/snapshots/v1.0.4/workbench.png" alt="短片创作工作台里的想法卡片和发布状态"></a>
  <a href="./documents/snapshots/v1.0.4/notes.png"><img align="middle" width="49%" src="./documents/snapshots/v1.0.4/notes.png" alt="思路笔记，分文件夹整理分镜、录音和剪辑手记"></a>
</p>

### 索引关联与 AI 对话

用标签查找想法，沿着关联找到取景路线、录音和参考文献。需要梳理思路时，可以在当前工作台与 AI 讨论大纲和下一步。

<p align="center">
  <a href="./documents/snapshots/v1.0.4/links.png"><img align="middle" width="48%" src="./documents/snapshots/v1.0.4/links.png" alt="索引关联，将灵感与取景路线、录音和镜头表相连"></a>
  <a href="./documents/snapshots/v1.0.4/chat.png"><img align="middle" width="50%" src="./documents/snapshots/v1.0.4/chat.png" alt="AI 对话示例，讨论如何用三个镜头剪出一分钟短片"></a>
</p>

### 日历与数据评估

在日历里安排取景、录音和剪辑。作品发布后，按选题对比浏览量和互动表现。

<p align="center">
  <a href="./documents/snapshots/v1.0.4/calendar.png"><img align="middle" width="53%" src="./documents/snapshots/v1.0.4/calendar.png" alt="日历周视图，排定取景、录音和剪辑时间"></a>
  <a href="./documents/snapshots/v1.0.4/analytics.png"><img align="middle" width="45%" src="./documents/snapshots/v1.0.4/analytics.png" alt="数据评估，按选题比较浏览量和互动表现"></a>
</p>

### 素材库与归档库

按主题整理图片、文件和参考文献。归档时可以保存文件副本，也可以只记录原文件的路径。

<p align="center">
  <a href="./documents/snapshots/v1.0.4/materials.png"><img align="middle" width="54%" src="./documents/snapshots/v1.0.4/materials.png" alt="素材库，按地点、声音、配色和分镜分类"></a>
  <a href="./documents/snapshots/v1.0.4/archive.png"><img align="middle" width="44%" src="./documents/snapshots/v1.0.4/archive.png" alt="归档库，留存录音、取景路线和镜头表"></a>
</p>

### UI Blocks

收藏界面组件，预览交互效果，需要时下载源码。

![UI Blocks 的组件预览和源码下载入口](./documents/snapshots/v1.0.4/ui-blocks.png)

### 书影音评论库

给影视、图书、音乐、播客、游戏和舞台剧等作品写评论。在正文里粘贴图片，用注释记下页码或时间点。

![书影音评论库的六个分类、标签和评论卡片](./documents/snapshots/v1.0.4/reviews.png)

## 下载安装

### 第一步　通过 GitHub 下载桌面版

前往 [GitHub Releases](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/releases/latest) 下载最新版 ReLethe 桌面版。选择文件名以 `Windows-x64.zip` 结尾的压缩包，完整解压后双击 `ReLethe.exe`。

桌面版默认将数据保存在 `D:\ReLetheData`。如需更改，在 **个人空间 → 设置 → 数据存储与备份 → 数据目录** 中点击「更改位置」，选择目标文件夹，完全退出并重新打开 ReLethe。

### 第二步　设置工作台

打开 **个人空间 → 设置**，可以创建桌面快捷方式、开启悬浮球、调整字体大小、打开对话完成提醒、配置大模型 API 或备份数据。

首次启动默认显示英文。进入 **Personal space → Settings → Interface language**，选择「中文」即可切换。

### 第三步　配置大模型 API（以 DeepSeek 为例）

如需使用 DeepSeek，在 **设置 → 模型设置** 中找到 **DeepSeek**，点击「配置」。

| 字段 | 填写内容 |
| --- | --- |
| 接口地址（Base URL） | [https://api.deepseek.com/](https://api.deepseek.com/) |
| 模型名称 | 例如 `deepseek-flash`，可用模型见 [DeepSeek 官方文档](https://api-docs.deepseek.com/zh-cn/) |
| API 密钥（API Key） | 前往 [DeepSeek 开放平台](https://platform.deepseek.com/api_keys) 创建密钥，复制到此处 |

填好后点击「保存并使用」。密钥仅在当前页面有效，刷新页面或重启应用后需要重新填写。

## 社区与反馈

欢迎在 [Issues](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/issues) 提交建议或问题。请附上版本号、使用平台、复现步骤、出现频率和报错信息。截图前请遮盖个人资料、私密内容和密钥。

## 致谢

感谢每一位使用、反馈和提交改动的同学。

## License

MIT. See [LICENSE](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/blob/main/LICENSE), [Web notices](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/blob/main/dist/licenses.txt) and [UI Blocks notices](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/blob/main/dist/ui-licenses.txt). The Windows package includes the WebView2 notices.
