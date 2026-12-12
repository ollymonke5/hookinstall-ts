import { test } from "node:test";
import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { discoverHooks, install } from "../src/installer.ts";

interface Workspace {
  root: string;
  source: string;
  target: string;
}

function workspace(): Workspace {
  const root = mkdtempSync(join(tmpdir(), "hookinstall-"));
  const source = join(root, "hooks");
  const target = join(root, "out");
  mkdirSync(source, { recursive: true });
  mkdirSync(target, { recursive: true });
  return { root, source, target };
}

function seed(source: string, name: string, body: string): void {
  writeFileSync(join(source, name), body, { mode: 0o644 });
}

test("discovery skips samples and dotfiles", () => {
  const space = workspace();
  seed(space.source, "pre-commit", "#!/bin/sh\nexit 0\n");
  seed(space.source, "post-merge.sh", "#!/bin/sh\nexit 0\n");
  seed(space.source, "pre-push.sample", "#!/bin/sh\nexit 0\n");
  seed(space.source, ".hidden", "nope\n");

  const found = discoverHooks(space.source).map((hook) => hook.name);
  assert.deepEqual(found, ["post-merge.sh", "pre-commit"]);
  rmSync(space.root, { recursive: true, force: true });
});

test("discovery rejects a missing source", () => {
  assert.throws(() => discoverHooks("/definitely/not/here"), /missing/);
});

test("install copies files and sets exec bits", () => {
  const space = workspace();
  seed(space.source, "pre-commit", "#!/bin/sh\nexit 0\n");

  const result = install({ ...space, force: false, dryRun: false });
  const installed = join(space.target, "pre-commit");

  assert.deepEqual(result.installed, ["pre-commit"]);
  assert.equal(readFileSync(installed, "utf8"), "#!/bin/sh\nexit 0\n");
  assert.equal(statSync(installed).mode & 0o111, 0o111);
  rmSync(space.root, { recursive: true, force: true });
});

test("existing hooks are skipped without force", () => {
  const space = workspace();
  seed(space.source, "pre-commit", "new\n");
  writeFileSync(join(space.target, "pre-commit"), "old\n");

  const result = install({ ...space, force: false, dryRun: false });

  assert.deepEqual(result.skipped, ["pre-commit"]);
  assert.equal(readFileSync(join(space.target, "pre-commit"), "utf8"), "old\n");
  rmSync(space.root, { recursive: true, force: true });
});

test("force overwrites and removes stale hooks", () => {
  const space = workspace();
  seed(space.source, "pre-commit", "new\n");
  writeFileSync(join(space.target, "pre-commit"), "old\n");
  writeFileSync(join(space.target, "commit-msg"), "stale\n");

  const result = install({ ...space, force: true, dryRun: false });

  assert.deepEqual(result.installed, ["pre-commit"]);
  assert.deepEqual(result.removed, ["commit-msg"]);
  assert.equal(readFileSync(join(space.target, "pre-commit"), "utf8"), "new\n");
  assert.equal(existsSync(join(space.target, "commit-msg")), false);
  rmSync(space.root, { recursive: true, force: true });
});

test("dry run reports without writing", () => {
  const space = workspace();
  seed(space.source, "pre-commit", "body\n");

  const result = install({ ...space, force: false, dryRun: true });

  assert.deepEqual(result.installed, ["pre-commit"]);
  assert.equal(existsSync(join(space.target, "pre-commit")), false);
  rmSync(space.root, { recursive: true, force: true });
});
