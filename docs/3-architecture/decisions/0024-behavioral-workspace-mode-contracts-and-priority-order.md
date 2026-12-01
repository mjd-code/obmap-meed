---
title: "ADR-0024: Behavioral Workspace Mode Contracts & Implementation Priority"
status: done
updated: 2026-11-22
summary: Mengunci kontrak perilaku nyata 4 Workspace Modes dengan prioritas Freeform -> Atlas -> Studio -> Study serta pemisahan tegas Author View vs Learner View pada Study Mode.
---

# ADR-0024: Behavioral Workspace Mode Contracts & Priority Order

- **Status:** Accepted & Implemented (Fase 2 · `v0.3.0`)
- **Tanggal:** 2026-11-22

### Konteks Masalah
Audit `v0.1.6` membuktikan `config.mode.primary_mode` hanya mengubah patch preset konfigurasi (tema/solver/YAML default) dan tidak pernah dibaca oleh `WorkspaceOrchestrator`, `EditorOrchestrator`, maupun `GraphOrchestrator`. Toggle `activeLens` di `WorkspaceStatusBar.tsx` juga merupakan kontrol mati (*dead toggle*), sedangkan mode `Academy` mengikat progres belajar ke frontmatter kursus milik author.

### Keputusan yang Diambil
1. **Urutan Prioritas Pengembangan:** **`1. Freeform` -> `2. Atlas` -> `3. Studio` -> `4. Study`**.
2. **`WorkspaceModeContract` Deklaratif:** Setiap mode wajib mengendalikan 8 dimensi runtime nyata di `/editor` (tanpa memodifikasi berkas `.md`):
   - **Permukaan Default & Layout:** `Freeform` (Document + quick Free-Force), `Atlas` (Canvas-first + Claim Inspector), `Studio` (Document-first Focus Editor + Chapters + Live Reader Preview), `Study` (`Author View` Curriculum Tree/Canvas vs `Learner View` Guided Reader + Progress Rail + Checkpoint Dock).
   - **Kontrak YAML & Validasi:** `Freeform` nol wajib; `Atlas` soft-recommended (`claim_type`, `epistemic_status`, `sources`); `Studio` editorial (`editorial_status`, `slug`, `summary`, `license`); `Study` curriculum (`study_level`, `prerequisites`, `checkpoint`).
   - **Conditioning & Gate:** `Freeform` bebas penuh; `Atlas` orphan/unlinked hints non-blocking; `Studio` pre-publish editorial checklist; `Study` sequential conditioning **aktif hanya di `Learner View`**, dilarang mengunci `Author` saat menyunting.
   - **Docks & Output Publikasi:** Default dock panel dan default `Public Format` (`atlas`, `publication`, `course`) diturunkan dari kontrak mode.
3. **Pemisahan Progres Belajar:** Progres murid di `Study` Mode disimpan di `learner_progress` (`SidraAssetsDB` lokal pada `v0.3.0`, Postgres pada `v0.5.0`), dilarang keras menulis status kelulusan murid ke file `.md` kurikulum.

### Konsekuensi & Verifikasi
- Mengganti mode mengubah pengalaman kerja nyata namun tetap 100% lossless terhadap isi `.md`.
- Diverifikasi pada Fase 2 (`v0.2.3`–`v0.3.0`) lewat integration test switching 4 mode & isolasi `Study` Author vs Learner.
