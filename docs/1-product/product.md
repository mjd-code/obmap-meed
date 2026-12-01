---
title: Product Constitution v2 — Filosofi, Ontologi 5-Lapis, Kontrak Mode & Positioning Sidra
status: done
updated: 2026-11-23
summary: Konstitusi produk Sidra v2 — prinsip inti, taksonomi 5-lapis ortogonal, Interface Profile Scope A, 4 mode, 5 persona, Companion .md Notes, dan 3 Anti-Bloat Guardrails.
---

# Konstitusi Produk Sidra (v2)

**Sidra** (`sidra-app`, `sidra.app`) adalah **Local-First Visual Knowledge OS & Honest Social Knowledge Network** berbasis berkas Markdown (`.md`), konfigurasi portabel `.sidra/`, graf deterministik Canvas2D, Essential VCS, serta mode belajar terpandu (*Study*).

> **Filosofi Inti:** *"Plaintext Sovereignty at the Root. Orthogonal Views in the Middle. Behavioral Modes on Top. Honest Knowledge Network at the Edge."*
> **Motto:** *"Capture Freely. Map Visually. Publish with Rigor. Learn Without Lock-in."*

---

## 1. Tujuh Prinsip Konstitusional (Tidak Ternegosiasikan)

1. **Plaintext Sovereignty & Local-First Forever Free:** Berkas `.md` + YAML Frontmatter adalah *Single Source of Truth* konten. Penyimpanan lokal (File System Access API & IndexedDB), identitas `/@:username`, sitasi lintas-vault, dan Fork gratis selamanya.
2. **Strict Orthogonality (One Word = One Concept):** Data, Mode, View, Canvas Layout, dan Public Format adalah **5 lapisan terpisah** ([ADR-0023](../3-architecture/decisions/0023-five-layer-orthogonal-taxonomy-and-lens-retirement.md)) yang dilarang saling mencemari nama atau tanggung jawabnya.
3. **Behavioral Modes, Not Cosmetic Labels:** `Workspace Mode` (`Freeform`, `Atlas`, `Studio`, `Study`) **wajib** mengendalikan permukaan default, panel kontekstual, kontrak YAML, aturan *conditioning*, dan alur aksi nyata di `/editor` ([ADR-0024](../3-architecture/decisions/0024-behavioral-workspace-mode-contracts-and-priority-order.md)) tanpa pernah mengunci atau merusak berkas `.md`.
4. **Personal Comfort ≠ Portable Vault Contract:** Kenyamanan pribadi (tema, font, a11y, hotkeys, bahasa UI `en`/`id`, Chrome, & **`Interface Profile`**) milik **User Preferences (Scope A)**; struktur pengetahuan (mode, YAML schema, template, aturan Study, default kanvas) milik **Vault Manifest `.sidra/config.json` v4 (Scope B)** ([ADR-0026](../3-architecture/decisions/0026-four-scope-config-separation-and-manifest-v4.md), [ADR-0030](../3-architecture/decisions/0030-interface-profiles-compact-chrome-and-omnibar.md)). Mem-fork vault **tidak pernah** menimpa kenyamanan pribadi pengguna, serta mendukung format media kaya (PDF/EPUB/audio/video/gambar) lewat **Companion `.md` Note** ([ADR-0031](../3-architecture/decisions/0031-multiformat-companion-annotations-and-self-directed-learning.md)).
5. **Progressive Disclosure (`< 90 detik` hingga Infinite Ceiling):** Pemula produktif tanpa friksi lewat `< 65KB` Live Sandbox, *5-Persona Intent Onboarding*, **`Workspace Setup`** (`workspace_setup`: `Quick Setup` + `Full Setup`), **`Interface Profile` (`Minimal|Balanced|Pro|Custom`)**, **`Workspace Settings`** (`Setup 1 · Personal 8 · Vault 8`), kontrol cepat TopBar `Layout` & Header `Aa · Reading & Writing` (subset murni), Compact Chrome, Omnibar `Ctrl/Cmd+K`, & `<HelpHint />` ([ADR-0028](../3-architecture/decisions/0028-progressive-ux-english-first-i18n-helphint-and-templates.md), [ADR-0030](../3-architecture/decisions/0030-interface-profiles-compact-chrome-and-omnibar.md), [ADR-0033](../3-architecture/decisions/0033-settings-philosophy-zone-contracts-and-hierarchical-publishing.md)); sementara *power user* memakai profil `Pro` dan editor JSON portabel penuh (`personal_advanced` ↔ `vault_advanced`).
6. **Honest Metrics, Achievements & Zero Theater (Anti-Watermelon Law):** Dilarang keras menaruh ilustrasi SVG statis sebagai "graf interaktif", angka `0`/hardcoded sebagai metrik sosial, kontrol mati (*dead toggle*), atau menandai spec `done` saat implementasinya belum nyata ([ADR-0029](../3-architecture/decisions/0029-anti-watermelon-governance-coupling-and-bundle-budgets.md)); rekognisi profil (`Achievement Badges`, `Community Trophies`, `Topic Flairs`) wajib *server-computed provenance* bebas streak toksik & vanity karma ([ADR-0034](../3-architecture/decisions/0034-honest-epistemic-achievements-badges-and-roadmap-resequencing.md)).
7. **Human-First Stewardship & Granular Sovereignty:** **`Publish`** hierarkis (`vault|folder|note` + Safety Gate privasi & *Preview as Public*), **`People & Links`**, Checkpoint, Visual Diff, Fork (selalu ke Vault baru), & `Change Proposal` (`KMR`) berjalan bebas friksi Git CLI dengan otorisasi simetris `PolicyEngine` ↔ `Postgres RLS`.

---

## 2. Taksonomi 5 Lapis Ortogonal

```mermaid
flowchart TB
    L1["1. DATA LAYER (Unopinionated Plaintext)<br/>Vault (Repository) -> Folder & Note (.md + YAML) -> Block & Link"]
    L2["2. WORKSPACE MODE (Vault Behavioral Contract · Priority Order)<br/>1. Freeform -> 2. Atlas -> 3. Studio -> 4. Study (Author vs Learner)"]
    L3["3. WORKSPACE VIEWS (Working Surfaces in /editor)<br/>Document (CM6) | Canvas (1 Unified Canvas2D) | Explorer Views (Table · Cards · Tree)"]
    L4["4. CANVAS LAYOUT / SOLVER (Strictly inside Canvas View)<br/>Organic: Free-Force | Structured: Mindmap · Org · Timeline · Fishbone · Argument Map · Skill Tree"]
    L5["5. PUBLIC FORMAT (Published Output on /@user & /explore)<br/>Knowledge Atlas | Publication | Course | Starter Template"]

    L1 --> L2 --> L3 --> L4
    L1 --> L5
```

- **Satu Pintu Visualisasi:** *Graph*, *Mindmap*, dan *Deep Explorer* dilebur menjadi **1 `Canvas` View** (Canvas2D interaktif penuh dengan Layout Switcher & filter *Group By*) + **`Explorer Views`** (`Table`, `Cards`, `Tree`) ([ADR-0025](../3-architecture/decisions/0025-unified-canvas-and-explorer-views-architecture.md)).

---

## 3. Kontrak Perilaku & App-Flow Empat Mode (Prioritas: `Freeform → Atlas → Studio → Study`)

| Dimensi | 1. **`Freeform`** *(Priority #1)* | 2. **`Atlas`** *(Priority #2)* | 3. **`Studio`** *(Priority #3)* | 4. **`Study`** *(Priority #4)* |
| :--- | :--- | :--- | :--- | :--- |
| **Fokus & Peran** | PKM personal bebas friksi | Pemetaan konsep, argumen & sintesis riset | Penulisan esai, seri, monograf siap terbit | Merancang kurikulum (**Author View**) & belajar terpandu (**Learner View**) |
| **Permukaan Default** | Document Editor + quick Free-Force Canvas | **Canvas-First** (Structured Map + Inspector kanan) | **Document-First** (Focus CM6 + Chapters + Live Reader Preview) | • *Author:* Tree / Skill Tree + Rule Inspector<br/>• *Learner:* Guided Document + Progress Strip + Checkpoint Dock |
| **Canvas Layout Default** | `free-force` (D3) | `mindmap` / `argument-map` (deterministik) | `timeline` (opsional seri/bab) | `org-chart` + subtree `timeline` / `skill-tree` |
| **Kontrak YAML** | **Nol wajib** (`tags` opsional) | Soft: `claim_type`, `epistemic_status`, `sources[]` | Editorial: `editorial_status`, `slug`, `summary`, `license` | Curriculum: `study_level`, `prerequisites[]`, `checkpoint` *(progres murid di `learner_progress`, BUKAN di `.md` kursus!)* |
| **Conditioning / Gate** | None (bebas penuh) | Soft synthesis hints (orphan & unlinked claims) | Pre-publish editorial checklist (slug, summary, broken links) | Sequential conditioning (`guided_gate \| soft_preview \| strict_lock`) **hanya aktif di Learner View** |
| **App-Flow** | Capture → Link `[[...]]` → Free-Force Canvas | Sources → Draft Claims → Map on Canvas → Publish **Atlas** | Outline → Write Focus → Check + Preview → Publish **Publication** | *Author:* Build Tree → Rules → Publish **Course**<br/>*Learner:* Enroll → Study → Checkpoint / KMR → Mastery |
| **Output Publikasi Default** | Bebas per vault/note | **`atlas`** (Canvas + Reader) | **`publication`** (TOC + Reading + Citations) | **`course`** (Public Syllabus + Enroll CTA) |

---

## 4. Lima Persona, Tiga Guardrail Anti-Bloat & Identitas Sosial Jujur

- **Lima Persona Utama & Pemetaan Awal (`< 90s` · *English-first `en`/`id`*):**
  1. **Writer / Journalist** → `Interface Profile: Minimal` + `Studio` Mode.
  2. **Researcher / Academic** → `Balanced` + `Atlas` Mode (Typed Citations `cites|supports|refutes|extends`, BibTeX, PDF/EPUB Companion Notes).
  3. **Teacher / Educator** → `Balanced` + `Study` Mode (`Author View` & `course`).
  4. **Self-Directed / Internet Learner** → `Minimal` + `Study`/`Freeform` (*Self-enroll*, Prerequisite Map, Spaced Repetition Scope C, Wikipedia/Web Importer).
  5. **PKM Power User & Developer** → `Pro` + `Freeform` (dock penuh, Omnibar `Ctrl/Cmd+K`, Advanced Settings, `@sidra/sdk`).
- **Tiga Guardrail Anti-Bloat (`ADR-0030`):** Setiap fitur baru wajib: (1) melayani minimal 1 persona di atas, (2) tidak membebani **`Interface Profile: Minimal`**, dan (3) tidak pernah memutasi berkas `.md`/biner asli pengguna tanpa persetujuan.
- **Identitas Sosial Jujur ([ADR-0027](../3-architecture/decisions/0027-honest-profile-explore-and-study-lms-entity-ontology.md)):** Memisahkan tegas **Vault** ≠ **Published Work (`Works`, versioned `?v=N`)** ≠ **Courses Taught** ≠ **My Learning** (private-by-default) ≠ **Citations** (`Cited By` masuk semantik vs `References` keluar nyata) & **Topic Hub** (`topic:<slug>`).
- **Explicit Non-Goals:** Bukan papan manajemen proyek korporat (*office-board-central* seperti Trello/Asana); tidak mem-paywall kedaulatan lokal, `/@:username`, sitasi, maupun Fork; tidak menimpa preferensi pribadi saat Fork; tidak menampilkan metrik/SVG placeholder palsu.

---

## 5. Enam Sistem Referensi (6-DNA) & Matriks Kompetitif

1. **Obsidian:** Plaintext `.md` + YAML, `[[wikilinks]]`, penyimpanan lokal, multi-pane workbench, mode `Freeform`, & `@sidra/sdk`.
2. **Nodus Research:** Mode siap pakai (`Atlas`, `Studio`, `Study`), referensi/PDF/sitasi, & Native BYO-AI / Local Ollama (Fase 7).
3. **XMind:** Solver deterministik bebas-tabrakan (`Mindmap`, `Org`, `Timeline`, `Fishbone`, `Argument Map`, `Skill Tree`), Boundary/Summary.
4. **Notion:** Derived `Explorer Views` (`Table`, `Cards`), komentar blok, & kolaborasi tanpa lock-in biner/JSON.
5. **Wikipedia:** Indeks terbuka `/explore`, Dual-Pane Atlas + Reader, & riwayat revisi transparan.
6. **LinkedIn × ResearchGate × GitHub:** Identitas `/@:username`, sitasi `[[@user/vault/note]]`, Fork bersih ke vault baru, & `KMR`.

| Dimensi Teknis | Obsidian | Nodus | Notion | XMind | Wikipedia | RG / GitHub | **Sidra** |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Plaintext Sovereignty & 4-Scope Config** | Tinggi | Menengah | Tertutup | Biner | Publik | Git CLI | **FS/IDB + Vault Manifest v4 (Fork-Safe)** |
| **Behavioral Modes (`< 90s`)** | Rakit plugin | Tinggi | Template manual | Template peta | Tidak | Tidak | **`Freeform → Atlas → Studio → Study`** |
| **Unified `Canvas` + `Explorer Views`** | Force 2D | Graph/Notes | Table/Board | Deterministik | Tidak | Tidak | **1 Canvas2D + Table/Cards/Tree + Group By** |
| **Study (Author vs Learner LMS)** | Plugin | Modul riset | Manual | Tidak | Tidak | Terpisah | **Tree Kurikulum + Learner Progress Terpisah** |
| **Essential VCS + Granular Access** | Eksternal | Minimal | Share Page | Tidak | Wiki rev | Git CLI | **Snapshot/Diff/Fork/KMR Vault & Node** |
| **Public Formats (`/@:username`)** | Berbayar | Terbatas | Link acak | Ekspor file | Publik | Terpisah | **Gratis: `atlas`/`publication`/`course`/`template`** |

### North Star Metric & Target Kinerja
- **North Star Metric:** **Weekly Active Knowledge Connections (`WAKC`)** — jumlah unit pengetahuan yang dibuat, dipetakan deterministik di Canvas, disitasi lintas-vault, atau di-*fork* per minggu.
- **Target Teknis & Adopsi:** *Time-to-First-Value* `< 90 detik`; Landing Sandbox `< 65 KB` gzip; Entry JS `< 350 KB` (`v0.2.0`) → `< 250 KB` (`v1.0.0`); Canvas2D `60 FPS` pada `2.000` node; LCP `< 2.0 detik`; Activation `>= 35%`; D7/D30 Retention `>= 40% / 22%`.
