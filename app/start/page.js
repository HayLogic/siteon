import RouteShell from "../route-shell";
import c from "../copy.json";

export default async function StartPage({ searchParams }) {
  const params = await searchParams;
  const plan = c.packages.find(({ name }) => name === params.plan);
  const contact = process.env.NEXT_PUBLIC_WHATSAPP_URL;
  const title = params.contact === "whatsapp" ? c.cta["Secondary button"] : c.cta["Primary button"];

  return <RouteShell title={title}>
    {plan && <p><strong>{plan.name}</strong> · {plan.price}</p>}
    {contact
      ? <a className="button primary" href={contact}>{c.cta["Secondary button"]}</a>
      : <p>Գրանցումը դեռ հասանելի չէ։</p>}
  </RouteShell>;
}
