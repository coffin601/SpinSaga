# Private saves

The site works offline as a guest. The existing password service allows the hosted GitHub Pages origin. Google and email appear after you configure a Supabase project.

1. Run cloud.sql in the Supabase SQL editor. Keep row level security on.
2. Turn on email in Authentication. Set the Magic Link template to include {{ .Token }} and configure delivery for production. See [email codes](https://supabase.com/docs/guides/auth/auth-email-passwordless).
3. Enable Google in Supabase. Follow [Google setup](https://supabase.com/docs/guides/auth/social-login/auth-google). Put the Google client secret only in the provider dashboard. Add the Supabase callback in Google and allow both https://coffin601.github.io/SpinSaga/ and https://coffin601.github.io/SpinSaga/index.html in the Supabase redirect list. Add http://127.0.0.1:8037/index.html for local testing if desired.
4. In cloud-config.js set url and publishableKey from the project. Never include a service role or secret key. Update the cache name in sw.js and redeploy the static site.
5. Use two browsers to test the same sign-in, then check that another account sees none of that data. Test an offline edit on each browser, reconnect and review the choice of saves.

Password saves remain on the existing worker. To switch providers, export a backup in More, sign out, sign in with Google or email and restore that file. Old Gist saves require a local copy or an export from the previous version. External service credentials stay on the device. Signing out returns to the guest save and retains a per-account offline copy in browser storage. On shared machines clear site data after confirming a successful sync and exporting any guest progress.
