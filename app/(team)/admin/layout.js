import "./admin.css";

export const dynamic = "force-dynamic";

export const metadata = { title: "Կառավարման վահանակ · siteon.am", robots: { index: false, follow: false } };

export default function AdminLayout({ children }) {
  return <div className="admin">{children}</div>;
}
