# Auth

Execs log in with **Supabase Auth**. Whether someone is an exec is decided by the API, from the database, on every request. The browser never decides.

There's no public sign-up for execs: a superuser invites them.

## Logging in

`handleLoginSubmit` in `lib/login.ts`:

1. Logs in with Supabase using the email and password.
2. Calls `GET /api/me`. The API reads the person's role from `profiles`.
3. If they aren't an `admin`, logs them out and shows "You do not have access".
4. Otherwise goes to `/admin/dashboard`.

Admin pages repeat the `/api/me` check when they open (`useAdminDashboard()` or `checkAdminAuthorization()` in `lib/auth.ts`), and send anyone else to `/admin/login`.

`api()` sends the login token with every `/api/admin/**` and `/api/me` call. The API checks the role on each one, so removing someone's `admin` role ends their access straight away.

## Passwords

- **Forgot password** on `/admin/login` emails a link to `/admin/reset-password`.
- New passwords need at least 6 characters.

## Adding execs

A superuser calls `POST /api/admin/users/invite`. The API creates the login and Supabase sends the invite email. There's no page for this yet.

## Messages people see

| Message                                       | Why                         |
| --------------------------------------------- | --------------------------- |
| "Invalid email or password"                   | Supabase rejected the login |
| "You do not have access"                      | Logged in, but not an exec  |
| "Please enter a valid email address"          | Bad email on the reset form |
| "Password must be at least 6 characters long" | New password too short      |

## Rules

- **Roles live in the database.** Only the API reads `profiles.role` and `profiles.is_superuser`, and the browser can't change them.
- **The website only has Supabase's public key.** That key can log people in, but it can't read or write any table. The secret key is only in the API.
- **Keep email confirmation on** in Supabase's Auth settings.

## Pages

- `/admin/login`: `pages/admin/AdminLogin.tsx`
- `/admin/reset-password`: `pages/admin/AdminResetPassword.tsx`
