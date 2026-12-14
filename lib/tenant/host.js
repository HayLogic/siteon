const labelPattern = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

export function classifyHost(raw, local = false) {
  const hostname = raw?.trim().toLowerCase().replace(/:[0-9]+$/, "").replace(/\.$/, "");
  if (!hostname || hostname.length > 253 || !hostname.split(".").every(x=>labelPattern.test(x))) return null;
  if (hostname === "siteon.am" || hostname === "www.siteon.am" ||
      (local && ["localhost","127.0.0.1","www.localhost"].includes(hostname))) return {kind:"marketing"};
  if (hostname === "app.siteon.am" || (local && hostname === "app.localhost")) return {kind:"admin"};
  const suffix = hostname.endsWith(".siteon.am") ? ".siteon.am"
    : local && hostname.endsWith(".localhost") ? ".localhost" : null;
  if (suffix) {
    const label=hostname.slice(0,-suffix.length);
    return labelPattern.test(label) ? {kind:"tenant",hostname,label} : null;
  }
  if (!hostname.includes(".") || hostname.endsWith(".localhost")) return null;
  return {kind:"tenant",hostname,label:null};
}
