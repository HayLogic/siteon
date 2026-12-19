import { records } from "../admin-format";

export async function editorCatalog(db,site,industry) {
  if (industry!=="shop") return null;
  const [catalog,limit]=(await Promise.all([
    db.from("shop_catalogs").select("products,categories,revision").eq("site_id",site).maybeSingle(),
    db.rpc("shop_product_limit",{tenant:site}),
  ])).map(records);
  return {catalog:catalog || {products:[],categories:[],revision:0},limit:limit ?? 0};
}
