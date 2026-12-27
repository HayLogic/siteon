import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import { classifyHost } from "./lib/tenant/host";
import { publicTenantRpc } from "./lib/tenant/published";
import { supabaseConfig } from "./lib/supabase/config";

function plain(status) {
  return new NextResponse(status === 404 ? "Էջը չի գտնվել" : "Ծառայությունը ժամանակավորապես անհասանելի է", {
    status, headers:{"Content-Type":"text/plain; charset=utf-8","X-Robots-Tag":"noindex","Cache-Control":"no-store"},
  });
}

function internalTarget(request) {
  // URL normalization is disabled so this origin matches the server's rewrite origin.
  return new URL(request.nextUrl.pathname + request.nextUrl.search, request.url);
}

export async function proxy(request) {
  const path = request.nextUrl.pathname;
  let decoded;
  try { decoded=decodeURIComponent(path); } catch { return plain(404); }
  if (/^\/example-assets\/example-(?:tour|clinic|beauty|shop|education|restaurant)\/[a-z0-9-]+\.webp$/.test(decoded)) return NextResponse.next();
  if (/^\/tenant-(render|unavailable|event|meta)(\/|$)/i.test(decoded)) return plain(404);
  const host = classifyHost(request.headers.get("host"), process.env.SITEON_LOCAL_HOSTS==="1" || process.env.NODE_ENV==="development");
  if (!host) return plain(404);
  if (host.kind==="tenant") {
    let tenant;
    try { tenant=await publicTenantRpc("resolve_public_tenant",{hostname:host.hostname,label:host.label}); }
    catch { return plain(503); }
    if (!tenant) return plain(404);
    const target=internalTarget(request);
    if (tenant.status==="suspended") {
      target.pathname="/tenant-unavailable";
      return NextResponse.rewrite(target,{headers:{"X-Robots-Tag":"noindex","Cache-Control":"private, no-store"}});
    }
    if (path==="/_tenant/events") {
      if (tenant.example) return NextResponse.json({message:"example"},{headers:{"Cache-Control":"no-store"}});
      target.pathname=`/tenant-event/${tenant.site}/${tenant.version}`;
      return NextResponse.rewrite(target);
    }
    const localAudit=process.env.SITEON_LOCAL_HOSTS==="1" && process.env.SITEON_LOCAL_SEO_AUDIT==="1"
      && host.hostname.endsWith(".localhost");
    const mode=(tenant.badge?"1":"0")+(tenant.geo?"1":"0")+(localAudit?"1":"0");
    if (["/sitemap.xml","/robots.txt","/llms.txt","/favicon.png"].includes(path) || /^\/[a-f0-9]{64}\.txt$/.test(path)) {
      target.pathname=`/tenant-meta/${tenant.site}/${tenant.version}/${mode}${path}`;
      return NextResponse.rewrite(target);
    }
    target.pathname=`/tenant-render/${tenant.site}/${tenant.version}/${mode}${path === "/" ? "" : path}`;
    const tenantHeaders=new Headers(request.headers);
    tenantHeaders.set("x-siteon-tenant-language",/^\/(ru|en)(?:\/|$)/.exec(path)?.[1] || "hy");
    return NextResponse.rewrite(target,{request:{headers:tenantHeaders},headers:{"Cache-Control":"public, max-age=0, must-revalidate",
      "Content-Security-Policy":"frame-src 'self' https://www.google.com",
      ...(tenant.example && {"X-Robots-Tag":"noindex, nofollow"})}});
  }
  if (decoded.startsWith("/brand/") || decoded==="/siteon-og.png") return NextResponse.next();
  if (decoded==="/favicon.ico") return NextResponse.rewrite(new URL("/brand/favicon.ico",request.url));
  const adminPath = path === "/admin" || path.startsWith("/admin/") || path === "/cabinet" || path.startsWith("/cabinet/");
  if (!adminPath && host.kind==="marketing") return NextResponse.next();
  if (host.kind==="admin" && path==="/robots.txt") {
    return new NextResponse("User-agent: *\nDisallow: /\n",{headers:{
      "Content-Type":"text/plain; charset=utf-8","X-Robots-Tag":"noindex",
    }});
  }
  const target=internalTarget(request);
  if (!adminPath) target.pathname=path==="/" ? "/admin" : "/admin"+path;
  const respond=()=>adminPath ? NextResponse.next({request}) : NextResponse.rewrite(target,{request});
  return refreshSession(request,respond);
}

async function refreshSession(request,respond) {
  const config = supabaseConfig();
  let response = respond();
  response.headers.set("X-Robots-Tag","noindex, nofollow");
  if (!config) return response;

  const supabase = createServerClient(config.url, config.key, {
    cookieOptions: { httpOnly: true },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(entries, headers) {
        for (const { name, value } of entries) request.cookies.set(name, value);
        response = respond();
        for (const { name, value, options } of entries) response.cookies.set(name, value, options);
        for (const [name, value] of Object.entries(headers ?? {})) response.headers.set(name, value);
      },
    },
  });
  await supabase.auth.getClaims();
  response.headers.set("X-Robots-Tag","noindex, nofollow");
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = { matcher: ["/((?!_next/).*)"] };
