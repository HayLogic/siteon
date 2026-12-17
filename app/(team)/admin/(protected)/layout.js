import { requireAdmin } from "../../../../lib/admin";
import { signOut } from "../actions";

import AdminNavigation from "./navigation";

export default async function TeamLayout({ children }) {
  await requireAdmin();
  return <>
    <header className="admin-header"><div className="wrap">
      <a className="admin-brand" href="/admin">siteon<span>.am</span></a>
      <AdminNavigation/>
      <form action={signOut}><button className="button secondary">Դուրս գալ</button></form>
    </div></header>
    <main className="wrap admin-main">{children}</main>
  </>;
}
