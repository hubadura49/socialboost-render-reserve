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
