# ![Lark Search](docs/assets/hero.png)

[![Raycast extension](https://img.shields.io/badge/Raycast-Extension-FF6363?logo=raycast&logoColor=white)](https://www.raycast.com/)
![macOS](https://img.shields.io/badge/macOS-18181B?logo=apple&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
[![License: MIT](https://img.shields.io/badge/License-MIT-3B82F6)](LICENSE)

Search Chrome bookmarks and Feishu (Lark) docs in one Raycast command, with bookmarks ready to open first.

![Typing launch brings up two bookmarks, then Feishu docs. The Actions menu shows Copy Markdown Link for Launch Brief.](docs/assets/demo.gif)

[Watch the MP4 (8.6 seconds)](docs/assets/demo.mp4) · [Install](#install) · [Keyboard shortcuts](#keyboard-shortcuts) · [中文](#中文)

The demo and screenshot use fictional data and English labels. In Raycast, look for **书签 + 飞书文档** (Bookmarks + Feishu Docs).

## Features

- **Bookmarks first.** Match words against the title and hostname (not the URL path or query). Title matches rank higher, and folder tags help distinguish similar pages.
- **Cloud docs below.** Filter by Docs, Sheets, Bitable, Wiki, Slides, MindNote, or File. Raycast remembers your selection. Titles display decoded characters such as `&` instead of `&amp;`.
- **Links ready to share.** Copy a URL or a Markdown link with the result title as its label. For a document, you can also paste its URL directly into the frontmost app.

## Requirements

- macOS with [Raycast](https://www.raycast.com/) and Google Chrome.
- [Node.js](https://nodejs.org/) 22.22.2 or later and npm.
- `feishu-cli` installed at **`~/.local/bin/feishu-cli`**, signed in with your own account and granted the `search:docs:read` scope.

## Install

With Raycast running, clone the repository and start the extension in development mode:

```sh
git clone https://github.com/ImcLiuQian/raycast-lark-search.git
cd raycast-lark-search
npm install
npm run dev
```

Open Raycast, search for **书签 + 飞书文档**, and press Return. Type part of a bookmark or document title to try it.

## Set up quick access

| Shortcut or fallback | Where to configure it in Raycast Settings |
| --- | --- |
| Open the command with **⌘ Space** | Go to **Extensions → Lark Search → 书签 + 飞书文档** and record the hotkey. If Spotlight or Raycast already uses it, reassign that shortcut first. |
| Reuse a query from the launcher | Go to **Launcher → Fallback Commands** and add **书签 + 飞书文档**. Selecting it passes your search text into the command. |

## Keyboard shortcuts

| Shortcut | Action | Applies to |
| --- | --- | --- |
| <kbd>↩</kbd> | Open in the browser | Both |
| <kbd>⌘</kbd> <kbd>⇧</kbd> <kbd>C</kbd> | Copy URL | Both |
| <kbd>⌥</kbd> <kbd>⌘</kbd> <kbd>C</kbd> | Copy Markdown link | Both |
| <kbd>⌘</kbd> <kbd>⇧</kbd> <kbd>V</kbd> | Paste URL into the frontmost app | Feishu docs only |

## How it works

```text
Raycast query
  ├─ Chrome bookmark files   →  Bookmarks    · up to 8, instantly
  └─ feishu-cli search docs  →  Feishu Docs  · up to 20, usually in about 2 s
```

The extension reads `Bookmarks` and `AccountBookmarks` from Chrome’s default and numbered profiles. It removes duplicate URLs and checks that every search term matches. The CLI runs separately, so you can act on a bookmark before the network request finishes.

For example, searching for **launch** finds both **Launch Calendar** by title and **Release Checklist** by hostname (`launch.example.com`). Choosing **Sheets** narrows only the cloud results.

![The Sheets filter leaves both bookmarks above three matching spreadsheets in Feishu Docs.](docs/assets/sheets.png)

## Privacy

- **Bookmarks:** The extension reads and searches your bookmark files locally. It never uploads the files or your bookmark list. Raycast may send a matching site's hostname to its favicon provider to load the icon.
- **Queries:** Each nonempty search can go to Feishu through `feishu-cli` using your own token, even when you only intend to find a bookmark.
- **Credentials:** Raycast’s environment takes precedence. For missing values, the extension reads `FEISHU_APP_ID` and `FEISHU_APP_SECRET` from literal `export` lines in `~/.zshrc` without executing the file. Keep the values outside the repository.

## Limitations

- Documents open in the browser because the Feishu desktop client ignores external `lark://` links.
- Only HTTP and HTTPS bookmarks are included. The list is cached in memory, so recent edits may take a restart of the extension to appear.

If document search reports an expired login, run `~/.local/bin/feishu-cli auth login` in Terminal and try again.

## License

[MIT](LICENSE) © 2026 ImcLiuQian

## 中文

在 Raycast 中打开 **书签 + 飞书文档**，输入关键词。Chrome 书签会先显示，飞书文档随后出现。右上角的类型筛选只影响飞书结果。

按[安装步骤](#install)启动后，可在 Raycast 设置的 **Extensions** 中绑定 **⌘ Space**，或在 **Launcher → Fallback Commands** 中添加该命令，直接沿用启动器里的搜索词。

书签文件只在本地读取。非空搜索词会通过你登录的 `feishu-cli` 查询飞书，加载网站图标时可能会向图标服务发送主机名。
