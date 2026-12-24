import { PageTitle, Button } from '@/components';

export function SafetyPage() {
  return (
    <div className="safety-page">
      <PageTitle
        eyebrow="Stay Safe"
        title="Safety Guidelines"
        description="Keep yourself and others safe on Xchange."
      />
      <div className="safety-features">
        <div className="safety-feature">
          <h3>Session Safety</h3>
          <p>
            All sessions should take place in public virtual environments or approved
            physical locations. Never share personal contact information with other
            users outside the platform.
          </p>
        </div>
        <div className="safety-feature">
          <h3>Report Concerns</h3>
          <p>
            If you experience inappropriate behavior, use the report function within
            the app to flag the incident for review by our moderation team.
          </p>
        </div>
        <div className="safety-feature">
          <h3>Emergency Protocols</h3>
          <p>
            In case of emergency, contact local authorities immediately. Xchange
            support is available during business hours via the help center.
          </p>
        </div>
      </div>
      <div className="safety-banner">
        <div className="safety-icon" />
        <div>
          <h2>We take safety seriously</h2>
          <p>
            Your safety is our top priority. If you ever feel uncomfortable or
            unsure about a session, trust your instincts and end the interaction.
          </p>
        </div>
      </div>
    </div>
  );
}