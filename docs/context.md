---
title: Sidra Runtime Context, Audit Baseline & Next Tasks
version: 0.5.8
stage: stage_2_community_beta
branch: main
status: partial
updated: 2026-12-01
summary: Konteks runtime Sidra aktif: Docs v2.1 + ADR-0033/0034, Stage 2 (5D-5I), Stage 3 (6A-6D), & Final Stage 7 (AI/Billing) menuju v1.0.0.
---

# Konteks Aktif Sidra (`Fase 0–7` → `v1.0.0`)

Sidra menegakkan [Konstitusi Produk v2](1-product/product.md) (`ADR-0023`–`0034`, [Arsitektur Sistem](3-architecture/overview.md)), **Docs v2.1** (`docs/_generated/graph.json`), serta sistem fase tunggal **`Fase <Angka><Huruf>` (`Fase 0–7`)** pada [Master Roadmap](1-product/roadmap.md):
- **Taksonomi 5-Lapis Ortogonal + `Workspace Settings` (`ADR-0023`, `ADR-0033`):** `Data` · `Workspace Mode` (`Freeform|Atlas|Studio|Study`) · `Workspace View` (`Document|Canvas|Explorer Views`) · `Canvas Layout` · `Public Format` · plus `Interface Profile` (`Minimal|Balanced|Pro|Custom`) & **`Workspace Settings`** (`Setup 1: workspace_setup · Personal 8 · Vault 8`).
- **4-Scope Config (`ADR-0026`):** `Personal` Scope A (`personal_advanced` · `sidra-preferences.v4.json`) ≠ `Vault` Scope B (`.sidra/config.json` v4 · `vault_advanced`) ≠ Scope C (`workspace-state.json`, `SidraAssetsDB`) ≠ Server RLS Scope D.
- **Anti-Watermelon & Evidence-Gated (`ADR-0029`, `ADR-0032`, `ADR-0034`):** `23` spec tervalidasi (`phases:` cocok `roadmap.md`); `applied` wajib `artifact_work_id` (`CHECK`), `mentor` read-only, AI/Billing di **Fase 7 (`v0.9.0–v0.9.5`)**.

<!-- GENERATED:START:ACTIVE_METRICS -->
- **App Version:** `0.5.8` (`v0.5.8`) · **Stage:** `stage_2_community_beta`
- **Roadmap Progress:** 25 shipped phases · **Next Active Phase:** `5F` (`v0.5.8`)
- **Specs Indexed:** 23 specs (13 done, 7 partial, 2 planned, 1 idea)
<!-- GENERATED:END:ACTIVE_METRICS -->

### Antrean Rilis Lintas Stage (Status Aktual Terpantau di `roadmap.md`)

- **Stage 2 (`5D`–`5I` · `v0.5.6–v0.5.11`):** `5D` Workspace Setup/Settings · `5E` Share/Access/Versions & Hierarchical Publishing · `5F` `100%` UI i18n EN/ID (`HardcodedUiStringGuard`), lazy `vendor-cm6`, RLS SQL Contracts + Playwright E2E · `5G` Epistemic Achievement Badges ([`achievements-and-badges`](2-specs/achievements-and-badges.md)) · `5H–5I` Study Flow & Opt-in I/O + Feynman.
- **Stage 3 & Final Stage (`6A`–`7C` · `v0.6.0–v1.0.0`):** `6A` Teamspaces + Study Roles + Yjs → `6B` REST/MCP API + Verified SDK → `6C` Async Pods & Pruning → `6D` Perf/WCAG/Security → **`7A` Local AI** → **`7B` Dynamic Billing** → **`7C` Commercial GA**.
- **Runtime Guard:** Selalu jalankan test via `npx vitest run` / `npm run verify` (bukan `bun test`). Jangan pop `wip-lottie-loader` stash selama fase `5D`–`5G`.
