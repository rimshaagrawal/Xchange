import { PageTitle, Button } from '@/components';

export function PrivacyPage() {
  return (
    <div className="privacy-page">
      <PageTitle
        eyebrow="Privacy & Data"
        title="Privacy Policy"
        description="We are committed to protecting your privacy."
      />
      <div className="privacy-wrapper">
        <h2>Privacy Policy</h2>
        <p>
          Xchange values your privacy and is committed to protecting your personal
          data. This policy explains what information we collect, how we use it,
          and your rights regarding your data.
        </p>
        <ul>
          <li>
            <strong>Information we collect:</strong> Basic profile information,
            session details, and preference settings stored locally or via our
            secure backend.
          </li>
          <li>
            <strong>How we use your information:</strong> To provide, improve, and
            maintain our service, including matching, scheduling, and communication
            features.
          </li>
          <li>
            <strong>Data sharing:</strong> We do not sell your personal information
            to third parties. We may share data with trusted service providers who
            help us operate our service, under strict confidentiality agreements.
          </li>
          <li>
            <strong>Your rights:</strong> You have the right to access, correct,
            delete, or restrict processing of your personal data. Contact us at
            privacy@xchange.edu to exercise these rights.
          </li>
          <li>
            <strong>Cookies & tracking:</strong> We use cookies and similar tracking
            technologies to enhance your experience. You can manage cookie settings
            in your browser.
          </li>
        </ul>
        <p className="mt-8">
          Last updated: [Date]. For questions, contact
          <a href="mailto:privacy@xchange.edu">privacy@xchange.edu</a>.
        </p>
      </div>
    </div>
  );
}