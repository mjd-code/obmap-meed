---
title: Automated Versioning, Local Git & Multi-Account Push
status: done
updated: 2026-11-22
summary: Standar SemVer mulai v0.0.0, ritme rilis sub-fase bertahap (PATCH vs --bump patch vs MINOR milestone), author sidra-dev, work:ship, rollback, squash, & backup .bundle.
---

# Versioning Otomatis & Tata Kelola Git Lokal

`package.json` adalah *Single Source of Truth* untuk nomor versi Sidra, dimulai bersih dari **`0.0.0`** pada branch `main` lokal dengan tag anotasi **`v0.0.0`**.

### Aturan SemVer & Ritme Rilis Sub-Fase (`scripts/version/lib.mjs`)

| Jenis Perubahan | Contoh | Flag pada `work:ship` / `release` |
| :--- | :--- | :--- |
| **Fresh Cutover Baseline** | **`v0.0.0`** | Commit awal bersih + tag `v0.0.0` |
| **Update Kode di Luar `roadmap.md` (`SUB-VERSION`)** | `0.5.7` → **`0.5.7.1`** → **`0.5.7.2`** | `--type feat --bump sub` *(wajib agar tidak menggeser jadwal versi fase `roadmap.md`!)* |
| **Docs / Fix / Refactor / Test (`PATCH`)** | `0.1.6` → `0.1.7` (`docs`) | `--type fix \| docs \| refactor \| test \| chore` |
| **Sub-Fase Fitur Terjadwal (`PATCH`)** | `0.2.0` → `0.2.1` (`2A`) | `--type feat --bump patch --phase <ID>` *(sub-fase dalam `roadmap.md`)* |
| **Milestone Fase Resmi (`MINOR`)** | `0.5.x` → **`0.6.0`** | `--type feat --phase <ID>` *(HANYA untuk fase milestone di `roadmap.md`!)* |
| **Checkpoint Lokal di `exp/<slug>` (`PRE-RELEASE`)** | `0.2.0-exp.canvas.1` | `npm run release -- --type exp` *(opsional, khusus branch `exp/*`)* |
| **Rilis Publik Pertama / Breaking (`MAJOR`)** | `0.9.x` → **`1.0.0`** | `--bump major` *(eksplisit atas persetujuan pemilik proyek)* |

> **Aturan Sub-Versi Off-Roadmap:** Pembaruan fitur/kode di luar fase `docs/1-product/roadmap.md` wajib di-ship sebagai sub-versi (`--bump sub`, mis. `0.5.7` → `0.5.7.1`, `0.5.7.2`) agar penomoran fase milestone (`0.6.0`, dst.) tetap utuh.

### Identitas Commit & Hook Penjaga

Jalankan sekali: `npm run git:setup` → mengunci `.git/config` ke `sidra-dev <dev@sidra.local>` & `.githooks/commit-msg` (mewajibkan Conventional Commits `<type>(<scope>): <deskripsi >= 5 karakter>`).

### Clean Squash Ship (`work:ship`) & Rilis (`release`)

- **Jalur utama (`feat/*`, `exp/*`, `fix/*`):**
  - Fitur di luar `roadmap.md`: `npm run work:ship -- --type feat --bump sub --area <domain> --summary "<ringkas>"` (`0.5.7` → `0.5.7.1`)
  - Fase `roadmap.md`: `npm run work:ship -- --type feat --phase <ID> --specs <doc> --summary "<ringkas>"`
  - Meng-squash branch, update `package.json`, `docs/context.md`, `docs/changelog/changelog.jsonl`, run `docs:build`/`docs:check`/`verify`, lalu membuat 1 commit + tag `vX.Y.Z[.N]` tanpa `git push`.
- **Rilis langsung (`npm run release`):** mendukung flag sama (termasuk checkpoint `exp/*`).

### Rollback & Squash Lokal (`assertCommitNotPushed`)

Diblokir otomatis bila commit/tag sudah di-push ke remote (`origin/*`); baseline `v0.0.0` dilindungi:
- `npm run release:rollback [-- --hard | --dry-run]` — batalkan rilis lokal terakhir (`--soft` pertahankan kode staged).
- `npm run release:squash -- --from v0.0.0 --type feat --area <domain> --summary "<ringkas>"` — gabung rentang rilis lokal secara atomik.

### Backup `.bundle` & Push Lintas Akun GitHub

1. `npm run git:backup` → menghasilkan `backups/sidra-v<version>-<YYYYMMDD>.bundle` (di-`.gitignore`, memuat semua branch lokal). Restore via `git clone backups/<file>.bundle <dir>`.
2. Push via GitHub Desktop (sign in akun tujuan `ahmeedjanki@gmail.com` / `jankimdst@gmail.com` → *Add Local Repository* → atur *Remote* → **Push origin** + tag).
