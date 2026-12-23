# ReLethe(洄川) For Inspiration Workbench

[![Release](https://img.shields.io/github/v/release/Sy001-jpj/ReLethe-For-Inspiration-Workbench?color=2C67C5&label=release)](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/releases)
[![License](https://img.shields.io/github/license/Sy001-jpj/ReLethe-For-Inspiration-Workbench?color=2C67C5)](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/blob/main/LICENSE)
[![Publish ReLethe](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/actions/workflows/release.yml/badge.svg)](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/actions/workflows/release.yml)
[![Platform](https://img.shields.io/badge/platform-Windows%20x64-2C67C5)](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/releases)
[![WebView2](https://img.shields.io/badge/runtime-WebView2-2C67C5)](https://developer.microsoft.com/microsoft-edge/webview2/)
[![Tests](https://img.shields.io/badge/tests-Node%2022%2B-2C67C5)](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/tree/main/tests)
[![Build](https://img.shields.io/badge/build-Python%203.9%2B-2C67C5)](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/tree/main/desktop)

管理零散的灵感，使其变成做得出来的作品。

ReLethe is an open-source inspiration workbench for independent creators. Whether you are building a game, editing a video or writing a paper, it brings scattered ideas and references into one project and helps you choose what to do next. This repository contains the web client, the Windows x64 host, the build tools and the tests. See the [desktop guide](desktop/README.md) for setup and usage.

<p align="center">
  <img src="documents/snapshots/Light.png" width="49%" alt="ReLethe 工作台 · 浅色主题">
  <img src="documents/snapshots/Dark.png" width="49%" alt="ReLethe 工作台 · 深色主题">
</p>

## 为什么叫 ReLethe

Lethe 是希腊神话里的遗忘之川，渡过它的灵魂会忘掉一切；Re 取「再、回、重新取回」。合起来是「从遗忘里把东西取回来」。中文名「洄川」，洄是逆流而上，川是河流——灵感逆流而归。

记录下来从来不难，难的是那些碎片最后能不能变成作品。ReLethe 把灵感、素材、参考文献和下一步动作放进同一个工作台，让你随时看得见手上这堆东西该往哪儿走。

## 创建桌面快捷方式

桌面版不会在首次启动时自动创建快捷方式，需要时手动生成一次即可，之后从桌面双击就能打开工作台，不必每次进安装目录找 `ReLethe.exe`。

1. 打开工作台，进入 **个人空间 → 设置**，找到「对话完成提醒」。
2. 在「预览提醒」下方点 **创建桌面快捷方式 / Create desktop shortcut**。
3. 桌面会出现 `ReLethe.lnk`，双击直接打开工作台。

快捷方式指向当前运行的 `ReLethe.exe`，工作目录设为程序所在目录，图标取自程序自身。桌面已有同名 `ReLethe.lnk` 时保持原样，只提示已存在，不覆盖、不写回；程序启动时也不会自动创建，删掉后不会自己回来。这个入口只在桌面版出现，网页版没有。

## 核心功能

- **灵感池与仓库卡片**：一个仓库就是一件正在做的作品，游戏、视频、论文都可以，零散想法和参考材料归到对应仓库下。主面板内容区达到 788 像素时每行放四张卡片，侧栏变宽或窗口变小时自动减列；并排布局时首页小日历最宽 312 像素，收起后灵感回顾会填满整行。首页最多展示三个推荐仓库。
- **日历与归档库**：按天回看记录过的灵感，已完成的内容收进归档库。日间主面板用浅青灰色渐变，普通卡片为白底。
- **快捷导航**：灵感池、日历、归档库等入口从原来的「更多」移到最左侧深色栏；点击侧栏 ReLethe 旁的箭头可以收起右侧导航。
- **思路笔记**：进入仓库，点「想法」右侧的「思路笔记」。在「新建笔记」里新建文件夹或页面，「选择笔记」可以切换、重命名或删除，删除文件夹会保留页面并移到「未分类」。在卡片正文旁点「写笔记」，可以把尚未保存的图文带到主面板；点「保存笔记」或按 Ctrl+S、⌘S，标题与正文会同步回原想法，解除关联仍保留原卡片。直接创建的独立页面不计入想法，可在「清理空间」的回收站还原。
- **代码块与图片**：在 Insert image 右侧点 Insert code 插入代码，选中一段正文再点击可把选区转成代码，支持选择语言、修改、复制、移除和撤销移除。保存时保留缩进与换行，代码以 Markdown 围栏形式存进正文，不会在笔记中运行。正文里按 Ctrl+V 可直接粘贴截图。
- **素材库与参考文献**：素材库支持新建、编辑、删除知识库以及批量移动素材。工作台 → 参考文献 → 从本地导入，可以选择多个文件或文件夹，再选知识库。卡片 → 索引关联里两组候选项各显示至多三行，可分别滚动。
- **UI Blocks 组件库**：在 Materials 下方打开组件库，用 Import block 导入本地源码，或直接粘贴代码。以 Bencho 组件为例，一起选择组件的 `.tsx`、对应的 `.css` 和需要的 `tokens.css`，链接字段只记录来源。选择入口文件后可点 Preview 试用可信组件，或点 Save block 存到当前浏览器，示例组件与个人收藏分开存放。预览支持 React（TSX、JSX）和 HTML，内置 React、React DOM、Framer Motion 和 Lucide React，可引用同一组件内的本地源码和样式；预览在独立沙箱中进行，不自动安装第三方依赖，需要额外依赖、构建插件、远程资源或后端的组件可能无法完整显示，但仍可保存和下载源码。
- **迁移与备份**：点 Download source 下载单个源码文件或多文件 ZIP，点 Export 导出一个组件，或用 Export library 导出整个组件库。把 `.uiblocks.json` 重新导入即可恢复组件、文件名、入口和来源，同名副本自动编号。导入时每个组件最多 64 个文件、合计 2 MB 的 UTF-8 文本，组件库 JSON 最大 24 MB。
- **对话与模型**：对话、大纲和教程每次使用一个模型，开关控制 AI 对话的候选列表。日常使用不需要填写模型密钥，默认使用本地规则，配置远程模型后才会在调用时发送相关上下文。
- **对话完成提醒（桌面端）**：在「个人空间 → 设置 → 对话完成提醒」预览和开关提醒。桌面窗口初次居中，大小上限为 1280 × 820 逻辑像素，会随屏幕缩放并记录窗口位置。对话成功后，桌面版在当前显示器工作区左下角弹出独立窗口，点「查看详情」会恢复工作台并聚焦到对应回复；网页内提醒同样位于左下角，浏览器的系统通知位置由操作系统决定。
- **中英双语界面**：首次打开默认英文，前往 Personal space → Settings → Interface language 选择「中文」即可切换，已有偏好会保留。设置页和浏览器页签同步显示英文名 ReLethe For Inspiration Workbench 或中文名「洄川 · 灵感工作台」，侧栏标志始终为 ReLethe。内置示例和新生成的关键词标签跟随界面语言，切换语言会保留导入的文件名、自定义标签和手动修改的内容。
- **单篇笔记下载**：在「思路笔记」点击卡片底部的下载图标，或在编辑页点 Download Markdown。独立页面和关联想法都支持下载，编辑页会导出当前内容，包括还没保存的文字、代码块和粘贴的图片，图片嵌在同一个 UTF-8 `.md` 文件中。下载不会修改笔记或同步想法，仍需点「保存笔记」保留编辑。
- **自定义下载目录**：在支持文件选择的浏览器中默认每次询问保存位置。想用固定目录，可在编辑页底部的 Note downloads 点 Choose folder 并授权；该设置按仓库保存，与图片目录分开，重名副本自动加编号，可「更换文件夹」或「恢复默认」。浏览器不支持目录访问时，可在浏览器的下载设置里开启每次询问保存位置。
- **本地优先的数据**：数据保存在浏览器本地，个人空间 → 设置 → 导出数据备份，在清理浏览器、更换浏览器或站点地址前先导出。备份和 Markdown 导出的内容都包含正文图片。独立版本使用本地个人资料；检测新版本只需读取本站清单和已配置的公开发布信息，访客只能读取公开发布信息。

## 快速开始

### 方式一：下载 Windows 桌面版

到 [Releases](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/releases/latest) 下载 `ReLethe-v1.0.9-Windows-x64.zip`，解压后运行 `ReLethe.exe`。

运行端需要 .NET Framework 4.8 和 Microsoft Edge WebView2 Runtime。桌面版从本地加载同一份 `dist/`，并使用独立的 WebView2 数据目录。

### 方式二：从源码运行网页版

`dist/` 是可以独立运行的完整前端源码和静态资源，启动工作台无需 npm 构建：

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

然后访问 http://127.0.0.1:8000/ 。日常使用不需要填写模型密钥。

### Step 1：确认数据存放位置

工作台的数据保存在浏览器本地。图片可以按仓库单独指定文件夹：仓库 → … → 编辑 → 图片存放位置。

### Step 2：选择界面语言

Personal space → Settings → Interface language，选择「中文」或保持英文，设置页与页签名称会同步切换。

### Step 3：配置模型（可选）

不配置也能用，默认走本地规则。想要更强的整理与大纲能力，再到模型设置里添加服务商和模型；候选列表由开关控制，对话、大纲和教程每次只用一个模型。

### Step 4：记录第一条灵感

在仓库卡片里写想法。蓝色文件夹入口用于导入笔记碎片，粉色链环用于收藏，首页最多展示三个推荐仓库。

### Step 5：把灵感推进成作品

在「思路笔记」里展开细节，把参考文献和素材挂到对应知识库，再用卡片 → 索引关联串起相关想法，让下一步动作始终可见。

### Step 6：备份与更新

个人空间 → 导出数据备份，先把当前数据留一份。需要新版本时，在侧栏底部点 Personal space → Check for updates（检测新版本）。

## 从源码与开发

- `dist/` 是可独立运行的完整前端源码和静态资源，启动工作台无需 npm 构建。`scripts/ui-runtime/` 包含 UI Blocks 沙箱预览的原始代码、依赖清单和构建脚本。
- `desktop/` 包含 Windows x64 桌面客户端、弹窗绘制、窗口布局和打包工具。桌面版从本地加载相同的 `dist/`，使用独立的 WebView2 数据目录。
- `tests/` 是前端测试。使用 Node.js 22 或更新版本，在仓库根目录运行 `node --test tests/*.cjs`。
- 只有修改组件预览运行环境时才需要进入 `scripts/ui-runtime/`，依次运行 `npm ci` 和 `npm run build`，再提交生成的文件。已包含可直接部署的 `dist/` 和依赖许可 `dist/ui-licenses.txt`。

## 构建 Windows 桌面应用

准备 Python 3.9 或更高版本和 .NET 8 运行时，确保 `dotnet` 位于 PATH。在根目录执行：

```sh
python desktop/build.py
```

脚本校验固定版本 NuGet 包的 SHA-256，运行显示器布局和消息路由测试，再生成 `artifacts/ReLethe-v1.0.9-Windows-x64.zip` 及对应校验文件。可用 `DOTNET_EXE` 指定 dotnet 可执行文件，用 `RELETHE_NUGET` 指定依赖缓存目录。Windows 运行端需要 .NET Framework 4.8 和 Edge WebView2 Runtime。构建结果未签名。

桌面端提醒的验收可以分别测试普通窗口、最小化和多屏状态：发送一条消息，收到回复后点「查看详情」，确认对应回复高亮；关闭通知后应不再弹窗；修改窗口大小并重启，再通过设置恢复默认大小。

## 网页版发布

1. 使用本仓库或自己的公开副本。仓库根目录应直接包含 `dist/`、`scripts/`、`tests/` 和 `.github/workflows/release.yml`，注意保留点号开头的目录。
2. 打开 Settings → Pages，在 Build and deployment → Source 选择 GitHub Actions，确认仓库允许使用 Actions。
3. 打开 Releases → Draft a new release，为包含工作流的提交新建标签 `v1.0.9` 并发布为正式版，不要勾选预发布。单独推送一个标签不会触发这份工作流。
4. 在 Actions → Publish ReLethe 查看测试和部署结果。成功后打开部署页面提供的站点地址，点侧栏底部的 Personal space → Check for updates，首次应显示当前版本和「当前已是最新版本」。工作流会从发布标签写入版本号，并自动使用当前仓库的 `owner/repo`，无需在源文件中手填 GitHub 地址或存放访问令牌。

## 更新与验收

1. 保持旧版页面打开，在另一个窗口把改动提交到仓库，为新提交发布更高的正式版，例如 `v1.0.10`。每次发布都用新的、递增的三段式版本号。
2. 在旧标签页点 Personal space → Check for updates。检测到新版时会显示目标版本、「查看发布说明」和「自动更新」，也可以选「暂不更新」。
3. 保存未完成的操作，再点 Automatic update。同一站点的新版本清单和网页都就绪后，工作台会重新加载，在确认版本号后提示更新成功。重新打开检查窗口，应显示新版号码和「当前已是最新版本」，并用原来的浏览器和站点地址确认已保存的数据仍然可见。

如果 GitHub 已发布版本而 Pages 还在部署，工作台会等待并提示稍后重试。工作流失败时先看 Actions 的构建和部署日志；网络失败、限流、错误标签或缺少正式版本会显示检测异常。公开接口不可用时，如果本站已经能验证更高版本，也可以直接更新。已打开的页面只在用户点「自动更新」后重新加载，全新打开的网页会使用网站当前提供的版本。

## 社区与反馈

遇到问题或者有新的想法，欢迎在 [Issues](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/issues) 提出。

> [!TIP]
> 反馈问题时，请一并提供：
> - 当前版本号
> - 复现步骤
> - 是否稳定复现
> - 相关截图或报错信息

## 致谢

感谢每一位使用、反馈和提交改动的同学。


## License

MIT. See [LICENSE](LICENSE), [web notices](dist/licenses.txt) and [UI Blocks notices](dist/ui-licenses.txt). The desktop package includes the WebView2 notices.
