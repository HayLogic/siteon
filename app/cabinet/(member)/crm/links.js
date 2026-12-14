export function cabinetLeadHref(workspace,lead) {
  return "/cabinet/crm/"+lead+"?"+new URLSearchParams({workspace});
}
