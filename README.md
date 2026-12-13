# Worth Sharing

A static recommendation-sharing app for books, articles, movies, web series, blogs, music, videos, and more. GitHub Pages serves the frontend; Supabase Auth and Postgres provide email verification, profiles, and recommendations.

## Connect Supabase

1. Create a Supabase project.
2. In **Authentication → Providers → Email**, enable email confirmations. The app uses email magic links and does not ask for a phone number.
3. In **Authentication → URL Configuration**, set the site URL to `https://rahulpundir019.github.io` and allow that URL as a redirect.
4. Run `supabase/schema.sql` in the Supabase SQL Editor.
5. Copy the project URL and publishable/anon key into `config.js` as `supabaseUrl` and `supabaseAnonKey`. These are browser-visible values; never put a service-role key in this file.
6. Publish the files in this folder to the root of `rahulpundir019.github.io`.

A user can browse without an account. Account creation and sign-in use an email link. A public profile row and recommendations are created only after a confirmed-email session exists. RLS also checks the Auth user's `email_confirmed_at` before profile or recommendation writes. Email addresses are kept in Supabase Auth and never copied to public profiles.

Until Supabase is configured, the site runs in preview mode with Rahul's current book/article recommendations. Sign-in and publishing are intentionally disabled.
