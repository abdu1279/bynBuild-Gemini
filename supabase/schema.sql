-- ============================================================
-- تطبيق «محاسبتي» — مخطط قاعدة البيانات وسياسات الأمان (RLS)
-- نفّذ هذا الملف كاملاً في Supabase SQL Editor
-- ============================================================

-- 1. الجداول الأساسية
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT 'مستخدم',
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'sheikh', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.progress (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  data JSONB NOT NULL DEFAULT '{"tasks":[],"done":{},"ref":{},"rem":{"on":false,"time":"21:30"}}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.invites (
  code TEXT PRIMARY KEY,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'sheikh', 'admin')),
  label TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.app_settings (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  open_signup BOOLEAN NOT NULL DEFAULT FALSE
);

INSERT INTO public.app_settings (id, open_signup)
VALUES (1, FALSE)
ON CONFLICT (id) DO NOTHING;

-- جدول المشرف الأول (مغلق تماماً أمام واجهة العميل)
CREATE TABLE IF NOT EXISTS public.bootstrap_admins (
  email TEXT PRIMARY KEY
);

-- ضع بريد المشرف الأول هنا قبل التسجيل:
-- INSERT INTO public.bootstrap_admins (email) VALUES ('admin@example.com') ON CONFLICT DO NOTHING;

-- 2. دوال التحقق من الدور (SECURITY DEFINER لتفادي التكرار اللانهائي في RLS)
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((SELECT role = 'admin' FROM public.profiles WHERE id = auth.uid()), FALSE);
$$;

CREATE OR REPLACE FUNCTION public.is_sheikh_or_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((SELECT role IN ('sheikh', 'admin') FROM public.profiles WHERE id = auth.uid()), FALSE);
$$;

-- 3. تفعيل RLS على كل الجداول
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bootstrap_admins ENABLE ROW LEVEL SECURITY;

-- لا توجد أي سياسة على bootstrap_admins => مغلق تماماً للجميع من خارج SQL Editor

-- سياسات profiles
DROP POLICY IF EXISTS "profiles_select" ON public.profiles;
CREATE POLICY "profiles_select" ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_sheikh_or_admin());

DROP POLICY IF EXISTS "profiles_update_self_name" ON public.profiles;
CREATE POLICY "profiles_update_self_name" ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid()));

-- سياسات progress
DROP POLICY IF EXISTS "progress_select" ON public.progress;
CREATE POLICY "progress_select" ON public.progress
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_sheikh_or_admin());

DROP POLICY IF EXISTS "progress_insert_self_or_admin" ON public.progress;
CREATE POLICY "progress_insert_self_or_admin" ON public.progress
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "progress_update_self_or_admin" ON public.progress;
CREATE POLICY "progress_update_self_or_admin" ON public.progress
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

-- سياسات invites (للمشرف فقط)
DROP POLICY IF EXISTS "invites_admin_all" ON public.invites;
CREATE POLICY "invites_admin_all" ON public.invites
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- سياسات app_settings (القراءة للمشرف فقط، والكتابة عبر دالة المشرف)
DROP POLICY IF EXISTS "settings_admin_select" ON public.app_settings;
CREATE POLICY "settings_admin_select" ON public.app_settings
  FOR SELECT TO authenticated
  USING (public.is_admin());

-- 4. مشغّل إنشاء الحساب والتحقق من الدعوة أو المشرف الأول
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name TEXT;
  v_invite_code TEXT;
  v_role TEXT := 'member';
  v_open BOOLEAN := FALSE;
  v_is_bootstrap BOOLEAN := FALSE;
BEGIN
  v_name := COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'name'), ''), split_part(NEW.email, '@', 1));
  v_invite_code := UPPER(TRIM(COALESCE(NEW.raw_user_meta_data->>'invite_code', '')));

  SELECT EXISTS(SELECT 1 FROM public.bootstrap_admins WHERE LOWER(email) = LOWER(NEW.email))
    INTO v_is_bootstrap;

  IF v_is_bootstrap THEN
    v_role := 'admin';
  ELSIF v_invite_code <> '' THEN
    SELECT role INTO v_role FROM public.invites WHERE UPPER(code) = v_invite_code FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'INVITE_INVALID';
    END IF;
    DELETE FROM public.invites WHERE UPPER(code) = v_invite_code;
  ELSE
    SELECT open_signup INTO v_open FROM public.app_settings WHERE id = 1;
    IF NOT COALESCE(v_open, FALSE) THEN
      RAISE EXCEPTION 'INVITE_REQUIRED';
    END IF;
    v_role := 'member';
  END IF;

  INSERT INTO public.profiles (id, name, role) VALUES (NEW.id, v_name, v_role);
  INSERT INTO public.progress (user_id) VALUES (NEW.id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 5. دالة الحفظ المشروط لحل التعارض بين الأجهزة (Optimistic Concurrency)
CREATE OR REPLACE FUNCTION public.save_progress_conditional(
  p_user_id UUID,
  p_data JSONB,
  p_expected_updated_at TIMESTAMPTZ DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_current_updated TIMESTAMPTZ;
  v_current_data JSONB;
  v_new_updated TIMESTAMPTZ := NOW();
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'NOT_AUTHENTICATED';
  END IF;
  IF p_user_id <> auth.uid() AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  SELECT data, updated_at INTO v_current_data, v_current_updated
  FROM public.progress
  WHERE user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.progress (user_id, data, updated_at)
    VALUES (p_user_id, p_data, v_new_updated);
    RETURN jsonb_build_object('status', 'ok', 'updated_at', v_new_updated);
  END IF;

  IF p_expected_updated_at IS NOT NULL AND v_current_updated > p_expected_updated_at THEN
    RETURN jsonb_build_object(
      'status', 'conflict',
      'updated_at', v_current_updated,
      'server_data', v_current_data
    );
  END IF;

  UPDATE public.progress
  SET data = p_data, updated_at = v_new_updated
  WHERE user_id = p_user_id;

  RETURN jsonb_build_object('status', 'ok', 'updated_at', v_new_updated);
END;
$$;

-- 6. دوال إدارة المشرف (تعديل عضو، حذف عضو، إنشاء دعوة، فتح/إغلاق التسجيل)
CREATE OR REPLACE FUNCTION public.admin_update_member(
  p_target_id UUID,
  p_name TEXT,
  p_role TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;
  IF p_role NOT IN ('member', 'sheikh', 'admin') THEN
    RAISE EXCEPTION 'INVALID_ROLE';
  END IF;
  IF p_target_id = auth.uid() AND p_role <> 'admin' THEN
    RAISE EXCEPTION 'CANNOT_DEMOTE_SELF';
  END IF;
  UPDATE public.profiles
  SET name = COALESCE(NULLIF(TRIM(p_name), ''), name),
      role = p_role
  WHERE id = p_target_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_member(p_target_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;
  IF p_target_id = auth.uid() THEN
    RAISE EXCEPTION 'CANNOT_DELETE_SELF';
  END IF;
  DELETE FROM auth.users WHERE id = p_target_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_create_invite(p_role TEXT, p_label TEXT DEFAULT '')
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_chars TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code TEXT := '';
  i INT;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;
  IF p_role NOT IN ('member', 'sheikh', 'admin') THEN
    RAISE EXCEPTION 'INVALID_ROLE';
  END IF;
  FOR i IN 1..8 LOOP
    v_code := v_code || substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1);
    IF i = 4 THEN v_code := v_code || '-'; END IF;
  END LOOP;
  INSERT INTO public.invites (code, role, label, created_by)
  VALUES (v_code, p_role, COALESCE(TRIM(p_label), ''), auth.uid());
  RETURN v_code;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_open_signup(p_open BOOLEAN)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;
  UPDATE public.app_settings SET open_signup = p_open WHERE id = 1;
END;
$$;
