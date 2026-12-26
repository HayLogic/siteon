"use server";
import { headers } from "next/headers";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "../../../../../../lib/admin";
import { inviteUrl } from "../../../../../../lib/invite-url";
import { dispatchNotifications } from "../../../../../../lib/notifications/server";

export async function getInvitationLink(client,invite,resend) {
  const {db}=await requireAdmin();
  const {data,error}=await db.rpc("team_invitation_link",{client,invite,resend});
  if (error || !data) return {error:"Հղումը հաստատված չէ կամ ժամկետանց է։ Թարմացրեք էջը։"};
  if (resend) {
    after(()=>dispatchNotifications());
    revalidatePath("/admin/clients/"+client);
  }
  return {url:inviteUrl(data,(await headers()).get("host"))};
}
