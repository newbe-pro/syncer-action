# syncer-action

`syncer-action` runs GitHub Release to 123Pan synchronization directly inside GitHub Actions. The repository list and sync behavior are stored in-repo as YAML, while release metadata is stored as JSON objects in a Cloudflare R2 bucket so other applications can continue reading the same `manifest.json` and `index.json` contract.

## Required Secrets

123Pan:

- `NETDISK_123PAN_CLIENT_ID`
- `NETDISK_123PAN_CLIENT_SECRET`
- `NETDISK_123PAN_UID`

Cloudflare R2 (metadata storage):

- `R2_ACCESS_KEY_ID`
- `R2_SECRET_ACCESS_KEY`

GitHub:

- `GITHUB_TOKEN` is provided automatically in Actions as `${{ github.token }}`
- The workflow declares `contents: write` and `actions: write`

## Config File

The sync target list is stored directly in this repo at `syncer-action.config.yml`. Adding or removing synchronized repositories only requires editing that YAML file; the workflow file does not need per-repository changes.

You can start from [syncer-action.config.example.yml](./syncer-action.config.example.yml). JSON is still accepted as a compatibility fallback, but YAML is the default.

```yaml
metadataStorage:
  prefix: release-sync
  releaseSelector: latest-draft
concurrency:
  workflowMaxParallel: 2
  maxParallelAssets: 2
assetBlacklistPatterns:
  - "*.yaml"
  - "*.yml"
repositories:
  - owner: microsoft
    repo: PowerToys
    assetExcludePatterns:
      - "*symbols*"
    targets:
      - name: 123pan
        provider: 123pan
        targetDirectory: /syncer/powertoys

  - owner: PowerShell
    repo: PowerShell
    targets:
      - name: 123pan
        provider: 123pan
        targetDirectory: /syncer/powershell
```

`assetBlacklistPatterns` is always seeded with `*.yaml` and `*.yml` and may
contain additional case-insensitive filename glob patterns. Matching assets are
reported as `skipped` before download, upload, or share processing.

`prefix` defaults to `release-sync`. `releaseSelector` is still accepted and only supports `latest-draft`, but the R2 metadata store does not read a release, so it has no effect on where metadata goes.

`targetDirectory` is the remote base directory. The runner appends the current `releaseTagName`, so `/syncer/powertoys` becomes `/syncer/powertoys/v0.90.0` during upload.

For upload deduplication, the runner reuses a manifest record when its status is
`synced`, its asset metadata is unchanged, and it has both a `remoteFileId` and
`shareUrl` for the 123Pan file. A missing `sha256` no longer causes an already
synchronized asset to be uploaded again.

For the 123Pan provider, each successfully synchronized asset creates a regular share URL. Paid-share generation is controlled by `providers.pan123.paidShareEnabled` and defaults to `false`, so the sync stage does not call the paid-share API unless explicitly enabled. To restore paid shares, set this flag to `true` in `syncer-action.config.yml`; no code change is required. When enabled, the paid URL uses a fixed amount of 2 yuan and requires the `NETDISK_123PAN_UID` secret to build the official URL format.

Uploads use the 123Pan v2 create/slice/complete API. Requests include the
`Platform: open_platform` header and bearer authorization. The provider
validates names (under 255 characters and without `"\\/:*?|><`) and rejects
files larger than 10 GiB. Set `providers.pan123.singleStepUpload: true` for
the v2 multipart single-step endpoint; otherwise uploads use serial MD5
slices and completion polling.

After all eligible assets for a software finish uploading, the provider lists
its version directories and retains the ten newest by update time, creation
time, version name, and remote ID. Older directories are moved to the
123Pan recycle bin in batches of at most 100 IDs. Cleanup failures are
reported as a `cleanup` stage failure; uploads are never cleaned while they
are still in progress.

## Metadata Paths

Object keys in the R2 bucket (also serialized as `blobPath` in JSON):

- Per-software manifests: `<prefix>/<owner>/<repo>/manifest.json` (one file per repository; all release tags share this file)
- Root index: `<prefix>/index.json`

These JSON documents are written to R2, not committed back to the repository. The public base URL defaults to `https://syncer.hagicode.com` (`DEFAULT_R2_PUBLIC_ENDPOINT` in `src/metadata/r2-manifest-store.ts`). The `src/metadata/drafter-release-manifest-store.ts` module is no longer used by the runner; it is kept with its tests only.

## Workflow Usage

Dispatch `Release Sync` from the Actions tab:

1. Leave `repositories` empty to sync every repository listed in the config file.
2. Provide a subset such as `microsoft/PowerToys,PowerShell/PowerShell` when you only want selected repositories. Use the `targets` input in the same way to select target names.
3. Set `dry_run=true` to resolve the matrix and plan without uploading to 123Pan or writing metadata to R2.

## Local Commands

Requires Node.js 22 or newer (`engines` in `package.json`).

```bash
npm install
npm run plan
npm run sync -- --matrix-item '{"repositoryKey":"microsoft/PowerToys","targetName":"123pan"}'
npm run summarize
npm test
```

Environment variables for local runs:

- `GITHUB_TOKEN`
- `NETDISK_123PAN_CLIENT_ID`
- `NETDISK_123PAN_CLIENT_SECRET`
- `NETDISK_123PAN_UID` (only needed when paid shares are enabled)
- `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY`
- `R2_ENDPOINT` (optional; defaults to the endpoint in `src/metadata/r2-manifest-store.ts`)
