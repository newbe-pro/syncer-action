# AGENTS.md

Guide for AI agents working in this repository. The human overview is in [README.md](README.md).

## What this is

A GitHub Action (run as a scheduled and manual workflow) that copies GitHub Release assets to 123Pan. The sync targets live in YAML. Release metadata is stored as JSON in Cloudflare R2. It is an ESM TypeScript project on Node.js 22 or newer.

## Layout

- `src/main.ts`: CLI entry with three commands: `plan`, `sync` and `summarize`.
- `src/config.ts`: reads and validates `syncer-action.config.yml` (JSON is a fallback).
- `src/workflow-matrix.ts`: builds the GitHub Actions matrix from the config and the workflow inputs.
- `src/release-sync-runner.ts`: the sync pipeline for one repository and target.
- `src/github-release-source.ts`: reads releases and assets from GitHub.
- `src/providers/pan123-provider.ts` and `src/netdisk-provider.ts`: 123Pan upload, share and cleanup.
- `src/metadata/r2-manifest-store.ts`: the R2 metadata store the runner uses.
- `src/metadata/drafter-release-manifest-store.ts`: the old draft-release store. Nothing in `src/` imports it; only its test uses it.
- `src/asset-blacklist.ts`, `src/file-digest.ts`, `src/summary.ts`, `src/release-sync-contracts.ts`: supporting modules.
- `syncer-action.config.yml`: the live list of repositories and targets. `syncer-action.config.example.yml` is the documented template.
- `.github/workflows/release-sync.yml`: the `Release Sync` workflow (cron every 6 hours plus manual dispatch with `repositories`, `targets` and `dry_run` inputs).
- `.gitea/workflows/sync-main.yml`: keeps GitHub's `main` following the NAS `main` (fast-forward only).
- `.hagicode/project.yaml`: declares the workflow form (`local-hub-source`) and the skill kits.
- `tests/`: Vitest tests, mirroring `src/`.

## Commands

From the root, after `npm install`:

- `npm run plan`: resolve the matrix. It does not upload.
- `npm run sync -- --matrix-item '<json>'`: sync one repository and target. This uploads to 123Pan and writes metadata to R2, so run it only when the user asks for it.
- `npm run summarize`: write the run summary.
- `npm run typecheck`: `tsc --noEmit`. This is the type check; the Vite+ checker is off.
- `npm test`: `vp test run` (Vitest through Vite+).

Formatting and lint are configured in `vite.config.ts` (no semicolons, print width 200, the `vite-plus` oxlint plugin). There is no npm script for them.

## Conventions and traps

- Adding or removing a synced repository is a YAML edit to `syncer-action.config.yml`. Do not change the workflow file for that.
- Paid shares are off by default (`providers.pan123.paidShareEnabled: false`). Do not switch them on without the user asking; the paid URL needs `NETDISK_123PAN_UID`.
- The `releaseSelector` option is still parsed but no longer affects where metadata is written.
- Metadata keys are `<prefix>/index.json` and `<prefix>/<owner>/<repo>/manifest.json`. Other applications read them, so do not rename them without a contract change.
- `sync-main.yml` needs the `GH_SYNC_TOKEN` secret, and it never force-pushes. Do not add `--force` or `--mirror`.
- This repository's workflow form is `local-hub-source`. Commit on `main` and push to `origin` (the NAS). The hub relays to GitHub. Never push to the GitHub remote directly.
- Do not commit credentials. The secrets are named in the README; their values never go into files, logs or commit messages.
- `.deja/`, `.vitest/`, `coverage/`, `node_modules/` and `.runtime/` are git-ignored; do not add them.
