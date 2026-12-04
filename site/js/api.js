(function () {
  const cfg = window.MUHASABATI_CONFIG || {};
  const isConfigured = Boolean(
    cfg.SUPABASE_URL &&
    cfg.SUPABASE_PUBLISHABLE_KEY &&
    !cfg.SUPABASE_URL.includes("YOUR-PROJECT-REF") &&
    !cfg.SUPABASE_PUBLISHABLE_KEY.includes("YOUR_SUPABASE")
  );

  const client = isConfigured && window.supabase
    ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_PUBLISHABLE_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      })
    : null;

  function mapAuthError(err) {
    const msg = String(err?.message || err || "").toLowerCase();
    if (msg.includes("invalid login") || msg.includes("invalid credentials")) {
      return "البريد أو كلمة المرور غير صحيحة";
    }
    if (msg.includes("already registered") || msg.includes("user already exists")) {
      return "هذا البريد مسجّل مسبقًا";
    }
    if (msg.includes("password") && (msg.includes("short") || msg.includes("weak") || msg.includes("at least"))) {
      return "كلمة المرور ضعيفة";
    }
    if (msg.includes("invite_invalid") || msg.includes("invite_required") || msg.includes("database error saving new user")) {
      return "رمز الدعوة غير صالح أو التسجيل مغلق حاليًا";
    }
    if (msg.includes("email not confirmed")) {
      return "فعّل بريدك أولًا";
    }
    if (msg.includes("rate limit") || msg.includes("too many")) {
      return "محاولات كثيرة";
    }
    return "تعذّر الاتصال بالخادم";
  }

  // دمج بيانات جهازين دون فقدان إنجاز أي منهما
  function mergeProgressData(localData, serverData) {
    const local = localData || {};
    const remote = serverData || {};

    // دمج المهام حسب id مع الحفاظ على ترتيب المحلي + إضافة المهام الجديدة من الخادم
    const taskMap = new Map();
    (remote.tasks || []).forEach(t => taskMap.set(t.id, t));
    (local.tasks || []).forEach(t => taskMap.set(t.id, t));

    // دمج الإنجازات (اتحاد المنجزات في كلا الجهازين)
    const done = { ...(remote.done || {}) };
    Object.keys(local.done || {}).forEach(k => {
      const set = new Set([...(done[k] || []), ...(local.done[k] || [])]);
      done[k] = Array.from(set);
    });

    // دمج وقفات المحاسبة (تفضيل النصوص غير الفارغة وإبقاء ok = true إن أُتمّت في أحدهما)
    const ref = { ...(remote.ref || {}) };
    Object.keys(local.ref || {}).forEach(day => {
      const r = ref[day] || {};
      const l = local.ref[day] || {};
      ref[day] = {
        g: l.g || r.g || "",
        b: l.b || r.b || "",
        n: l.n || r.n || "",
        ok: Boolean(l.ok || r.ok)
      };
    });

    const rem = local.rem || remote.rem || { on: false, time: "21:30" };
    return { tasks: Array.from(taskMap.values()), done, ref, rem };
  }

  window.MuhasabatiAPI = {
    isConfigured,
    client,
    mapAuthError,
    mergeProgressData,

    async getSession() {
      if (!client) return null;
      const { data } = await client.auth.getSession();
      return data.session;
    },

    onAuthStateChange(cb) {
      if (!client) return;
      client.auth.onAuthStateChange(cb);
    },

    async signIn(email, password) {
      if (!client) throw new Error("يرجى ضبط إعدادات Supabase في ملف js/config.js أولاً.");
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw new Error(mapAuthError(error));
      return data;
    },

    async signUp(name, email, password, inviteCode) {
      if (!client) throw new Error("يرجى ضبط إعدادات Supabase في ملف js/config.js أولاً.");
      const { data, error } = await client.auth.signUp({
        email,
        password,
        options: { data: { name, invite_code: inviteCode || "" } }
      });
      if (error) throw new Error(mapAuthError(error));
      return data;
    },

    async resetPassword(email) {
      if (!client) throw new Error("يرجى ضبط إعدادات Supabase في ملف js/config.js أولاً.");
      const { error } = await client.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin
      });
      if (error) throw new Error(mapAuthError(error));
    },

    async updatePassword(newPassword) {
      if (!client) throw new Error("تعذّر الاتصال بالخادم");
      const { error } = await client.auth.updateUser({ password: newPassword });
      if (error) throw new Error(mapAuthError(error));
    },

    async signOut() {
      if (!client) return;
      await client.auth.signOut();
    },

    async fetchMyProfile(userId) {
      const { data, error } = await client.from("profiles").select("*").eq("id", userId).single();
      if (error) throw new Error(mapAuthError(error));
      return data;
    },

    async fetchProgress(userId) {
      const { data, error } = await client.from("progress").select("data, updated_at").eq("user_id", userId).single();
      if (error) throw new Error(mapAuthError(error));
      return data;
    },

    async saveProgress(userId, localData, expectedUpdatedAt) {
      const { data, error } = await client.rpc("save_progress_conditional", {
        p_user_id: userId,
        p_data: localData,
        p_expected_updated_at: expectedUpdatedAt
      });
      if (error) throw new Error(mapAuthError(error));
      if (data && data.status === "conflict") {
        const merged = mergeProgressData(localData, data.server_data);
        const retry = await client.rpc("save_progress_conditional", {
          p_user_id: userId,
          p_data: merged,
          p_expected_updated_at: data.updated_at
        });
        if (retry.error) throw new Error(mapAuthError(retry.error));
        return { merged: true, data: merged, updated_at: retry.data.updated_at };
      }
      return { merged: false, data: localData, updated_at: data.updated_at };
    },

    async fetchAllMembers() {
      const [pRes, prRes] = await Promise.all([
        client.from("profiles").select("id, name, role, created_at"),
        client.from("progress").select("user_id, data, updated_at")
      ]);
      if (pRes.error) throw new Error(mapAuthError(pRes.error));
      if (prRes.error) throw new Error(mapAuthError(prRes.error));
      const pMap = new Map(prRes.data.map(r => [r.user_id, r]));
      return pRes.data.map(u => ({ ...u, progress: pMap.get(u.id) || null }));
    },

    async adminUpdateMember(targetId, name, role) {
      const { error } = await client.rpc("admin_update_member", { p_target_id: targetId, p_name: name, p_role: role });
      if (error) throw new Error(mapAuthError(error));
    },

    async adminDeleteMember(targetId) {
      const { error } = await client.rpc("admin_delete_member", { p_target_id: targetId });
      if (error) throw new Error(mapAuthError(error));
    },

    async adminFetchInvitesAndSettings() {
      const [invRes, setRes] = await Promise.all([
        client.from("invites").select("*").order("created_at", { ascending: false }),
        client.from("app_settings").select("*").eq("id", 1).single()
      ]);
      return {
        invites: invRes.data || [],
        openSignup: Boolean(setRes.data?.open_signup)
      };
    },

    async adminCreateInvite(role, label) {
      const { data, error } = await client.rpc("admin_create_invite", { p_role: role, p_label: label });
      if (error) throw new Error(mapAuthError(error));
      return data;
    },

    async adminDeleteInvite(code) {
      const { error } = await client.from("invites").delete().eq("code", code);
      if (error) throw new Error(mapAuthError(error));
    },

    async adminSetOpenSignup(open) {
      const { error } = await client.rpc("admin_set_open_signup", { p_open: open });
      if (error) throw new Error(mapAuthError(error));
    }
  };
})();
