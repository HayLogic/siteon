import SiteOnLogo from "./siteon-logo";
import { ArrowLeft } from "lucide-react";

export default function RouteShell({ title, back = "/", children }) {
  return <main className="section wrap route">
    <header className="siteon-route-header"><SiteOnLogo href="/"/></header>
    <a className="text-link" href={back}><ArrowLeft size={16}/> Հետ</a>
    <h1>{title}</h1>
    {children}
  </main>;
}
