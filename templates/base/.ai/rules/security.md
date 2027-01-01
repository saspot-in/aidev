# Security rules

Checked by `security-reviewer` on every change and by `npm run check:security` (secret scan + `npm audit` at high).

## Secrets and config
- Secrets only via environment variables or the host's secret store. Never in code, tests, logs, the client bundle or committed `.env*` files; `.env.example` lists names without values.
- Client-exposed env vars (`NEXT_PUBLIC_*`, `VITE_*`) never hold secrets.
- Settings are parsed once at startup (zod or pydantic) and the app refuses to start on a missing or invalid required value. An empty or whitespace-only value counts as unset, so `.env.example` can list every name with an empty value and the defaults still apply. Error messages name the setting, never its value.
- Cookies that carry a session: `HttpOnly`, `Secure`, `SameSite=Lax` or `Strict`, a `__Host-` name where possible; expire them on sign-out with the same attributes (a bare delete drops `Secure`/`Path` and the browser keeps the cookie).

## Input and output
- Validate every external input at the boundary (zod / Pydantic): type, length, format, allowed values. Client-side checks are UX, not security.
- Parameterized queries only; no SQL, shell commands or file paths built from input.
- Escape on output. No `dangerouslySetInnerHTML`, `eval` or `new Function` on user data. Redirect only to known targets.
- File uploads: check type and size server-side; store outside the web root; never trust the file name.

## Access
- Authentication and authorization on the server for every protected route, action and API call. Hiding UI is not access control.
- Object-level checks: load records scoped to the current user or tenant (`where id = ? and owner_id = ?`), never by id alone.
- Deny by default; new endpoints start closed.

## Personal data (as listed in `spec/data.md`)
- Collect only what the spec needs; never log it; mask it in error reports; respect retention in the spec.
- Cookies `HttpOnly`, `Secure`, `SameSite=Lax` or stricter; small session payloads.

## Abuse
- Public, costly entry points (login, signup, order, email, upload) get rate limits or quotas.
- Money and stock changes are atomic (transaction or conditional update) to prevent races.

## Dependencies
- Each new dependency follows `.ai/libs/README.md` and must be maintained and necessary. High or critical `npm audit` findings and any `pip-audit` finding (Python API) block `/verify`; both run in `npm run check:security`.
