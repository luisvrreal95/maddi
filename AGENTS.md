# Maddi — technical rules

- Stack: TanStack Start (React 19, file routes in `src/routes/`, Tailwind v4 configured in `src/styles.css`). Why: required to add the iPhone/Android app in this same project.
- Pages live in `src/pages/` and each route file in `src/routes/` only mounts one; signed-in and map screens set `ssr: false`. Why: they read browser storage and Mapbox, which only exist in the browser.
- Navigation imports come from `@/lib/router-compat` (react-router call style), not `@tanstack/react-router` directly. Why: bare-string `navigate("/x")` is a silent no-op on the native API.
- Query strings are plain text (`parseSearch`/`stringifySearch` in `src/router.tsx`); pages parse numbers and JSON themselves. Why: saved and shared search links must keep working.
- Server logic stays in Lovable Cloud functions under `supabase/functions/`, called with `supabase.functions.invoke`. Why: the web app and the mobile app share the same endpoints.
- Colour tokens are HSL channel triplets read as `hsl(var(--token))`, mapped to utilities in `@theme inline`. Why: `.theme-light` / `.theme-dark` scopes override the same variables per route.
- `react-day-picker` stays on v8 and `date-fns` on v3. Why: the calendar component and click-click range selection are written for that API.
- The phone app lives in `expo/` and reads or writes data only through operations declared with `apiHandlers` in `src/routes/api/public/`, called from the generated `expo/lib/api.gen.ts`. Why: installed app builds keep working when tables change.
- The phone app is dark in both appearances and sets type through `expo/lib/fonts.ts` (a Poppins family per weight, never `fontWeight`). Why: React Native picks a custom font's weight by family name.
- Booking rules (days, cost, minimums, message length) live in `src/lib/booking-rules.ts` and the server applies them in `src/routes/api/public/bookings.ts`; the phone only previews the figure. Why: one place decides what a booking costs and allows.
- `scripts/api-contract.ts` and `scripts/gen-api.ts` are committed with `git add -f` although `.gitignore` skips `scripts/`, and `vite.config.ts` imports the plugin statically. Why: without them the dev server and every build fail to load the config.
- Billboard publishing rules (required fields, photo limits, authorization for non-owners, digital flag) live in `src/lib/billboard-rules.ts` and the server applies them in `src/routes/api/public/my-billboards*.ts`. Why: one place decides what can be published.
- Maps in the phone app are the Mapbox page from `expo/lib/map-html.ts` shown by `expo/components/MaddiMap` (a web view on phones, a frame in Quick view); camera, gallery, location and the web view load through guarded imports (`expo/lib/device.ts`). Why: one map on both platforms without a Google key, and older installed builds must not crash.
- `vite.config.ts` defines the public `VITE_SUPABASE_*` values with a fallback, because `.env` is not in git. Why: a build from the repository without them makes the generated client throw on load, and every page and app request answers 500.
