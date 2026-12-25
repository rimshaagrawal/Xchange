import express from 'express';

// Provider credentials remain on the server. The cache contains only upstream
// weather responses, never user identities.
export function createWorldWeatherRouter(env = process.env, fetcher = fetch) {
  const router = express.Router();
  const commercial = Boolean(env.OPEN_METEO_API_KEY?.trim());
  const enabled = commercial || env.OPEN_METEO_NONCOMMERCIAL === 'true';
  const cache = new Map();
  const ttl = 20 * 60 * 1000;
  const endpoints = commercial ? {
    forecast: env.OPEN_METEO_FORECAST_URL || 'https://customer-api.open-meteo.com/v1/forecast',
    search: env.OPEN_METEO_GEOCODING_URL,
    air: env.OPEN_METEO_AIR_QUALITY_URL,
  } : {
    forecast: 'https://api.open-meteo.com/v1/forecast',
    search: 'https://geocoding-api.open-meteo.com/v1/search',
    air: 'https://air-quality-api.open-meteo.com/v1/air-quality',
  };
  router.get('/api/world/status', (_req, res) => res.json({
    enabled, search: enabled && Boolean(endpoints.search), air: enabled && Boolean(endpoints.air),
  }));
  router.get('/api/world/:operation', async (req, res) => {
    const operation = req.params.operation;
    if (!['forecast', 'search', 'air'].includes(operation)) return res.status(404).json({ error: 'Unknown operation.' });
    if (!enabled || !endpoints[operation]) return res.status(503).json({ error: 'Weather provider is not configured.' });
    const params = new URLSearchParams();
    if (operation === 'search') {
      const name = typeof req.query.name === 'string' ? req.query.name.trim() : '';
      if (name.length < 2 || name.length > 80) return res.status(400).json({ error: 'Enter a city name.' });
      params.set('name', name); params.set('count', '8'); params.set('language', 'en');
    } else {
      const lat = Number(req.query.latitude), lon = Number(req.query.longitude);
      if (typeof req.query.latitude !== 'string' || typeof req.query.longitude !== 'string' ||
          !req.query.latitude.trim() || !req.query.longitude.trim() ||
          !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)
        return res.status(400).json({ error: 'Invalid location.' });
      // Limit cache precision and avoid retaining exact GPS coordinates.
      params.set('latitude', lat.toFixed(2)); params.set('longitude', lon.toFixed(2));
      params.set('current', operation === 'forecast' ? 'temperature_2m,weather_code,is_day' : 'us_aqi');
    }
    const key = operation + '?' + params;
    const saved = cache.get(key);
    if (saved && Date.now() - saved.at < ttl) return res.json(saved.data);
    try {
      const url = new URL(endpoints[operation]);
      for (const [name, value] of params) url.searchParams.set(name, value);
      if (commercial) url.searchParams.set('apikey', env.OPEN_METEO_API_KEY.trim());
      const response = await fetcher(url, { signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error('Upstream unavailable');
      const data = await response.json();
      if (cache.size >= 500) cache.delete(cache.keys().next().value);
      cache.set(key, { at: Date.now(), data });
      return res.json(data);
    } catch {
      return res.status(502).json({ error: 'Weather service is temporarily unavailable.' });
    }
  });
  return router;
}
