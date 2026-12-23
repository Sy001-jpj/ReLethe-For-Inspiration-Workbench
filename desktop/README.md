# ReLethe For Inspiration Workbench

ReLethe is an inspiration workbench for independent creators. Whether you are building a game, editing a video or writing a paper, it brings scattered ideas and references into one project and helps you choose what to do next.

**Windows x64 · v1.0.9** · [中文使用说明](#中文使用说明)

## Get started

1. Use **Extract All** on the Windows ZIP. Keep `ReLethe.exe`, its DLLs, the configuration file and the `dist` folder together.
2. Launch **ReLethe.exe**. The portable app uses the Microsoft Edge WebView2 Runtime and .NET Framework 4.8 on Windows 10/11 x64. If WebView2 is missing, install the [Microsoft Evergreen Runtime](https://developer.microsoft.com/microsoft-edge/webview2/#download-section). This build is unsigned.
3. Add a workspace from the sidebar. Capture an idea, open **Notes** and write a page with text, pasted images or fenced code. **Download Markdown** saves the current draft as a single UTF-8 file. **Note downloads → Choose folder** sets a separate default folder per workspace. Repeated downloads there are numbered.
4. Open **AI chat** in a workspace. The local helper works without an API key. For remote replies, configure a compatible endpoint and model in **Personal space → Settings**. Only use providers you trust with your prompt and project context.

## Desktop controls

- The window starts at up to 1280 × 820 logical pixels. It fits the available screen area and remembers your changes.
- **Personal space → Settings → Chat notifications** lets you preview or disable alerts and reset the window size. When a reply is ready, a card appears at the lower left of the workbench display, even while the window is minimized. It shows the workspace name and keeps message text private. It closes after nine seconds unless hovered.
- **Personal space → Settings → Chat notifications → Create desktop shortcut** writes `ReLethe.lnk` on your Desktop, pointing at the running `ReLethe.exe` with the same folder as its working directory and its own icon. The entry appears only in the desktop app, never on the web version. An existing shortcut with the same name is left untouched and only reported. ReLethe never creates the shortcut on first launch.
- **View details** returns to the specific reply. You can also reopen it from the bell on Today. ReLethe must stay running while you wait. Closing the app ends pending work.
- The desktop app uses its own local profile in `%LOCALAPPDATA%\ReLethe`. Browser data does not automatically sync. Export a backup before removing data or changing devices. To upgrade, close the app, extract the newer ZIP into a clean folder and launch it. Your profile is kept separately.

## 中文使用说明

**管理零散的灵感，使其变成做得出来的作品。**

1. 使用 Windows 的「全部解压」解压桌面包，双击 **ReLethe.exe**。请保留同目录的 DLL、配置文件和 dist 文件夹。程序为未签名的免安装版本，适用于已安装 .NET Framework 4.8 和 Edge WebView2 运行时的 Windows 10/11 x64。
2. 在 **Personal space → Settings → Interface language** 选择中文。通过侧栏新建仓库，记录想法、收集参考文献和素材、组织思路笔记。标签和索引可以把这些内容关联起来。
3. 进入 **思路笔记**，点击卡片底部的下载图标，或在编辑页点击 **下载 Markdown**。编辑页会导出还没保存的修改。正文、代码和图片都在同一份文件里，部分阅读器会隐藏内嵌图片。要保留工作台里的修改，仍需点击「保存笔记」。
4. 在编辑页底部的 **笔记下载位置 → 选择文件夹** 授权常用目录。每个仓库可以单独设置，同名下载自动加编号。选择「恢复默认」后，下载时重新询问保存位置。
5. 打开 **个人空间 → 设置 → 对话完成提醒** 可以预览、开关弹窗或恢复默认窗口大小。回复成功后，工作台所在屏幕的左下角会显示提醒。点击「查看详情」回到对应回复，错过时可从首页铃铛找回。等待时可最小化窗口，请保持应用运行。
6. 打开 **个人空间 → 设置 → 对话完成提醒 → 创建桌面快捷方式** 会在桌面生成 `ReLethe.lnk`，目标为当前运行的 `ReLethe.exe`，工作目录同为程序目录，图标取自程序自身。入口只在桌面版出现，网页版没有。桌面已有同名快捷方式时保持原样，只提示已存在；程序不会在首次启动时自动创建。

工作台数据保存在本机的 `%LOCALAPPDATA%\ReLethe`。网页版与桌面版使用独立的数据目录。换电脑或清理数据前请先从设置导出备份。升级时退出程序，在新目录解压新版后打开。

## License

The workbench is available under the [MIT License](LICENSE). The ZIP includes notices for WebView2, bundled fonts, icons and the UI Blocks preview runtime.
