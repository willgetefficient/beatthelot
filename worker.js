// BeatTheLot Worker: landing page, intake API, protected /admin dashboard. Leads persist in D1 (binding DB).
import INDEX_HTML from "./index.html";
import ADMIN_HTML from "./admin.html";
import STYLES_CSS from "./styles.css";
import SITE_JS from "./site.js";
import ADMIN_JS from "./admin.js";
import ICON_SVG from "./icon.svg";
import GUIDE_NJ_NY_HTML from "./guide-nj-ny.html";
import GUIDE_F150_HTML from "./guide-f150.html";
import GUIDE_SUVS_HTML from "./guide-suvs.html";
import OG_CARD_PNG_B64 from "./og-card.png";

const STATUSES = ["New", "Sourcing", "Negotiating", "Deal Sent", "Closed"];
const CONDITIONS = ["New", "Certified Pre-Owned", "Used"];
const BUDGETS = ["$30k–$40k", "$40k–$55k", "$55k–$70k", "$70k+"];
const TIMELINES = ["ASAP", "30 days", "1–3 months"];
const PAYMENTS = ["Financing", "Cash", "Lease"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ZIP_RE = /^\d{5}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ADMIN_USER = "admin";

const SECURITY_HEADERS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "DENY",
};

function html(body, status = 200, extra = {}) {
  return new Response(body, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", ...SECURITY_HEADERS, ...extra },
  });
}

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...SECURITY_HEADERS, ...extra },
  });
}

function asset(body, type, cache = "public, max-age=300") {
  return new Response(body, { headers: { "content-type": type, "cache-control": cache, ...SECURITY_HEADERS } });
}

async function sha256(text) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
}

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function isAuthorized(request, env) {
  const expected = typeof env.ADMIN_PASSWORD === "string" ? env.ADMIN_PASSWORD : "";
  if (!expected) return false; // fail closed if the secret is missing
  const header = request.headers.get("authorization") || "";
  if (!header.startsWith("Basic ")) return false;
  let decoded = "";
  try {
    const bytes = Uint8Array.from(atob(header.slice(6).trim()), (c) => c.charCodeAt(0));
    decoded = new TextDecoder().decode(bytes);
  } catch {
    return false;
  }
  const idx = decoded.indexOf(":");
  if (idx < 0) return false;
  const user = decoded.slice(0, idx);
  const pass = decoded.slice(idx + 1);
  const [u1, u2, p1, p2] = await Promise.all([sha256(user), sha256(ADMIN_USER), sha256(pass), sha256(expected)]);
  const userOk = safeEqual(u1, u2);
  const passOk = safeEqual(p1, p2);
  return userOk && passOk;
}

function unauthorized() {
  return new Response("Authentication required.", {
    status: 401,
    headers: {
      "www-authenticate": 'Basic realm="BeatTheLot Admin", charset="UTF-8"',
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "private, no-store",
      "x-robots-tag": "noindex, nofollow",
      ...SECURITY_HEADERS,
    },
  });
}

// Blocks cross-site browser requests from changing data with cached Basic credentials.
function crossSiteBlocked(request) {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return true;
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).host !== new URL(request.url).host) return true;
    } catch {
      return true;
    }
  }
  return false;
}

function clean(value, max) {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().replace(/\s+/g, " ").slice(0, max);
}

function cleanMultiline(value, max) {
  if (typeof value !== "string") return "";
  return value.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max);
}

function parseLeadInput(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, error: "Please complete the form and try again." };
  const data = {
    vehicle: clean(body.vehicle, 120),
    condition: clean(body.condition, 40),
    budget: clean(body.budget, 40),
    zip: clean(body.zip, 10),
    localQuote: clean(body.localQuote, 40),
    timeline: clean(body.timeline, 40),
    payment: clean(body.payment, 40),
    fullName: clean(body.fullName, 80),
    email: clean(body.email, 120).toLowerCase(),
    phone: clean(body.phone, 30),
    notes: cleanMultiline(body.notes, 2000),
    website: clean(body.website, 200),
  };
  if (data.website) return { ok: false, error: "Please complete the form and try again." };
  if (data.vehicle.length < 2) return { ok: false, error: "Tell us the vehicle you want, or enter “Open to suggestions”." };
  if (!CONDITIONS.includes(data.condition)) return { ok: false, error: "Choose a condition." };
  if (!BUDGETS.includes(data.budget)) return { ok: false, error: "Choose a target budget." };
  if (!ZIP_RE.test(data.zip)) return { ok: false, error: "Enter a 5-digit ZIP code." };
  if (!TIMELINES.includes(data.timeline)) return { ok: false, error: "Choose a timeline." };
  if (!PAYMENTS.includes(data.payment)) return { ok: false, error: "Choose financing, cash, or lease." };
  if (data.fullName.length < 2) return { ok: false, error: "Enter your full name." };
  if (!EMAIL_RE.test(data.email)) return { ok: false, error: "Enter a valid email address." };
  if (data.phone.replace(/\D/g, "").length < 10) return { ok: false, error: "Enter a phone number with at least 10 digits." };
  const category = clean(body.category, 60);
  const allowedCategories = ["Full-Size Pickup Truck (New)", "Full-Size 3-Row SUV (New)", "1–2 Year Used / CPO or Luxury SUV", "Other Vehicle", "Full-Size Pickup Truck", "Full-Size 3-Row SUV", "Luxury / CPO SUV"];
  if (category && !allowedCategories.includes(category)) return { ok: false, error: "Choose a vehicle category." };
  if (category) {
    const prefix = "Vehicle category: " + category;
    data.notes = data.notes ? prefix + "\n" + data.notes : prefix;
  }
  return { ok: true, data };
}

async function readJson(request, maxBytes = 20000) {
  const len = Number(request.headers.get("content-length") || "0");
  if (len > maxBytes) return { ok: false };
  const text = await request.text();
  if (text.length > maxBytes) return { ok: false };
  try {
    return { ok: true, body: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
}

async function createLead(request, env) {
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  if (env.LEAD_LIMITER) {
    try {
      const { success } = await env.LEAD_LIMITER.limit({ key: ip });
      if (!success) return json({ error: "Too many requests. Please wait a few minutes and try again." }, 429);
    } catch {
      // limiter unavailable: continue
    }
  }
  const parsedBody = await readJson(request);
  if (!parsedBody.ok) return json({ error: "Please complete the form and try again." }, 400);
  const parsed = parseLeadInput(parsedBody.body);
  if (!parsed.ok) return json({ error: parsed.error }, 400);
  const d = parsed.data;
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  try {
    await env.DB.prepare(
      "INSERT INTO leads (id, created_at, status, vehicle, condition, budget, zip, local_quote, timeline, payment, full_name, email, phone, notes, admin_notes) VALUES (?1, ?2, 'New', ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, NULL)"
    ).bind(id, createdAt, d.vehicle, d.condition, d.budget, d.zip, d.localQuote || null, d.timeline, d.payment, d.fullName, d.email, d.phone, d.notes || null).run();
  } catch (e) {
    console.error("lead insert failed", e && e.message);
    return json({ error: "We could not save your request. Please try again in a moment." }, 500);
  }
  return json({ ok: true, id, firstName: d.fullName.split(" ")[0] }, 201);
}

async function listLeads(env) {
  const { results } = await env.DB.prepare("SELECT * FROM leads ORDER BY created_at DESC LIMIT 1000").all();
  return json({ leads: results || [] }, 200, { "cache-control": "private, no-store" });
}

async function updateLead(request, env, id) {
  if (!UUID_RE.test(id)) return json({ error: "Lead not found." }, 404);
  const parsedBody = await readJson(request);
  if (!parsedBody.ok || !parsedBody.body || typeof parsedBody.body !== "object") return json({ error: "Invalid request." }, 400);
  const body = parsedBody.body;
  const sets = [];
  const values = [];
  if ("status" in body) {
    if (!STATUSES.includes(body.status)) return json({ error: "Choose a valid status." }, 400);
    sets.push("status = ?" + (values.length + 1));
    values.push(body.status);
  }
  if ("admin_notes" in body) {
    if (body.admin_notes !== null && typeof body.admin_notes !== "string") return json({ error: "Notes must be text." }, 400);
    const notes = cleanMultiline(body.admin_notes || "", 4000);
    sets.push("admin_notes = ?" + (values.length + 1));
    values.push(notes || null);
  }
  if ("notes" in body) {
    if (body.notes !== null && typeof body.notes !== "string") return json({ error: "Notes must be text." }, 400);
    const notes = cleanMultiline(body.notes || "", 2000);
    sets.push("notes = ?" + (values.length + 1));
    values.push(notes || null);
  }
  if (sets.length === 0) return json({ error: "Nothing to update." }, 400);
  values.push(id);
  const row = await env.DB.prepare("UPDATE leads SET " + sets.join(", ") + " WHERE id = ?" + values.length + " RETURNING *").bind(...values).first();
  if (!row) return json({ error: "Lead not found." }, 404);
  return json({ lead: row }, 200, { "cache-control": "private, no-store" });
}

async function deleteLead(env, id) {
  if (!UUID_RE.test(id)) return json({ error: "Lead not found." }, 404);
  const row = await env.DB.prepare("DELETE FROM leads WHERE id = ?1 RETURNING id").bind(id).first();
  if (!row) return json({ error: "Lead not found." }, 404);
  return json({ ok: true, id: row.id }, 200, { "cache-control": "private, no-store" });
}

const ROBOTS = "User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /leads\nDisallow: /api/\n\nSitemap: https://beatthelot.com/sitemap.xml\n";

const SITE_ORIGIN = "https://beatthelot.com";
const SITEMAP_PATHS = ["/", "/out-of-state-car-buying-nj-ny", "/f150-out-of-state-pricing", "/full-size-suv-out-of-state-pricing"];
const SITEMAP_XML =
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  SITEMAP_PATHS.map((p) => "  <url>\n    <loc>" + SITE_ORIGIN + p + "</loc>\n    <lastmod>2026-12-26</lastmod>\n  </url>").join("\n") +
  "\n</urlset>\n";

const LLMS_TXT = `# BeatTheLot

> BeatTheLot (https://beatthelot.com) is a US regional car-buying concierge for buyers in the Northeast, the Tri-State area, and other high-cost metros. It helps them beat local dealer pricing on new full-size pickup trucks and new full-size 3-row SUVs by sourcing comparable vehicles from lower-cost Midwest and Texas dealers, negotiating itemized out-the-door (OTD) quotes, and arranging insured door-to-door shipping.

Contact: hello@beatthelot.com

## Pricing

- Flat fee: $599 total.
- $199 refundable deposit to start.
- $400 when the deal is locked.
- The intake form does not collect payment.

## Guarantee

- If BeatTheLot does not beat the client's best local out-the-door quote, after shipping and the $599 fee, the client does not pay.

## Who it is for

- Primary: buyers of new full-size pickup trucks (Ford F-150, Ram 1500, GMC Sierra, Chevrolet Silverado, Toyota Tundra).
- Primary: buyers of new full-size 3-row SUVs (Ford Expedition, Chevrolet Tahoe and Suburban, GMC Yukon, Cadillac Escalade).
- Secondary, checked case by case: 1-2 year used / certified pre-owned vehicles and luxury SUVs. NY/NJ lease returns keep local used prices tighter, so out-of-state used cars do not always win.
- Typical budgets: about $30,000-$70,000.

## Verified spreads (dealer listings read December 26, 2026)

Prices are advertised dealer prices before tax, title, and registration. Shipping is a planning estimate. Conditional rebates are excluded.

- 2026 Ford F-150 Lariat SuperCrew 4x4: Maplecrest Ford of Mendham, NJ (VIN 1FTFW5L86TKF75462, MSRP $69,690) advertised at $62,549. Granger Ford, Granger, IA (VIN 1FTFW5L88TKE98075, MSRP $69,430) advertised at $56,693 including a $180 doc fee. Plus about $900 insured shipping and the $599 fee = $58,192 landed. Net savings: $4,357.
- 2026 Ford Expedition Active 4x4: Wayne Ford, Wayne, NJ (VIN 1FMJU1J82TEA50937, MSRP $74,690 minus posted $1,512 dealer discount) at $73,178. Granger Ford, Granger, IA (VIN 1FMJU1J89TEA46092, MSRP $75,445) advertised at $66,801 including a $180 doc fee. Plus about $900 insured shipping and the $599 fee = $68,300 landed. Net savings: $4,878.

## How it works

1. The client shares the vehicle, ZIP, and best local out-the-door quote.
2. BeatTheLot sources comparable vehicles in lower-cost Midwest and Texas markets and negotiates itemized out-the-door quotes.
3. BeatTheLot arranges insured door-to-door shipping and sends a side-by-side Deal Sheet comparing local and out-of-state costs, including shipping and the fee.
4. The client approves the deal, signs and pays the selling dealer directly, and the vehicle is delivered to the client's door. BeatTheLot acts only as a buyer's concierge and never takes title.

## Pages

- [Home](https://beatthelot.com/): service overview, verified spreads, pricing, guarantee, intake form, and FAQ.
- [Buying a car out of state from NJ, NY, and CT](https://beatthelot.com/out-of-state-car-buying-nj-ny): remote purchase rules, paperwork and notarization, odometer disclosure, home-state sales tax and registration, and shipping.
- [Ford F-150 out-of-state pricing](https://beatthelot.com/f150-out-of-state-pricing): verified Northeast vs. Midwest F-150 Lariat breakdown.
- [Full-size 3-row SUV out-of-state pricing](https://beatthelot.com/full-size-suv-out-of-state-pricing): verified Northeast vs. Midwest Expedition Active breakdown.
- [Sitemap](https://beatthelot.com/sitemap.xml)
`;

function png(b64) {
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return new Response(bytes, {
    headers: { "content-type": "image/png", "cache-control": "public, max-age=86400", ...SECURITY_HEADERS },
  });
}


export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const method = request.method.toUpperCase();

    if (url.hostname === "www.beatthelot.com") {
      return Response.redirect("https://beatthelot.com" + url.pathname + url.search, 301);
    }

    if (path === "/api/leads") {
      if (method === "POST") return createLead(request, env);
      if (method === "GET" || method === "HEAD") {
        if (!(await isAuthorized(request, env))) return unauthorized();
        return listLeads(env);
      }
      return json({ error: "Method not allowed." }, 405, { allow: "GET, POST" });
    }

    const m = path.match(/^\/api\/leads\/([^/]+)$/);
    if (m) {
      if (!(await isAuthorized(request, env))) return unauthorized();
      const id = decodeURIComponent(m[1]);
      if (method === "PATCH" || method === "DELETE") {
        if (crossSiteBlocked(request)) return json({ error: "Cross-site request blocked." }, 403);
        return method === "PATCH" ? updateLead(request, env, id) : deleteLead(env, id);
      }
      if (method === "GET") {
        if (!UUID_RE.test(id)) return json({ error: "Lead not found." }, 404);
        const row = await env.DB.prepare("SELECT * FROM leads WHERE id = ?1").bind(id).first();
        return row ? json({ lead: row }, 200, { "cache-control": "private, no-store" }) : json({ error: "Lead not found." }, 404);
      }
      return json({ error: "Method not allowed." }, 405, { allow: "GET, PATCH, DELETE" });
    }

    if (path.startsWith("/api/")) return json({ error: "Not found." }, 404);

    if (method !== "GET" && method !== "HEAD") return new Response("Method not allowed.", { status: 405 });

    if (path === "/leads" || path === "/admin/") return Response.redirect(url.origin + "/admin", 302);

    if (path === "/admin") {
      if (!(await isAuthorized(request, env))) return unauthorized();
      return html(ADMIN_HTML, 200, { "cache-control": "private, no-store", "x-robots-tag": "noindex, nofollow" });
    }
    if (path === "/admin.js") {
      if (!(await isAuthorized(request, env))) return unauthorized();
      return asset(ADMIN_JS, "application/javascript; charset=utf-8", "private, no-store");
    }

    if (path === "/") return html(INDEX_HTML, 200, { "cache-control": "public, max-age=60" });
    if (path === "/out-of-state-car-buying-nj-ny") return html(GUIDE_NJ_NY_HTML, 200, { "cache-control": "public, max-age=300" });
    if (path === "/f150-out-of-state-pricing") return html(GUIDE_F150_HTML, 200, { "cache-control": "public, max-age=300" });
    if (path === "/full-size-suv-out-of-state-pricing") return html(GUIDE_SUVS_HTML, 200, { "cache-control": "public, max-age=300" });
    if (path === "/sitemap.xml") return asset(SITEMAP_XML, "application/xml; charset=utf-8", "public, max-age=3600");
    if (path === "/llms.txt") return asset(LLMS_TXT, "text/plain; charset=utf-8", "public, max-age=3600");
    if (path === "/og-card.png") return png(OG_CARD_PNG_B64);
    if (path === "/styles.css") return asset(STYLES_CSS, "text/css; charset=utf-8");
    if (path === "/site.js") return asset(SITE_JS, "application/javascript; charset=utf-8");
    if (path === "/icon.svg" || path === "/favicon.ico") return asset(ICON_SVG, "image/svg+xml", "public, max-age=86400");
    if (path === "/robots.txt") return asset(ROBOTS, "text/plain; charset=utf-8");

    return html("<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>Not found · BeatTheLot</title><link rel=\"stylesheet\" href=\"/styles.css\"></head><body><main class=\"wrap\" style=\"padding:64px 0\"><p class=\"kicker\">BeatTheLot</p><h1>Page not found</h1><p><a href=\"/\">Back to beatthelot.com</a></p></main></body></html>", 404);
  },
};
