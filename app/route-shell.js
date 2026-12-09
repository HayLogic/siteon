import { ArrowLeft } from "lucide-react";

export default function RouteShell({ title, back = "/", children }) {
  return <main className="section wrap route">
    <a className="text-link" href={back}><ArrowLeft size={16}/> Հետ</a>
    <h1>{title}</h1>
    {children}
  </main>;
}
