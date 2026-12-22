export const formatHints={
  phone:"Օր.՝ +37477123456",
  whatsapp:"Միայն համարը, օր.՝ 37477123456",
  telegram:"Լատինատառ, 5–32 նիշ, առանց @, օր.՝ siteon_am",
  version:"Լատինատառ, թվեր, - . _, օր.՝ 2027-01",
  card_number:"13–19 թվանշան",
  idram:"HTTPS հղում կամ դրամապանակի ID",
  telcell:"HTTPS հղում կամ դրամապանակի ID",
  email:"Օր.՝ name@example.com",
  subdomain:"Փոքրատառ լատինատառ, թվեր և գծիկ, օր.՝ my-site",
  code:"6 թվանշան",
  token:"6 թվանշան",
};
export const versionPattern="[A-Za-z0-9._\\-]+";
export const versionValid=value=>/^[A-Za-z0-9._-]{1,40}$/.test(value);
export const phoneValid=value=>/^\+?[0-9 ()-]{7,30}$/.test(value) && /^\+?[0-9]{7,15}$/.test(value.replace(/[ ()-]/g,""));
export const emailValid=value=>value.length<=254 && /^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(value);
export const requiredError="Լրացրեք այս դաշտը։";
