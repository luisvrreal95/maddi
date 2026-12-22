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
