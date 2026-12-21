import { redirect } from "next/navigation";
import { utmValues } from "../../../lib/utm";

export default async function LegacyPackage({searchParams}) {
  const params=await searchParams;
  const tracking=new URLSearchParams(utmValues(Object.entries(params)));
  redirect("/start"+(tracking.size?"?"+tracking:""));
}
