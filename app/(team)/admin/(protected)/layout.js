import { requireAdmin } from "../../../../lib/admin";
import { signOut } from "../actions";

export default async function TeamLayout({ children }) {
  await requireAdmin();
  return <>
    <header className="admin-header"><div className="wrap">
      <a className="admin-brand" href="/admin">siteon<span>.am</span></a>
      <nav aria-label="Կառավարման ընտրացանկ"><a href="/admin/clients">Հաճախորդներ</a><a href="/admin/sites">Կայքեր</a></nav>
      <form action={signOut}><button className="button secondary">Դուրս գալ</button></form>
    </div></header>
    <main className="wrap admin-main">{children}</main>
  </>;
}
