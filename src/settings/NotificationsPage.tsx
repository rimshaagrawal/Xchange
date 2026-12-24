import { PageTitle, Button } from '@/components';

export function NotificationsPage() {
  return (
    <div className="notifications-page">
      <PageTitle
        eyebrow="Notification Settings"
        title="Notification Preferences"
        description="Customize how you receive notifications from Xchange."
      />
      <div className="notification-settings">
        <h2>Notification Preferences</h2>
        <div className="notification-category">
          <h3>Session Updates</h3>
          <label className="switch">
            <input type="checkbox" checked defaultChecked />
            <span className="slider round"></span>
          </label>
        </div>
        <div className="notification-category">
          <h3>Message Alerts</h3>
          <label className="switch">
            <input type="checkbox" checked defaultChecked />
            <span className="slider round"></span>
          </label>
        </div>
        <div className="notification-category">
          <h3>New Match Notifications</h3>
          <label className="switch">
            <input type="checkbox" checked defaultChecked />
            <span className="slider round"></span>
          </label>
        </div>
        <div className="notification-category">
          <h3>Weekly Digest</h3>
          <label className="switch">
            <input type="checkbox" checked defaultChecked />
            <span className="slider round"></span>
          </label>
        </div>
        <div className="notification-category">
          <h3>Marketing & Promotions</h3>
          <label className="switch">
            <input type="checkbox" defaultChecked />
            <span className="slider round"></span>
          </label>
        </div>
        <Button
          variant="outline"
          size="lg"
          onClick={() => console.log('Save changes')}
        >
          Save Changes
        </Button>
      </div>
    </div>
  );
}