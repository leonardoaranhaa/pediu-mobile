import { LegalPageView, LegalSeeAlso } from "@/components/legal-page";
import { LEGAL_DOCUMENTS, legalVersionLine } from "@/shared/legal";

export default function TermsScreen() {
  const document = LEGAL_DOCUMENTS.terms;
  return (
    <LegalPageView page={document} versionLine={legalVersionLine(document)}>
      <LegalSeeAlso current="terms" />
    </LegalPageView>
  );
}
