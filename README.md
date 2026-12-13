# hookinstall-ts

Copy versioned git hooks into `.git/hooks`, set the exec bit, and prune
stale ones. No npm install, no wrapper: Node 22 strips the types.

```sh
node --experimental-strip-types src/cli.ts hooks/ --force
```

Hooks that already exist are skipped unless `--force` is passed. A forced
run also deletes hook files the source directory no longer ships. Files
ending in `.sample` and dotfiles are ignored.

Run the tests:

```sh
node --experimental-strip-types --test tests/
```
