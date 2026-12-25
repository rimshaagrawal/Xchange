import 'dotenv/config';
import express from 'express';
import { createClient } from '@supabase/supabase-js';
import cors from 'cors';
import { fileURLToPath } from 'node:url';
import { createWorldWeatherRouter } from './server/world-weather.mjs';

const supabase = process.env.VITE_SUPABASE_URL && process.env.VITE_SUPABASE_ANON_KEY
  ? createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY)
  : null;

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(createWorldWeatherRouter());

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api', (req, res, next) => {
  if (!supabase) return res.status(503).json({ error: 'Supabase is not configured.' });
  next();
});

// Get all sessions
app.get('/api/sessions', async (req, res) => {
  try {
    const { data, error } = await supabase.from('sessions').select('*');
    if (error) throw error;
    res.json({ data, error: null });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create a new session
app.post('/api/sessions', async (req, res) => {
  try {
    const { data, error } = await supabase.from('sessions').insert([req.body]);
    if (error) throw error;
    res.json({ data, success: true });
  } catch (err) {
    res.status(500).json({ error: err.message, success: false });
  }
});

// Get user's favorites
app.get('/api/favorites', async (req, res) => {
  try {
    const { data, error } = await supabase.from('favorites').select('*').eq('user_id', req.user?.id);
    res.json({ data, error: null });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Example: Update session status
app.patch('/api/sessions/:id', async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  const { data, error } = await supabase.from('sessions').update({ status }).eq('id', id);
  if (error) throw error;
  res.json({ data, success: true });
});

// Serve the Vite production build and support client-side routes.
const distPath = fileURLToPath(new URL('./dist/', import.meta.url));
app.use(express.static(distPath));
app.get(/^(?!\/api(?:\/|$)).*/, (req, res) => {
  res.sendFile('index.html', { root: distPath });
});

// Start server
app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
