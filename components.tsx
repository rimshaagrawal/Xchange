import type { ReactNode } from 'react';
import { ArrowRight, Check, ChevronDown, CircleAlert, Clock3, Sparkles, Star, X } from 'lucide-react';
import type { Student } from '@/data/mock';

type Tone = 'cola' | 'pink' | 'cream' | 'dark' | 'white';

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className={`brand-mark ${light ? 'brand-mark-light' : ''}`}>
      <span className="brand-mark-dot" />
      skillswap<span>campus</span>
    </span>
  );
}

export function Avatar({ initials, tone = 'cola', size = 'md' }: { initials: string; tone?: Tone; size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  return <span className={`avatar avatar-${tone} avatar-${size}`}>{initials}</span>;
}

export function Button({ children, onClick, variant = 'primary', size = 'md', icon, type = 'button', disabled = false }: { children: ReactNode; onClick?: () => void; variant?: 'primary' | 'soft' | 'outline' | 'ghost' | 'dark'; size?: 'sm' | 'md' | 'lg'; icon?: ReactNode; type?: 'button' | 'submit'; disabled?: boolean }) {
  return <button className={`button button-${variant} button-${size}`} onClick={onClick} type={type} disabled={disabled}>{children}{icon}</button>;
}

export function Badge({ children, tone = 'cola', dot = false }: { children: ReactNode; tone?: Tone; dot?: boolean }) {
  return <span className={`badge badge-${tone}`}>{dot && <span className="badge-dot" />}{children}</span>;
}

export function Card({ children, className = '', onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return <div className={`card ${className}`} onClick={onClick}>{children}</div>;
}

export function PageTitle({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return <div className="page-title-row"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>;
}

export function SectionHeading({ title, link, onLink }: { title: string; link?: string; onLink?: () => void }) {
  return <div className="section-heading"><h2>{title}</h2>{link && <button onClick={onLink}>{link}<ArrowRight size={15} /></button>}</div>;
}

export function Stars({ rating }: { rating: number }) {
  return <span className="stars"><Star size={14} fill="currentColor" /> {rating.toFixed(1)}</span>;
}

export function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return <div className="modal-backdrop" onMouseDown={onClose}><div className="modal" onMouseDown={(event) => event.stopPropagation()}><div className="modal-head"><h3>{title}</h3><button className="icon-button" onClick={onClose}><X size={18} /></button></div>{children}</div></div>;
}

export function StudentCard({ student, onRequest, onView }: { student: Student; onRequest: () => void; onView: () => void }) {
  return <Card className="student-card"><div className="student-top"><Avatar initials={student.initials} tone={student.accent} size="lg" /><div className="student-identity"><div className="student-name">{student.name}{student.verified && <span className="verified"><Check size={11} /></span>}</div><div>{student.branch} · {student.year}</div><Stars rating={student.rating} /></div><button className="icon-button"><ChevronDown size={18} /></button></div><div className="skill-row">{student.skills.map((skill) => <Badge key={skill} tone={student.accent}>{skill}</Badge>)}</div><p className="student-role">{student.role}</p><div className="student-meta"><span><Clock3 size={14} /> {student.availability}</span><strong>{student.points} pts<span>/hr</span></strong></div><div className="card-actions"><Button variant="outline" size="sm" onClick={onView}>View profile</Button><Button size="sm" onClick={onRequest}>Request session</Button></div></Card>;
}

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: string; description: string; action?: ReactNode }) {
  return <div className="empty-state">{icon || <CircleAlert size={24} />}<h3>{title}</h3><p>{description}</p>{action}</div>;
}

export function ProgressBar({ value, tone = 'cola' }: { value: number; tone?: Tone }) {
  return <div className={`progress-track progress-${tone}`}><span style={{ width: `${value}%` }} /></div>;
}

export function Kicker({ children }: { children: ReactNode }) {
  return <span className="kicker"><Sparkles size={13} />{children}</span>;
}
