import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export interface Bookmark {
  id: string;
  title: string;
  url: string;
  folder: string;
}

interface ChromeBookmarkNode {
  id?: string;
  type?: string;
  name?: string;
  url?: string;
  children?: ChromeBookmarkNode[];
}

interface ChromeBookmarkFile {
  roots?: Record<string, ChromeBookmarkNode | undefined>;
}

const CHROME_DIR = path.join(os.homedir(), "Library", "Application Support", "Google", "Chrome");
const BOOKMARK_FILES = ["Bookmarks", "AccountBookmarks"] as const;
const HTTP_URL_RE = /^https?:\/\//i;

let cachedBookmarks: Bookmark[] | null = null;

export function getHostname(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

function walkNode(
  node: ChromeBookmarkNode | undefined,
  ancestors: string[],
  prefix: string,
  seen: Set<string>,
  out: Bookmark[],
): void {
  if (!node || typeof node !== "object") return;

  if (node.type === "url") {
    if (typeof node.url !== "string" || !HTTP_URL_RE.test(node.url)) return;
    if (seen.has(node.url)) return;
    seen.add(node.url);
    out.push({
      id: `${prefix}:${node.id ?? out.length}:${out.length}`,
      title: (node.name ?? "").replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g, "").trim() || node.url,
      url: node.url,
      folder: ancestors.join("/"),
    });
    return;
  }

  if (node.type === "folder" || Array.isArray(node.children)) {
    const nextAncestors =
      typeof node.name === "string" && node.name.length > 0 ? [...ancestors, node.name] : ancestors;
    for (const child of node.children ?? []) {
      walkNode(child, nextAncestors, prefix, seen, out);
    }
  }
}

export function loadBookmarks(): Bookmark[] {
  if (cachedBookmarks !== null) return cachedBookmarks;

  const out: Bookmark[] = [];
  const seen = new Set<string>();

  if (!fs.existsSync(CHROME_DIR)) {
    cachedBookmarks = out;
    return out;
  }

  let profileDirs: string[];
  try {
    profileDirs = fs
      .readdirSync(CHROME_DIR, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && (entry.name === "Default" || entry.name.startsWith("Profile ")))
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b));
  } catch {
    cachedBookmarks = out;
    return out;
  }

  for (const profile of profileDirs) {
    for (const fileName of BOOKMARK_FILES) {
      const filePath = path.join(CHROME_DIR, profile, fileName);
      if (!fs.existsSync(filePath)) continue;
      try {
        const raw = fs.readFileSync(filePath, "utf8");
        const parsed = JSON.parse(raw) as ChromeBookmarkFile;
        const roots = parsed?.roots;
        if (!roots || typeof roots !== "object") continue;
        const prefix = `${profile}/${fileName}`;
        for (const root of Object.values(roots)) {
          walkNode(root, [], prefix, seen, out);
        }
      } catch {
        // Skip unreadable or malformed bookmark files
      }
    }
  }

  cachedBookmarks = out;
  return out;
}

export function searchBookmarks(all: Bookmark[], query: string, limit = 8): Bookmark[] {
  const fullQuery = query.trim().toLowerCase();
  const terms = fullQuery.split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];

  const firstTerm = terms[0];
  const scored: { bookmark: Bookmark; tier: number; score: number }[] = [];

  for (const bookmark of all) {
    const titleLower = bookmark.title.toLowerCase();
    const haystack = `${titleLower} ${getHostname(bookmark.url).toLowerCase()}`;
    if (!terms.every((term) => haystack.includes(term))) continue;

    const tier = terms.every((term) => titleLower.includes(term)) ? 1 : 0;

    let score = 0;
    if (titleLower.startsWith(firstTerm)) score += 3;
    if (titleLower.includes(fullQuery)) score += 2;
    if (getHostname(bookmark.url).toLowerCase().includes(firstTerm)) score += 1;

    scored.push({ bookmark, tier, score });
  }

  scored.sort((a, b) => b.tier - a.tier || b.score - a.score || a.bookmark.title.length - b.bookmark.title.length);
  return scored.slice(0, limit).map((entry) => entry.bookmark);
}
