export type UserRole = 'admin' | 'manager' | 'employee' | 'customer';

export interface UserProfile {
  id: string;
  auth_id: string;
  email: string;
  full_name: string;
  role: UserRole;
  avatar_url: string | null;
  phone: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AttendanceRecord {
  id: string;
  user_id: string;
  date: string;
  check_in: string | null;
  check_out: string | null;
  status: 'present' | 'absent' | 'late' | 'half_day' | 'leave';
  notes: string | null;
  created_at: string;
  updated_at: string;
  user_profiles?: UserProfile;
}

export interface Expense {
  id: string;
  user_id: string;
  title: string;
  amount: number;
  category: string;
  date: string;
  payment_method: string;
  notes: string | null;
  attachment_url: string | null;
  attachment_name: string | null;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface IncomeRecord {
  id: string;
  user_id: string;
  title: string;
  amount: number;
  category: string;
  source: string | null;
  date: string;
  notes: string | null;
  attachment_url: string | null;
  attachment_name: string | null;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface PasswordEntry {
  id: string;
  user_id: string;
  site_name: string;
  site_url: string | null;
  username: string | null;
  password_encrypted: string;
  category: string;
  tags: string[];
  notes: string | null;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface SavedLink {
  id: string;
  user_id: string;
  title: string;
  url: string;
  category: string;
  tags: string[];
  notes: string | null;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface SavedAddress {
  id: string;
  user_id: string;
  name: string;
  company: string | null;
  phone: string | null;
  email: string | null;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  postal_code: string | null;
  notes: string | null;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface Reminder {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  date: string;
  time: string | null;
  type: 'general' | 'meeting' | 'deadline' | 'follow_up' | 'personal' | 'other';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'pending' | 'completed' | 'cancelled';
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface TodoItem {
  id: string;
  user_id: string;
  assigned_to: string | null;
  title: string;
  notes: string | null;
  due_date: string | null;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  tags: string[];
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface ActivityLog {
  id: string;
  user_id: string;
  action: string;
  module: string;
  details: string | null;
  created_at: string;
  user_profiles?: UserProfile;
}

export type Theme = 'light' | 'dark' | 'system';
