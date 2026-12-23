# ARC v298 complete hosting content archive

This repository remains private. Owner-authorized hosting restoration content is stored as 25 binary parts in `hosting-content/`; these are exact byte ranges of one ZIP, not independently extractable archives. The clean source ZIP is separate. Do not make the repository or its contents public.

## Restore on a clean hosting workspace

1. Clone this private repository using authorization from its owner.
2. From the repository root, run `python3 restore_hosting_source.py --output arc-hosting-source` (Python 3.11+). This verifies every part, validates the merged ZIP SHA256, and extracts the clean source, hosting overlay and runtime supplement into a new directory.
3. `cd arc-hosting-source`; install dependencies using `npm run install:ci` and build using `npm run build`.
4. Use the host's own private configuration for required secrets and runtime database/object-storage bindings. Run schema migrations in an isolated staging database first; verify sign-in, protected content, quiz/lecture/video and membership flows. A source archive is not an export of live accounts, progress, payments, or uploaded media; no live records or credentials are included.
5. Refer to [owner-only hosting handoff](https://docs.google.com/document/d/1baKwxrr6lVx5z45tfmn0S519ouCy9UFl/edit) and existing BUILD-RESTORE.md. Do not change DNS or replace production solely from this archive.

## Contents

- 3,842 requested content/artwork files, including 1,830 protected binary artifacts and the complete manifest; all 1,829 manifest raw-file hashes independently match.
- 16 server catalog JSON files.
- All tracked web assets, companion assets, lectures, High Yield materials, raw web/data.json, sources and supplements.
- Supplemental runtime files `web/tos-checklist.json` and `web/downloads/ARC-Android-1.0.0.apk`.
- Restored version v298. Initial source commit 26776d4074f6910f65c97a1743b245608589edc9.

Merged overlay: 144,315,435 bytes, SHA256 `4b8851b7d208a3a5b2ca6e55a3bd5c59abec741cbfb054e3c31287f87d1ac003`. Source ZIP and part hashes are in the restore script.
