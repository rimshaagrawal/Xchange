import { useEffect, useState } from 'react';
import { Badge, Card } from '@/components';
import { getApprovedCollegeDomains, validateCollegeEmail } from '@/lib/collegeEmail';
import { useAuth } from '@/auth/AuthProvider';

export function DomainAllowlistCard({ email }: { email: string }) {
  const { verified } = useAuth();
  const [domains, setDomains] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    void getApprovedCollegeDomains().then(values => { if (active) setDomains(values); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);
  const valid = domains !== null && !validateCollegeEmail(email, domains);
  return <Card className="feature-subcard">
    <div className="card-heading"><div><span className="card-eyebrow">Verification status</span>
      <h3>College domain allowlist</h3></div>
      <Badge tone={verified && valid ? 'cream' : 'pink'} dot>{verified && valid ? 'Verified' : 'Pending check'}</Badge>
    </div>
    <p className="muted-copy">Signed in as <strong>{email}</strong>.</p>
    {failed ? <p role="alert">Approved domains could not be loaded.</p> :
      <div className="allowlist-chips">{domains?.map(domain => <span key={domain} className="allowlist-chip">@{domain}</span>)}</div>}
  </Card>;
}
