-- ============================================================
-- TECHNOWINGS - Complete Supabase SQL Schema
-- Run this entire file in your Supabase SQL Editor
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- 1. USER PROFILES
-- ============================================================
CREATE TABLE IF NOT EXISTS user_profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  auth_id UUID UNIQUE NOT NULL,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'employee' CHECK (role IN ('admin','manager','employee','customer')),
  avatar_url TEXT,
  phone TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_profiles_auth_id ON user_profiles(auth_id);
CREATE INDEX IF NOT EXISTS idx_user_profiles_role ON user_profiles(role);

-- ============================================================
-- 2. ATTENDANCE RECORDS
-- ============================================================
CREATE TABLE IF NOT EXISTS attendance_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  check_in TIMESTAMPTZ,
  check_out TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'present' CHECK (status IN ('present','absent','late','half_day','leave')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_attendance_user ON attendance_records(user_id);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance_records(date);

-- ============================================================
-- 3. EXPENSES
-- ============================================================
CREATE TABLE IF NOT EXISTS expenses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  category TEXT NOT NULL DEFAULT 'general',
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  payment_method TEXT DEFAULT 'cash',
  notes TEXT,
  attachment_url TEXT,
  attachment_name TEXT,
  is_deleted BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_expenses_user ON expenses(user_id);
CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(date);
CREATE INDEX IF NOT EXISTS idx_expenses_category ON expenses(category);

-- ============================================================
-- 4. INCOME RECORDS
-- ============================================================
CREATE TABLE IF NOT EXISTS income_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  category TEXT NOT NULL DEFAULT 'general',
  source TEXT,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT,
  attachment_url TEXT,
  attachment_name TEXT,
  is_deleted BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_income_user ON income_records(user_id);
CREATE INDEX IF NOT EXISTS idx_income_date ON income_records(date);

-- ============================================================
-- 5. PASSWORD ENTRIES
-- ============================================================
CREATE TABLE IF NOT EXISTS password_entries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  site_name TEXT NOT NULL,
  site_url TEXT,
  username TEXT,
  password_encrypted TEXT NOT NULL,
  category TEXT DEFAULT 'general',
  tags TEXT[] DEFAULT '{}',
  notes TEXT,
  is_deleted BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_passwords_user ON password_entries(user_id);

-- ============================================================
-- 6. SAVED LINKS
-- ============================================================
CREATE TABLE IF NOT EXISTS saved_links (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  category TEXT DEFAULT 'general',
  tags TEXT[] DEFAULT '{}',
  notes TEXT,
  is_deleted BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_links_user ON saved_links(user_id);

-- ============================================================
-- 7. SAVED ADDRESSES
-- ============================================================
CREATE TABLE IF NOT EXISTS saved_addresses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  company TEXT,
  phone TEXT,
  email TEXT,
  address_line1 TEXT,
  address_line2 TEXT,
  city TEXT,
  state TEXT,
  country TEXT,
  postal_code TEXT,
  notes TEXT,
  is_deleted BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_addresses_user ON saved_addresses(user_id);

-- ============================================================
-- 8. REMINDERS
-- ============================================================
CREATE TABLE IF NOT EXISTS reminders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  date DATE NOT NULL,
  time TIME,
  type TEXT DEFAULT 'general' CHECK (type IN ('general','meeting','deadline','follow_up','personal','other')),
  priority TEXT DEFAULT 'medium' CHECK (priority IN ('low','medium','high','urgent')),
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending','completed','cancelled')),
  is_deleted BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reminders_user ON reminders(user_id);
CREATE INDEX IF NOT EXISTS idx_reminders_date ON reminders(date);

-- ============================================================
-- 9. TODO ITEMS
-- ============================================================
CREATE TABLE IF NOT EXISTS todo_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  assigned_to UUID REFERENCES user_profiles(id),
  title TEXT NOT NULL,
  notes TEXT,
  due_date DATE,
  priority TEXT DEFAULT 'medium' CHECK (priority IN ('low','medium','high','urgent')),
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending','in_progress','completed','cancelled')),
  tags TEXT[] DEFAULT '{}',
  is_deleted BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_todos_user ON todo_items(user_id);
CREATE INDEX IF NOT EXISTS idx_todos_status ON todo_items(status);

-- ============================================================
-- 10. ACTIVITY LOGS
-- ============================================================
CREATE TABLE IF NOT EXISTS activity_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  module TEXT NOT NULL,
  details TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_user ON activity_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_logs(created_at DESC);

-- ============================================================
-- AUTO-CREATE PROFILE ON AUTH SIGNUP (SERVER-SIDE TRIGGER)
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.user_profiles (auth_id, email, full_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    'employee'
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- ROW LEVEL SECURITY POLICIES
-- ============================================================

-- Enable RLS on all tables
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE income_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE password_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE todo_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- USER PROFILES POLICIES (SIMPLE - NO SELF-REFERENCE)
-- ============================================================
-- Users can read their own profile
CREATE POLICY "user_profiles_select_own"
  ON user_profiles FOR SELECT
  USING (auth.uid() = auth_id);

-- Users can update their own profile
CREATE POLICY "user_profiles_update_own"
  ON user_profiles FOR UPDATE
  USING (auth.uid() = auth_id);

-- Service role / trigger handles inserts, but allow for manual inserts too
CREATE POLICY "user_profiles_insert_own"
  ON user_profiles FOR INSERT
  WITH CHECK (auth.uid() = auth_id);

-- ============================================================
-- DATA TABLES POLICIES
-- Simple approach: user can only access rows where user_id matches
-- their profile id (looked up via auth_id)
-- ============================================================

-- ATTENDANCE RECORDS
CREATE POLICY "attendance_select" ON attendance_records FOR SELECT
  USING (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));
CREATE POLICY "attendance_insert" ON attendance_records FOR INSERT
  WITH CHECK (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));
CREATE POLICY "attendance_update" ON attendance_records FOR UPDATE
  USING (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));
CREATE POLICY "attendance_delete" ON attendance_records FOR DELETE
  USING (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));

-- EXPENSES
CREATE POLICY "expenses_select" ON expenses FOR SELECT
  USING (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));
CREATE POLICY "expenses_insert" ON expenses FOR INSERT
  WITH CHECK (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));
CREATE POLICY "expenses_update" ON expenses FOR UPDATE
  USING (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));
CREATE POLICY "expenses_delete" ON expenses FOR DELETE
  USING (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));

-- INCOME RECORDS
CREATE POLICY "income_select" ON income_records FOR SELECT
  USING (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));
CREATE POLICY "income_insert" ON income_records FOR INSERT
  WITH CHECK (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));
CREATE POLICY "income_update" ON income_records FOR UPDATE
  USING (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));
CREATE POLICY "income_delete" ON income_records FOR DELETE
  USING (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));

-- PASSWORD ENTRIES
CREATE POLICY "passwords_select" ON password_entries FOR SELECT
  USING (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));
CREATE POLICY "passwords_insert" ON password_entries FOR INSERT
  WITH CHECK (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));
CREATE POLICY "passwords_update" ON password_entries FOR UPDATE
  USING (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));
CREATE POLICY "passwords_delete" ON password_entries FOR DELETE
  USING (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));

-- SAVED LINKS
CREATE POLICY "links_select" ON saved_links FOR SELECT
  USING (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));
CREATE POLICY "links_insert" ON saved_links FOR INSERT
  WITH CHECK (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));
CREATE POLICY "links_update" ON saved_links FOR UPDATE
  USING (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));
CREATE POLICY "links_delete" ON saved_links FOR DELETE
  USING (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));

-- SAVED ADDRESSES
CREATE POLICY "addresses_select" ON saved_addresses FOR SELECT
  USING (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));
CREATE POLICY "addresses_insert" ON saved_addresses FOR INSERT
  WITH CHECK (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));
CREATE POLICY "addresses_update" ON saved_addresses FOR UPDATE
  USING (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));
CREATE POLICY "addresses_delete" ON saved_addresses FOR DELETE
  USING (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));

-- REMINDERS
CREATE POLICY "reminders_select" ON reminders FOR SELECT
  USING (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));
CREATE POLICY "reminders_insert" ON reminders FOR INSERT
  WITH CHECK (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));
CREATE POLICY "reminders_update" ON reminders FOR UPDATE
  USING (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));
CREATE POLICY "reminders_delete" ON reminders FOR DELETE
  USING (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));

-- TODO ITEMS
CREATE POLICY "todos_select" ON todo_items FOR SELECT
  USING (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));
CREATE POLICY "todos_insert" ON todo_items FOR INSERT
  WITH CHECK (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));
CREATE POLICY "todos_update" ON todo_items FOR UPDATE
  USING (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));
CREATE POLICY "todos_delete" ON todo_items FOR DELETE
  USING (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));

-- ACTIVITY LOGS
CREATE POLICY "activity_select" ON activity_logs FOR SELECT
  USING (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));
CREATE POLICY "activity_insert" ON activity_logs FOR INSERT
  WITH CHECK (user_id = (SELECT id FROM user_profiles WHERE auth_id = auth.uid()));

-- ============================================================
-- UPDATED_AT TRIGGER FUNCTION
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply trigger to all tables with updated_at
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOR tbl IN SELECT unnest(ARRAY[
    'user_profiles','attendance_records','expenses','income_records',
    'password_entries','saved_links','saved_addresses','reminders','todo_items'
  ]) LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS set_updated_at ON %I', tbl);
    EXECUTE format('CREATE TRIGGER set_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()', tbl);
  END LOOP;
END$$;

-- ============================================================
-- STORAGE BUCKET (Manual Step)
-- ============================================================
-- 1. Go to Supabase Dashboard > Storage
-- 2. Create bucket: "attachments"
-- 3. Make it public OR set up policies
