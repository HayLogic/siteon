import { requireAdmin } from "../../../../lib/admin";

export default async function AdminHome() {
  const { role } = await requireAdmin();
  return <section className="card">
    <h1>Կառավարման վահանակ</h1>
    <p>{role === "superadmin" ? "Գլխավոր ադմինիստրատոր" : "Մենեջեր"}</p>
  </section>;
}
