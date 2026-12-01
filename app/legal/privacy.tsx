import { LegalPageView, LegalSeeAlso } from "@/components/legal-page";
import { LEGAL_DOCUMENTS, legalVersionLine } from "@/shared/legal";

export default function PrivacyPolicyScreen() {
  const document = LEGAL_DOCUMENTS.privacy;
  return (
    <LegalPageView page={document} versionLine={legalVersionLine(document)}>
      <LegalSeeAlso current="privacy" />
    </LegalPageView>
  );
}
