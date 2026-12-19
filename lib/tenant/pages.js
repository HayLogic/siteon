export const tenantPageLabels={"":"Գլխավոր",services:"Մեր ծառայությունները",shop:"Խանութ",about:"Մեր մասին",contact:"Կապ մեզ հետ"};
export const editorPageLabels={...tenantPageLabels,services:"Ծառայություններ",contact:"Կապ"};

export function tenantPath({slug="",locale="hy"}) {
  const pieces=[...(locale==="hy"?[]:[locale]),...slug.split("/").filter(Boolean)];
  return "/"+pieces.map(encodeURIComponent).join("/");
}

export function tenantPage(site,page,slug) {
  return site.pages?.find(candidate=>candidate.slug===slug && (candidate.locale || "hy")===(page.locale || "hy"));
}
