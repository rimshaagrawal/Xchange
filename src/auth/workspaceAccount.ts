import type { User } from '@supabase/supabase-js';
import type { DemoAccount } from '@/lib/types';
import { CURRENT_ACCOUNT } from '@/lib/store';

// Bridge the verified identity to the workspace's existing numeric demo IDs.
export function workspaceAccount(user: User): DemoAccount {
  const name = String(user.user_metadata.full_name || user.user_metadata.name || user.email?.split('@')[0] || 'Student').trim();
  const initials = name.split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() || '').join('');
  const id = 2 ** 48 + parseInt(user.id.replace(/-/g, '').slice(0, 12), 16);
  return { ...CURRENT_ACCOUNT, id, name, initials, email: user.email || '', branch: 'College student',
    year: 'Student', college: 'College community', accent: 'cola' };
}
