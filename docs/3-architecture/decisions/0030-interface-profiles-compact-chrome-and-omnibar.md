---
title: "ADR-0030: Interface Profiles (Scope A), Compact Chrome & Omnibar"
status: done
updated: 2026-11-23
summary: Menambah lapisan Interface Profile di Scope A (Minimal, Balanced, Pro, Custom), Compact Editor Chrome, Hover Preview, Omnibar Ctrl/Cmd+K, 5-Persona Onboarding, dan 3 Anti-Bloat Guardrails.
---

# ADR-0030: Interface Profiles (Scope A), Compact Chrome & Omnibar

- **Status:** Implemented (`v0.3.2`–`v0.4.0`: Compact Chrome & Omnibar Fase 3A, Interface Profiles & Customizer Fase 3B, 5-Persona Onboarding Fase 3C)
- **Tanggal:** 2026-11-23

### Konteks Masalah
Pengguna memiliki preferensi kepadatan antarmuka berbeda: penulis dan pemelajar otodidak membutuhkan permukaan baca/tulis tenang bebas gangguan, sedangkan pengguna PKM *power user* menyukai seluruh dock, ribbon, inspector, dan kontrol graf Sidra yang lengkap. Jika kepadatan UI dicampur ke `Workspace Mode` (Scope B), *Fork* akan merusak kenyamanan pribadi pengguna dan melanggar prinsip *One Word = One Concept*.

### Keputusan yang Diambil
1. **`Interface Profile` di Scope A (`UserPreferencesStore` · Fase 3B):**
   - Mendukung `Minimal`, `Balanced` (default), `Pro` (seluruh dock, ribbon, & inspector penuh utuh), dan `Custom` (otomatis aktif saat toggle via kontrol **in-place *"Customize this surface"*** pada panel/bar).
   - Ortogonal terhadap `Workspace Mode` (Scope B) maupun `Workspace View` (Scope C), dan **tidak pernah ikut ter-fork**.
2. **Compact Editor Chrome & Omnibar (Fase 3A–3B):**
   - `EditorPropertiesPanel` & `EditorModeContractBar` mendukung ringkasan 1-baris *collapsible*, ditambah *Hover Preview Card* untuk `[[wikilinks]]` dan `[^footnotes]`.
   - **Universal Omnibar (`Ctrl/Cmd+K`):** Pencarian catatan/media, *Quick Capture*, ganti `Workspace Mode` / `Interface Profile` / bahasa `EN↔ID`, buat catatan dari template, dan sitasi lintas-vault `[[@handle/vault/note]]`.
3. **5-Persona Intent Onboarding (`< 90s` · Fase 3C):** Memetakan tujuan awal -> *(Interface Profile, Workspace Mode, Starter)*: *Writer* (`Minimal`+`Studio`), *Researcher* (`Balanced`+`Atlas`), *Teacher* (`Balanced`+`Study`), *Self-Directed/Internet Learner* (`Minimal`+`Study`/`Freeform`), *PKM Power User* (`Pro`+`Freeform`).
4. **Tiga Anti-Bloat Guardrails (Wajib):** Setiap fitur baru wajib (1) melayani minimal 1 persona, (2) tidak membebani `Interface Profile: Minimal`, dan (3) tidak memutasi berkas `.md`/asli pengguna tanpa persetujuan eksplisit.

### Konsekuensi & Verifikasi
- Mengakomodasi preferensi minimal maupun *power-user* tanpa menghilangkan fitur eksisting (*Zero Feature Deletion*), diverifikasi di Fase 3 via `settings-hub.md`, `editor.md`, `onboarding.md`.
