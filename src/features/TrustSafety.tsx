import { useState } from 'react';
import { AppSelect } from '@/ui/AppSelect';
import {
  AlertTriangle,
  Check,
  Clock3,
  FileText,
  Flag,
  ShieldCheck,
  Star,
  Upload,
} from 'lucide-react';
import { Badge, Button, Card, Modal, ProgressBar } from '@/components';

const DISPUTE_STORAGE_KEY = 'xchange-student-disputes';

type StudentDispute = {
  id: string;
  category: string;
  details: string;
  evidence: string;
  createdAt: string;
  status: 'Submitted';
};

export function StudentTrustSafetyCard() {
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [ratingOpen, setRatingOpen] = useState(false);
  const [disputes, setDisputes] = useState<StudentDispute[]>(() => {
    try {
      const raw = localStorage.getItem(DISPUTE_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const strikes = [
    { id: 'st-1', date: '02 Sep 2026', reason: 'Late cancellation', note: 'Cancelled 45 mins before session.', expires: '02 Dec 2026', status: 'Active' },
  ];

  const handleDisputeSubmit = (item: StudentDispute) => {
    const next = [item, ...disputes];
    setDisputes(next);
    try {
      localStorage.setItem(DISPUTE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  return (
    <Card className="feature-subcard trust-safety-card">
      <div className="card-heading">
        <div>
          <span className="card-eyebrow">Trust & safety</span>
          <h3>Three-strike reliability</h3>
        </div>
        <Badge tone="cream" dot>1 / 3 strikes</Badge>
      </div>

      <div className="strike-meter">
        <div className="strike-dots">
          <span className="strike-dot used" />
          <span className="strike-dot" />
          <span className="strike-dot" />
        </div>
        <div>
          <strong>Good standing · Recovery in progress</strong>
          <span>Complete 5 on-time sessions to clear 1 active strike automatically.</span>
        </div>
      </div>

      <div className="recovery-block">
        <div className="limit-head">
          <span>Good-behaviour recovery</span>
          <strong>3 / 5 on-time sessions</strong>
        </div>
        <ProgressBar value={60} tone="cola" />
      </div>

      <div className="strike-history-student">
        <span className="card-eyebrow">Your strike history</span>
        {strikes.map((s) => (
          <div className="strike-row-mini" key={s.id}>
            <div>
              <strong>{s.reason}</strong>
              <span>{s.note} · Expires {s.expires}</span>
            </div>
            <Badge tone="pink">{s.status}</Badge>
          </div>
        ))}
      </div>

      <div className="penalty-info-box">
        <Clock3 size={14} />
        <div>
          <strong>Late cancellation policy</strong>
          <span>Cancelling under 2 hours before start deducts 10 pts and adds 1 warning strike (expires in 90 days).</span>
        </div>
      </div>

      <div className="trust-actions-row">
        <Button size="sm" variant="outline" onClick={() => setDisputeOpen(true)}>
          <Flag size={13} /> Dispute / Report
        </Button>
        <Button size="sm" variant="soft" onClick={() => setRatingOpen(true)}>
          <Star size={13} /> Delayed rating
        </Button>
      </div>

      {disputes.length > 0 && (
        <div className="submitted-disputes">
          <span className="card-eyebrow">Your submitted disputes ({disputes.length})</span>
          {disputes.map((d) => (
            <div className="strike-row-mini" key={d.id}>
              <div>
                <strong>{d.category}</strong>
                <span>{d.details}{d.evidence ? ` · Evidence: ${d.evidence}` : ''}</span>
              </div>
              <Badge tone="cream">{d.status}</Badge>
            </div>
          ))}
        </div>
      )}

      {disputeOpen && (
        <NoShowDisputeModal
          onClose={() => setDisputeOpen(false)}
          onSubmit={handleDisputeSubmit}
        />
      )}

      {ratingOpen && (
        <DelayedRatingModal onClose={() => setRatingOpen(false)} />
      )}
    </Card>
  );
}

export function NoShowDisputeModal({
  onClose,
  onSubmit,
  defaultCategory = 'No-show dispute',
}: {
  onClose: () => void;
  onSubmit?: (dispute: StudentDispute) => void;
  defaultCategory?: string;
}) {
  const [category, setCategory] = useState(defaultCategory);
  const [details, setDetails] = useState('');
  const [evidence, setEvidence] = useState('');
  const [sent, setSent] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!details.trim()) return;
    onSubmit?.({
      id: `DSP-${Math.floor(200 + Math.random() * 800)}`,
      category,
      details: details.trim(),
      evidence,
      createdAt: 'Just now',
      status: 'Submitted',
    });
    setSent(true);
  };

  return (
    <Modal title="Report or dispute a session" onClose={onClose}>
      {sent ? (
        <div className="success-modal">
          <div className="success-icon"><Check size={24} /></div>
          <h3>Submitted for review</h3>
          <p>Campus trust & safety will review your statement and evidence within 24 hours.</p>
          <Button onClick={onClose}>Done</Button>
        </div>
      ) : (
        <form onSubmit={submit}>
          <label className="field-label">Report category</label>
          <AppSelect className="field" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option>No-show dispute</option>
            <option>Late cancellation appeal</option>
            <option>Conduct & harassment</option>
            <option>Points / billing issue</option>
            <option>Suspicious or spam profile</option>
          </AppSelect>
          <label className="field-label">Explain what happened</label>
          <textarea
            className="field textarea"
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Share timestamps, session ID, and context..."
            required
          />
          <label className="field-label">Attach evidence (screenshot / PDF)</label>
          <label className="upload-video-btn">
            <Upload size={14} />
            <span>{evidence || 'Upload screenshot or chat log'}</span>
            <input
              type="file"
              accept="image/*,.pdf"
              onChange={(e) => setEvidence(e.target.files?.[0]?.name || '')}
              hidden
            />
          </label>
          <div className="modal-actions">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit"><FileText size={14} /> Submit report</Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

function DelayedRatingModal({ onClose }: { onClose: () => void }) {
  const [stars, setStars] = useState(5);
  const [note, setNote] = useState('');
  const [done, setDone] = useState(false);

  return (
    <Modal title="Two-sided delayed rating" onClose={onClose}>
      {done ? (
        <div className="success-modal">
          <div className="success-icon"><ShieldCheck size={24} /></div>
          <h3>Feedback sealed</h3>
          <p>Both ratings reveal automatically once your partner submits theirs (or after 48 hours).</p>
          <Button onClick={onClose}>Done</Button>
        </div>
      ) : (
        <div>
          <p className="muted-copy">
            Ratings stay hidden until both students submit to prevent retaliatory reviews.
          </p>
          <div className="star-picker">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                className={value <= stars ? 'star-btn active' : 'star-btn'}
                onClick={() => setStars(value)}
                aria-label={`Rate ${value} stars`}
              >
                <Star size={22} fill={value <= stars ? 'currentColor' : 'none'} />
              </button>
            ))}
          </div>
          <label className="field-label">Private reflection (optional)</label>
          <textarea
            className="field textarea"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Was your partner punctual, prepared, and respectful?"
          />
          <div className="modal-actions">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button onClick={() => setDone(true)}>Submit sealed rating</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
