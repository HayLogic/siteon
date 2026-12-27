import { dispatchIndexNow } from "../../../../lib/tenant/indexnow";
import { dispatchNotifications } from "../../../../lib/notifications/server";

export async function GET(request) {
  const secret=process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization")!=="Bearer "+secret) return new Response(null,{status:401});
  await Promise.all([dispatchNotifications(),dispatchIndexNow()]);
  return new Response(null,{status:204});
}
