---
title: Landing Live Sandbox (< 65KB), < 90s Onboarding & Opt-In Workspace Setup
status: partial
updated: 2026-11-24
summary: Landing Live Sandbox (< 65KB gzip), Local-First Start, 5-Persona Onboarding, plus Opt-In FirstVaultSetupFlow (Quick + Full Setup) terlokalisasi EN/ID (3C, 5D, 5F).
domain: auth
phases: ["3C", "5D", "5F"]
code:
  - src/pages/Landing.tsx
  - src/pages/LandingSectionsAndFooter.tsx
  - src/pages/LandingLiveSandbox.tsx
  - src/pages/LandingSandboxGraphPanel.tsx
  - src/pages/landingSandboxData.ts
  - src/pages/LandingOnboardingModal.tsx
  - src/pages/onboardingLocalVaultBootstrap.ts
  - src/domains/auth/components/AuthView.tsx
  - src/domains/auth/components/AuthProtectedRoute.tsx
  - src/domains/auth/shared/utils/localGuestSession.ts
  - src/domains/auth/shared/utils/onboardingPersonas.ts
  - src/domains/workspace/shared/hooks/useVaultLifecycle.ts
  - src/App.tsx
tests:
  - src/domains/auth/__tests__/Wave3CLandingSandboxAndOnboarding.test.tsx
  - src/domains/editor/__tests__/UiStep04To06Verification.test.tsx
decisions:
  - "0009"
  - "0024"
  - "0028"
  - "0030"
  - "0032"
  - "0033"
---

# Landing Live Sandbox & `< 90s` Intent Onboarding

Pengguna baru mencoba nilai inti Sidra langsung di `/` lewat **In-Memory Live Sandbox (`< 65KB` gzip)** dan mulai bekerja `< 90s` via **Local-First Immediate Start** + **5-Persona Intent Onboarding** ([ADR-0028](../3-architecture/decisions/0028-progressive-ux-english-first-i18n-helphint-and-templates.md), [ADR-0030](../3-architecture/decisions/0030-interface-profiles-compact-chrome-and-omnibar.md)). Terverifikasi `Wave3CLandingSandboxAndOnboarding.test.tsx` (`0` network calls di Sandbox, `< 65KB` gzip, `allowLocalGuest` ke `/editor` & `/settings`). *(Alur opsional *First Micro-Synthesis* Self-Directed Learner Fase 5 ada di [learning-tools.md](learning-tools.md), [ADR-0032](../3-architecture/decisions/0032-epistemic-rigor-evidence-gated-mastery-and-upstream-sync.md).)*

### Acceptance Criteria

1. `AC-1`: `Landing.tsx` menyediakan **In-Memory Live Sandbox** (edit catatan + pratinjau graf + ganti 4 mode) dalam chunk `< 65 KB` gzip tanpa network backend.
2. `AC-2`: Pengguna dapat memilih **Start Local Vault (No Account)** ke workspace lokal, atau daftar/login via `/auth` (termasuk kode `SIDRA-*`).
3. `AC-3`: **5-Persona Intent Onboarding** (*Writer* `Minimal+Studio`, *Researcher* `Balanced+Atlas`, *Teacher* `Balanced+Study`, *Self-Directed Learner* `Minimal+Study/Freeform`, *PKM Power User* `Pro+Freeform`) menyetel Scope A, Scope B, & starter `< 90s`.
4. `AC-4`: Catatan Sandbox maupun Local Vault tetap utuh saat akun cloud dihubungkan kemudian.
5. `AC-5`: **Opt-In `FirstVaultSetupFlow` & Full i18n (`5D`, `5F`):** Vault pertama menawarkan `Workspace Setup` layar penuh (*Quick Setup* / *Full Setup* + Preview 4 permukaan) yang selalu dapat di-skip + preferensi Scope A opt-in, dengan seluruh layar onboarding 100% terlokalisasi `en`/`id`.

### Anti-Patterns / Forbidden Shortcuts
- **DILARANG** mengimpor library graf/editor berat ke chunk `/` atau `<LandingLiveSandbox />`, menampilkan istilah internal (`Zod`, `DAG`, `Solver`, `Config v4`, `RLS`), atau memaksakan guardrail `Study` (`Active Slots`, `I/O Nudge`) ke persona non-`Study`.

### Code Anchors
- `src/pages/{Landing,LandingSectionsAndFooter,LandingLiveSandbox,LandingOnboardingModal}.tsx` & `onboardingLocalVaultBootstrap.ts` — Landing `/` (`<= 300 LOC`), Sandbox `< 65KB`, & 5-Persona Onboarding.
- `src/domains/auth/{components/AuthView.tsx,components/AuthProtectedRoute.tsx,shared/utils/localGuestSession.ts,shared/utils/onboardingPersonas.ts}` — Mode guest Local-First & preservasi draf.
