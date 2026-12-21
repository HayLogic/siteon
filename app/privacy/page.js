import LegalDocument from "../legal-document";
import { marketingMetadata } from "../marketing-seo";

export const metadata=marketingMetadata("/privacy","Գաղտնիության քաղաքականություն","Ինչպես է HAYLOGIC LINE-ը մշակում siteon.am-ի այցելուների տվյալները։");

export default function Privacy({searchParams}) {
  return <LegalDocument searchParams={searchParams} rpc="marketing_privacy" title="Գաղտնիության քաղաքականություն"
    placeholder="Տեքստը վերանայվում է"/>;
}
