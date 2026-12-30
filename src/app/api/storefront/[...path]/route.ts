import { NextRequest, NextResponse } from "next/server";

// Public GET paths that are safe to CDN-cache (no user-specific data).
// Each entry: [path regex, CDN s-maxage (s), CDN stale-while-revalidate (s), Data Cache revalidate (s)].
// Ordered most-specific first so e.g. "products/ratings" is not consumed by "products/:id".
const PUBLIC_GET_RULES: Array<[RegExp, number, number, number]> = [
  // Structural / branding — changes rarely; 5 min fresh at CDN, 1 hr stale
  [/^settings$/,                    300, 3600, 3600],
  [/^brands$/,                      300, 3600, 3600],
  [/^sections$/,                    300, 3600, 3600],
  [/^carousel$/,                    300, 3600, 3600],
  [/^delivery-cities$/,             300, 3600, 3600],
  [/^countries\/\d+$/,             3600, 86400, 86400],
  [/^gifts$/,                        300, 3600, 3600],
  [/^gifts\/packaging$/,             300, 3600, 3600],
  [/^gifts\/cards$/,                  60,  300,  300],
  [/^gifts\/\d+$/,                   300, 3600, 3600],
  // Product / bundle data — 5 min fresh, 1 hr stale
  [/^products\/best-sellers$/,       300, 3600,  300],
  [/^products\/ratings$/,            300, 3600,  300],
  [/^products\/\d+\/reviews$/,        60,  300,  300],
  [/^products\/\d+$/,                300, 3600,  300],
  [/^products$/,                     300, 3600,  300],
  [/^bundles$/,                      300, 3600,  300],
  [/^bundles\/\d+$/,                 300, 3600,  300],
  // Reviews — 1 min fresh, 5 min stale
  [/^reviews$/,                       60,  300,  300],
  [/^general-reviews$/,               60,  300,  300],
  // Highly dynamic — 30 s fresh, 5 min stale
  [/^offers$/,                        30,  300,  300],
  [/^popup$/,                         30,  300,  300],
];

function publicCacheRule(pathSegments: string[]): [number, number, number] | null {
  const p = pathSegments.join("/");
  for (const [pattern, maxAge, swr, revalidate] of PUBLIC_GET_RULES) {
    if (pattern.test(p)) return [maxAge, swr, revalidate];
  }
  return null;
}

async function forward(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  if (path.some(seg => seg === ".." || seg === "." || seg.includes("/") || seg.includes("\\"))) {
    return NextResponse.json({ message: "Bad path" }, { status: 400 });
  }

  const isGet = req.method === "GET" || req.method === "HEAD";
  const rule = isGet ? publicCacheRule(path) : null;

  const hasBody = !isGet;
  const headers = new Headers();
  const contentType = req.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);

  // For public (cacheable) routes we do NOT forward user credentials to the backend.
  // Public storefront endpoints ignore Authorization/Cookie, so their responses are
  // identical for all users — safe to cache at the CDN without leaking user data.
  if (!rule) {
    const cookie = req.headers.get("cookie");
    if (cookie) headers.set("cookie", cookie);
    const authorization = req.headers.get("authorization");
    if (authorization) headers.set("authorization", authorization);
  }

  let upstream: Response;
  try {
    const url = `${process.env.API_URL}/storefront/${path.map(encodeURIComponent).join("/")}${req.nextUrl.search}`;
    upstream = await fetch(url, {
      method: req.method,
      headers,
      body: hasBody ? await req.arrayBuffer() : undefined,
      // Public routes: use Vercel Data Cache so the function-to-backend round-trip is
      // also cached across invocations (all instances share the same Data Cache entry).
      // Private / mutating routes: bypass every cache layer.
      ...(rule ? { next: { revalidate: rule[2] } } : { cache: "no-store" }),
    });
  } catch {
    return NextResponse.json({ message: "Cannot reach the server" }, { status: 502 });
  }

  const resHeaders = new Headers();
  resHeaders.set("content-type", upstream.headers.get("content-type") ?? "application/json");

  if (rule && upstream.ok) {
    // Let Vercel's CDN cache the response — the same public data for all users.
    resHeaders.set("Cache-Control", `public, s-maxage=${rule[0]}, stale-while-revalidate=${rule[1]}`);
  } else {
    // Private / error responses must never be shared.
    resHeaders.set("Cache-Control", "private, no-store");
  }

  // Forward Set-Cookie only for private routes (public responses have no cookies to set).
  if (!rule) {
    const setCookies = typeof upstream.headers.getSetCookie === "function"
      ? upstream.headers.getSetCookie()
      : upstream.headers.get("set-cookie") ? [upstream.headers.get("set-cookie")!] : [];
    for (const c of setCookies) resHeaders.append("set-cookie", c);
  }

  return new NextResponse(await upstream.arrayBuffer(), {
    status: upstream.status,
    headers: resHeaders,
  });
}

export { forward as GET, forward as POST, forward as PATCH, forward as PUT, forward as DELETE };
