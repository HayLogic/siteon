import SiteOnLogo from "../../siteon-logo";
import { requireCabinet } from "../../../lib/cabinet";
import { signOut } from "../actions";

export default async function MemberLayout({children}) {
  await requireCabinet();
  return <><header className="cabinet-header"><div className="wrap">
    <SiteOnLogo href="/cabinet" className="cabinet-brand"/>
    <form action={signOut}><button className="button secondary">Դուրս գալ</button></form>
  </div></header><main className="wrap cabinet-main">{children}</main></>;
}
