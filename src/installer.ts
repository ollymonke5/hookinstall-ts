import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  statSync,
  unlinkSync,
} from "node:fs";
import { join, resolve } from "node:path";

export interface HookEntry {
  name: string;
  path: string;
  mode: number;
}

export interface InstallOptions {
  source: string;
  target: string;
  force: boolean;
  dryRun: boolean;
}

export interface InstallResult {
  installed: string[];
  skipped: string[];
  removed: string[];
}

const HOOK_SUFFIXES = ["", ".sh", ".bash"];

function isHookFile(name: string): boolean {
  if (name.startsWith(".")) return false;
  if (name.endsWith(".sample")) return false;
  return HOOK_SUFFIXES.some((suffix) => name.endsWith(suffix));
}

export function discoverHooks(source: string): HookEntry[] {
  const root = resolve(source);
  if (!existsSync(root)) {
    throw new Error(`hook source directory missing: ${root}`);
  }
  const entries: HookEntry[] = [];
  for (const name of readdirSync(root).sort()) {
    if (!isHookFile(name)) continue;
    const full = join(root, name);
    const stats = statSync(full);
    if (!stats.isFile()) continue;
    entries.push({ name, path: full, mode: stats.mode & 0o777 });
  }
  return entries;
}

export function ensureTarget(target: string): string {
  const dir = resolve(target);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  return dir;
}

export function installHook(
  entry: HookEntry,
  target: string,
  force: boolean,
  dryRun: boolean,
): "installed" | "skipped" {
  const destination = join(target, entry.name);
  if (existsSync(destination) && !force) {
    return "skipped";
  }
  if (!dryRun) {
    copyFileSync(entry.path, destination);
    chmodSync(destination, entry.mode | 0o111);
  }
  return "installed";
}

export function install(options: InstallOptions): InstallResult {
  const hooks = discoverHooks(options.source);
  const target = ensureTarget(options.target);
  const result: InstallResult = { installed: [], skipped: [], removed: [] };
  const wanted = new Set(hooks.map((hook) => hook.name));

  for (const hook of hooks) {
    const status = installHook(hook, target, options.force, options.dryRun);
    if (status === "installed") {
      result.installed.push(hook.name);
    } else {
      result.skipped.push(hook.name);
    }
  }

  if (options.force) {
    for (const name of readdirSync(target).sort()) {
      if (!isHookFile(name)) continue;
      if (wanted.has(name)) continue;
      if (!options.dryRun) {
        unlinkSync(join(target, name));
      }
      result.removed.push(name);
    }
  }

  return result;
}
