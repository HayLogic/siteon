import LegalDocument from "../legal-document";
import { marketingMetadata } from "../marketing-seo";

export const metadata=marketingMetadata("/terms","Պայմանագիր","siteon.am-ի սպասարկման հրապարակված պայմանագիրը և դրա տարբերակը։");

export default function Terms({searchParams}) {
  return <LegalDocument searchParams={searchParams} rpc="onboarding_contract" title="Պայմանագիր"
    placeholder="Պայմանագիրը դեռ հրապարակված չէ։"/>;
}
