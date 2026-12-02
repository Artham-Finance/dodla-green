# Dodla Green: backend and mobile app plan

Decided 2 Dec 2026: build a shared backend first, then a native Expo app for **both master suppliers and Dodla staff**, in this repository.

## Why a backend first

The web app keeps all data in each browser. Nothing is shared between devices, passwords are checked in the browser, and clearing the browser loses everything. A phone app built the same way would have the same limits. With one API and one database, the phone app and the web app see the same data, and sign-in is enforced on the server.

## Shape

```
dodla-green/
  backend/   Node 22 + TypeScript + Fastify, PostgreSQL, SQL migrations
  mobile/    Expo SDK 58, Expo Router, TypeScript (runs in Expo Go)
  src/, *.html   current web app (moves onto the API in phase 4)
```

- **Database:** PostgreSQL on the prod Lightsail box, like akshayam. Nightly `pg_dump`, 7 days kept.
- **Sign-in:** bcrypt password hashes. Opaque bearer tokens, stored as SHA-256 in `sessions`. Phones stay signed in until Sign out; computers sign out at midnight IST (the web app's rule). Login is rate limited per IP.
- **Business rules move to the server:** the three ledgers (`settleOf`, `fledOf`, `utilOf`), advance recovery, "advances limited to the funds in hand", roles (Admin / Management / Accounts) and "a supplier only sees its own data" are enforced by the API, not the app.
- **Photos** (bills, KYC, Aadhaar, passbook): uploaded to the API, stored outside the code directory on the box (S3 later if volume needs it).
- **OCR:** stays on the phone at first (camera + on-device text recognition needs a development build, not Expo Go). Manual entry works everywhere.

## Phases

| Phase | Scope | Status |
|---|---|---|
| 1. Foundation | Backend: migrations, staff + supplier sign-in, sessions, `/me`, seed Admin, tests on real PostgreSQL. App: sign-in for both sides, session kept in the Keychain, signed-in Home / Account, supplier status screens (Pending, Suspended, Rejected). CI for both. | **Done** |
| 2. Suppliers and staff admin | Supplier registration with KYC photos (camera or gallery) and Dodla approval (approve, reject, suspend, reactivate, history with notes). Register-by-Dodla. Admin: staff users, roles, deactivate, password resets; master lists (materials, categories, bank accounts). | **Done** |
| 3. Supplier app + money engine | Backend: farmers (mobile is the ID), Pay farmer with the automatic split, advances capped by Dodla funds in hand, Buy from farmer (multi-line, editable), repayments, corrections with a change log, own expenses, invoices (clarify, accept at reduced value, edit), funds and settlements, adjustments, repayments to Dodla, funds position; ledgers ported and checked against the web app on 2,000 random histories. App: supplier Home (funds in hand, position with Dodla), Ledger (farmers, farmer statement, own account), every add action, English + Tamil from the web app's dictionary. | **Done** |
| 4. Staff app + website | Staff screens: Approvals (invoices, repayments), supplier books with Send funds / Settlement / Adjustment, funds position. The same Expo app is published as the website (decided 2 Dec), so desktop and phone share one codebase and one API. | **Done** |
| 5. Production | Box replaced by a 1 GB micro with PostgreSQL 14 + the API (systemd) + nginx `/api` proxy, same static IP; deploy builds the website and API, migrates, seeds the Admin, switches atomically, rolls back if the API fails, smoke-tests the served commit; nightly on-box backups. See docs/operations.md. Store builds (EAS) and off-box backups follow. | **In progress** |

Each phase is a pull request with tests on a real database and a demo in Expo Go.

## Open decisions

- **Expo account:** builds and store releases need the Expo account the app will live under ("praksh-developer" was mentioned; not yet signed in on this machine).
- **Store accounts:** Apple Developer and Google Play accounts for release builds.
- **OCR on the phone** needs a development build (not Expo Go). Confirm it is wanted in the first release.
