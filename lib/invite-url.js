export function inviteUrl(invite,host) {
  const local=/^(?:app\.)?(?:localhost|127\.0\.0\.1)(?::\d+)?$/i.test(host || "");
  const configured=URL.parse(process.env.SITEON_CABINET_INVITE_ORIGIN || "");
  const origin=local && (process.env.SITEON_LOCAL_HOSTS==="1" || process.env.NODE_ENV==="development")
    ? "http://"+host : configured?.protocol==="https:"?configured.origin:"https://app.siteon.am";
  return new URL("/cabinet/accept?invite="+encodeURIComponent(invite),origin).href;
}
