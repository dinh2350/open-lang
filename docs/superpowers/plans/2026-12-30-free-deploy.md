# Free deploy: implementation plan

> Executed natively in one session with executing-plans.

**Goal:** open-lang runs online at $0 for the user and invited friends, with no credit card.

**Architecture:** Vercel serves the frontend and forwards `/api` to one Docker web service on Render. The Agent runs as a Docker image on LiveKit Cloud. Neon and Upstash hold the data. The only product change is an invite code on registration.

**Spec:** docs/superpowers/specs/2026-12-30-free-deploy-design.html

## Global constraints

- No secret in a committed file, an image or a log. `render.yaml` names variables only.
- With `INVITE_CODE`, `TRUST_PROXY_HOPS` and `VITE_INVITE_REQUIRED` unset, the app behaves as before.
- `INVITE_CODE` has at least 12 characters. Refusal: `403` "Mã mời không đúng.". Empty field: "Hãy nhập mã mời.".
- One backend instance. Render never deploys on push.
- Node 24, pnpm 10, `node:24-slim` images, a user other than root.

## Test Strategy

| Scenario                                            | Unit                 | Integration                           | E2E                           |
| --------------------------------------------------- | -------------------- | ------------------------------------- | ----------------------------- |
| No code or a wrong one is refused, the right one in | `env-schema.spec.ts` | `register.spec.ts` (backend)          | `invite-code.spec.ts`         |
| The form asks for the code only when it is required | `register.spec.tsx`  | —                                     | `invite-code.spec.ts`         |
| Attempts count per person behind several proxies    | `env-schema.spec.ts` | `rate-limits.spec.ts`                 | by hand online, 4G and Wi-Fi  |
| Both images start                                   | —                    | built and run locally against Compose | a real lesson online, by hand |

**Format, lint, typecheck, unit, integration:** `pnpm check`
**Sonar:** `pnpm sonar`
**E2E run:** `E2E_EVIDENCE_DIR=docs/superpowers/evidence/2026-12-30-free-deploy pnpm test:e2e`

## Review Focus

- A code pasted with spaces around it: accepted (`register.spec.ts`).
- A wrong code with a taken email: the same `403`, so nothing tells which emails exist (`register.spec.ts`).
- A client behind the proxies that forges `X-Forwarded-For`: still counted by its real IP (`rate-limits.spec.ts`).
- A blank `INVITE_CODE`: registration stays open, as when unset (`env-schema.spec.ts`).

## Tasks

- [x] 1. Backend: `inviteCode?: string` in `registerRequestSchema`; `INVITE_CODE`; the check comes first in `AuthService.register`
- [x] 2. Backend: `TRUST_PROXY_HOPS` (positive integer) in `configureApp`
- [x] 3. Frontend: `VITE_INVITE_REQUIRED`, `isInviteRequired`, and the "Mã mời" field on the register form
- [x] 4. `apps/backend/Dockerfile`, `Dockerfile` (Agent), `.dockerignore`, `render.yaml`, `apps/frontend/vercel.json`, README
- [x] 5. End-to-end scenario against a production build with an invite code
- [ ] 6. Deploy: Render, Vercel, LiveKit; measure the proxies; first Admin; the online checks
