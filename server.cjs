const express = require('express');
const { createClient } = require('@supabase/supabase-js');
const cors = require('cors');

const supabase = createClient(
  process.env.VITE_SUPABASE_URL,
  process.env.VITE_SUPABASE_ANON_KEY
);

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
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

// Start server
app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});