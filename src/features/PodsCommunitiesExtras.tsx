import { useState } from 'react';
import { Calendar, Check, Repeat, Sparkles, Trophy, Users } from 'lucide-react';
import { Avatar, Badge, Button, Card, ProgressBar } from '@/components';
import { students, type Student } from '@/data/mock';

const POD_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const POD_TIMES = ['10 AM', '2 PM', '6 PM', '8 PM'] as const;
const OVERLAP_COUNTS: Record<string, number> = {
  'Tue|6 PM': 4, 'Tue|8 PM': 5, 'Thu|8 PM': 5, 'Sat|10 AM': 4, 'Sun|10 AM': 5, 'Wed|6 PM': 3,
};

export function GroupAvailabilityFinder() {
  const [selected, setSelected] = useState('Thu|8 PM');
  const count = OVERLAP_COUNTS[selected] || 2;
  return (
    <Card className="feature-subcard">
      <div className="card-heading">
        <div>
          <span className="card-eyebrow">Group scheduling</span>
          <h3>Group availability finder</h3>
        </div>
        <Badge tone="cream">{count}/5 free</Badge>
      </div>
      <div className="group-avail-grid">
        <div className="ga-corner" />
        {POD_DAYS.map((day) => <span key={day} className="ga-head">{day}</span>)}
        {POD_TIMES.map((time) => (
          <div className="ga-row" key={time}>
            <span className="ga-time">{time}</span>
            {POD_DAYS.map((day) => {
              const key = `${day}|${time}`;
              const c = OVERLAP_COUNTS[key] || 1;
              return (
                <button
                  key={key}
                  type="button"
                  className={`ga-cell level-${c >= 5 ? 'high' : c >= 3 ? 'mid' : 'low'} ${selected === key ? 'selected' : ''}`}
                  onClick={() => setSelected(key)}
                  title={`${day} ${time}: ${c}/5 members free`}
                >
                  {c}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <small className="muted-copy">Best overlap: <strong>{selected.replace('|', ' · ')}</strong> ({count}/5 pod members available).</small>
    </Card>
  );
}

export function PodTutorAndRotation({ onRequestTutor }: { onRequestTutor: (student: Student) => void }) {
  const [rotation, setRotation] = useState([
    { week: 'Week 1', lead: 'Maya Shah', initials: 'MS', topic: 'Auto layout & grids', status: 'Done' },
    { week: 'Week 2', lead: 'Aarav Mehta', initials: 'AM', topic: 'Component variants', status: 'Active' },
    { week: 'Week 3', lead: 'Ishaan Rao', initials: 'IR', topic: 'Case study storytelling', status: 'Next' },
    { week: 'Week 4', lead: 'Zoya Khan', initials: 'ZK', topic: 'Live portfolio critique', status: 'Upcoming' },
  ]);

  const advance = () => {
    setRotation((prev) => {
      const idx = prev.findIndex((item) => item.status === 'Active');
      if (idx === -1 || idx === prev.length - 1) return prev;
      return prev.map((item, i) => ({
        ...item,
        status: i <= idx ? 'Done' : i === idx + 1 ? 'Active' : i === idx + 2 ? 'Next' : 'Upcoming',
      }));
    });
  };

  return (
    <div className="pod-extras-stack">
      <Card className="feature-subcard">
        <div className="card-heading">
          <div>
            <span className="card-eyebrow">Peer-teaching rotation</span>
            <h3>Who leads next</h3>
          </div>
          <Button size="sm" variant="outline" onClick={advance}><Repeat size={13} /> Advance week</Button>
        </div>
        <div className="rotation-list">
          {rotation.map((row) => (
            <div className="rotation-row" key={row.week}>
              <span className="mono-id">{row.week}</span>
              <Avatar initials={row.initials} tone={row.status === 'Active' ? 'cola' : 'pink'} size="sm" />
              <div className="rotation-info">
                <strong>{row.lead}</strong>
                <span>{row.topic}</span>
              </div>
              <Badge tone={row.status === 'Done' ? 'cream' : row.status === 'Active' ? 'cola' : 'pink'}>
                {row.status}
              </Badge>
            </div>
          ))}
        </div>
      </Card>

      <Card className="feature-subcard">
        <div className="card-heading">
          <div>
            <span className="card-eyebrow">Group mentoring</span>
            <h3>Find a tutor for this pod</h3>
          </div>
          <Users size={18} />
        </div>
        <p className="muted-copy">Split points across all 5 pod members for a 60-min group review session.</p>
        <div className="pod-tutor-list">
          {students.slice(0, 2).map((tutor) => (
            <div className="rotation-row" key={tutor.id}>
              <Avatar initials={tutor.initials} tone={tutor.accent} size="sm" />
              <div className="rotation-info">
                <strong>{tutor.name}</strong>
                <span>{tutor.skills[0]} · {Math.round(tutor.points / 5)} pts/member</span>
              </div>
              <Button size="sm" variant="soft" onClick={() => onRequestTutor(tutor)}>Book for pod</Button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export function SeasonalEventsAndChallenges() {
  const [rsvped, setRsvped] = useState<string[]>(['ev-1']);
  const [joinedChallenges, setJoinedChallenges] = useState<string[]>(['ch-1']);

  const events = [
    { id: 'ev-1', season: 'Finals Week Sprint', title: '48-Hour DSA & Systems Marathon', date: 'Fri–Sun · 6 PM', attendees: 148 },
    { id: 'ev-2', season: 'Autumn Showcase', title: 'Campus Portfolio Critique Night', date: 'Thu, 24 Sep · 7 PM', attendees: 92 },
  ];

  const challenges = [
    { id: 'ch-1', title: '7-Day Algo Streak', progress: 71, goal: 'Solve 1 peer-reviewed problem/day', reward: '+60 pts' },
    { id: 'ch-2', title: 'Design Systems Jam', progress: 45, goal: 'Ship 3 Figma component critiques', reward: '+50 pts' },
  ];

  const toggle = (list: string[], setList: (v: string[]) => void, id: string) =>
    setList(list.includes(id) ? list.filter((i) => i !== id) : [...list, id]);

  return (
    <div className="economy-grid-2 community-extras-grid">
      <Card className="feature-subcard">
        <div className="card-heading">
          <div>
            <span className="card-eyebrow">Seasonal events</span>
            <h3>Campus learning festivals</h3>
          </div>
          <Calendar size={18} />
        </div>
        <div className="rotation-list">
          {events.map((ev) => {
            const going = rsvped.includes(ev.id);
            return (
              <div className="event-card-row" key={ev.id}>
                <div>
                  <Badge tone="cream">{ev.season}</Badge>
                  <strong>{ev.title}</strong>
                  <span>{ev.date} · {ev.attendees + (going ? 1 : 0)} going</span>
                </div>
                <Button size="sm" variant={going ? 'soft' : 'outline'} onClick={() => toggle(rsvped, setRsvped, ev.id)}>
                  {going ? <><Check size={13} /> Going</> : 'RSVP'}
                </Button>
              </div>
            );
          })}
        </div>
      </Card>

      <Card className="feature-subcard">
        <div className="card-heading">
          <div>
            <span className="card-eyebrow">Group challenges</span>
            <h3>Skill challenges</h3>
          </div>
          <Trophy size={18} />
        </div>
        <div className="rotation-list">
          {challenges.map((ch) => {
            const joined = joinedChallenges.includes(ch.id);
            return (
              <div className="challenge-item" key={ch.id}>
                <div className="challenge-top">
                  <strong>{ch.title}</strong>
                  <Badge tone="pink"><Sparkles size={11} /> {ch.reward}</Badge>
                </div>
                <span className="muted-copy">{ch.goal}</span>
                <ProgressBar value={ch.progress} tone="cola" />
                <div className="challenge-foot">
                  <small>{ch.progress}% community goal</small>
                  <Button size="sm" variant={joined ? 'soft' : 'outline'} onClick={() => toggle(joinedChallenges, setJoinedChallenges, ch.id)}>
                    {joined ? 'Joined ✓' : 'Join challenge'}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
