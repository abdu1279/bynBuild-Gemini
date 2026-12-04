(function () {
  const API = window.MuhasabatiAPI;

  const CATEGORIES = [
    "الصلوات والسنن",
    "القرآن الكريم",
    "الأذكار",
    "عبادات أخرى",
    "العلمي",
    "العادات"
  ];

  const DEFAULT_TASKS = [
    // اليومية
    { id: "d_fajr", t: "صلاة الفجر", k: "d", c: "الصلوات والسنن" },
    { id: "d_sun_fajr", t: "سنة الفجر", k: "d", c: "الصلوات والسنن" },
    { id: "d_dhuhr", t: "صلاة الظهر", k: "d", c: "الصلوات والسنن" },
    { id: "d_asr", t: "صلاة العصر", k: "d", c: "الصلوات والسنن" },
    { id: "d_maghrib", t: "صلاة المغرب", k: "d", c: "الصلوات والسنن" },
    { id: "d_sun_maghrib", t: "سنة المغرب", k: "d", c: "الصلوات والسنن" },
    { id: "d_isha", t: "صلاة العشاء", k: "d", c: "الصلوات والسنن" },
    { id: "d_witr", t: "سنة الوتر وقيام الليل", k: "d", c: "الصلوات والسنن" },
    { id: "d_hifz", t: "الحفظ", k: "d", c: "القرآن الكريم" },
    { id: "d_murajaa", t: "المراجعة", k: "d", c: "القرآن الكريم" },
    { id: "d_tathbeet", t: "التثبيت", k: "d", c: "القرآن الكريم" },
    { id: "d_adh_morn", t: "أذكار الصباح", k: "d", c: "الأذكار" },
    { id: "d_adh_even", t: "أذكار المساء", k: "d", c: "الأذكار" },
    { id: "d_adh_sleep", t: "أذكار النوم", k: "d", c: "الأذكار" },
    { id: "d_adh_prayer", t: "أذكار ما بعد الصلاة", k: "d", c: "الأذكار" },
    { id: "d_dua_adhan", t: "الدعاء بين الأذان والإقامة", k: "d", c: "عبادات أخرى" },
    { id: "d_leave_sins", t: "ترك الذنوب", k: "d", c: "عبادات أخرى" },
    { id: "d_dua_home", t: "دعاء دخول المنزل والخروج", k: "d", c: "عبادات أخرى" },
    { id: "d_wird", t: "الورد القرآني", k: "d", c: "العلمي" },
    { id: "d_hab1", t: "ترك العادة الأولى", k: "d", c: "العادات" },
    { id: "d_hab2", t: "ترك العادة الثانية", k: "d", c: "العادات" },
    { id: "d_hab3", t: "ترك العادة الثالثة", k: "d", c: "العادات" },
    { id: "d_hab4", t: "ترك العادة الرابعة", k: "d", c: "العادات" },
    // الأسبوعية
    { id: "w_listen", t: "الورد السماعي", k: "w", c: "" },
    { id: "w_phone", t: "التقليل من استخدام الهاتف", k: "w", c: "" },
    { id: "w_siblings", t: "تعليم الإخوان الصغار ومتابعتهم", k: "w", c: "" },
    { id: "w_book", t: "الانتهاء من كتاب", k: "w", c: "" },
    { id: "w_fast", t: "صيام الاثنين والخميس", k: "w", c: "" },
    { id: "w_rahim", t: "صلة الرحم", k: "w", c: "" },
    { id: "w_sadaqa", t: "الصدقة", k: "w", c: "" },
    { id: "w_rev", t: "مراجعة الحفظ", k: "w", c: "" },
    // الشهرية
    { id: "m_white", t: "صيام الأيام البيض", k: "m", c: "" },
    { id: "m_goals", t: "مراجعة الأهداف", k: "m", c: "" },
    { id: "m_khatm", t: "ختم أو مراجعة جزء من القرآن", k: "m", c: "" },
    { id: "m_sadaqa", t: "صدقة شهرية", k: "m", c: "" },
    { id: "m_tawba", t: "التوبة والاستغفار الشامل", k: "m", c: "" }
  ];

  const ROLE_LABELS = { member: "عضو", sheikh: "شيخ", admin: "مشرف" };

  // حالة التطبيق المركزية
  const state = {
    session: null,
    myProfile: null,
    targetUser: null, // عند معاينة الشيخ أو تعديل المشرف لعضو آخر
    data: { tasks: [], done: {}, ref: {}, rem: { on: false, time: "21:30" } },
    updatedAt: null,
    dirty: false,
    saveTimer: null,
    tab: "day",
    authMode: "login", // login | signup | forgot | recovery
    selectedDay: todayIso(),
    selectedWeekSat: getSaturdayIso(new Date()),
    selectedMonth: todayIso().slice(0, 7),
    editMode: { d: false, w: false, m: false },
    confirmDeleteId: null,
    selectedHistoryDay: null,
    membersCache: [],
    invitesCache: [],
    openSignup: false,
    reminderSnoozedDay: null,
    reminderNotifiedDay: null
  };

  // --- أدوات التاريخ والأرقام العربية ---
  function toAr(n) {
    return String(n).replace(/[0-9]/g, d => "٠١٢٣٤٥٦٧٨٩"[d]);
  }
  function pad2(n) { return String(n).padStart(2, "0"); }
  function dateToIso(dt) { return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`; }
  function todayIso() { return dateToIso(new Date()); }
  function isoToDate(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  function addDays(iso, delta) {
    const dt = isoToDate(iso);
    dt.setDate(dt.getDate() + delta);
    return dateToIso(dt);
  }
  function getSaturdayIso(dt) {
    const c = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
    const diff = (c.getDay() + 1) % 7; // السبت = 6 => (6+1)%7 = 0
    c.setDate(c.getDate() - diff);
    return dateToIso(c);
  }
  function formatGregorianFull(iso) {
    const dt = isoToDate(iso);
    const base = new Intl.DateTimeFormat("ar-SA", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(dt);
    const prefix = iso === todayIso() ? "اليوم، " : (iso === addDays(todayIso(), -1) ? "أمس، " : "");
    return toAr(prefix + base);
  }
  function formatHijri(iso) {
    try {
      const dt = isoToDate(iso);
      return toAr(new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura", { day: "numeric", month: "long", year: "numeric" }).format(dt));
    } catch (_) { return ""; }
  }
  function shortWeekday(iso) {
    return new Intl.DateTimeFormat("ar-SA", { weekday: "short" }).format(isoToDate(iso));
  }
  function esc(str) {
    return String(str || "").replace(/[&<>"']/g, s => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[s]));
  }

  // --- Toast ---
  let toastTimer = null;
  function showToast(msg, isError = false) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.className = "toast" + (isError ? " error" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 2600);
  }

  function isReadOnly() {
    if (!state.targetUser) return false;
    return state.myProfile?.role === "sheikh";
  }

  function activeUserId() {
    return state.targetUser ? state.targetUser.id : state.myProfile?.id;
  }

  function activeUserName() {
    return state.targetUser ? state.targetUser.name : state.myProfile?.name;
  }

  // --- قواعد الحساب ---
  function normalizeData(raw) {
    const d = raw && typeof raw === "object" ? raw : {};
    return {
      tasks: Array.isArray(d.tasks) ? d.tasks : [],
      done: d.done && typeof d.done === "object" ? d.done : {},
      ref: d.ref && typeof d.ref === "object" ? d.ref : {},
      rem: d.rem && typeof d.rem === "object" ? { on: Boolean(d.rem.on), time: d.rem.time || "21:30" } : { on: false, time: "21:30" }
    };
  }

  function getPeriodStats(data, kind, key) {
    const list = (data.tasks || []).filter(t => t.k === kind);
    const doneIds = new Set((data.done || {})[kind + key] || []);
    const doneCount = list.filter(t => doneIds.has(t.id)).length;
    const total = list.length;
    const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;
    return { doneCount, total, pct };
  }

  function getFirstRecordedDate(data) {
    const dates = [];
    Object.keys(data.done || {}).forEach(k => {
      if (k.startsWith("d") && (data.done[k] || []).length > 0) dates.push(k.slice(1));
    });
    Object.keys(data.ref || {}).forEach(day => {
      const r = data.ref[day];
      if (r && (r.ok || r.g || r.b || r.n)) dates.push(day);
    });
    dates.sort();
    return dates.length ? dates[0] : null;
  }

  function getLastRecordedDate(data) {
    const dates = [];
    Object.keys(data.done || {}).forEach(k => {
      if (k.startsWith("d") && (data.done[k] || []).length > 0) dates.push(k.slice(1));
    });
    Object.keys(data.ref || {}).forEach(day => {
      const r = data.ref[day];
      if (r && (r.ok || r.g || r.b || r.n)) dates.push(day);
    });
    dates.sort();
    return dates.length ? dates[dates.length - 1] : null;
  }

  function computeSummaryMetrics(data) {
    const today = todayIso();
    const firstLog = getFirstRecordedDate(data);
    let sumPct = 0, countedDays = 0, bestStreak = 0, curStreak = 0;

    for (let i = 29; i >= 0; i--) {
      const iso = addDays(today, -i);
      if (firstLog && iso < firstLog) continue;
      if (!firstLog) continue;
      const st = getPeriodStats(data, "d", iso);
      sumPct += st.pct;
      countedDays++;
      if (st.pct >= 70) {
        curStreak++;
        if (curStreak > bestStreak) bestStreak = curStreak;
      } else {
        curStreak = 0;
      }
    }

    const avg30 = countedDays > 0 ? Math.round(sumPct / countedDays) : 0;
    const muhasabahDays = Object.values(data.ref || {}).filter(r => r && r.ok).length;
    return { avg30, bestStreak, muhasabahDays, hasData: Boolean(firstLog) };
  }

  // --- الحفظ التلقائي والمزامنة ---
  function scheduleSave() {
    if (isReadOnly() || !activeUserId()) return;
    state.dirty = true;
    clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(() => flushSave(true), 600);
  }

  async function flushSave(showNotice = false) {
    if (!state.dirty || isReadOnly() || !activeUserId()) return;
    clearTimeout(state.saveTimer);
    state.dirty = false;
    try {
      const res = await API.saveProgress(activeUserId(), state.data, state.updatedAt);
      state.updatedAt = res.updated_at;
      if (res.merged) {
        state.data = normalizeData(res.data);
        renderCurrentTab();
      }
      if (showNotice) showToast("✓ تم الحفظ");
    } catch (e) {
      state.dirty = true;
      showToast(e.message || "تعذّر حفظ البيانات", true);
    }
  }

  async function refreshFromServerSilently() {
    if (!state.session || !activeUserId() || state.dirty) return;
    // لا نعيد الرسم فوق حقل نص يكتب فيه المستخدم حاليًا
    const activeTag = document.activeElement?.tagName;
    if (activeTag === "TEXTAREA" || activeTag === "INPUT") return;
    try {
      const row = await API.fetchProgress(activeUserId());
      if (row && row.updated_at !== state.updatedAt) {
        state.data = normalizeData(row.data);
        state.updatedAt = row.updated_at;
        renderCurrentTab();
      }
    } catch (_) {}
  }

  // --- شاشة الدخول المستقلة ---
  function renderAuth(errorMsg = "", infoMsg = "") {
    document.getElementById("auth-screen").classList.remove("hidden");
    document.getElementById("app-shell").classList.add("hidden");
    const card = document.getElementById("auth-card");

    const noticeHtml = (errorMsg ? `<div class="auth-error">${esc(errorMsg)}</div>` : "") +
      (infoMsg ? `<div class="auth-info">${esc(infoMsg)}</div>` : "") +
      (!API.isConfigured ? `<div class="auth-error">تنبيه للمطوّر: يرجى إضافة رابط ومفتاح Supabase العلني في <code>site/js/config.js</code> لتفعيل الدخول والمزامنة.</div>` : "");

    if (state.authMode === "forgot") {
      card.innerHTML = `
        <h2 style="font-size:1.5rem;color:var(--gold-text);margin-bottom:10px;">استعادة كلمة المرور</h2>
        ${noticeHtml}
        <form id="form-forgot">
          <div class="field"><label>البريد الإلكتروني</label><input class="input" type="email" id="f-email" required /></div>
          <button class="btn btn-primary" type="submit" id="btn-submit-auth">إرسال الرابط</button>
          <button class="btn btn-secondary" type="button" id="btn-back-login" style="width:100%;margin-top:10px;">العودة لتسجيل الدخول</button>
        </form>`;
      document.getElementById("btn-back-login").onclick = () => { state.authMode = "login"; renderAuth(); };
      document.getElementById("form-forgot").onsubmit = async (e) => {
        e.preventDefault();
        const btn = document.getElementById("btn-submit-auth");
        btn.disabled = true; btn.textContent = "جارٍ الإرسال…";
        try {
          await API.resetPassword(document.getElementById("f-email").value.trim());
          renderAuth("", "تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني.");
        } catch (err) { renderAuth(err.message); }
      };
      return;
    }

    if (state.authMode === "recovery") {
      card.innerHTML = `
        <h2 style="font-size:1.5rem;color:var(--gold-text);margin-bottom:10px;">كلمة مرور جديدة</h2>
        ${noticeHtml}
        <form id="form-recovery">
          <div class="field"><label>كلمة المرور الجديدة (٨ خانات على الأقل)</label><input class="input" type="password" id="r-pass1" minlength="8" required /></div>
          <div class="field"><label>تأكيد كلمة المرور</label><input class="input" type="password" id="r-pass2" minlength="8" required /></div>
          <button class="btn btn-primary" type="submit" id="btn-submit-auth">حفظ والدخول</button>
        </form>`;
      document.getElementById("form-recovery").onsubmit = async (e) => {
        e.preventDefault();
        const p1 = document.getElementById("r-pass1").value;
        const p2 = document.getElementById("r-pass2").value;
        if (p1 !== p2) return renderAuth("كلمتا المرور غير متطابقتين");
        const btn = document.getElementById("btn-submit-auth");
        btn.disabled = true; btn.textContent = "جارٍ الحفظ…";
        try {
          await API.updatePassword(p1);
          state.authMode = "login";
          await bootstrapAuthenticatedUser();
        } catch (err) { renderAuth(err.message); }
      };
      return;
    }

    const isSignup = state.authMode === "signup";
    card.innerHTML = `
      <div class="auth-tabs">
        <button class="auth-tab ${!isSignup ? "active" : ""}" id="tab-login" type="button">دخول</button>
        <button class="auth-tab ${isSignup ? "active" : ""}" id="tab-signup" type="button">حساب جديد</button>
      </div>
      ${noticeHtml}
      <form id="form-auth">
        ${isSignup ? `<div class="field"><label>الاسم</label><input class="input" type="text" id="a-name" required /></div>` : ""}
        <div class="field"><label>البريد الإلكتروني</label><input class="input" type="email" id="a-email" required /></div>
        <div class="field">
          <label>كلمة المرور ${isSignup ? "(٨ خانات على الأقل)" : ""}</label>
          <div class="input-wrap">
            <input class="input" type="password" id="a-pass" ${isSignup ? 'minlength="8"' : ""} required />
            <button type="button" class="eye-btn" id="btn-eye" aria-label="إظهار أو إخفاء كلمة المرور">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>
            </button>
          </div>
        </div>
        ${isSignup ? `<div class="field"><label>رمز الدعوة (إن وُجد)</label><input class="input" type="text" id="a-invite" placeholder="مثال: K7M2-9QXA" /></div>` : ""}
        <button class="btn btn-primary" type="submit" id="btn-submit-auth">${isSignup ? "إنشاء الحساب" : "دخول"}</button>
        ${!isSignup ? `<button class="btn btn-secondary" type="button" id="btn-forgot" style="width:100%;margin-top:10px;">نسيت كلمة المرور؟</button>` : ""}
      </form>
    `;

    document.getElementById("tab-login").onclick = () => { state.authMode = "login"; renderAuth(); };
    document.getElementById("tab-signup").onclick = () => { state.authMode = "signup"; renderAuth(); };
    const eye = document.getElementById("btn-eye");
    eye.onclick = () => {
      const inp = document.getElementById("a-pass");
      inp.type = inp.type === "password" ? "text" : "password";
    };
    const forgotBtn = document.getElementById("btn-forgot");
    if (forgotBtn) forgotBtn.onclick = () => { state.authMode = "forgot"; renderAuth(); };

    document.getElementById("form-auth").onsubmit = async (e) => {
      e.preventDefault();
      const email = document.getElementById("a-email").value.trim();
      const pass = document.getElementById("a-pass").value;
      const btn = document.getElementById("btn-submit-auth");
      btn.disabled = true;
      btn.textContent = isSignup ? "جارٍ إنشاء الحساب…" : "جارٍ الدخول…";
      try {
        if (isSignup) {
          const name = document.getElementById("a-name").value.trim();
          const inv = document.getElementById("a-invite").value.trim();
          const res = await API.signUp(name, email, pass, inv);
          if (!res.session) {
            renderAuth("", "تم إنشاء الحساب بنجاح! فعّل بريدك الإلكتروني ثم سجّل الدخول.");
            return;
          }
        } else {
          await API.signIn(email, pass);
        }
        await bootstrapAuthenticatedUser();
      } catch (err) {
        renderAuth(err.message);
      }
    };
  }

  // --- تهيئة الجلسة بعد الدخول ---
  async function bootstrapAuthenticatedUser() {
    const session = await API.getSession();
    if (!session) { renderAuth(); return; }
    state.session = session;
    state.myProfile = await API.fetchMyProfile(session.user.id);
    state.targetUser = null;
    await loadActiveUserProgress(true);
    document.getElementById("auth-screen").classList.add("hidden");
    document.getElementById("app-shell").classList.remove("hidden");
    renderHeaderAndNav();
    renderCurrentTab();
    checkDailyReminder();
  }

  async function loadActiveUserProgress(seedDefaultsIfBrandNew = false) {
    const row = await API.fetchProgress(activeUserId());
    state.data = normalizeData(row?.data);
    state.updatedAt = row?.updated_at || null;
    // إضافة المهام الافتراضية تلقائيًا عند أول استخدام لحساب فارغ تمامًا
    if (seedDefaultsIfBrandNew && !isReadOnly() && state.data.tasks.length === 0 && Object.keys(state.data.done).length === 0) {
      state.data.tasks = DEFAULT_TASKS.map(t => ({ ...t }));
      state.dirty = true;
      await flushSave(false);
    }
  }

  function renderHeaderAndNav() {
    document.getElementById("header-user-info").textContent =
      `${state.myProfile.name} · ${ROLE_LABELS[state.myProfile.role] || "عضو"}`;

    const impBar = document.getElementById("impersonate-bar");
    if (state.targetUser) {
      impBar.classList.remove("hidden");
      const prefix = isReadOnly() ? "عرض فقط" : "تعديل";
      document.getElementById("impersonate-label").textContent = `${prefix}: ${state.targetUser.name}`;
    } else {
      impBar.classList.add("hidden");
    }

    const nav = document.getElementById("bottom-nav-inner");
    const items = [];
    if (state.myProfile.role === "sheikh" || state.myProfile.role === "admin") {
      items.push({ id: "members", label: "الأعضاء", icon: `<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>` });
    }
    items.push(
      { id: "day", label: "اليوم", icon: `<circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>` },
      { id: "week", label: "الأسبوع", icon: `<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>` },
      { id: "month", label: "الشهر", icon: `<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M3 10h18M9 10v12M15 10v12"/>` },
      { id: "muhasabah", label: "محاسبة", icon: `<path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>` },
      { id: "stats", label: "إحصاء", icon: `<path d="M18 20V10M12 20V4M6 20v-6"/>` },
      { id: "history", label: "السجل", icon: `<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>` }
    );

    nav.innerHTML = items.map(it => `
      <button class="nav-item ${state.tab === it.id ? "active" : ""}" data-tab="${it.id}" type="button">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">${it.icon}</svg>
        <span>${it.label}</span>
      </button>
    `).join("");

    nav.querySelectorAll(".nav-item").forEach(btn => {
      btn.onclick = async () => {
        await flushSave(false);
        state.tab = btn.dataset.tab;
        state.confirmDeleteId = null;
        renderHeaderAndNav();
        renderCurrentTab();
      };
    });
  }

  // --- التوجيه للشاشة النشطة ---
  function renderCurrentTab() {
    const main = document.getElementById("main-content");
    switch (state.tab) {
      case "day": renderDayScreen(main); break;
      case "week": renderWeekScreen(main); break;
      case "month": renderMonthScreen(main); break;
      case "muhasabah": renderMuhasabahScreen(main); break;
      case "stats": renderStatsScreen(main); break;
      case "history": renderHistoryScreen(main); break;
      case "members": renderMembersScreen(main); break;
      default: renderDayScreen(main);
    }
  }

  // --- إدارة المهام المشتركة (إنجاز / إضافة / تعديل / حذف بتأكيد / إضافة المقترحة) ---
  function toggleDone(kind, key, taskId) {
    if (isReadOnly()) return;
    const fullKey = kind + key;
    const arr = new Set(state.data.done[fullKey] || []);
    if (arr.has(taskId)) arr.delete(taskId); else arr.add(taskId);
    state.data.done[fullKey] = Array.from(arr);
    scheduleSave();
    renderCurrentTab();
  }

  function addTask(kind, title, category) {
    if (isReadOnly() || !title.trim()) return;
    state.data.tasks.push({
      id: `${kind}_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      t: title.trim(),
      k: kind,
      c: kind === "d" ? category : ""
    });
    scheduleSave();
    renderCurrentTab();
  }

  function addSuggestedTasks(kind) {
    if (isReadOnly()) return;
    const existingNames = new Set(state.data.tasks.filter(t => t.k === kind).map(t => t.t.trim()));
    let added = 0;
    DEFAULT_TASKS.filter(t => t.k === kind).forEach(def => {
      if (!existingNames.has(def.t.trim())) {
        state.data.tasks.push({ ...def, id: `${kind}_sug_${Date.now()}_${added}` });
        added++;
      }
    });
    if (added > 0) {
      scheduleSave();
      renderCurrentTab();
      showToast(`✓ تمت إضافة ${toAr(added)} مهمة مقترحة`);
    } else {
      showToast("كل المهام المقترحة موجودة بالفعل");
    }
  }

  function renderTaskManagerCard(kind) {
    if (isReadOnly()) return "";
    const editing = state.editMode[kind];
    return `
      <div class="card">
        <div class="card-title">إدارة المهام</div>
        <form class="add-task-form" data-kind="${kind}" style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
          <input class="input" type="text" placeholder="اسم المهمة الجديدة…" required style="flex:2;min-width:160px;" />
          ${kind === "d" ? `
            <select style="flex:1;min-width:130px;">
              ${CATEGORIES.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}
              <option value="">بلا تصنيف</option>
            </select>` : ""}
          <button class="btn btn-primary" type="submit" style="width:auto;padding:10px 18px;">إضافة</button>
        </form>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-secondary btn-sm btn-toggle-edit" data-kind="${kind}" type="button">${editing ? "إنهاء التعديل" : "تعديل المهام"}</button>
          <button class="btn btn-secondary btn-sm btn-add-suggested" data-kind="${kind}" type="button">إضافة المقترحة</button>
        </div>
      </div>
    `;
  }

  function wireTaskManagerEvents(container, kind) {
    const form = container.querySelector(".add-task-form");
    if (form) {
      form.onsubmit = (e) => {
        e.preventDefault();
        const title = form.querySelector("input").value;
        const cat = form.querySelector("select")?.value || "";
        addTask(kind, title, cat);
      };
    }
    const editBtn = container.querySelector(".btn-toggle-edit");
    if (editBtn) {
      editBtn.onclick = () => {
        state.editMode[kind] = !state.editMode[kind];
        state.confirmDeleteId = null;
        renderCurrentTab();
      };
    }
    const sugBtn = container.querySelector(".btn-add-suggested");
    if (sugBtn) sugBtn.onclick = () => addSuggestedTasks(kind);

    container.querySelectorAll(".edit-task-name").forEach(inp => {
      inp.onchange = () => {
        const task = state.data.tasks.find(t => t.id === inp.dataset.id);
        if (task && inp.value.trim()) { task.t = inp.value.trim(); scheduleSave(); }
      };
    });
    container.querySelectorAll(".edit-task-cat").forEach(sel => {
      sel.onchange = () => {
        const task = state.data.tasks.find(t => t.id === sel.dataset.id);
        if (task) { task.c = sel.value; scheduleSave(); renderCurrentTab(); }
      };
    });
    container.querySelectorAll(".btn-del-task").forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.id;
        if (state.confirmDeleteId !== id) {
          state.confirmDeleteId = id;
          renderCurrentTab();
        } else {
          state.data.tasks = state.data.tasks.filter(t => t.id !== id);
          state.confirmDeleteId = null;
          scheduleSave();
          renderCurrentTab();
        }
      };
    });
  }

  // --- الشاشة 2: اليوم ---
  function renderDayScreen(main) {
    const iso = state.selectedDay;
    const today = todayIso();
    const st = getPeriodStats(state.data, "d", iso);
    const metrics = computeSummaryMetrics(state.data);
    const refDone = Boolean(state.data.ref[iso]?.ok);
    const doneSet = new Set(state.data.done["d" + iso] || []);
    const dailyTasks = state.data.tasks.filter(t => t.k === "d");

    // شريط الأيام السبعة
    const stripHtml = Array.from({ length: 7 }, (_, i) => {
      const dIso = addDays(today, -(6 - i));
      const dst = getPeriodStats(state.data, "d", dIso);
      const dayNum = isoToDate(dIso).getDate();
      return `
        <button class="day-pill ${dIso === iso ? "active" : ""}" data-iso="${dIso}" type="button">
          <div class="day-ring" style="background:conic-gradient(var(--gold) ${dst.pct * 3.6}deg, var(--border) 0deg);">
            <div class="day-ring-inner">${toAr(dayNum)}</div>
          </div>
          <span class="day-name">${shortWeekday(dIso)}</span>
        </button>
      `;
    }).join("");

    // تجميع المهام حسب التصنيف
    const grouped = new Map();
    CATEGORIES.forEach(c => grouped.set(c, []));
    grouped.set("مهام أخرى", []);
    dailyTasks.forEach(t => {
      const key = CATEGORIES.includes(t.c) ? t.c : "مهام أخرى";
      grouped.get(key).push(t);
    });

    const editing = state.editMode.d && !isReadOnly();
    let catCardsHtml = "";
    grouped.forEach((items, catName) => {
      if (items.length === 0) return;
      const doneInCat = items.filter(t => doneSet.has(t.id)).length;
      const rows = items.map(t => {
        if (editing) {
          const isConf = state.confirmDeleteId === t.id;
          return `
            <div class="task-row" style="flex-wrap:wrap;gap:6px;">
              <input class="input edit-task-name" data-id="${t.id}" value="${esc(t.t)}" style="flex:2;min-width:140px;padding:7px 10px;" />
              <select class="edit-task-cat" data-id="${t.id}" style="flex:1;min-width:110px;padding:7px;">
                ${CATEGORIES.map(c => `<option value="${esc(c)}" ${t.c === c ? "selected" : ""}>${esc(c)}</option>`).join("")}
                <option value="" ${!CATEGORIES.includes(t.c) ? "selected" : ""}>مهام أخرى</option>
              </select>
              <button class="btn btn-danger btn-sm btn-del-task" data-id="${t.id}" type="button">${isConf ? "تأكيد الحذف" : "حذف"}</button>
            </div>`;
        }
        const checked = doneSet.has(t.id);
        return `
          <div class="task-row">
            <button class="task-check ${checked ? "checked" : ""}" data-id="${t.id}" type="button" ${isReadOnly() ? "disabled" : ""}>${checked ? "✓" : ""}</button>
            <span class="task-text ${checked ? "done" : ""}">${esc(t.t)}</span>
          </div>`;
      }).join("");

      catCardsHtml += `
        <div class="card">
          <div class="card-title"><span>${esc(catName)}</span><span style="font-size:0.9rem;color:var(--muted);">${toAr(doneInCat)}/${toAr(items.length)}</span></div>
          ${rows}
        </div>`;
    });

    main.innerHTML = `
      <div class="week-strip">${stripHtml}</div>
      <div class="date-nav">
        <button class="date-nav-btn" id="day-prev" type="button" aria-label="اليوم السابق">‹</button>
        <div class="date-nav-label">${formatGregorianFull(iso)}</div>
        <button class="date-nav-btn" id="day-next" type="button" aria-label="اليوم التالي" ${iso >= today ? "disabled" : ""}>›</button>
      </div>
      <div class="card hero-card">
        <div class="hero-ring" style="background:conic-gradient(var(--gold) ${st.pct * 3.6}deg, var(--border) 0deg);">
          <div class="hero-ring-inner"><span class="hero-pct">${toAr(st.pct)}٪</span></div>
        </div>
        <div class="hero-info">
          <h2>${esc(activeUserName())}</h2>
          <div class="hero-meta">${formatGregorianFull(iso)}</div>
          <div class="hero-meta">${formatHijri(iso)}</div>
          <div class="hero-meta" style="color:var(--gold-text);font-weight:600;margin-top:6px;">${toAr(st.doneCount)} من ${toAr(st.total)} مهمة مكتملة</div>
        </div>
      </div>
      <div class="stats-grid-3">
        <div class="stat-mini"><div class="stat-val">${toAr(metrics.avg30)}٪</div><div class="stat-lbl">متوسط الإنجاز (٣٠ يومًا)</div></div>
        <div class="stat-mini"><div class="stat-val">${toAr(metrics.bestStreak)}</div><div class="stat-lbl">أطول سلسلة التزام</div></div>
        <div class="stat-mini"><div class="stat-val">${toAr(metrics.muhasabahDays)}</div><div class="stat-lbl">أيام المحاسبة</div></div>
      </div>
      <div class="card" id="btn-open-muhasabah" style="cursor:pointer;display:flex;justify-content:space-between;align-items:center;">
        <div>
          <div style="font-family:'Amiri',serif;font-size:1.2rem;color:var(--gold-text);">وقفة مع النفس</div>
          <div style="font-size:0.86rem;color:${refDone ? "var(--gold-text)" : "var(--muted)"};">${refDone ? "تمّت محاسبة هذا اليوم ✓" : "لم تتم محاسبة هذا اليوم بعد"}</div>
        </div>
        <span style="color:var(--gold-text);font-size:1.2rem;">←</span>
      </div>
      <div class="card">
        <div style="display:flex;justify-content:space-between;font-size:0.9rem;font-weight:600;">
          <span>أنجزت ${toAr(st.doneCount)} من ${toAr(st.total)}</span>
          <span style="color:var(--gold-text);">${toAr(st.pct)}٪</span>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${st.pct}%;"></div></div>
      </div>
      ${catCardsHtml}
      ${renderTaskManagerCard("d")}
    `;

    main.querySelectorAll(".day-pill").forEach(p => p.onclick = () => { state.selectedDay = p.dataset.iso; renderDayScreen(main); });
    document.getElementById("day-prev").onclick = () => { state.selectedDay = addDays(iso, -1); renderDayScreen(main); };
    document.getElementById("day-next").onclick = () => { if (iso < today) { state.selectedDay = addDays(iso, 1); renderDayScreen(main); } };
    document.getElementById("btn-open-muhasabah").onclick = () => { state.tab = "muhasabah"; renderHeaderAndNav(); renderCurrentTab(); };
    main.querySelectorAll(".task-check").forEach(b => b.onclick = () => toggleDone("d", iso, b.dataset.id));
    wireTaskManagerEvents(main, "d");
  }

  // --- الشاشة 3: الأسبوع ---
  function renderWeekScreen(main) {
    const sat = state.selectedWeekSat;
    const fri = addDays(sat, 6);
    const curSat = getSaturdayIso(new Date());
    const fmt = (s) => toAr(new Intl.DateTimeFormat("ar-SA", { day: "numeric", month: "long" }).format(isoToDate(s)));
    const st = getPeriodStats(state.data, "w", sat);
    const doneSet = new Set(state.data.done["w" + sat] || []);
    const list = state.data.tasks.filter(t => t.k === "w");
    const editing = state.editMode.w && !isReadOnly();

    const rowsHtml = list.map(t => editing
      ? `<div class="task-row" style="gap:6px;"><input class="input edit-task-name" data-id="${t.id}" value="${esc(t.t)}" style="padding:7px 10px;" /><button class="btn btn-danger btn-sm btn-del-task" data-id="${t.id}" type="button">${state.confirmDeleteId === t.id ? "تأكيد الحذف" : "حذف"}</button></div>`
      : `<div class="task-row"><button class="task-check ${doneSet.has(t.id) ? "checked" : ""}" data-id="${t.id}" type="button" ${isReadOnly() ? "disabled" : ""}>${doneSet.has(t.id) ? "✓" : ""}</button><span class="task-text ${doneSet.has(t.id) ? "done" : ""}">${esc(t.t)}</span></div>`
    ).join("");

    main.innerHTML = `
      <div class="date-nav">
        <button class="date-nav-btn" id="wk-prev" type="button">‹</button>
        <div class="date-nav-label">أسبوع ${fmt(sat)}<div style="font-size:0.78rem;color:var(--muted);">إلى ${fmt(fri)}</div></div>
        <button class="date-nav-btn" id="wk-next" type="button" ${sat >= curSat ? "disabled" : ""}>›</button>
      </div>
      <div class="card">
        <div style="display:flex;justify-content:space-between;font-weight:600;">
          <span>أنجزت ${toAr(st.doneCount)} من ${toAr(st.total)}</span>
          <span style="color:var(--gold-text);">${toAr(st.pct)}٪</span>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${st.pct}%;"></div></div>
      </div>
      <div class="card"><div class="card-title">المهام الأسبوعية</div>${rowsHtml || '<div style="color:var(--muted);">لا توجد مهام أسبوعية</div>'}</div>
      ${renderTaskManagerCard("w")}
    `;

    document.getElementById("wk-prev").onclick = () => { state.selectedWeekSat = addDays(sat, -7); renderWeekScreen(main); };
    document.getElementById("wk-next").onclick = () => { if (sat < curSat) { state.selectedWeekSat = addDays(sat, 7); renderWeekScreen(main); } };
    main.querySelectorAll(".task-check").forEach(b => b.onclick = () => toggleDone("w", sat, b.dataset.id));
    wireTaskManagerEvents(main, "w");
  }

  // --- الشاشة 4: الشهر ---
  function renderMonthScreen(main) {
    const [y, m] = state.selectedMonth.split("-").map(Number);
    const curMonth = todayIso().slice(0, 7);
    const monthTitle = toAr(new Intl.DateTimeFormat("ar-SA", { month: "long", year: "numeric" }).format(new Date(y, m - 1, 1)));
    const st = getPeriodStats(state.data, "m", state.selectedMonth);
    const doneSet = new Set(state.data.done["m" + state.selectedMonth] || []);
    const list = state.data.tasks.filter(t => t.k === "m");
    const editing = state.editMode.m && !isReadOnly();

    const rowsHtml = list.map(t => editing
      ? `<div class="task-row" style="gap:6px;"><input class="input edit-task-name" data-id="${t.id}" value="${esc(t.t)}" style="padding:7px 10px;" /><button class="btn btn-danger btn-sm btn-del-task" data-id="${t.id}" type="button">${state.confirmDeleteId === t.id ? "تأكيد الحذف" : "حذف"}</button></div>`
      : `<div class="task-row"><button class="task-check ${doneSet.has(t.id) ? "checked" : ""}" data-id="${t.id}" type="button" ${isReadOnly() ? "disabled" : ""}>${doneSet.has(t.id) ? "✓" : ""}</button><span class="task-text ${doneSet.has(t.id) ? "done" : ""}">${esc(t.t)}</span></div>`
    ).join("");

    main.innerHTML = `
      <div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
        <div>
          <div style="font-family:'Amiri',serif;font-size:1.25rem;color:var(--gold-text);">تصدير جدول الشهر PDF</div>
          <div style="font-size:0.82rem;color:var(--muted);">صفحة واحدة A4 بالعرض مطابقة للجدول الورقي</div>
        </div>
        <button class="btn btn-primary" id="btn-export-pdf" style="width:auto;" type="button">تصدير PDF</button>
      </div>
      <div class="date-nav">
        <button class="date-nav-btn" id="mo-prev" type="button">‹</button>
        <div class="date-nav-label">${monthTitle}</div>
        <button class="date-nav-btn" id="mo-next" type="button" ${state.selectedMonth >= curMonth ? "disabled" : ""}>›</button>
      </div>
      <div class="card">
        <div style="display:flex;justify-content:space-between;font-weight:600;">
          <span>أنجزت ${toAr(st.doneCount)} من ${toAr(st.total)}</span>
          <span style="color:var(--gold-text);">${toAr(st.pct)}٪</span>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${st.pct}%;"></div></div>
      </div>
      <div class="card"><div class="card-title">المهام الشهرية</div>${rowsHtml || '<div style="color:var(--muted);">لا توجد مهام شهرية</div>'}</div>
      ${renderTaskManagerCard("m")}
    `;

    document.getElementById("mo-prev").onclick = () => {
      const dt = new Date(y, m - 2, 1);
      state.selectedMonth = `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}`;
      renderMonthScreen(main);
    };
    document.getElementById("mo-next").onclick = () => {
      if (state.selectedMonth < curMonth) {
        const dt = new Date(y, m, 1);
        state.selectedMonth = `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}`;
        renderMonthScreen(main);
      }
    };
    document.getElementById("btn-export-pdf").onclick = async () => {
      const btn = document.getElementById("btn-export-pdf");
      btn.disabled = true; btn.textContent = "جارٍ التصدير…";
      try {
        await window.MuhasabatiPDF.exportMonthlyPdf({ userName: activeUserName(), year: y, monthIdx: m - 1, data: state.data });
        showToast("✓ تم تحميل جدول الشهر PDF");
      } catch (_) {
        showToast("تعذّر إنشاء ملف PDF", true);
      } finally { btn.disabled = false; btn.textContent = "تصدير PDF"; }
    };
    main.querySelectorAll(".task-check").forEach(b => b.onclick = () => toggleDone("m", state.selectedMonth, b.dataset.id));
    wireTaskManagerEvents(main, "m");
  }

  // --- الشاشة 5: محاسبة (وقفة مع النفس) ---
  function renderMuhasabahScreen(main) {
    const iso = state.selectedDay;
    const dailyTasks = state.data.tasks.filter(t => t.k === "d");
    const doneSet = new Set(state.data.done["d" + iso] || []);
    const missed = dailyTasks.filter(t => !doneSet.has(t.id));
    const entry = state.data.ref[iso] || { g: "", b: "", n: "", ok: false };
    const ro = isReadOnly();

    main.innerHTML = `
      <div class="card" style="text-align:center;">
        <h2 style="font-size:1.7rem;color:var(--gold-text);">وقفة مع النفس</h2>
        <div style="color:var(--muted);font-size:0.9rem;">حاسب نفسك قبل أن تُحاسب · ${formatGregorianFull(iso)}</div>
      </div>
      <div class="card">
        <div class="card-title">ما فاتني اليوم</div>
        ${missed.length === 0
          ? `<div style="color:var(--gold-text);font-weight:600;">أتممت كل مهام اليوم، الحمد لله</div>`
          : missed.map(t => `<div style="padding:5px 0;color:var(--danger);font-size:0.9rem;">• ${esc(t.t)}</div>`).join("")}
      </div>
      <div class="card">
        <div class="field"><label>ما أحسنت فيه، وأحمد الله عليه</label><textarea id="ref-g" rows="3" ${ro ? "disabled" : ""}>${esc(entry.g)}</textarea></div>
        <div class="field"><label>ما قصّرت فيه، وأستغفر الله منه</label><textarea id="ref-b" rows="3" ${ro ? "disabled" : ""}>${esc(entry.b)}</textarea></div>
        <div class="field"><label>نيّتي وعزمي لغدٍ</label><textarea id="ref-n" rows="3" ${ro ? "disabled" : ""}>${esc(entry.n)}</textarea></div>
        ${!ro ? `<button class="btn ${entry.ok ? "btn-secondary" : "btn-primary"}" id="btn-ref-ok" type="button" style="width:100%;">${entry.ok ? "✓ تمّت المحاسبة (إلغاء)" : "تمّت المحاسبة"}</button>` : ""}
      </div>
      ${!ro ? `
      <div class="card">
        <div class="card-title">التذكير اليومي</div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
            <input type="checkbox" id="rem-on" ${state.data.rem.on ? "checked" : ""} />
            <span>تفعيل التذكير اليومي قبل النوم</span>
          </label>
          <input class="input" type="time" id="rem-time" value="${esc(state.data.rem.time || "21:30")}" style="width:130px;" />
        </div>
      </div>` : ""}
    `;

    if (!ro) {
      const bindArea = (id, key) => {
        document.getElementById(id).oninput = (e) => {
          if (!state.data.ref[iso]) state.data.ref[iso] = { g: "", b: "", n: "", ok: false };
          state.data.ref[iso][key] = e.target.value;
          scheduleSave();
        };
      };
      bindArea("ref-g", "g");
      bindArea("ref-b", "b");
      bindArea("ref-n", "n");

      document.getElementById("btn-ref-ok").onclick = () => {
        if (!state.data.ref[iso]) state.data.ref[iso] = { g: "", b: "", n: "", ok: false };
        state.data.ref[iso].ok = !state.data.ref[iso].ok;
        scheduleSave();
        if (state.data.ref[iso].ok) {
          showToast("تمّت المحاسبة، تقبّل الله منك");
          document.getElementById("reminder-bar").classList.add("hidden");
        }
        renderMuhasabahScreen(main);
      };

      document.getElementById("rem-on").onchange = async (e) => {
        state.data.rem.on = e.target.checked;
        if (e.target.checked && "Notification" in window && Notification.permission === "default") {
          try { await Notification.requestPermission(); } catch (_) {}
        }
        scheduleSave();
        checkDailyReminder();
      };
      document.getElementById("rem-time").onchange = (e) => {
        state.data.rem.time = e.target.value || "21:30";
        scheduleSave();
        checkDailyReminder();
      };
    }
  }

  // --- الشاشة 6: إحصاء ---
  function renderStatsScreen(main) {
    const metrics = computeSummaryMetrics(state.data);
    const today = todayIso();
    const wkSt = getPeriodStats(state.data, "w", getSaturdayIso(new Date()));
    const moSt = getPeriodStats(state.data, "m", today.slice(0, 7));

    // أعمدة 14 يومًا
    const barsHtml = Array.from({ length: 14 }, (_, i) => {
      const iso = addDays(today, -(13 - i));
      const hasLog = (state.data.done["d" + iso] || []).length > 0;
      const st = getPeriodStats(state.data, "d", iso);
      const h = hasLog ? Math.max(8, Math.round((st.pct / 100) * 110)) : 8;
      return `
        <div class="bar-col" title="${iso}: ${toAr(st.pct)}٪">
          <div class="bar-fill ${hasLog ? "" : "empty"}" style="height:${h}px;"></div>
          <span class="bar-lbl">${toAr(isoToDate(iso).getDate())}</span>
        </div>`;
    }).join("");

    // نسبة كل مهمة يومية خلال 30 يومًا
    const firstLog = getFirstRecordedDate(state.data);
    let totalDays = 0;
    const validDays = [];
    for (let i = 0; i < 30; i++) {
      const iso = addDays(today, -i);
      if (firstLog && iso >= firstLog) { validDays.push(iso); totalDays++; }
    }
    const taskRates = state.data.tasks.filter(t => t.k === "d").map(t => {
      const doneCnt = validDays.filter(d => (state.data.done["d" + d] || []).includes(t.id)).length;
      return { name: t.t, pct: totalDays > 0 ? Math.round((doneCnt / totalDays) * 100) : 0 };
    });
    const least5 = [...taskRates].sort((a, b) => a.pct - b.pct).slice(0, 5);
    const top3 = [...taskRates].sort((a, b) => b.pct - a.pct).slice(0, 3);

    const rateRow = (item) => `
      <div style="margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;font-size:0.86rem;"><span>${esc(item.name)}</span><span style="color:var(--gold-text);">${toAr(item.pct)}٪</span></div>
        <div class="progress-track"><div class="progress-fill" style="width:${item.pct}%;"></div></div>
      </div>`;

    main.innerHTML = `
      <div class="stats-grid-3">
        <div class="stat-mini"><div class="stat-val">${toAr(metrics.avg30)}٪</div><div class="stat-lbl">متوسط الإنجاز</div></div>
        <div class="stat-mini"><div class="stat-val">${toAr(metrics.bestStreak)}</div><div class="stat-lbl">أطول سلسلة التزام</div></div>
        <div class="stat-mini"><div class="stat-val">${toAr(metrics.muhasabahDays)}</div><div class="stat-lbl">أيام المحاسبة</div></div>
      </div>
      <div class="card">
        <div class="card-title">آخر ١٤ يومًا</div>
        <div class="bar-chart">${barsHtml}</div>
      </div>
      <div class="card">
        <div class="card-title">الأسبوع والشهر</div>
        ${rateRow({ name: "إنجاز هذا الأسبوع", pct: wkSt.pct })}
        ${rateRow({ name: "إنجاز هذا الشهر", pct: moSt.pct })}
      </div>
      <div class="card"><div class="card-title">الأكثر تقصيرًا (٣٠ يومًا)</div>${least5.map(rateRow).join("") || '<div style="color:var(--muted);">لا توجد بيانات بعد</div>'}</div>
      <div class="card"><div class="card-title">الأكثر التزامًا (٣٠ يومًا)</div>${top3.map(rateRow).join("") || '<div style="color:var(--muted);">لا توجد بيانات بعد</div>'}</div>
      <button class="btn btn-primary" id="stats-pdf-btn" type="button">تصدير جدول الشهر PDF</button>
    `;

    document.getElementById("stats-pdf-btn").onclick = async () => {
      const now = new Date();
      await window.MuhasabatiPDF.exportMonthlyPdf({ userName: activeUserName(), year: now.getFullYear(), monthIdx: now.getMonth(), data: state.data });
      showToast("✓ تم تحميل جدول الشهر PDF");
    };
  }

  // --- الشاشة 7: السجل ---
  function renderHistoryScreen(main) {
    const today = todayIso();
    const recordedDays = [];
    for (let i = 0; i < 120; i++) {
      const iso = addDays(today, -i);
      const hasDone = (state.data.done["d" + iso] || []).length > 0;
      const hasRef = Boolean(state.data.ref[iso] && (state.data.ref[iso].ok || state.data.ref[iso].g || state.data.ref[iso].b || state.data.ref[iso].n));
      if (hasDone || hasRef) recordedDays.push(iso);
    }

    let detailHtml = "";
    if (state.selectedHistoryDay) {
      const d = state.selectedHistoryDay;
      const doneSet = new Set(state.data.done["d" + d] || []);
      const daily = state.data.tasks.filter(t => t.k === "d");
      const okList = daily.filter(t => doneSet.has(t.id));
      const missList = daily.filter(t => !doneSet.has(t.id));
      const r = state.data.ref[d] || {};
      detailHtml = `
        <div class="card" style="border-color:var(--gold);">
          <div class="card-title"><span>تفاصيل ${formatGregorianFull(d)}</span></div>
          <div style="font-weight:700;color:var(--gold-text);margin-bottom:6px;">ما أنجزته (${toAr(okList.length)})</div>
          <div style="margin-bottom:10px;font-size:0.86rem;">${okList.map(t => `✓ ${esc(t.t)}`).join(" · ") || "—"}</div>
          <div style="font-weight:700;color:var(--danger);margin-bottom:6px;">ما قصّرت فيه (${toAr(missList.length)})</div>
          <div style="margin-bottom:10px;font-size:0.86rem;color:var(--danger);">${missList.map(t => `• ${esc(t.t)}`).join(" · ") || "لا يوجد تقصير"}</div>
          ${(r.g || r.b || r.n) ? `
            <div style="border-top:1px solid var(--border);padding-top:10px;font-size:0.86rem;">
              ${r.g ? `<p><strong>أحسنت فيه:</strong> ${esc(r.g)}</p>` : ""}
              ${r.b ? `<p><strong>قصّرت فيه:</strong> ${esc(r.b)}</p>` : ""}
              ${r.n ? `<p><strong>نيّتي لغدٍ:</strong> ${esc(r.n)}</p>` : ""}
            </div>` : ""}
          <div style="display:flex;gap:8px;margin-top:12px;">
            <button class="btn btn-primary btn-sm" id="hist-open-muh" style="width:auto;" type="button">فتح وقفة المحاسبة</button>
            <button class="btn btn-secondary btn-sm" id="hist-open-day" type="button">فتح اليوم</button>
          </div>
        </div>`;
    }

    const listHtml = recordedDays.map(iso => {
      const st = getPeriodStats(state.data, "d", iso);
      const refOk = Boolean(state.data.ref[iso]?.ok);
      return `
        <div class="card hist-row" data-iso="${iso}" style="cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:10px;">
          <div style="flex:1;">
            <div style="font-weight:600;font-size:0.9rem;">${formatGregorianFull(iso)}</div>
            <div style="font-size:0.78rem;color:var(--muted);">${refOk ? "محاسبة ✓" : "بدون محاسبة"}</div>
            <div class="progress-track" style="max-width:160px;height:6px;"><div class="progress-fill" style="width:${st.pct}%;"></div></div>
          </div>
          <strong style="color:var(--gold-text);">${toAr(st.pct)}٪</strong>
        </div>`;
    }).join("");

    main.innerHTML = detailHtml + (listHtml || `<div class="card" style="text-align:center;color:var(--muted);">لا توجد أيام مسجّلة خلال آخر ١٢٠ يومًا</div>`);

    main.querySelectorAll(".hist-row").forEach(el => {
      el.onclick = () => { state.selectedHistoryDay = el.dataset.iso; renderHistoryScreen(main); };
    });
    const bm = document.getElementById("hist-open-muh");
    if (bm) bm.onclick = () => { state.selectedDay = state.selectedHistoryDay; state.tab = "muhasabah"; renderHeaderAndNav(); renderCurrentTab(); };
    const bd = document.getElementById("hist-open-day");
    if (bd) bd.onclick = () => { state.selectedDay = state.selectedHistoryDay; state.tab = "day"; renderHeaderAndNav(); renderCurrentTab(); };
  }

  // --- الشاشة 8: الأعضاء (للشيخ والمشرف فقط) ---
  async function renderMembersScreen(main) {
    main.innerHTML = `<div class="card" style="text-align:center;color:var(--muted);">جارٍ تحميل قائمة الأعضاء…</div>`;
    try {
      state.membersCache = await API.fetchAllMembers();
      if (state.myProfile.role === "admin") {
        const inv = await API.adminFetchInvitesAndSettings();
        state.invitesCache = inv.invites;
        state.openSignup = inv.openSignup;
      }
    } catch (e) {
      main.innerHTML = `<div class="auth-error">${esc(e.message)}</div>`;
      return;
    }

    const enriched = state.membersCache.map(m => {
      const pData = normalizeData(m.progress?.data);
      const metrics = computeSummaryMetrics(pData);
      const lastDate = getLastRecordedDate(pData);
      let lastLabel = "لم يبدأ";
      if (lastDate) {
        const diff = Math.round((isoToDate(todayIso()) - isoToDate(lastDate)) / 86400000);
        lastLabel = diff === 0 ? "اليوم" : (diff === 1 ? "أمس" : `قبل ${toAr(diff)} يومًا`);
      }
      let levelLabel = "لم يبدأ", badgeCls = "badge-muted";
      if (metrics.hasData) {
        if (metrics.avg30 >= 85) { levelLabel = "ممتاز"; badgeCls = "badge-gold"; }
        else if (metrics.avg30 >= 65) { levelLabel = "جيد"; badgeCls = "badge-gold"; }
        else if (metrics.avg30 >= 40) { levelLabel = "متوسط"; badgeCls = "badge-muted"; }
        else { levelLabel = "يحتاج متابعة"; badgeCls = "badge-danger"; }
      }
      return { ...m, metrics, lastLabel, levelLabel, badgeCls };
    }).sort((a, b) => a.metrics.avg30 - b.metrics.avg30);

    const followRows = enriched.map(m => `
      <div class="task-row member-open-row" data-id="${m.id}" style="cursor:pointer;">
        <div style="flex:1;">
          <div style="font-weight:700;">${esc(m.name)}</div>
          <div style="font-size:0.78rem;color:var(--muted);">${ROLE_LABELS[m.role] || m.role} · آخر نشاط: ${m.lastLabel} · محاسبة ${toAr(m.metrics.muhasabahDays)}</div>
        </div>
        <span class="badge ${m.badgeCls}">${m.levelLabel}</span>
        <strong style="color:var(--gold-text);min-width:40px;text-align:left;">${toAr(m.metrics.avg30)}٪</strong>
      </div>`).join("");

    let adminHtml = "";
    if (state.myProfile.role === "admin") {
      const manageRows = state.membersCache.map(m => {
        const isSelf = m.id === state.myProfile.id;
        return `
          <div class="task-row" style="flex-wrap:wrap;gap:6px;">
            <input class="input adm-name" data-id="${m.id}" value="${esc(m.name)}" style="flex:2;min-width:130px;padding:7px 10px;" />
            <select class="adm-role" data-id="${m.id}" ${isSelf ? "disabled" : ""} style="flex:1;min-width:95px;padding:7px;">
              <option value="member" ${m.role === "member" ? "selected" : ""}>عضو</option>
              <option value="sheikh" ${m.role === "sheikh" ? "selected" : ""}>شيخ</option>
              <option value="admin" ${m.role === "admin" ? "selected" : ""}>مشرف</option>
            </select>
            <button class="btn btn-secondary btn-sm adm-save" data-id="${m.id}" type="button">حفظ</button>
            ${!isSelf ? `<button class="btn btn-danger btn-sm adm-del" data-id="${m.id}" type="button">حذف</button>` : ""}
          </div>`;
      }).join("");

      const inviteRows = state.invitesCache.map(inv => `
        <div class="task-row">
          <div style="flex:1;">
            <strong style="color:var(--gold-text);letter-spacing:1px;">${esc(inv.code)}</strong>
            <span style="font-size:0.8rem;color:var(--muted);"> · ${ROLE_LABELS[inv.role] || inv.role} ${inv.label ? "· " + esc(inv.label) : ""}</span>
          </div>
          <button class="btn btn-secondary btn-sm inv-copy" data-code="${esc(inv.code)}" type="button">نسخ</button>
          <button class="btn btn-danger btn-sm inv-del" data-code="${esc(inv.code)}" type="button">حذف</button>
        </div>`).join("");

      adminHtml = `
        <div class="card">
          <div class="card-title">إدارة الأعضاء (للمشرف)</div>
          ${manageRows}
        </div>
        <div class="card">
          <div class="card-title">دعوات التسجيل (لمرة واحدة)</div>
          <label style="display:flex;align-items:center;gap:8px;margin-bottom:14px;cursor:pointer;">
            <input type="checkbox" id="chk-open-signup" ${state.openSignup ? "checked" : ""} />
            <span>السماح بالتسجيل دون رمز دعوة</span>
          </label>
          <form id="form-new-invite" style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
            <select id="inv-role" style="width:110px;">
              <option value="member">عضو</option>
              <option value="sheikh">شيخ</option>
              <option value="admin">مشرف</option>
            </select>
            <input class="input" id="inv-label" placeholder="ملاحظة اختيارية (مثلاً: اسم العضو)" style="flex:1;min-width:150px;" />
            <button class="btn btn-primary" type="submit" style="width:auto;">إنشاء رمز</button>
          </form>
          ${inviteRows || '<div style="color:var(--muted);font-size:0.86rem;">لا توجد دعوات معلّقة</div>'}
        </div>`;
    }

    main.innerHTML = `
      <div class="card">
        <div class="card-title">متابعة الأعضاء (من الأقل إلى الأعلى التزامًا)</div>
        ${followRows}
      </div>
      ${adminHtml}
    `;

    main.querySelectorAll(".member-open-row").forEach(row => {
      row.onclick = async () => {
        const target = state.membersCache.find(m => m.id === row.dataset.id);
        if (!target) return;
        state.targetUser = target.id === state.myProfile.id ? null : { id: target.id, name: target.name, role: target.role };
        await loadActiveUserProgress(false);
        state.tab = "day";
        renderHeaderAndNav();
        renderCurrentTab();
      };
    });

    if (state.myProfile.role === "admin") {
      main.querySelectorAll(".adm-save").forEach(btn => {
        btn.onclick = async () => {
          const id = btn.dataset.id;
          const name = main.querySelector(`.adm-name[data-id="${id}"]`).value;
          const role = main.querySelector(`.adm-role[data-id="${id}"]`).value;
          try {
            await API.adminUpdateMember(id, name, role);
            showToast("✓ تم تحديث بيانات العضو");
            renderMembersScreen(main);
          } catch (e) { showToast(e.message, true); }
        };
      });
      main.querySelectorAll(".adm-del").forEach(btn => {
        btn.onclick = async () => {
          if (!confirm("هل أنت متأكد من حذف هذا العضو وجميع بياناته نهائيًا؟")) return;
          try {
            await API.adminDeleteMember(btn.dataset.id);
            showToast("✓ تم حذف العضو");
            renderMembersScreen(main);
          } catch (e) { showToast(e.message, true); }
        };
      });
      document.getElementById("chk-open-signup").onchange = async (e) => {
        try {
          await API.adminSetOpenSignup(e.target.checked);
          showToast("✓ تم تحديث إعداد التسجيل");
        } catch (err) { showToast(err.message, true); }
      };
      document.getElementById("form-new-invite").onsubmit = async (e) => {
        e.preventDefault();
        try {
          const code = await API.adminCreateInvite(document.getElementById("inv-role").value, document.getElementById("inv-label").value);
          showToast(`✓ تم إنشاء الرمز: ${code}`);
          renderMembersScreen(main);
        } catch (err) { showToast(err.message, true); }
      };
      main.querySelectorAll(".inv-copy").forEach(b => {
        b.onclick = () => { navigator.clipboard?.writeText(b.dataset.code); showToast("✓ تم نسخ الرمز"); };
      });
      main.querySelectorAll(".inv-del").forEach(b => {
        b.onclick = async () => { await API.adminDeleteInvite(b.dataset.code); renderMembersScreen(main); };
      });
    }
  }

  // --- شريط التذكير اليومي وإشعار المتصفح ---
  function checkDailyReminder() {
    if (!state.session || state.targetUser) return;
    const rem = state.data.rem || { on: false, time: "21:30" };
    const today = todayIso();
    const bar = document.getElementById("reminder-bar");
    const doneToday = Boolean(state.data.ref[today]?.ok);
    if (!rem.on || doneToday || state.reminderSnoozedDay === today) {
      bar.classList.add("hidden");
      return;
    }
    const [hh, mm] = (rem.time || "21:30").split(":").map(Number);
    const now = new Date();
    const reached = now.getHours() > hh || (now.getHours() === hh && now.getMinutes() >= mm);
    if (reached) {
      bar.classList.remove("hidden");
      if ("Notification" in window && Notification.permission === "granted" && state.reminderNotifiedDay !== today) {
        state.reminderNotifiedDay = today;
        try { new Notification("محاسبتي", { body: "حان وقت محاسبة النفس قبل النوم" }); } catch (_) {}
      }
    } else {
      bar.classList.add("hidden");
    }
  }

  // --- الأحداث العامة ودورة الحياة ---
  document.getElementById("btn-logout").onclick = async () => {
    await flushSave(false);
    await API.signOut();
    state.session = null;
    state.myProfile = null;
    state.targetUser = null;
    state.authMode = "login";
    renderAuth();
  };

  document.getElementById("btn-impersonate-back").onclick = async () => {
    await flushSave(false);
    state.targetUser = null;
    await loadActiveUserProgress(false);
    state.tab = "members";
    renderHeaderAndNav();
    renderCurrentTab();
  };

  document.getElementById("btn-rem-start").onclick = () => {
    document.getElementById("reminder-bar").classList.add("hidden");
    state.selectedDay = todayIso();
    state.tab = "muhasabah";
    renderHeaderAndNav();
    renderCurrentTab();
  };

  document.getElementById("btn-rem-later").onclick = () => {
    state.reminderSnoozedDay = todayIso();
    document.getElementById("reminder-bar").classList.add("hidden");
  };

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushSave(false);
    else refreshFromServerSilently();
  });
  window.addEventListener("pagehide", () => flushSave(false));
  setInterval(() => { refreshFromServerSilently(); checkDailyReminder(); }, 60000);

  // بدء التشغيل
  (async function init() {
    if (API.isConfigured) {
      API.onAuthStateChange((event) => {
        if (event === "PASSWORD_RECOVERY") {
          state.authMode = "recovery";
          renderAuth("", "أدخل كلمة المرور الجديدة لتأكيد الاستعادة.");
        }
      });
    }
    const session = await API.getSession();
    if (session) {
      try { await bootstrapAuthenticatedUser(); }
      catch (_) { renderAuth(); }
    } else {
      renderAuth();
    }
  })();
})();
