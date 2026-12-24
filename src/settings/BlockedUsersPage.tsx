import { PageTitle, Button } from '@/components';

export function BlockedUsersPage() {
  return (
    <div className="blocked-users-page">
      <PageTitle
        eyebrow="Blocked Users"
        title="Blocked Users"
        description="Manage your blocked user list."
      />
      <div className="blocked-users-list">
        <h2>Blocked Users</h2>
        <div className="blocked-user" aria-label="Blocked user entry">
          <div className="blocked-avatar">
            <span>JD</span>
          </div>
          <div className="blocked-user-info">
            <div className="blocked-user-name">Jordan Davis</div>
            <div className="blocked-user-reason">Repeated policy violations</div>
          </div>
          <div className="blocked-user-actions">
            <Button variant="outline" size="sm">Unblock</Button>
            <Button size="sm" disabled>Report</Button>
          </div>
        </div>
        <div className="blocked-user" aria-label="Blocked user entry">
          <div className="blocked-avatar">
            <span>MA</span>
          </div>
          <div className="blocked-user-info">
            <div className="blocked-user-name">Maya Ahmed</div>
            <div className="blocked-user-reason">Inappropriate conduct</div>
          </div>
          <div className="blocked-user-actions">
            <Button variant="outline" size="sm">Unblock</Button>
            <Button size="sm" disabled>Report</Button>
          </div>
        </div>
        <div className="blocked-user" aria-label="Blocked user entry">
          <div className="blocked-avatar">
            <span>CS</span>
          </div>
          <div className="blocked-user-info">
            <div className="blocked-user-name">Chris Smith</div>
            <div className="blocked-user-reason">Spamming messages</div>
          </div>
          <div className="blocked-user-actions">
            <Button variant="outline" size="sm">Unblock</Button>
            <Button size="sm" disabled>Report</Button>
          </div>
        </div>
      </div>
    </div>
  );
}