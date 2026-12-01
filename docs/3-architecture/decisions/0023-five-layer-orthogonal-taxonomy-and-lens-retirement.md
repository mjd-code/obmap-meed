---
title: "ADR-0023: 5-Layer Orthogonal Taxonomy & Retirement of Overloaded Lens"
status: done
updated: 2026-11-22
summary: Menetapkan 5 lapisan konseptual ortogonal (Data, Mode, View, Canvas Layout, Public Format) serta memensiunkan istilah Lens serba-guna dan Academy sebagai nama mode.
---

# ADR-0023: 5-Layer Orthogonal Taxonomy & Retirement of Overloaded `Lens`

- **Status:** Accepted / Active Constitution
- **Tanggal:** 2026-11-22

### Konteks Masalah
Pada `v0.1.6`, satu kata `"Lens"` dipakai untuk tiga konsep berbeda yang saling bertabrakan: `WorkspaceLensOverride` (mode kerja tab), `DeepExplorerViewKind` (tipe tampilan Graph/Diagram/Table/Cards), dan `PresentationLens` (format publikasi publik). Selain itu, `Academy` menjadi nama mode sekaligus membingungkan hubungan Author vs Learner, dan `VaultModeSelector.tsx` sebenarnya memilih storage driver (`Folder` vs `Cloud`), bukan workspace mode.

### Keputusan yang Diambil
Menetapkan aturan **One Word = One Concept** melalui **5 Lapisan Taksonomi Ortogonal**:
1. **Layer 1 · Data Layer:** *Unopinionated* plaintext (`Vault` -> `Folder` -> `Note` `.md` + YAML -> `Block` & `Link`).
2. **Layer 2 · Workspace Mode:** Kontrak perilaku kerja tingkat Vault (`Freeform`, `Atlas`, `Studio`, `Study`).
3. **Layer 3 · Workspace Views:** Permukaan kerja aktif di `/editor` (`Document`, `Canvas`, dan `Explorer Views`: `Table` | `Cards` | `Tree`).
4. **Layer 4 · Canvas Layout / Solver:** Pengaturan tata letak node **khusus di dalam `Canvas` View** (`Free-Force` organik vs `Mindmap`, `Org`, `Timeline`, `Fishbone`, `Argument Map`, `Skill Tree` deterministik).
5. **Layer 5 · Public Format:** Format penyajian saat diterbitkan ke `/@:username` & `/explore` (`atlas`, `publication`, `course`, `template`).

### Istilah yang Dipensiunkan
- `Active Workspace Lens` -> diganti `Workspace Mode` (level vault) & `Workspace View` (level tab).
- `Presentation Lens` -> diganti `Public Format`.
- `Academy` (sebagai nama Workspace Mode) -> diganti `Study` Mode (`course` tetap untuk Public Format).
- `Deep Explorer` (panel terpisah + SVG statis) -> dilebur oleh `ADR-0025` menjadi `Canvas` + `Explorer Views`.
- `VaultModeSelector` -> diganti nama menjadi `VaultStorageSelector`.

### Konsekuensi & Verifikasi
- Seluruh dokumentasi aktif (`docs/1-product/`, `docs/2-specs/`), kamus `glossary.md`, kamus i18n, dan kontrak tipe TypeScript di Fase 1–2 (`v0.2.0`–`v0.3.0`) wajib memetakan setiap istilah tepat ke satu lapisan di atas.
- Divalidasi oleh `npm run docs:check` (zero banned legacy terms) serta audit spec `workspace-modes.md`, `canvas-and-views.md`, dan `study-mode.md`.
