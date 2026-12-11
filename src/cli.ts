import { parseArgs } from "node:util";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { install } from "./installer.ts";

export interface CliOptions {
  source: string;
  target: string;
  force: boolean;
  dryRun: boolean;
}

export function defaultTarget(cwd: string): string {
  return join(cwd, ".git", "hooks");
}

export function parseCli(argv: string[]): CliOptions {
  const parsed = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      force: { type: "boolean", default: false },
      "dry-run": { type: "boolean", default: false },
      target: { type: "string" },
    },
  });

  const source = parsed.positionals[0];
  if (!source) {
    throw new Error(
      "usage: hookinstall <hooks-dir> [--force] [--dry-run] [--target <dir>]",
    );
  }

  return {
    source,
    target: parsed.values.target ?? defaultTarget(process.cwd()),
    force: Boolean(parsed.values.force),
    dryRun: Boolean(parsed.values["dry-run"]),
  };
}

export function main(argv: string[]): number {
  let options: CliOptions;
  try {
    options = parseCli(argv);
  } catch (error) {
    console.error((error as Error).message);
    return 2;
  }

  const result = install(options);
  for (const name of result.installed) console.log(`installed ${name}`);
  for (const name of result.skipped) console.log(`skipped ${name}`);
  for (const name of result.removed) console.log(`removed ${name}`);
  if (options.dryRun) console.log("dry run: no files written");
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
