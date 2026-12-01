# Sidra Changelog

> GENERATED FILE — DO NOT EDIT MANUALLY. Sumber tunggal: `docs/changelog/changelog.jsonl`. Jalankan `npm run docs:build`.

<!-- GENERATED:START:CHANGELOG -->
### v0.5.8 (2026-12-01)

- **`fix`** (vault, graph, editor, workspace) — Hardening and stabilization: fix vendor-graph forwardRef PWA build crash, per-file serialized write queue, dense-canvas guard for 400+ notes, first-click edit toggle, Light Mode canvas palette, and mobile IME/drawer layout *(ID: `CHG-20261201-052`, verified: `tsc + vitest 75/75 (406) + lint + docs:check + build + Playwright preview 50/400-note`)*

### v0.5.7.2 (2026-11-24)

- **`feat`** (ui) — Unify 12 optimized Bidara brand and PWA icons from one SVG, make lazy lottie_light SidraLoader default with Scope A progression toggle, and align Sidra Midnight and Daylight Paper themes. *(ID: `CHG-20261124-051`, verified: `npm run verify`)*

### v0.5.7.1 (2026-11-24)

- **`feat`** (collaboration) — Replace Share Drawer with 2-tab Notion Share Popover/Modal, Obsidian 2-row icon-tab sidebars, Notion Page History + inline Visual Diff, consolidated Share & Publish SettingsHub, and note_revisions SQL migration *(ID: `CHG-20261124-050`, verified: `npm run verify`)*

### v0.5.7 (2026-11-24)

- **`feat`** (collaboration, community, vcs, settings, docs) — Fase 5E: Human-first Share/Access/Versions drawer, hierarchical folder publishing SQL, Safety Gate, Preview as Public, PublicReader hierarchy, & automatic roadmap/context sync *(ID: `CHG-20261124-049`, verified: `npm run verify`)*

### v0.5.6 (2026-11-24)

- **`feat`** (settings, workspace, editor) — Fase 5D: Workspace Settings (Setup 1·Personal 8·Vault 8), opt-in Workspace Setup with 4-surface live preview, Vault Overview portfolio, dual-scope JSON editor, unified WorkspaceLayoutPopover & Omnibar 17-item indexing *(ID: `CHG-20261124-048`, verified: `npm run verify`)*

### v0.5.5 (2026-11-24)

- **`fix`** (editor, auth, settings, workspace) — Obsidian auto/manual tables, unified live-edit/read table rendering, zero tab-switch buffering, and editor spacing/options fixes *(ID: `CHG-20261124-047`, verified: `npm run verify`)*

### v0.5.4 (2026-11-23)

- **`feat`** (editor, workspace, settings) — High-standard Reading-First File-Editor workbench with smart default reading/edit mode, fixed symmetric reading layout, overhauled interactive tables, craft Markdown rendering, multi-device UX, Scope A/C preferences, and 100% EN/ID i18n *(ID: `CHG-20261123-046`, verified: `npm run verify`)*

### v0.5.3 (2026-11-23)

- **`feat`** (vcs, collaboration, community, vault) — Fase 4D: Scoped Fork (full/selective/remix) and Non-Destructive Upstream Sync via vcsDiffEngine with restore points and Detach (closes Exit Gate Fase 4) *(ID: `CHG-20261123-045`, verified: `npm run verify`)*

### v0.5.2 (2026-11-23)

- **`feat`** (workspace, vault, graph) — Fase 5C: Scope C spaced repetition (Q::A/cloze), Quick Recall & Vitality Decay in Study Mode, plus Web Clipper & Wikipedia CC BY-SA importer *(ID: `CHG-20261123-044`, verified: `npm run verify`)*

### v0.5.1 (2026-11-23)

- **`feat`** (editor, workspace, settings) — Fase 5B: 6 official epistemic .md templates and soft source_tier selector in Atlas Inspector *(ID: `CHG-20261123-043`, verified: `npm run verify`)*

### v0.5.0 (2026-11-23)

- **`feat`** (vault, graph, metadata, workspace) — Fase 5A: 4-Layer Multiformat Media (PDF/EPUB/Audio/Video/Image), VaultMediaStorageService signed URLs, Companion .md deep anchors, Scope C derived_media_index, and lazy viewers *(ID: `CHG-20261123-042`, verified: `npm run verify`)*

### v0.4.6 (2026-11-23)

- **`feat`** (community, collaboration) — Fase 4C: Contextual Sparks (spark_intent), Proof-of-Work Lineage + Struggle Log, and real Skill Constellation (Mastery Tier + Vitality) *(ID: `CHG-20261123-041`, verified: `npm run verify`)*

### v0.4.5 (2026-11-23)

- **`feat`** (community, collaboration, dashboard, settings) — Fase 4B: Wire Profile/Explore/ShareDrawer to Fase 4 DB (?v=N snapshots), Topic Hub (topic:<slug>), 1-Click Cite (5 formats), and PublicReader TOC + Local Mini-Graph *(ID: `CHG-20261123-040`, verified: `npm run verify`)*

### v0.4.4 (2026-11-23)

- **`feat`** (auth, community, collaboration, settings) — Fase 4A: Chronological social SQL migration (published_works, typed citations, evidence-gated learner_progress CHECK+RLS, work_sparks, vault_forks, user_follows), symmetric PolicyEngine guards, and SocialWorksService *(ID: `CHG-20261123-039`, verified: `npm run verify`)*

### v0.4.3 (2026-11-23)

- **`docs`** (docs, product, architecture) — Standardize unified Fase 0-7 (<digit><letter>) coding system across roadmap, all 22 specs (validated phases frontmatter), and docs:check *(ID: `CHG-20261123-038`, verified: `npm run verify`)*

### v0.4.2 (2026-11-23)

- **`docs`** (docs, product, architecture) — Expand roadmap.md with detailed version progression merged with Execution DAG prerequisites and exempt roadmap.md from per-file byte cap *(ID: `CHG-20261123-037`, verified: `npm run verify`)*

### v0.4.1 (2026-11-22)

- **`docs`** (docs, architecture, workspace, community, collaboration, metadata) — Upgrade to Docs v2.1 (graph.json backlinks, Execution DAG, smart compaction) and adopt ADR-0032 epistemic rigor & evidence-gated mastery ahead of Fase 4 SQL *(ID: `CHG-20261122-036`, verified: `npm run verify`)*

### v0.4.0 (2026-11-22)

- **`feat`** (auth, workspace, settings) — Wave 3C: Isolated <65KB In-Memory Live Sandbox on Landing, Local-First Immediate Start (No Account), 5-Persona Intent Onboarding (<90s), and English-first Landing i18n *(ID: `CHG-20261122-035`, verified: `npm run verify`)*

### v0.3.3 (2026-11-22)

- **`feat`** (settings, workspace, editor) — Wave 3B: Progressive SettingsHub (Essentials 5 vs Advanced 5), Personal vs This Vault scope badges, live Interface Profile chrome presets, and in-place Customize this surface controls *(ID: `CHG-20261122-034`, verified: `npm run verify`)*

### v0.3.2 (2026-11-22)

- **`feat`** (editor, settings, workspace, vault) — Wave 3A: Typed en/id i18n, HelpHint, Compact Editor Chrome, Wikilink/Footnote Hover Preview, Universal Omnibar (Ctrl/Cmd+K), Scope A Interface Profiles, and coupling <= 4 *(ID: `CHG-20261122-033`, verified: `npm run verify`)*

### v0.3.1 (2026-11-22)

- **`docs`** (docs, architecture) — Add ADR-0030/0031, Interface Profiles (Scope A), Compact Chrome & Omnibar, Typed Semantic Citations & Topic Hub, plus Fase 4.5 (v0.5.x) Multi-Format Media and Self-Directed Learning specs *(ID: `CHG-20261122-032`, verified: `npm run verify`)*

### v0.3.0 (2026-11-22)

- **`feat`** (workspace, vault, settings) — Wave 2D (Fase 2 Complete): Study Mode Author View vs Learner View split, isolated learner_progress in SidraAssetsDB without mutating master course .md files, and Study UI terminology cutover *(ID: `CHG-20261122-031`, verified: `npm run verify`)*

### v0.2.3 (2026-11-22)

- **`feat`** (workspace, editor, graph) — Wave 2C: Behavioral WorkspaceModeContract (Freeform -> Atlas -> Studio) wired into WorkspaceOrchestrator and EditorOrchestrator *(ID: `CHG-20261122-030`, verified: `npm run verify`)*

### v0.2.2 (2026-11-22)

- **`feat`** (editor, settings, dashboard, vault) — Wave 2B: Unified 2-Level Templates (.sidra/templates/*.md with {{title}}/{{date}}/{{mode}}/{{author}} interpolation, /template slash command, SettingsNoteTemplatesPanel, and lazy Vault Starters 4 Mode) *(ID: `CHG-20261122-029`, verified: `npm run verify`)*

### v0.2.1 (2026-11-22)

- **`feat`** (workspace, graph, settings) — Wave 2A: Unified Canvas View and Explorer Views (Table, Cards, Tree), zero static SVG, volatile tab state isolation in workspace-state.json, and real physical folder/wikilink refactoring with Visual Diff preview *(ID: `CHG-20261122-028`, verified: `npm run verify`)*

### v0.2.0 (2026-11-22)

- **`feat`** (core, admin, auth, collaboration, community, dashboard, editor, graph, metadata, settings, sync, vault, vcs, workspace, sdk) — Wave 1D (Phase 1 Complete): 100% domain test floor across all 13 domains and sdk, 0 non-vendor .tsx > 300 LOC, and mutual domain coupling cycles reduced from 16 to 4 with 13 domain barrels *(ID: `CHG-20261122-027`, verified: `npm run verify`)*

### v0.1.10 (2026-11-22)

- **`refactor`** (sdk, settings, community, dashboard) — Wave 1C: Retire pluginRegistry.ts, purify corePlugins.ts via @sidra/sdk facades, freeze ApiKeyService with vk_ banned-term guard, and complete ADR-0027 Honest UI Purge *(ID: `CHG-20261122-026`, verified: `npm run verify`)*

### v0.1.9 (2026-11-22)

- **`refactor`** (settings, vault, sdk, community, workspace, dashboard) — Wave 1B: 4-Scope Config Separation (UserPreferencesStore vs Vault Manifest v4 vs SidraAssetsDB plugin_kv), lossless v3->v4 migrator, safe Fork to new vault, and legacy ConfigService/V2 retirement *(ID: `CHG-20261122-025`, verified: `npm run verify`)*

### v0.1.8 (2026-11-22)

- **`refactor`** (vault, settings, sync, workspace) — Wave 1A: purge dead deps and duplicate Supabase types, fix PWA /vaults shortcut, split vendor chunks (<350KB entry), lazy-load blueprint seeds, and rename VaultStorageSelector *(ID: `CHG-20261122-024`, verified: `npm run verify`)*

### v0.1.7 (2026-11-22)

- **`docs`** (docs, architecture) — Reform Product Constitution v2, 5-layer taxonomy, 4-scope config, 7 ADRs (0023-0029), 20 honest specs, and Anti-Watermelon docs:check *(ID: `CHG-20261122-023`, verified: `npm run verify`)*

### v0.1.6 (2026-11-22)

- **`feat`** (dashboard, community, workspace) — Unified Profile Hub (Instagram Creator Model: 4 Zones + 4 Tabs), Domain #13 dashboard, Derived Knowledge Views, Core Presets < 90s, and hard cutover semantic routing (/editor, /profile, /@:username) *(ID: `CHG-20261122-022`, verified: `npm run verify`)*

### v0.1.5 (2026-11-21)

- **`fix`** (core) — Complete front-end deep audit P1/P2/P3 improvements: unified ConfirmDestructiveDialog, mobile responsiveness and overlay collision fixes, WCAG 2.1 AA upgrades, community flow completion, state and worker optimizations, and dead-code cleanup *(ID: `CHG-20261121-021`, verified: `npm run verify`)*

### v0.1.4 (2026-11-21)

- **`fix`** (core) — Perbaikan P0 audit front-end: sanitasi XSS HAST & CSS escape, auth fail-closed, integritas VCS/export/LCS diff, eliminasi 60fps render storm graf, serta sinkronisasi token Tailwind & tipografi prose. *(ID: `CHG-20261121-020`, verified: `npm run verify`)*

### v0.1.3 (2026-11-21)

- **`feat`** (settings, workspace) — Restrukturisasi Settings Hub menjadi 14 sub-setting (3/6/5) dengan SettingsSectionCard tanpa inner-tab ganda, breadcrumb 1 baris tanpa chevron/subjudul, ikon Mindmap unik di Ribbon, dan 3 mode Ribbon Display Options ala Office/Excel. *(ID: `CHG-20261121-019`, verified: `npm run verify`)*

### v0.1.2 (2026-11-21)

- **`feat`** (workspace) — 2-Semester university curriculum vault (7 nested folders, 26 notes), 3-mode LMS sequential conditioning in Editor & File Explorer, and deterministic Hybrid XMind Multi-Structure study layout *(ID: `CHG-20261121-018`, verified: `npm run verify`)*

### v0.1.1 (2026-11-21)

- **`fix`** (core) — Live Workspace Preset engines, real-vault YAML Schema & Academy DAG, real Share-Access-Versions & 3-Way Diff, schema-resilient Supabase sync, and 5 Ideal Working Vaults reference pack *(ID: `CHG-20261121-017`, verified: `npm run verify`)*

### v0.1.0 (2026-11-21)

- **`feat`** (workspace, settings, collaboration) — Stage 02 v0.1.0: 43/43 SettingsHub Dual Navigator anchors, Workspace Modes Mini Helps & Tab Lens override, unified Share-Access-Versions Drawer, Academy KMR workflow, and zero-warning render hygiene *(ID: `CHG-20261121-016`, verified: `npm run verify`)*

### v0.0.14 (2026-11-21)

- **`feat`** (sdk, settings, app) — Wave E: Tier 1 sandbox runtime (Worker RPC, Declarative UI, CSP iframe), Custom Hotkeys Engine, Template Community Plugin, and resilient dynamic chunk recovery across all routes (ADR-0022) *(ID: `CHG-20261121-015`, verified: `npm run verify`)*

### v0.0.13 (2026-11-21)

- **`feat`** (sdk, settings) — Wave D: @sidra/sdk v1, 11 Domain API Facades, ExtensionHost, Safe Mode, Crash Quarantine, and 6 Core Plugins (ADR-0022) *(ID: `CHG-20261121-014`, verified: `npm run verify`)*

### v0.0.12 (2026-11-21)

- **`feat`** (workspace, settings) — Wave C: Composable Workspace Chrome, 6 Dynamic UI Registries, Multi-Tab Docks, Sliding Panes, and Chrome Customizer (ADR-0021) *(ID: `CHG-20261121-013`, verified: `npm run verify`)*

### v0.0.11 (2026-11-21)

- **`feat`** (settings, graph, editor) — Wave B: Appearance Engine v2 with 3-tier --sidra-* tokens, offline FontEngine (.woff2 + OpenDyslexic), Theme Studio WCAG Matrix, and multi-snippet CSS tokenizer *(ID: `CHG-20261121-012`, verified: `npm run verify`)*

### v0.0.10 (2026-11-21)

- **`feat`** (settings, vault) — Wave A: UnifiedConfigEngine Schema v3 (Zod), .sidra/workspace-state.json isolation, and 1:1 .sidra/ bundle parity across FS, SidraAssetsDB, and ZIP *(ID: `CHG-20261121-011`, verified: `npm run verify`)*

### v0.0.9 (2026-11-21)

- **`docs`** (architecture) — Integrate pre-v0.1.0 enterprise platform architecture plan, ADR-0019..0022, and updated specs/SDK guides *(ID: `CHG-20261121-010`, verified: `npm run verify`)*

### v0.0.8 (2026-11-21)

- **`feat`** (community) — Stage 02 Wave 4: Explore directory (/explore) with Quick Peek & Fork with Preset (.sidra/config.json) plus Canonical Scholar Profile (/:username) with visitor/owner isolation & polymorphic views *(ID: `CHG-20261121-009`, verified: `npm run verify`)*

### v0.0.7 (2026-11-21)

- **`feat`** (workspace, settings) — Stage 02 Wave 3: Deep Explorer 4 lenses workspace tab & inline studio, Academy 5-level competence tree, Publish note matrix & Essential VCS/KMR studio *(ID: `CHG-20261121-008`, verified: `npm run verify`)*

### v0.0.6 (2026-11-21)

- **`feat`** (settings, workspace) — Wave 2 Stage 02: Unified Adaptive SettingsHub Dual Navigator (Account->Workspace->Vault 13 sub-settings, VS Code Breadcrumb Outline, synced Right Sidebar, live Preset Impact Diff & .sidra/config.json editor) *(ID: `CHG-20261121-007`, verified: `npm run verify`)*

### v0.0.5 (2026-11-21)

- **`fix`** (lint, deps, stability) — Fix all 232 pre-existing ESLint warnings (11 exhaustive-deps, 28 react-refresh, 193 no-explicit-any) and update caniuse-lite browserslist db for Wave 1 stability *(ID: `CHG-20261121-006`, verified: `npm run verify`)*

### v0.0.4 (2026-11-21)

- **`feat`** (settings, workspace) — Wave 1 Stage 02: migrate .sidra/config.json Schema v2 validator & preset catalog, 3-Zone Global Header, Non-Blur Pin-able Sidebars, and /settings routes *(ID: `CHG-20261121-005`, verified: `npm run verify`)*

### v0.0.3 (2026-11-21)

- **`refactor`** (test, auth, settings, docs) — Standardize 2-tier test architecture (top-level src/domains/<domain>/__tests__/ + central src/test/) and enforce in docs:check *(ID: `CHG-20261121-004`, verified: `npm run verify`)*

### v0.0.2 (2026-11-21)

- **`refactor`** (architecture, docs, workspace) — Retire and consolidate legacy/frozen assets (src/prototype, public-reader, docs/v1, wave scripts, drizzle) into central root _archive/ *(ID: `CHG-20261121-003`, verified: `npm run verify`)*

### v0.0.1 (2026-11-21)

- **`chore`** (workflow, versioning, docs) — Add automated work lifecycle scripts (start, ship, abort, rollback, squash) and Auto-Triage Hybrid Gate protocol *(ID: `CHG-20261121-002`, verified: `npm run verify`)*

### v0.0.0 (2026-11-20)

- **`chore`** (init, docs, sql, identity) — Sidra v0.0.0 fresh cutover: unified Sidra identity (.sidra/config.json, @sidra/sdk), squashed SQL baseline, layered docs v2 (L0-L3), clean orphan main, and automated local SemVer release tooling. *(ID: `CHG-20261120-001`, verified: `npm run verify && npm run build`)*
<!-- GENERATED:END:CHANGELOG -->
