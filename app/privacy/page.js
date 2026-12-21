import LegalDocument from "../legal-document";

export default function Privacy({searchParams}) {
  return <LegalDocument searchParams={searchParams} rpc="marketing_privacy" title="Գաղտնիության քաղաքականություն"
    placeholder="Տեքստը վերանայվում է"/>;
}
