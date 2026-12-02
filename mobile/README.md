# Dodla Green — mobile app (Expo)

One app for both sign-in types: **master suppliers** and **Dodla staff**. It talks to the API in `../backend`.

## Run it on your phone with Expo Go

1. Install **Expo Go** from the App Store / Play Store. The phone and the laptop must be on the same Wi-Fi.
2. Start a local PostgreSQL and the API (first time: create the database, migrate, create the Admin):

   ```bash
   brew services start postgresql@18          # or any PostgreSQL 14+
   createdb dodla_dev
   cd backend && npm install
   export DATABASE_URL=postgres://localhost:5432/dodla_dev
   npm run db:migrate
   ADMIN_PASSWORD='choose-a-local-password' npm run seed:admin
   npm run dev                                 # API on http://<laptop-ip>:4000
   ```

3. In another terminal:

   ```bash
   cd mobile && npm install
   npx expo start
   ```

   Scan the QR code with the camera (iOS) or Expo Go (Android). Sign in on the **Dodla staff** tab as `dodla.admin` with the password from step 2.

The app finds the API on the same laptop that serves the app (port 4000). To point it somewhere else, put `EXPO_PUBLIC_API_URL=https://...` in `mobile/.env.local`.

## Checks (also run in CI)

```bash
npx tsc --noEmit
npx expo lint
npx expo-doctor
```

## Layout

- `src/app/` — screens (Expo Router). `sign-in.tsx` when signed out; `(app)/` tabs when signed in.
- `src/ctx.tsx` — session: token in the Keychain/Keystore (expo-secure-store), checked against `/me` on launch.
- `src/lib/api.ts` — API client.
- `src/constants/theme.ts` — colours shared with the web app.
