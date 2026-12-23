# ARC encrypted data backups — December 22, 2026

Backup captured at 22:26 Philippine time on December 22. This private repository contains **ciphertext only**; the AES-256-GCM key is held separately by the owner and is never stored in Git, its history, or logs. This is yesterday's verified backup, not a confirmed December 23 capture.

## Full authoritative application backup

The `full/` directory contains 50 complete ciphertext parts covering 51 tables and 102 media objects. The `manifest.json` records part size, SHA256 and Git blob SHA, plus final encrypted archive checksum and byte count. Parts are ordered slices of one encrypted archive; they are not separately decryptable.

```sh
cd data-backups/2026-12-22
python3 restore_cipher_parts.py full/manifest.json ARC-Full-Data-2026-12-22.tar.gz.arcenc
# Owner provides the separate key. Keep it out of this repository.
python3 arc_restore_cipher.py verify ARC-Full-Data-2026-12-22.tar.gz.arcenc /path/to/owner-controlled-key.hex
```

If authorized to decrypt in an isolated secured staging environment, use the helper's `decrypt` mode with a new output filename. Requires Python 3.11+ and the cryptography package. Never decrypt into a shared folder or restore to production without owner's explicit approval.

## Encrypted SQLite reconstruction

The `database/` directory has six complete ciphertext parts and its own manifest. This SQLite reconstruction of the same export has 51 tables, 133,708 records, integrity check OK and zero foreign-key discrepancies. It is not a direct hosting-provider SQL dump, and excludes temporary auth/reset tables and payment proof image files. It is a secondary portability aid, not a substitute for the authoritative full application backup. Reassemble using:
```sh
python3 restore_cipher_parts.py database/manifest.json ARC-Database-2026-12-22.sqlite.gz.arcenc
```

Owner-only [Drive restore instructions and backup fallback](https://docs.google.com/document/d/1YaQuFzmAEL8Ug4smWLueW-CtI7C9N8LC/edit). No access grants, live changes, credentials or keys are included in these commits. Keep the repository private and do not give backup access to a hosting provider or developer until the owner authorizes their access.
