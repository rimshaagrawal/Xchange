import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useAuth } from '@/auth/AuthProvider';
import { supabase } from '@/lib/supabase';
import { browserTimeZone, validTimeZone } from './timezone';

type Profile = { time_zone: string; city: string; region: string; country: string; share_city: boolean; share_region: boolean; share_country: boolean; session_minutes: number[] };
const initial = (): Profile => ({ time_zone: browserTimeZone(), city: '', region: '', country: '', share_city: false, share_region: false, share_country: false, session_minutes: [15, 30, 60] });
const DEMO_KEY = 'xchange-world-profile-demo';
const Context = createContext<{ profile: Profile; save: (p: Profile) => Promise<string | null>; ready: boolean;
  slots: string[] | null; saveWeeklySlots: (slots: string[]) => Promise<string | null> } | null>(null);
export function UserWorldProfileProvider({ children }: { children: ReactNode }) {
  const { session, verified, demo } = useAuth();
  const [profile, setProfile] = useState(initial);
  const [ready, setReady] = useState(false);
  const [slots, setSlots] = useState<string[] | null>(null);
  const uid = verified ? session?.user.id : undefined;
  useEffect(() => {
    let active = true;
    setReady(false); setProfile(initial()); setSlots(null);
    if (!uid) {
      if (demo) {
        try { const saved = JSON.parse(localStorage.getItem(DEMO_KEY) || 'null') as Partial<Profile> | null;
          if (saved && typeof saved.time_zone === 'string' && validTimeZone(saved.time_zone)) setProfile({ ...initial(), ...saved });
        } catch { /* Use browser time zone. */ }
      }
      setReady(true); return;
    }
    async function load() {
      // Do not overwrite a previously selected zone on sign-in.
      await supabase.from('user_world_preferences').upsert({ user_id: uid, time_zone: browserTimeZone() },
        { onConflict: 'user_id', ignoreDuplicates: true });
      const { data } = await supabase.from('user_world_preferences').select('time_zone,city,region,country,share_city,share_region,share_country,session_minutes,availability_initialized')
        .eq('user_id', uid).maybeSingle();
      if (active && data && validTimeZone(data.time_zone)) {
        const { availability_initialized, ...fields } = data;
        setProfile({ ...initial(), ...fields, city: data.city || '', region: data.region || '', country: data.country || '' });
        const { data: saved } = await supabase.from('availability_slots').select('slot_key').eq('user_id', uid).eq('source', 'manual');
        if (active && saved && (availability_initialized || saved.length)) setSlots(saved.map(s => s.slot_key));
      }
      if (active) setReady(true);
    }
    void load().catch(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, [uid, demo]);
  async function save(next: Profile): Promise<string | null> {
    if (!validTimeZone(next.time_zone)) return 'Enter a valid IANA time zone.';
    if (!next.session_minutes.length || next.session_minutes.some(n => ![15, 30, 60].includes(n))) return 'Select at least one session duration.';
    const clean = { ...next, city: next.city.trim().slice(0, 100), region: next.region.trim().slice(0, 100), country: next.country.trim().slice(0, 100) };
    if ((clean.share_city && !clean.city) || (clean.share_region && !clean.region) || (clean.share_country && !clean.country))
      return 'Enter each location field you choose to share.';
    if (uid) {
      const { error } = await supabase.from('user_world_preferences').upsert({ user_id: uid, ...clean }, { onConflict: 'user_id' });
      if (error) return 'Could not save preferences. Check the Overworld database migration.';
    } else if (demo) {
      try { localStorage.setItem(DEMO_KEY, JSON.stringify(clean)); } catch { return 'Local storage is unavailable.'; }
    } else return 'Sign in to save profile preferences.';
    setProfile(clean); return null;
  }
  async function saveWeeklySlots(next: string[]): Promise<string | null> {
    if (uid) {
      const { error } = await supabase.rpc('xchange_save_weekly_availability', { slot_keys: next, zone: profile.time_zone });
      if (error) return 'Could not sync availability. Check the Overworld database migration.';
      setSlots(next);
    }
    return null;
  }
  return <Context.Provider value={{ profile, save, ready, slots, saveWeeklySlots }}>{children}</Context.Provider>;
}
export function useWorldProfile() {
  const value = useContext(Context);
  if (!value) throw new Error('UserWorldProfileProvider is required');
  return value;
}
export function WorldProfileEditor() {
  const { profile, save, ready } = useWorldProfile();
  const { session, verified } = useAuth();
  const [draft, setDraft] = useState(profile);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => setDraft(profile), [profile]);
  return <form className="card world-profile-form" onSubmit={async e => {
    e.preventDefault(); setBusy(true);
    const error = await save(draft); setMessage(error || 'World preferences saved.'); setBusy(false);
  }}>
    <h2>World profile</h2><p>Choose your time zone and optionally share an approximate location with verified students.</p>
    <label className="world-field">IANA time zone<input value={draft.time_zone} required onChange={e => setDraft({ ...draft, time_zone: e.target.value })} /></label>
    <fieldset className="world-duration-options"><legend>Session durations</legend>{[15, 30, 60].map(minutes =>
      <label key={minutes}><input type="checkbox" checked={draft.session_minutes.includes(minutes)} onChange={e => setDraft({
        ...draft, session_minutes: e.target.checked ? [...draft.session_minutes, minutes] : draft.session_minutes.filter(n => n !== minutes),
      })} /> {minutes} min</label>)}</fieldset>
    {(['city', 'region', 'country'] as const).map(field => <div key={field} className="world-profile-field">
      <label className="world-field">{field[0].toUpperCase() + field.slice(1)}<input maxLength={100} value={draft[field]} onChange={e => setDraft({ ...draft, [field]: e.target.value })} /></label>
      <label><input type="checkbox" checked={draft[('share_' + field) as 'share_city' | 'share_region' | 'share_country']}
        onChange={e => setDraft({ ...draft, ['share_' + field]: e.target.checked })} /> Share {field}</label>
    </div>)}
    <button className="button button-primary" disabled={!ready || busy}>{busy ? 'Saving…' : 'Save world profile'}</button>
    <button type="button" className="world-link" onClick={() => setDraft({ ...draft, city: '', region: '', country: '', share_city: false, share_region: false, share_country: false })}>Clear location fields</button>
    {verified && session && <a className="world-link" href={'/profile/' + session.user.id}>Preview shared profile</a>}
    {message && <p role="status">{message}</p>}
  </form>;
}

export function PublicWorldProfile({ id, onBack }: { id: string; onBack: () => void }) {
  const { verified } = useAuth();
  const [data, setData] = useState<{ display_name: string; city: string | null; region: string | null; country: string | null } | null>(null);
  const [status, setStatus] = useState('Loading profile…');
  useEffect(() => {
    let active = true;
    if (!verified) { setStatus('A verified account is required to view this profile.'); return; }
    void supabase.rpc('xchange_shared_location', { target_user: id }).then(({ data: rows, error }) => {
      if (!active) return;
      if (error || !rows?.[0]) { setStatus('Profile unavailable.'); return; }
      setData(rows[0]); setStatus('');
    });
    return () => { active = false; };
  }, [id, verified]);
  return <section className="card world-profile-form">
    <button type="button" className="world-link" onClick={onBack}>Back to profile</button>
    <h2>{data?.display_name || 'Student profile'}</h2>
    {data && <p>{[data.city, data.region, data.country].filter(Boolean).join(', ') || 'Location is not shared.'}</p>}
    {status && <p role="status">{status}</p>}
  </section>;
}
