import { publicTenantRpc } from "../../lib/tenant/published";
import RouteShell from "../route-shell";
import { marketingMetadata } from "../marketing-seo";

export const metadata=marketingMetadata("/contact","Կապ · HAYLOGIC LINE","Կապվեք siteon.am-ի թիմի հետ։");

export default async function Contact() {
  const settings=await publicTenantRpc("marketing_contacts");
  const {email,phone,whatsapp,telegram}=settings || {};
  return <RouteShell title="Կապ">
    <section className="card"><h2>HAYLOGIC LINE</h2>
      {email && <p>Էլ․ փոստ՝ <a href={"mailto:"+email}>{email}</a></p>}
      {phone && <p>Հեռախոս՝ <a href={"tel:"+phone}>{phone}</a></p>}
      {whatsapp && <p><a href={"https://wa.me/"+whatsapp}>WhatsApp</a></p>}
      {telegram && <p><a href={"https://t.me/"+telegram}>Telegram</a></p>}
      {!email && !phone && !whatsapp && !telegram && <p>Կոնտակտները դեռ չեն հրապարակվել։</p>}
    </section>
  </RouteShell>;
}
