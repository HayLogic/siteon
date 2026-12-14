import { requireCabinet } from "../../../lib/cabinet";
import { signOut } from "../actions";

export default async function MemberLayout({children}) {
  await requireCabinet();
  return <><header className="cabinet-header"><div className="wrap">
    <a className="cabinet-brand" href="/cabinet">siteon<span>.am</span></a>
    <form action={signOut}><button className="button secondary">Դուրս գալ</button></form>
  </div></header><main className="wrap cabinet-main">{children}</main></>;
}
