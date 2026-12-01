---
title: Git-Branch Workflow, Anti-Ambiguity Pre-Flight & Token Efficiency
status: done
updated: 2026-11-22
summary: Alur pengembangan otomatis berbasis Auto-Triage, 7-Point Anti-Ambiguity Pre-Flight LLM, Hybrid Gate, Git Branch, dan aturan hemat token.
---

# Git-Branch Workflow & Anti-Ambiguity Pre-Flight

Seluruh pengembangan dan eksperimen berjalan langsung pada `src/domains/` melalui **Git Branch** terisolasi dengan **Auto-Triage & Hybrid Approval Gate**.

### 7-Point Anti-Ambiguity Pre-Flight (Wajib Bagi Agen AI LLM)

Sebelum menulis satu baris kode pun, agen AI **wajib** memastikan seluruh 7 titik berikut terpenuhi:
1. **Satu Kata = Satu Konsep:** Cek `glossary.md` — pisahkan `Vault`, `Workspace Mode`, `Workspace View`, `Canvas Layout`, & `Public Format` (dilarang memakai `"Lens"` ganda atau `Academy` mode).
2. **Scope Konfigurasi Benar:** Preferensi pribadi masuk `UserPreferencesStore` (Scope A); kontrak portabel masuk `.sidra/config.json` v4 (Scope B); state volatil/`app.storage` masuk Scope C; otorisasi server masuk Postgres RLS (Scope D).
3. **Zero Theater:** Dilarang menaruh SVG statis palsu, angka placeholder, atau dead toggle UI.
4. **Genuine Done Gate:** Dilarang menaikkan status spec ke `done` sebelum seluruh `AC-*` memiliki test nyata (tidak boleh `tests: none:`).
5. **Mode Contract Utuh:** Setiap kerja mode (`Freeform -> Atlas -> Studio -> Study`) wajib menyambungkan perilaku nyata ke `/editor` serta menjaga isolasi *Author vs Learner* pada `Study`.
6. **English-First i18n & `<HelpHint />`:** Setiap teks UI baru wajib lewat kamus `en`/`id` (default `en`) dan kontrol konseptual baru wajib dilengkapi `<HelpHint />`.
7. **Small-Batch & No Unauthorized Push:** Kerjakan tepat 1 sub-fase sesuai [`roadmap.md`](../1-product/roadmap.md), verifikasi `npm run verify && npm run build`, dan dilarang `git push` tanpa perintah eksplisit.

### Protokol Auto-Triage & Hybrid Gate

```text
[Triage Card]
- Jalur       : exp | feat | fix | docs | refactor
- Branch      : <type>/<slug> (dari main)
- Dampak Docs : Ditahan dulu (exp) | Update docs/2-specs/<fitur>.md (feat) | Minimal
- Target Versi: Ditahan di branch | vX.Y.Z (PATCH/MINOR)
Lanjut?
```

| Jalur | Branch | Gate Approval | Alur Eksekusi Otomatis |
| :--- | :--- | :---: | :--- |
| **A. Terencana** | `feat/<slug>` | **2-Gate** | Gate 1 → `npm run work:start -- --type feat --slug <slug>` → kerja sesuai `AC-*` → review → Gate 2 → `npm run work:ship` |
| **B. Eksperimen** | `exp/<slug>` | **2-Gate** | Gate 1 → `npm run work:start -- --type exp --slug <slug>` → eksperimen bebas → review → Gate 2: update spec lalu `work:ship -- --type feat --specs ...` atau `exp:abort [--archive]` |
| **C. Cepat** | `fix/*` / `docs/*` / `refactor/*` | **1-Gate** | Gate 1 → `work:start` → kerja & commit → bila `npm run verify` hijau & scope tidak melebar, langsung `work:ship` (`PATCH`). |

### Perintah Lifecycle & Snapshot
- `npm run work:start -- --type <type> --slug <slug>` · `npm run work:ship -- --type <type> ...` · `npm run exp:abort [--archive]`
- **Worktree Snapshot:** `git worktree add ../sidra-<tag> <tag>` untuk membandingkan versi lama secara paralel.
- **Mode Diskusi:** Saat pengguna hanya berdiskusi/review, dilarang memodifikasi kode, docs, atau status git.
