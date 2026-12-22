# Trusted visitor country — production requirements

## Production geolocation (disclosed in privacy notice)

Approximate country for advertising eligibility is determined on infrastructure using **Nginx GeoIP2** and the **DB-IP Country Lite** database. Lookups are **local** — no per-visitor call to DB-IP’s API. Nginx should inject a server-only country header (for example `X-Visitor-Country` or your chosen name) for the Node `/api/visitor-country` handler via `VISITOR_COUNTRY_HEADER`.

## Threat model

End users can send arbitrary `cf-ipcountry`, `cf-ray`, or `x-vercel-id` headers **if** HTTP requests reach the Node process without a sanitizing edge. **Presence of those headers alone must not prove CDN origin** (Node ignores marker-only trust).

## Required controls

### 1. Origin protection

- Public traffic must terminate at **Cloudflare / CDN / load balancer** — not direct to Node:3010.
- Firewall/security group: allow `443` (and health checks) only from CDN egress or internal LB.
- Set `VISITOR_COUNTRY_REQUIRE_TRUSTED_PROXY=true` on the API host.

### 2. Header sanitization (edge)

At the reverse proxy, **strip** client-sent geo headers and inject only values from the CDN:

```nginx
# Example — adjust for your stack
proxy_set_header CF-IPCountry $http_cf_ipcountry;  # from Cloudflare→origin subset
proxy_set_header X-TACS-Edge-Geo-Trust "YOUR_SERVER_SECRET";
# Do not forward client spoofed cf-* if not from Cloudflare link
```

Use env **`VISITOR_COUNTRY_EDGE_SECRET`** matching `X-TACS-Edge-Geo-Trust` on the Node app.

### 3. Trusted TCP peer (alternative / additional)

If the **immediate** `req.socket.remoteAddress` is always your CDN/LB, set:

`VISITOR_COUNTRY_TRUSTED_PROXY_CIDRS=203.0.113.0/24,…` (your origin-facing proxy IPs)

Geo headers are read only when the connection peer matches.

### 4. Express

`app.set('trust proxy', 1)` is already set for `X-Forwarded-For` elsewhere — **country trust does not use client XFF for geo**.

### 5. Development

`VISITOR_COUNTRY_REQUIRE_TRUSTED_PROXY=false` locally only.

## API response

`GET /api/visitor-country` returns `proxy_trusted: false` when the channel is untrusted → country `null` → fail-closed (international consent path / no India auto-eligibility).