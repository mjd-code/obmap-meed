---
title: "ADR-0011: 6-Layer Cascading Config & Unified Theme Engine"
status: deprecated
superseded_by: ["0020", "0026"]
updated: 2026-11-23
summary: Resolusi konfigurasi 6 lapis & token tema lintas DOM/CM6/Canvas2D; disempurnakan penuh oleh ADR-0020 (Token --sidra-*) dan ADR-0026 (4-Scope Config).
---

# ADR-0011: 6-Layer Cascading Config & Unified Theme Engine

- **Status:** Superseded by ADR-0020 & ADR-0026
- **Tanggal:** 2026-11-20 (disupersede 2026-11-22)

### Ringkasan Keputusan Historis (Tombstone)
Menetapkan resolusi cascading config (`system -> org_policy -> vault -> user -> leaf -> session`) dan `applyThemeToDOM` dengan validasi kontras WCAG AA serta sinkronisasi Canvas2D. Model tema dan pemisahan scope portabel kemudian digantikan kontrak aktif pada [ADR-0020](0020-sidra-design-tokens-font-engine-and-theme-studio.md) (`--sidra-*`, Font Engine) dan [ADR-0026](0026-four-scope-config-separation-and-manifest-v4.md) (4-Scope Config).
