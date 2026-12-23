# ReLethe(洄川) For Inspiration Workbench 

[![Release](https://img.shields.io/github/v/release/Sy001-jpj/ReLethe-For-Inspiration-Workbench?color=2C67C5&label=release)](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/releases)
[![License](https://img.shields.io/github/license/Sy001-jpj/ReLethe-For-Inspiration-Workbench?color=2C67C5)](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/blob/main/LICENSE)
[![Publish ReLethe](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/actions/workflows/release.yml/badge.svg)](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/actions/workflows/release.yml)
[![Platform](https://img.shields.io/badge/platform-Windows%20x64-2C67C5)](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/releases)
[![WebView2](https://img.shields.io/badge/runtime-WebView2-2C67C5)](https://developer.microsoft.com/microsoft-edge/webview2/)
[![Tests](https://img.shields.io/badge/tests-Node%2022%2B-2C67C5)](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/tree/main/tests)
[![Build](https://img.shields.io/badge/build-Python%203.9%2B-2C67C5)](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/tree/main/desktop)

管理零散的灵感，使其变成做得出来的作品。

ReLethe brings ideas, research, notes and next steps together in one workspace. This repository contains the web client, Windows host, build tools and tests. See the [desktop guide](desktop/README.md) for setup and usage.

## 本地开发

- `dist/` 是可独立运行的完整前端源码和静态资源，启动工作台无需 npm 构建。`scripts/ui-runtime/` 包含 UI Blocks 沙箱预览的原始代码、依赖清单和构建脚本。
- `desktop/` 包含 Windows x64 桌面客户端、弹窗绘制、窗口布局和打包工具。桌面版从本地加载相同的 `dist/`，使用独立的 WebView2 数据目录。
- `tests/` 是前端测试。使用 Node.js 22 或更新版本，在仓库根目录运行以下命令。

```sh
node --test tests/*.cjs
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

访问 [本地工作台](http://127.0.0.1:8000/)。日常使用不需要填写模型密钥。默认使用本地规则，配置远程模型后才会在调用时发送相关上下文。

## 构建 Windows 桌面应用

准备 Python 3.9 或更高版本和 .NET 8 运行时，确保 `dotnet` 位于 PATH。在根目录执行以下命令。

```sh
python desktop/build.py
```

脚本校验固定版本 NuGet 包的 SHA-256，运行显示器布局和消息路由测试，再生成 `artifacts/ReLethe-v1.0.9-Windows-x64.zip` 及对应校验文件。可用 `DOTNET_EXE` 指定 dotnet 可执行文件，用 `RELETHE_NUGET` 指定依赖缓存目录。Windows 运行端需要 .NET Framework 4.8 和 Edge WebView2 Runtime。构建结果未签名。

### 对话提醒

在「个人空间 → 设置 → 对话完成提醒」预览和开关提醒。桌面窗口初次居中，大小上限为 1280 × 820 逻辑像素，会随屏幕缩放并记录窗口位置。对话成功后，桌面版在当前显示器工作区左下角弹出独立窗口。点「查看详情」会恢复工作台并聚焦到对应回复。网页内提醒也位于左下角，浏览器的系统通知位置由操作系统决定。

Windows 验收时，可以分别测试普通窗口、最小化和多屏状态。发送一条消息，在收到回复后点击「查看详情」，确认对应回复高亮。关闭通知后应不再弹窗。修改窗口大小并重启，再通过设置恢复默认大小。

## 网页版发布

1. 使用本仓库或自己的公开副本。仓库根目录应直接包含 `dist/`、`scripts/`、`tests/` 和 `.github/workflows/release.yml`。注意保留点号开头的目录。
2. 打开仓库的 **Settings → Pages**，在 **Build and deployment → Source** 选择 **GitHub Actions**。确认仓库允许使用 Actions。
3. 打开 **Releases → Draft a new release**，为包含工作流的提交新建标签 `v1.0.9`，将其发布为正式版。不要勾选预发布。单独推送一个标签不会触发这份工作流。
4. 在 **Actions → Publish ReLethe** 查看测试和部署结果。成功后打开部署页面提供的站点地址，点侧栏底部的 **Personal space → Check for updates（个人空间 → 检测新版本）**。首次应显示当前版本和「当前已是最新版本」。

工作流会从发布标签写入版本号，并自动使用当前仓库的 `owner/repo`。无需在源文件中手填 GitHub 地址或存放访问令牌。访客只能读取公开发布信息。

## 下一次更新和验收

1. 保持旧版页面打开，在另一个窗口把改动提交到仓库。为新提交发布更高的正式版，例如 `v1.0.10`。每次发布都用新的、递增的三段式版本号。
2. 在旧标签页点 **Personal space → Check for updates（个人空间 → 检测新版本）**。当检测到新版时，会显示目标版本、「查看发布说明」和「自动更新」。用户也可以选「暂不更新」。
3. 保存未完成的操作，再点 **自动更新**。同一站点的新版本清单和网页都就绪后，工作台会重新加载，在确认版本号后提示更新成功。重新打开检查窗口，应显示新版号码和「当前已是最新版本」。请用原来的浏览器和站点地址确认已保存的数据仍然可见。

如果 GitHub 已发布版本而 Pages 还在部署，工作台会等待，再提示稍后重试。若工作流失败，先查看 Actions 的构建和部署日志。网络失败、限流、错误标签或缺少正式版本会显示检测异常。公开接口不可用时，如果本站已经能验证更高版本，也可以直接更新。已打开的页面只在用户点「自动更新」后重新加载。全新打开的网页会使用网站当前提供的版本。

## 使用与数据

- **下载单篇笔记** 在「思路笔记」点击卡片底部的下载图标，或在编辑页点击 Download Markdown（下载 Markdown）。独立页面和关联想法都支持下载。编辑页会导出当前内容，包括还没有保存的文字、代码块和粘贴的图片。图片嵌在同一个 UTF-8 `.md` 文件中，部分阅读器可能限制显示这类图片。下载不会修改笔记或同步想法，仍需点「保存笔记」保留编辑。
- **自定义下载目录** 在支持文件选择的浏览器中默认每次询问保存位置。想使用固定目录，可在编辑页底部的 Note downloads（笔记下载位置）点击 Choose folder（选择文件夹）并授权。该设置按仓库保存，与图片目录分开，重名副本自动加编号。可点击「更换文件夹」或「恢复默认」。若浏览器不支持目录访问，可在浏览器的下载设置里开启每次询问保存位置。

- **产品说明** 点击 Personal space → About ReLethe（个人空间 → 产品说明），了解白色纸船的故事和从记录灵感到完成作品的创作流程。
- **笔记代码块** 在 Notes（思路笔记）中点击 Insert image 右侧的 Insert code（插入代码）。选中一段正文再点击可将选区转换为代码。可以选择语言、修改、复制、移除和撤销移除。保存时保留缩进和换行，代码以 Markdown 围栏形式存进正文，不会在笔记中运行。
- **UI Blocks** 在 Materials 下方打开组件库。用 Import block 导入本地源码，或直接粘贴代码。以 Bencho 组件为例，一起选择组件的 `.tsx`、对应的 `.css` 和需要的 `tokens.css`。链接字段只记录来源。选择入口文件后，点 Preview 试用可信组件，点 Save block 存到当前浏览器。示例组件与个人收藏分开存放。
- **预览范围** 支持 React（TSX、JSX）和 HTML。预览内置 React、React DOM、Framer Motion 和 Lucide React，可引用同一组件内的本地源码和样式。预览在独立的沙箱中进行，不自动安装第三方依赖。需要额外依赖、构建插件、远程资源或后端的组件可能无法完整显示，仍可保存和下载源码。
- **迁移与备份** 点 Download source 可下载单个源码文件或多文件 ZIP。点 Export 导出一个组件，或用 Export library 导出整个组件库。将 `.uiblocks.json` 文件重新导入即可恢复组件、文件名、入口和来源，同名副本会自动编号。组件也包含在设置中导出的工作台数据备份里。导入时，每个组件最多 64 个文件、合计 2 MB 的 UTF-8 文本，组件库 JSON 最大 24 MB。清除浏览器数据前请先导出。
- **可选的本地构建** 已包含可直接部署的 `dist/` 和依赖许可 `dist/ui-licenses.txt`。只有修改组件预览运行环境时才需要进入 `scripts/ui-runtime/`，依次运行 `npm ci` 和 `npm run build`，再提交生成的文件。可在项目根目录运行 `node --test tests/*.cjs` 验证。

- **界面语言** 首次打开默认使用英文。前往 Personal space → Settings → Interface language，选择「中文」即可切换。已有语言偏好会保留。设置页和浏览器页签同步显示英文名 ReLethe For Inspiration Workbench 或中文名 洄川 · 灵感工作台。侧栏标志始终为 ReLethe。
- **素材与标签** 内置示例和新生成的关键词标签跟随界面语言。切换语言会保留导入的文件名、自定义标签和手动修改的内容。
- **仓库卡片** 主面板内容区达到 788 像素时每行放四张，侧栏变宽或窗口变小时自动减列。并排布局时首页小日历最宽 312 像素，收起后灵感回顾会填满整行。
- **思路笔记** 进入仓库，点「想法」右侧的「思路笔记」。在「新建笔记」里选择新建文件夹或页面。「选择笔记」可以切换、重命名或删除文件夹。删除文件夹会保留页面，并将它们移到「未分类」。文件夹仅用于整理当前仓库的笔记，图片存放位置可以单独设置。
- **写笔记** 在卡片正文旁点「写笔记」，可将尚未保存的图文带到主面板。点「保存笔记」或按 Ctrl+S、⌘S，标题与正文会同步到原想法。解除关联仍保留原卡片。直接创建的独立页面不计入想法，可在「清理空间」的回收站还原。

- **今天** 日间主面板带有浅青灰色渐变，普通内容卡片使用白底。灵感回顾旁的小日历会标出本地日期，点击日期可查看当天日程。点击底部的「今天」可跳回本月。点「收起」可让青色卡片铺满首行，点卡片右上角的日期即可展开日历。浏览器会分别记住日历和侧栏的折叠状态。
- **导入与新建** 蓝色文件夹用于导入笔记碎片，粉色链环用于收藏网页或视频。可在「新建想法」中直接写下灵感并选择保存位置，或点标题展开完整编辑器。
- **推荐仓库** 首页最多展示三个不同的仓库，优先显示有未完成想法、符合可用时间的仓库，再参考置顶和最近修改时间。点击卡片进入仓库，点「继续创作」打开推荐想法的圆角详情面板。空白工作台仅展示可选模板，保存后才会建立仓库。
- **快捷导航** 原「更多」里的灵感池、日历、归档库、待确认清单、清理空间、索引关联和全量数据评估移到了最左侧深色栏。悬停或用 Tab 键聚焦可查看名称。点击图标即可进入，折叠侧栏后两栏合并。手机端的菜单里直接显示图标和文字。
- **模型选择** 「我的工作台」上方的开关控制「AI 对话」中的候选列表。新用户的 Claude、Gemini 和 Mistral 默认列入候选，DeepSeek 默认关闭。点击模型名，配置支持浏览器访问的 HTTPS 地址、模型 ID 和可选的 API 密钥。接口需兼容 OpenAI 的聊天补全格式。点击「保存并使用」即可选用该模型。可在调节图标里配置自定义模型或切回本地规则。
- **模型与隐私** 对话、大纲和教程每次使用一个所选模型。开关和地址等设置保存在本地，密钥只存放于当前页面内存，刷新后需重新填写。关闭当前模型会切回本地规则。启用开关不会发送内容。使用外部模型时，相关想法或对话将发送给配置的服务，请只使用可信接口，避免在接口地址中包含凭据。
- **侧边栏** 点击 ReLethe 旁的箭头收起右侧导航，最左侧深色栏保留纸船和原有的七个工具入口。点击纸船下的箭头展开。折叠状态和拖动设置的宽度分开保存。折叠时仍可按 Ctrl+K 或 ⌘K 搜索，按 Esc 关闭搜索。
- **卡片 → 内容 → 正文** 在文字间放置光标，按 Ctrl+V 或 ⌘V 粘贴截图。也可拖入图片，或使用「插入图片」一次选择多张。可在图片前后继续输入，下载图片，移除或撤销最近一次移除。
- **仓库 → … → 编辑 → 图片存放位置** 可为每个仓库单独选择本地文件夹，灵感池也可在卡片中设置。需要在支持文件夹写入的独立浏览器窗口中允许访问。设置保存后，卡片在下次保存时会把尚未写入该目录的图片另存一份，并保留浏览器副本。更换目录、恢复默认或移除卡片里的图片都不会删除原有磁盘文件。无法写入时可在恢复权限后再次保存卡片。
- **数据导出** 备份和 Markdown 导出都包含正文图片。分享仓库时只分享所选想法的文字和仓库简介，不包含正文图片及本地目录信息。
- **卡片 → 索引关联** 两组候选项各显示至多三行，可分别滚动。搜索和滚动不会清空已选项。
- **素材库** 支持新建、编辑、删除知识库和批量移动素材。删除知识库会将素材移回「未分类」，并保留原有工作台和想法关联。
- **工作台 → 参考文献 → 从本地导入** 可选择多个文件或文件夹，再选知识库。文件夹模式会筛选常见文档，需勾选要导入的文件。已关联的文件夹也能在文件预览中选择「添加到参考文献」。每个导入项只保存一份副本，原文件不变。
- **个人空间 → 设置 → 导出数据备份** 可以保存本机数据。清理浏览器、更换浏览器或更换站点地址前请先导出。私有站点和 GitHub Pages 域名不同，浏览器不会自动把旧站资料带到新域名。不要把私人备份提交到公开仓库。
- 这个独立版本使用本地个人资料，未接入私有站点的登录服务。若要限制访问，请另行配置托管端访问控制。
- 检测版本只需读取本站清单和已配置的公开发布信息。检测请求不携带库内文件或个人资料。应用只重新加载当前站点，不会执行 Release 附件。可选的模型连接和链接导入由用户主动使用。

## License

MIT. See [LICENSE](LICENSE), [web notices](dist/licenses.txt) and [UI Blocks notices](dist/ui-licenses.txt). The desktop package includes the WebView2 notices.
