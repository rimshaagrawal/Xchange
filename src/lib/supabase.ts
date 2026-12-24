import { createClient } from '@supabase/supabase-js'

// Supabase credentials - add to .env.local
// VITE_SUPABASE_URL=https://azvlosfyjqosowumudpn.supabase.co
// VITE_SUPABASE_ANON_KEY=sb_publishable_gdwhCg0emoJ5Fa-nna5wgA_qvlnOA8A
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL || 'https://azvlosfyjqosowumudpn.supabase.co',
  import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_gdwhCg0emoJ5Fa-nna5wgA_qvlnOA8A',
  {
    auth: {
      persistSession: true,
      autoRefreshSession: true,
      storage: localStorage
    }
  }
)