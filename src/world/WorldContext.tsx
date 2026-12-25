import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { ENVIRONMENTS, readWeather, type Environment, type WeatherReading, type WorldLocation } from './weather';

type Preferences = { weatherEnabled: boolean; mode: 'auto' | 'custom'; environment: Environment; theme: 'light' | 'dark' | 'system'; location?: WorldLocation; locationDismissed?: boolean };
const KEY = 'xchange-world-settings-v1';
const defaults: Preferences = { weatherEnabled: true, mode: 'auto', environment: 'sunny', theme: 'system' };
function loadPreferences(): Preferences {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || '{}') as Partial<Preferences>;
    const l = p.location;
    const location = l && typeof l.city === 'string' && Number.isFinite(l.latitude) && Math.abs(l.latitude) <= 90 &&
      Number.isFinite(l.longitude) && Math.abs(l.longitude) <= 180 ? l : undefined;
    return { weatherEnabled: typeof p.weatherEnabled === 'boolean' ? p.weatherEnabled : true,
      mode: p.mode === 'custom' ? 'custom' : 'auto', environment: ENVIRONMENTS.includes(p.environment as Environment) ? p.environment! : 'sunny',
      theme: p.theme === 'light' || p.theme === 'dark' ? p.theme : 'system', location, locationDismissed: p.locationDismissed === true };
  } catch { return defaults; }
}
type WorldState = {
  preferences: Preferences; update: (patch: Partial<Preferences>) => void;
  weather: WeatherReading | null; loading: boolean; error: string; refresh: () => void;
  provider: { enabled: boolean; search: boolean; air: boolean } | null;
};
const WorldContext = createContext<WorldState | null>(null);
export function WorldProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState(loadPreferences);
  const [weather, setWeather] = useState<WeatherReading | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [provider, setProvider] = useState<WorldState['provider']>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/world/status', { signal: controller.signal }).then(r => r.ok ? r.json() : null)
      .then(setProvider).catch(() => {});
    return () => controller.abort();
  }, []);
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(preferences)); } catch { /* Storage may be unavailable. */ }
  }, [preferences]);
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => { document.documentElement.dataset.theme = preferences.theme === 'system' ? (media.matches ? 'dark' : 'light') : preferences.theme; };
    apply(); media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [preferences.theme]);
  const location = preferences.location;
  useEffect(() => {
    if (!provider?.enabled || location || preferences.locationDismissed || !navigator.permissions || !navigator.geolocation) return;
    let active = true;
    void navigator.permissions.query({ name: 'geolocation' }).then(permission => {
      // Never prompt automatically. Reuse an existing browser grant only.
      if (active && permission.state === 'granted') navigator.geolocation.getCurrentPosition(({ coords }) => {
        if (active) setPreferences(p => p.location || p.locationDismissed ? p : { ...p, location: {
          city: 'Current location', latitude: Number(coords.latitude.toFixed(2)), longitude: Number(coords.longitude.toFixed(2)),
        } });
      }, () => {}, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
    }).catch(() => {});
    return () => { active = false; };
  }, [provider?.enabled, location, preferences.locationDismissed]);
  useEffect(() => {
    setWeather(null); setError('');
    if (!location || !provider?.enabled) { setLoading(false); return; }
    let controller: AbortController | undefined;
    let active = true;
    const cacheKey = 'xchange-weather-v1:' + location.latitude.toFixed(2) + ',' + location.longitude.toFixed(2);
    const load = async (force = false) => {
      controller?.abort(); controller = new AbortController();
      if (!force) {
        try {
          const cached = JSON.parse(localStorage.getItem(cacheKey) || 'null') as WeatherReading | null;
          if (cached && Number.isFinite(cached.temperature) && Date.now() - Date.parse(cached.updatedAt) < 20 * 60_000) {
            setWeather(cached); setLoading(false); setError(''); return;
          }
        } catch { /* Fetch instead. */ }
      }
      const current = controller;
      setLoading(true); setError('');
      try {
        const result = await readWeather(location, current.signal);
        if (!active || current.signal.aborted) return;
        setWeather(result);
        try { localStorage.setItem(cacheKey, JSON.stringify(result)); } catch { /* Optional cache. */ }
      } catch (cause) {
        if (active && !current.signal.aborted) setError(cause instanceof Error ? cause.message : 'Weather unavailable.');
      } finally { if (active && !current.signal.aborted) setLoading(false); }
    };
    void load(revision > 0);
    const timer = window.setInterval(() => { if (!document.hidden) void load(); }, 20 * 60_000);
    const visible = () => { if (!document.hidden) void load(); };
    document.addEventListener('visibilitychange', visible);
    return () => { active = false; controller?.abort(); clearInterval(timer); document.removeEventListener('visibilitychange', visible); };
  }, [location, provider?.enabled, revision]);
  const update = (patch: Partial<Preferences>) => {
    if ('location' in patch && !patch.location) {
      try {
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const key = localStorage.key(i);
          if (key?.startsWith('xchange-weather-v1:')) localStorage.removeItem(key);
        }
      } catch { /* Storage may be unavailable. */ }
    }
    setPreferences(p => ({ ...p, ...patch }));
  };
  return <WorldContext.Provider value={{ preferences, update, weather, loading, error, provider, refresh: () => setRevision(n => n + 1) }}>{children}</WorldContext.Provider>;
}
export function useWorld() {
  const state = useContext(WorldContext);
  if (!state) throw new Error('WorldProvider is required');
  return state;
}
