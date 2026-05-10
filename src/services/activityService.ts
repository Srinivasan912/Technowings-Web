import { supabase } from '@/lib/supabase';

export async function logActivity(userId: string, action: string, module: string, details?: string) {
  await supabase.from('activity_logs').insert({ user_id: userId, action, module, details });
}

export async function fetchRecentActivity(userId: string, limit = 20) {
  const { data, error } = await supabase
    .from('activity_logs')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}
