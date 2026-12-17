import { Action, ActionPanel, Icon, Keyboard, LaunchProps, List, Toast, showToast } from "@raycast/api";
import { getFavicon, useCachedPromise } from "@raycast/utils";
import { useMemo, useRef, useState } from "react";
import { getHostname, loadBookmarks, searchBookmarks } from "./bookmarks";
import { isAbortError, runFeishuCli } from "./cli";

interface DocUnit {
  DocsToken: string;
  DocsType: string;
  Title: string;
  OwnerID?: string;
  URL: string;
}

interface SearchDocsResponse {
  Total?: number;
  ResUnits?: DocUnit[] | null;
}

const DOC_TYPES = [
  ["全部", "all"], ["文档", "docx,doc"], ["表格", "sheet"], ["多维表格", "bitable"],
  ["知识库", "wiki"], ["幻灯片", "slides"], ["思维笔记", "mindnote"], ["文件", "file"],
] as const;

const DOC_ICONS: Record<string, Icon> = {
  docx: Icon.Document, doc: Icon.Document, sheet: Icon.BarChart, bitable: Icon.AppWindowGrid3x3,
  wiki: Icon.Book, slides: Icon.Monitor, mindnote: Icon.Network, file: Icon.Paperclip, folder: Icon.Folder,
};

const HTML_ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
};

function decodeEntities(s: string): string {
  return s.replace(/&(?:amp|lt|gt|quot|apos|#(\d+)|#x([0-9a-f]+));/gi, (match, dec, hex) => {
    const named = HTML_ENTITIES[match.toLowerCase()];
    if (named !== undefined) return named;
    const code = dec ? Number.parseInt(dec, 10) : Number.parseInt(hex, 16);
    if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return match;
    return String.fromCodePoint(code);
  });
}

export default function SearchDocsCommand(props: LaunchProps) {
  const [q, setQ] = useState(props.fallbackText ?? "");
  const [docType, setDocType] = useState("all");
  const abortable = useRef<AbortController>(undefined);
  const trimmed = q.trim();
  const bookmarks = useMemo(() => loadBookmarks(), []);
  const bookmarkHits = useMemo(() => (trimmed ? searchBookmarks(bookmarks, trimmed) : []), [bookmarks, trimmed]);

  const { data, isLoading } = useCachedPromise(
    async (query: string, filter: string) => {
      const args = ["search", "docs", query, "--count", "20", ...(filter !== "all" ? ["--docs-types", filter] : [])];
      const res = await runFeishuCli<SearchDocsResponse>(args, abortable.current?.signal);
      return {
        ...res,
        ResUnits: res.ResUnits?.map((item) => ({ ...item, Title: decodeEntities(item.Title) })) ?? res.ResUnits,
      };
    },
    [trimmed, docType],
    {
      execute: trimmed.length > 0,
      keepPreviousData: true,
      abortable,
      onError: (err) => {
        if (!isAbortError(err)) showToast({ style: Toast.Style.Failure, title: "飞书搜索失败", message: err.message });
      },
    },
  );

  const items = trimmed ? (data?.ResUnits ?? []) : [];

  return (
    <List
      throttle
      searchText={q}
      onSearchTextChange={setQ}
      isLoading={isLoading}
      searchBarPlaceholder="搜索书签 / 飞书文档..."
      searchBarAccessory={
        <List.Dropdown tooltip="类型" storeValue onChange={setDocType}>
          {DOC_TYPES.map(([title, value]) => (
            <List.Dropdown.Item key={value} title={title} value={value} />
          ))}
        </List.Dropdown>
      }
    >
      {!trimmed ? (
        <List.EmptyView title="输入关键词搜索" icon={Icon.Document} />
      ) : bookmarkHits.length === 0 && items.length === 0 && !isLoading ? (
        <List.EmptyView title="没有结果" />
      ) : (
        <>
          {bookmarkHits.length > 0 && (
            <List.Section title="书签" subtitle={String(bookmarkHits.length)}>
              {bookmarkHits.map((bm) => (
                <List.Item
                  key={`bm-${bm.id}`}
                  title={bm.title}
                  subtitle={getHostname(bm.url) || undefined}
                  icon={getFavicon(bm.url, { fallback: Icon.Bookmark })}
                  accessories={bm.folder ? [{ tag: bm.folder }] : undefined}
                  actions={
                    <ActionPanel>
                      <Action.OpenInBrowser url={bm.url} title="打开" />
                      <Action.CopyToClipboard content={bm.url} title="复制链接" shortcut={Keyboard.Shortcut.Common.Copy} />
                      <Action.CopyToClipboard
                        content={`[${bm.title}](${bm.url})`}
                        title="复制 Markdown 链接"
                        shortcut={{ modifiers: ["cmd", "opt"], key: "c" }}
                      />
                    </ActionPanel>
                  }
                />
              ))}
            </List.Section>
          )}
          {items.length > 0 && (
            <List.Section title="飞书文档" subtitle={data?.Total != null ? `共 ${data.Total} 条` : undefined}>
              {items.map((item) => (
                <List.Item
                  key={item.DocsToken}
                  title={item.Title}
                  icon={DOC_ICONS[item.DocsType] ?? Icon.Document}
                  accessories={[{ tag: item.DocsType }]}
                  actions={
                    <ActionPanel>
                      <Action.OpenInBrowser url={item.URL} title="在浏览器打开" />
                      <Action.CopyToClipboard content={item.URL} title="复制链接" shortcut={Keyboard.Shortcut.Common.Copy} />
                      <Action.CopyToClipboard
                        content={`[${item.Title}](${item.URL})`}
                        title="复制 Markdown 链接"
                        shortcut={{ modifiers: ["cmd", "opt"], key: "c" }}
                      />
                      <Action.Paste
                        content={item.URL}
                        title="粘贴链接到前台应用"
                        shortcut={{ modifiers: ["cmd", "shift"], key: "v" }}
                      />
                    </ActionPanel>
                  }
                />
              ))}
            </List.Section>
          )}
        </>
      )}
    </List>
  );
}
