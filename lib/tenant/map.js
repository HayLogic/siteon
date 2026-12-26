import { clean } from "./content.js";

export function validCoordinate(value,limit) {
  return /^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(value) && Math.abs(Number(value))<=limit;
}

export function tenantMap(location) {
  const address=clean(location?.address);
  if (!address || /^\[[^\[\]\r\n]+\]$/.test(address)) return null;
  const latitude=clean(location.latitude);
  const longitude=clean(location.longitude);
  const pin=validCoordinate(latitude,90) && validCoordinate(longitude,180)?latitude+","+longitude:address;
  const query=encodeURIComponent(pin);
  return {
    address,
    embed:"https://www.google.com/maps?q="+query+"&output=embed",
    open:"https://www.google.com/maps/search/?api=1&query="+query,
    directions:"https://www.google.com/maps/dir/?api=1&destination="+query,
  };
}
