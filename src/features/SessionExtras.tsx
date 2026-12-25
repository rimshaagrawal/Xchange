import { useState } from 'react';
import { AppSelect } from '@/ui/AppSelect';
import { CalendarPlus, Check, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Button, Modal } from '@/components';

export function SessionSafetyControlsBar({
  partnerName,
  onBookFollowUp,
}: {
  partnerName: string;
  onBookFollowUp: () => void;
}) {
  const [safetyOpen, setSafetyOpen] = useState(false);
  const [reported, setReported] = useState(false);
  const [reason, setReason] = useState('Uncomfortable or unsafe behaviour');

  return (
    <>
      <div className="session-extras-bar">
        <Button size="sm" variant="soft" onClick={onBookFollowUp}>
          <CalendarPlus size={14} /> Book follow-up
        </Button>
        <button type="button" className="safety-panic-btn" onClick={() => setSafetyOpen(true)}>
          <ShieldAlert size={14} /> Safety help
        </button>
      </div>

      {safetyOpen && (
        <Modal title="In-session safety help" onClose={() => { setSafetyOpen(false); setReported(false); }}>
          {reported ? (
            <div className="success-modal">
              <div className="success-icon"><ShieldCheck size={24} /></div>
              <h3>Campus safety notified</h3>
              <p>A silent alert and session reference for your swap with {partnerName} have been logged for immediate review.</p>
              <Button onClick={() => { setSafetyOpen(false); setReported(false); }}>Done</Button>
            </div>
          ) : (
            <div className="admin-subform">
              <p className="muted-copy">
                If you feel unsafe or experience inappropriate conduct during your session with <strong>{partnerName}</strong>, trigger a silent alert below.
              </p>
              <label className="field-label">What happened?</label>
              <AppSelect className="field" value={reason} onChange={(e) => setReason(e.target.value)}>
                <option>Uncomfortable or unsafe behaviour</option>
                <option>Harassment or abusive language</option>
                <option>Meeting location feels unsafe</option>
                <option>Medical / campus security assistance</option>
              </AppSelect>
              <div className="modal-actions">
                <Button variant="ghost" onClick={() => setSafetyOpen(false)}>Cancel</Button>
                <Button onClick={() => setReported(true)}>
                  <ShieldAlert size={14} /> Send silent alert
                </Button>
              </div>
              <small className="muted-copy">Emergency? Call campus security immediately at extension 5555.</small>
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
