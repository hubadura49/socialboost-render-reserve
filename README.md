# SocialBoost Render reserve (v4.19)
Request-driven public-BIO reserve, direct HTTP only, no social-network API,
browser, login, proxy, database or continuous polling. Used with the matching
SocialBoost main and native Cloudflare v4.19 Workers. No standalone probe API.
Keep this project at your repository root. Configure only the dedicated
`BIO_RESERVE_SECRET` in Render Environment, never in the repository.
Use a **Free Web Service** with Node 24.x. Build: `npm ci --ignore-scripts && npm test`.
Start: `npm start`. Health check: `/health`. Copy your HTTPS Render origin
to `BIO_RENDER_URL` on the native Worker only; do not add /wake yourself.
Wake requests are short-lived, purpose-signed HMAC tickets. Main D1 lease and
signed claim/result remain authoritative. No keepalive pings. The project is
intended for testing on Render Free, not a guaranteed production service.
See https://render.com/docs/free for free allowances and suspension conditions.

## v4.19.1 — X BIO Diagnostic
This is a replacement of the existing Render reserve repository only.
No changes to Cloudflare main or native Worker, D1, secrets, queues or
the v4.19 X handoff patch. Upload the **contents** of this folder into
the root of your existing GitHub repository, replacing the old files.
Do not create a new Render service or change Environment Variables.
Render's normal GitHub auto-deploy runs 13 local regression tests.

After Live, generate a fresh X BIO challenge, save it on your own
public X profile, then use Authorize on SocialBoost. Wait for the
matching reserve job. In Render → Logs, find the line that starts:

    X BIO diagnostic v4.19.1

For an unsupported complete public HTTP 200 X document it reports only:
- bytes / chars, literal code presence (boolean);
- real parsed head / full document counts and canonical identity matches;
- description, Open Graph and Twitter meta counts / code booleans;
- ProfilePage JSON-LD counts, entity URL match and description code flags;
- fixed-name bootstrap/description/login indicators and fixed JSON field hints.

No raw code, profile link, username, provider content, cookies, keys or
request headers are logged. Diagnostic parsing is bounded (full extra
parse at most 1 MiB; original read still at most 4 MiB). Failed extra
diagnostic parsing cannot alter the original verification result.
Textual indicators aren't proof, and no new field is accepted as BIO.
If the provider returns a redirect or non-200, no additional request or
diagnostic HTML read is performed. Other platforms remain unchanged.

Local result: 13/13 Render tests, including 7 diagnostic tests; live X HTML
from Render and cloud redeployment have not been tested. Share just the
diagnostic line and RESERVE x outcome, not actual BIO or secret.
