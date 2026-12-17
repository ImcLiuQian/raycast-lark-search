import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const FEISHU_CLI = path.join(os.homedir(), ".local/bin/feishu-cli");
const AUTH_ERR_RE = /token|auth|login|99991/i;

let cachedFeishuEnv: Record<string, string> | null = null;

function loadFeishuEnvFromZshrc(): Record<string, string> {
  if (cachedFeishuEnv !== null) return cachedFeishuEnv;
  const result: Record<string, string> = {};
  try {
    const content = fs.readFileSync(path.join(os.homedir(), ".zshrc"), "utf8");
    for (const name of ["FEISHU_APP_ID", "FEISHU_APP_SECRET"]) {
      const re = new RegExp(`^\\s*export\\s+${name}=(["']?)(.*?)\\1\\s*$`, "m");
      const match = content.match(re);
      if (match?.[2]) {
        result[name] = match[2];
      }
    }
  } catch {
    cachedFeishuEnv = {};
    return cachedFeishuEnv;
  }
  cachedFeishuEnv = result;
  return cachedFeishuEnv;
}

export function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { name?: string; code?: string };
  return e.name === "AbortError" || e.code === "ABORT_ERR";
}

export function runFeishuCli<T>(args: string[], signal?: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const env = {
      ...loadFeishuEnvFromZshrc(),
      ...process.env,
      PATH: `/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:${process.env.PATH ?? ""}`,
    };
    execFile(
      FEISHU_CLI,
      [...args, "-o", "json"],
      { timeout: 20_000, maxBuffer: 10 * 1024 * 1024, env, signal },
      (err, stdout, stderr) => {
        if (err) {
          if (signal?.aborted || isAbortError(err)) return reject(err);
          const detail = (stderr ?? "").trim().slice(0, 300);
          const msg = AUTH_ERR_RE.test(detail) ? "飞书登录已过期，请在终端运行 feishu-cli auth login" : detail || err.message;
          return reject(new Error(msg));
        }
        try {
          resolve(JSON.parse(stdout) as T);
        } catch (e) {
          reject(e instanceof Error ? e : new Error(String(e)));
        }
      },
    );
  });
}
