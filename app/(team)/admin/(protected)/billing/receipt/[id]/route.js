import { requireAdmin } from "../../../../../../../lib/admin";
import { uuid } from "../../../../../../../lib/admin-format";
import { notificationDb } from "../../../../../../../lib/notifications/server";

export async function GET(_request,{params}) {
  const {db}=await requireAdmin();
  const {id}=await params;
  if (!uuid.test(id)) return new Response(null,{status:404});
  const {data:review}=await db.from("payment_reviews").select("receipt_path").eq("id",id).maybeSingle();
  if (!review?.receipt_path) return new Response(null,{status:404});
  const result=await notificationDb()?.storage.from("payment-receipts").download(review.receipt_path);
  const file=result?.data;
  if (!file || !["application/pdf","image/jpeg","image/png","image/webp"].includes(file.type)) {
    return new Response(null,{status:404});
  }
  return new Response(file,{headers:{
    "Content-Type":file.type,
    "Cache-Control":"private, no-store",
    "Content-Security-Policy":"sandbox; default-src 'none'",
    "X-Content-Type-Options":"nosniff",
  }});
}
