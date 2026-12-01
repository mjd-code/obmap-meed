---
title: Brand System — Bidara Emblem, Loader & Default Theme
status: done
updated: 2026-11-24
summary: Kanonikal emblem Bidara (`sidra-loader.svg`), generator aset `public/`, `SidraLoader` (`lottie` default vs `progression`), dan palet bawaan Sidra Midnight / Daylight Paper.
---

# Sistem Brand & Tema Sidra

- **Single Vector Source:** `public/animations/sidra-loader.svg` (spiral Bidara 5-cabang). Jalankan `node scripts/brand/build-brand-assets.mjs` untuk menghasilkan ke-12 aset `public/` (`logo.svg`, `favicon.*`, `apple-touch-icon.png`, `pwa-*`, `safari-pinned-tab.svg`, `og-image.png`) dengan total < 200 KB. Inline UI memakai `<SidraBrandMark />`.
- **Unified Loader (`SidraLoader`):** Default memakai lazy `lottie-web/build/player/lottie_light` (`vendor-lottie`) + `/animations/sidra-loader.json`; pada progres *determinate* (`0–100%`), logo mekar dari tengah pudar ke jernih (`f0 → f108`). Pengguna dapat memilih `progression` melalui Scope A `appearance.accessibility.loader_style` di Settings → Appearance (`localStorage['sidra:loader-style']`).
- **Tema Bawaan:** `sidra-midnight` (`#0E1612` / Mint `#76C893` / Sage `#438D68`) & `daylight-paper` (`#F4EFE6` / Forest `#2E6F4E`), font UI `Plus Jakarta Sans`.
