---
title: "ADR-0019: Unified .sidra/ Portable Bundle & Config Schema v3"
status: deprecated
superseded_by: "0026"
updated: 2026-11-23
summary: Menyatukan 3 jalur konfigurasi menjadi UnifiedConfigEngine Schema v3 (Zod) & bundel .sidra/; disupersede penuh ke 4-Scope Manifest v4 oleh ADR-0026.
---

# ADR-0019: Unified `.sidra/` Portable Bundle & Config Schema v3

- **Status:** Superseded by ADR-0026 (`v0.1.9`)
- **Tanggal:** 2026-11-21 (disupersede 2026-11-22)

### Ringkasan Keputusan Historis (Tombstone)
Menghapus split-brain konfigurasi lama dengan memperkenalkan `UnifiedConfigEngine`, `.sidra/config.json` Schema v3 (Zod), isolasi `.sidra/workspace-state.json`, dan paritas driver FS/IDB/ZIP. Kontrak aktif saat ini telah ditingkatkan menjadi **4-Scope Config Separation & Vault Manifest v4** di [ADR-0026](0026-four-scope-config-separation-and-manifest-v4.md) agar Fork tidak menimpa preferensi pribadi Scope A pengguna.
