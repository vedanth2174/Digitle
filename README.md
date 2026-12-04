# Digitle

Play one shared four-digit puzzle per UTC day. Guest guesses and streaks are saved in the browser. Signed-in progress syncs separately across devices.

## Supabase setup

1. Run [digitle.sql](supabase/digitle.sql) in the Supabase SQL Editor. The migration creates the progress table, owner-only read access, and the authenticated scoring function.
2. Under Authentication → URL Configuration, set the Site URL to https://vedanth2174.github.io/Digitle/ and add the same URL to Redirect URLs. Keep Email enabled under Authentication → Sign In / Providers.
3. For Google sign-in, create a Google OAuth **Web application**. Add `https://vedanth2174.github.io` as an authorized JavaScript origin and `https://vnswtznnrhclcajfctfp.supabase.co/auth/v1/callback` as the authorized redirect URI. Enter the OAuth client ID and secret in Supabase's Google provider settings, then enable the provider. Keep the OAuth secret in Supabase.
4. Confirm an email signup or sign in with Google. Solve the daily puzzle, then sign in on a second device to check that the result and streak appear.

The site is published from `gh-pages` at the repository root. Its files are the contents of `dist/`. The site only uses the Supabase project URL and publishable key.
