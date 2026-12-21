import LegalDocument from "../legal-document";

export default function Terms({searchParams}) {
  return <LegalDocument searchParams={searchParams} rpc="onboarding_contract" title="Պայմանագիր"
    placeholder="Պայմանագիրը դեռ հրապարակված չէ։"/>;
}
