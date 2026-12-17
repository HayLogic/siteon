"use client";

import { Menu } from "lucide-react";
import { usePathname } from "next/navigation";

const routes=[
  ["/admin","Վահանակ"],["/admin/clients","Հաճախորդներ"],["/admin/sites","Կայքեր"],
  ["/admin/tasks","Առաջադրանքներ"],["/admin/sales","Վաճառք"],["/admin/billing","Վճարումներ"],
  ["/admin/settings","Կարգավորումներ"],
];

export default function AdminNavigation() {
  const pathname=usePathname();
  const path=pathname==="/" ? "/admin" : pathname.startsWith("/admin") ? pathname : "/admin"+pathname;
  const current=path==="/admin/onboarding-settings" ? "/admin/settings" : path;
  function links() {
    return routes.map(([href,label])=>{
      const exact=path===href;
      const active=current===href || href!=="/admin" && current.startsWith(href+"/");
      return <a href={href} key={href} aria-current={active?(exact?"page":"location"):undefined}>{label}</a>;
    });
  }
  return <>
    <nav className="admin-desktop-nav" aria-label="Կառավարման ընտրացանկ">{links()}</nav>
    <details className="admin-mobile-nav">
      <summary aria-label="Կառավարման ընտրացանկ"><Menu size={23} aria-hidden="true"/></summary>
      <nav aria-label="Կառավարման ընտրացանկ">{links()}</nav>
    </details>
  </>;
}
