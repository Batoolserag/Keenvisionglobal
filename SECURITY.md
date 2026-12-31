# Security notes

## Admin sign-in
- Password in `ADMIN_PASSWORD` (at least 12 characters). Signing secret in `ADMIN_SESSION_SECRET` (at least 32 characters, different from the password).
- Sessions: HMAC-SHA256 signed cookie `kv_admin`, 8 hours, `HttpOnly; Secure; SameSite=Strict; Path=/api/admin`.
- Refused: tampered, expired, malformed, oversized, duplicate or far-future cookies.
- Admin login is limited to 5 attempts per IP per 15 minutes. The shared limiter uses `rate_limit_events` when that table exists and falls back to a per-instance limit otherwise; the supplied schema does not define the limiter table. Stored client identifiers use a configured session secret; if neither session secret is configured, the limiter falls back to memory without storing an unkeyed identifier.
- Every admin data endpoint checks the session before reading or changing anything. Writes must send a JSON body type, which blocks cross-site form posts.

## Customer accounts
- Passwords are stored as scrypt hashes. Sessions are signed with `CUSTOMER_SESSION_SECRET` (at least 32 characters).
- Sign-up, sign-in and review submissions use the server-side rate limiter. The supplied `schema.sql` does not define the `rate_limit_events` table used by the persistent limiter, so this setup falls back to per-instance memory until the account/rate-limit schema is confirmed.
- The supplied `schema.sql` also does not define the `customers` or `reviews` tables used by the account API. Database-level email and duplicate-review uniqueness must wait for the authoritative definitions and existing-row checks; no migration is included until those tables are confirmed.

## Known limits
- Logout clears the cookie in the browser only. A copied admin cookie stays valid until it expires (up to 8 hours). Rotating `ADMIN_SESSION_SECRET` signs everyone out at once.
- One shared admin password. No two-factor sign-in and no per-person audit trail.
- The IP-based limit can be spread across many addresses. Adding Vercel's firewall rules would help.
- The database limit checks and then records an attempt, so a burst of simultaneous attempts can exceed the limit slightly.
- No Content-Security-Policy yet: the site uses inline scripts and styles, so a CSP needs a refactor first.
- The client address is read from the last `x-forwarded-for` entry. Confirm this in a Vercel preview before relying on it.
- Anyone with the Supabase service-role key has full database access. Keep it on the server only.

## Settings to set or rotate
- `ADMIN_PASSWORD`: must be at least 12 characters. Change it if the current one is shorter.
- `ADMIN_SESSION_SECRET`: at least 32 characters, different from the password. Rotate it to sign everyone out.
- `CUSTOMER_SESSION_SECRET`: at least 32 characters, different from the others.
- `SUPABASE_SERVICE_ROLE_KEY`: rotate it if it has ever been pasted into a chat, a document or a shared screen.
