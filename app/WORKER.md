# Licence-check Worker (needed because Gumroad's verify endpoint has no CORS headers)

Gumroad's `POST https://api.gumroad.com/v2/licenses/verify` does not send `Access-Control-Allow-Origin`, so browsers
block a direct call from cmsjhlabs.github.io. Put this free Cloudflare Worker in between, then set `LICENSE_API_URL`
(and `GUMROAD_PRODUCT_ID`) at the top of `app.js`. The Worker only forwards the key; it stores nothing.

```js
const ORIGIN = "https://cmsjhlabs.github.io";
export default {
  async fetch(req, env) {
    const cors = { "Access-Control-Allow-Origin": ORIGIN, "Access-Control-Allow-Methods": "POST, OPTIONS",
                   "Access-Control-Allow-Headers": "Content-Type", "Vary": "Origin" };
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: cors });
    let key = "";
    try { key = String((await req.json()).license_key || "").trim(); } catch (e) {}
    if (!key || key.length > 100) return Response.json({ success: false }, { status: 400, headers: cors });
    const body = new URLSearchParams({ product_id: env.PRODUCT_ID, license_key: key, increment_uses_count: "false" });
    const r = await fetch("https://api.gumroad.com/v2/licenses/verify", { method: "POST", body });
    const j = await r.json().catch(() => ({ success: false }));
    const p = j.purchase || {};
    // memberships: reject cancelled / failed / refunded / chargebacked
    const ok = !!j.success && !p.refunded && !p.chargebacked && !p.subscription_cancelled_at &&
               !p.subscription_failed_at && !p.subscription_ended_at;
    return Response.json({ success: ok }, { headers: cors });
  }
};
```

## Deploy
1. Free Cloudflare account, then Workers & Pages > Create > Worker, name it `jhlabs-license`.
2. Paste the code above, Deploy.
3. Settings > Variables: add `PRODUCT_ID` = your Gumroad product id (shown in the product's Content/licence settings, or the
   `product_id` in any licence-verify docs example for your product).
4. Copy the URL (`https://jhlabs-license.<account>.workers.dev`) into `LICENSE_API_URL` in `app.js`.
   Set `GUMROAD_PRODUCT_ID` to the same id (the app uses it only to know Pro is live) and push.
5. Test: `curl -X POST <url> -H 'Content-Type: application/json' -d '{"license_key":"XXXX"}'`.
