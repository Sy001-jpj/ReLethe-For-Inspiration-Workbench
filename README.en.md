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
  <strong><a href="./README.en.md">English</a></strong> &nbsp;|&nbsp; <a href="./README.md">简体中文</a>
  &emsp; <a href="https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/releases/download/v1.0.5/ReLethe-v1.0.5-Windows-x64.zip" title="Download for Windows x64">Download</a>
  &emsp; <a href="https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/releases/tag/v1.0.5" title="Read the v1.0.5 release notes">v1.0.5&nbsp;release&nbsp;notes</a>
  &emsp; <a href="https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/issues" title="Report an issue">Report&nbsp;an&nbsp;issue</a>
</p>

<p align="center"><strong>Turn scattered ideas into finished work.</strong></p>

## What is ReLethe?

You have a long to-do list and just as many ideas. The more they pile up, the harder it gets to decide where to start.

ReLethe is a local-first workbench for ADHD independent creators. Whether you’re making a game, editing a video, writing a paper, vibe coding an interactive product, or reviewing a book, film, or musical, keep your ideas, notes, materials, and references in one workspace. Tag related items and start with the next step on a card. If you get stuck on a color palette or prompt, revisit the examples you saved.

When you come back to a project, follow those links to pick up your train of thought. An old note and a piece of research might fit together in a way you hadn’t noticed before, sparking a new idea.

![The light-mode home page with an idea to revisit, a calendar, and the next step in each project](./documents/snapshots/v1.0.4/en/home.png)

## What does ReLethe (洄川) mean?

Lethe is the river of forgetfulness. In the name ReLethe, we use *Re* to undo the act of forgetting. **Let the ideas that drift into Lethe find their way back upstream.**

A white paper boat drifts along the teal river, gathering those ideas as it goes.

## Automatic backups and full restore

### Back up or restore your work

Open **Personal space → Settings → Storage & backups**.

| Action | How it works |
| --- | --- |
| Automatic backups | On by default. ReLethe keeps the latest copy for each day you make changes, up to seven copies. |
| Export backup | Save all workspaces, including images and palette settings in Favorites, in one JSON file. |
| Restore from file | Select a full JSON backup, compare item counts, then choose **Confirm restore**. |
| Backup history | Choose a backup by date to restore or export it. If you picked the wrong one, recover a recent **Before restore** copy. |

> [!WARNING]
> **Restoring a backup replaces all current workspaces.** ReLethe saves a copy before each restore, even with automatic backups off. You can find the three most recent copies in **Backup history**.
>
> Backups are plain-text JSON and may contain private information. Restore only files you trust. Keep a regular copy on another drive and keep backups and data folders out of public repositories. Back up external files separately if ReLethe stores only their paths.

### Where your data lives

| Location | Contents |
| --- | --- |
| `D:\ReLetheData\WebView2` | Desktop workspaces, settings, and local file copies |
| `D:\ReLetheData\Backups` | Automatic backups and pre-restore copies |
| `%LOCALAPPDATA%\ReLethe` | Original data folder and a record of the current location. This is the default if drive D is unavailable on first launch. |
| Current site in your browser | Web workspaces and backup history. Export a backup before clearing site data. |

The desktop and web apps store data separately. To move between them, export a full JSON backup from one and import it into the other.

## Core features

### Update notifications in v1.0.5

ReLethe checks for stable releases on startup and every six hours while in use. Open the bell on **Today** to review a new version or choose **Later**. Go to **Personal space → Settings → Software updates** to check manually or turn off automatic checks.

On Windows, choose **Download & verify**. After verification, save your work and choose **Install & restart**. The program reopens with your local workspaces. The hosted web app reloads from the same site after you confirm.

If a check times out, select **Open releases in browser**. If an in-app download fails, download the matching Windows x64 ZIP in your browser and keep it zipped. Use **Select downloaded ZIP** in the update dialog. This option requires a verified release checksum.

If an older desktop version cannot connect, export a backup, quit ReLethe, and extract the entire new Windows ZIP into a fresh folder. Launch the new `ReLethe.exe` once to start using the new updater.

### Favorites in v1.0.4

Keep prompts, skills, design references, websites, and video links alongside starred ideas and saved libraries. Filter by tag and copy the text or link from a card.

![Favorites in v1.0.4 with color swatches below each Design title and thumbnails below the text](./documents/snapshots/v1.0.4/en/favorites.png)

Open a Design card and click **Show palette** next to its source link. ReLethe displays HEX and RGB values as swatches below the title, in order and without duplicates. Click a swatch in the detail view to copy its hex code.

**Add images** with the square **+** above the source link, or paste or drop images into the editor. The plus button stays after the last thumbnail so you can add more.

<p align="center">
  <a href="./documents/snapshots/v1.0.4/en/show-palette.png"><img align="middle" width="62%" src="./documents/snapshots/v1.0.4/en/show-palette.png" alt="Show palette to the right of the source link in a Design card"></a>
  <a href="./documents/snapshots/v1.0.4/en/add-images.png"><img align="middle" width="35%" src="./documents/snapshots/v1.0.4/en/add-images.png" alt="Two thumbnails and the square plus button above the source link"></a>
</p>

The original test screenshot is on the left. The cards on the right have color previews turned on. Each Design card remembers its own setting.

<p align="center">
  <a href="./documents/snapshots/v1.0.4/favorites-test.webp"><img align="middle" width="51%" src="./documents/snapshots/v1.0.4/favorites-test.webp" alt="Original Favorites test in Chinese, before switching on color previews"></a>
  <a href="./documents/snapshots/v1.0.4/en/design.png"><img align="middle" width="47%" src="./documents/snapshots/v1.0.4/en/design.png" alt="Design cards with matching HEX and RGB values shown as a single swatch"></a>
</p>

### Inbox and floating capture

Save an idea in the Inbox while you decide where it belongs. Turn on the floating button in Settings, minimize ReLethe, and click the button to jot down a thought.

![Unassigned ideas in the Inbox](./documents/snapshots/v1.0.4/en/inbox.png)

<p align="center">
  <a href="./documents/snapshots/v1.0.4/en/ball.png"><img align="middle" width="44%" src="./documents/snapshots/v1.0.4/en/ball.png" alt="The floating button with its capture shortcut"></a>
  <a href="./documents/snapshots/v1.0.4/en/capture.png"><img align="middle" width="49%" src="./documents/snapshots/v1.0.4/en/capture.png" alt="A quick note with the Inbox selected as its destination"></a>
</p>

### Workspaces and Notes

Give each project a workspace. Track progress on idea cards and use folders in Notes to organize outlines, storyboards, and drafts.

<p align="center">
  <a href="./documents/snapshots/v1.0.4/en/workbench.png"><img align="middle" width="49%" src="./documents/snapshots/v1.0.4/en/workbench.png" alt="Idea cards and publishing status in the Short films workspace"></a>
  <a href="./documents/snapshots/v1.0.4/en/notes.png"><img align="middle" width="49%" src="./documents/snapshots/v1.0.4/en/notes.png" alt="Notes filed under storyboards, field recordings and editing"></a>
</p>

### Connections and AI chat

Follow the links from an idea to a location map, recording, or reference. Open AI chat in the same workspace to discuss an outline or plan the next step.

<p align="center">
  <a href="./documents/snapshots/v1.0.4/en/links.png"><img align="middle" width="48%" src="./documents/snapshots/v1.0.4/en/links.png" alt="Connections from an idea to locations, recordings and a shot list"></a>
  <a href="./documents/snapshots/v1.0.4/en/chat.png"><img align="middle" width="50%" src="./documents/snapshots/v1.0.4/en/chat.png" alt="Sample AI chat about telling a story in three shots"></a>
</p>

### Calendar and analytics

Schedule location visits, recording sessions, and editing time. After publishing, compare views and engagement across topics.

<p align="center">
  <a href="./documents/snapshots/v1.0.4/en/calendar.png"><img align="middle" width="53%" src="./documents/snapshots/v1.0.4/en/calendar.png" alt="A week of location scouting, recording and editing"></a>
  <a href="./documents/snapshots/v1.0.4/en/analytics.png"><img align="middle" width="45%" src="./documents/snapshots/v1.0.4/en/analytics.png" alt="Analytics with views and engagement by topic"></a>
</p>

### Materials and Archive

Group images, files, and references by topic. Archive a local copy of a file or keep a record of its original path.

<p align="center">
  <a href="./documents/snapshots/v1.0.4/en/materials.png"><img align="middle" width="54%" src="./documents/snapshots/v1.0.4/en/materials.png" alt="Material libraries for locations, sounds, colors and storyboards"></a>
  <a href="./documents/snapshots/v1.0.4/en/archive.png"><img align="middle" width="44%" src="./documents/snapshots/v1.0.4/en/archive.png" alt="Archived recordings, location maps and shot lists"></a>
</p>

### UI Blocks

Save interface components, try their interactions, and download the source when you need it.

![UI Blocks with component previews and source downloads](./documents/snapshots/v1.0.4/en/ui-blocks.png)

### Reviews

Write about films, TV, books, music, podcasts, games, and stage performances. Paste images into a review and keep page numbers or timestamps in the notes.

![Reviews with six categories, tags and notes](./documents/snapshots/v1.0.4/en/reviews.png)

## Download and install

### Step 1. Download the desktop app from GitHub

Visit [GitHub Releases](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/releases/latest) for the latest desktop version. Download the file ending in `Windows-x64.zip`, extract the entire archive, and double-click `ReLethe.exe`.

The default data folder is `D:\ReLetheData`. To move it, open **Personal space → Settings → Storage & backups → Data location**, select **Change location**, choose a folder, then quit and reopen ReLethe.

### Step 2. Set up your workbench

Open **Personal space → Settings** to create a desktop shortcut, enable floating capture, adjust text size, turn on chat notifications, configure a model API, or back up your work.

ReLethe starts in English. To switch to Chinese, choose **中文** under **Personal space → Settings → Interface language**.

### Step 3. Set up a model API (DeepSeek example)

To use DeepSeek, go to **Settings → Model settings** and select **Set up** next to **DeepSeek**.

| Field | What to enter |
| --- | --- |
| OpenAI-compatible base URL | [https://api.deepseek.com/](https://api.deepseek.com/) |
| Model ID | For example, `deepseek-flash`. See the [DeepSeek documentation](https://api-docs.deepseek.com/) for available models. |
| API key | Create a key on the [DeepSeek Platform](https://platform.deepseek.com/api_keys) and paste it here. |

Select **Save and use**. The key stays in memory for the current session. Enter it again if you reload the page or restart the app.

## Community and feedback

Share suggestions or report problems in [Issues](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/issues). Include your version, platform, steps to reproduce, how often the problem occurs, and any error messages. Hide personal information, private content, and API keys before sharing screenshots.

## Acknowledgments

Thank you to everyone who uses ReLethe, shares feedback, or contributes changes.

## License

MIT. See [LICENSE](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/blob/main/LICENSE), [Web notices](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/blob/main/dist/licenses.txt) and [UI Blocks notices](https://github.com/Sy001-jpj/ReLethe-For-Inspiration-Workbench/blob/main/dist/ui-licenses.txt). The Windows package includes the WebView2 notices.
