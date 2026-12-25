import { useEffect, useState } from 'react';
import { useWorldProfile } from './UserWorldProfile';
export function LocalClock({ name }: { name: string }) {
  const { profile } = useWorldProfile();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  const zone = profile.time_zone;
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', hourCycle: 'h23' }).format(now));
  const greeting = hour < 5 ? 'Welcome back' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const date = new Intl.DateTimeFormat(undefined, { timeZone: zone, weekday: 'long', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(now);
  return <><h1>{greeting}, {name}.</h1><p className="world-clock">{date} · {zone}</p></>;
}
