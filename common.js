(() => {
  "use strict";

  const SUPABASE_URL = "https://djdougbeycavarvbkhtt.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_gJJtjJkM-xKjpM-nLM34Tw_2VNYtfKY";
  const NAV_ITEMS = [
    { page: "new-sale", href: "./new-sale.html", label: "بيع خط جديد", icon: "＋" },
    { page: "sales", href: "./sales.html", label: "البيعات", icon: "▤" },
    { page: "services", href: "./services.html", label: "الخدمات والأسعار", icon: "◈" },
    { page: "settings", href: "./settings.html", label: "الإعدادات", icon: "⚙" }
  ];

  const app = {
    client: window.supabase && window.supabase.createClient
      ? window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)
      : null,
    user: null,
    profile: null,
    settings: { office_name: "مكتبي", theme: "light" },
    toastTimer: null,

    escapeHtml(value) {
      return String(value == null ? "" : value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#39;"
      })[character]);
    },

    numeric(value) {
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : 0;
    },

    money(value) {
      return `${Math.round(this.numeric(value)).toLocaleString("ar-IQ")} د.ع`;
    },

    profitFor(item, price) {
      return this.numeric(price) + this.numeric(item.monthly_return) + this.numeric(item.gb_credit_value)
        - this.numeric(item.line_cost) - this.numeric(item.recharge_amount);
    },

    carrierName(carrier) {
      return carrier === "zain_iraq" ? "زين العراق" : "آسياسيل";
    },

    carrierClass(carrier) {
      return carrier === "zain_iraq" ? "carrier-pill carrier-zain" : "carrier-pill";
    },

    showNotice(element, message, type) {
      if (!element) return;
      element.textContent = message;
      if (type) element.dataset.type = type;
      else delete element.dataset.type;
      element.hidden = false;
    },

    clearNotice(element) {
      if (!element) return;
      element.textContent = "";
      element.hidden = true;
      delete element.dataset.type;
    },

    notify(message, type) {
      const notice = document.querySelector("#app-notice");
      this.showNotice(notice, message, type);
      window.clearTimeout(this.toastTimer);
      this.toastTimer = window.setTimeout(() => {
        notice.hidden = true;
      }, 6500);
      notice.scrollIntoView({ behavior: "smooth", block: "nearest" });
    },

    authError(error) {
      const message = error && error.message ? error.message : "";
      if (/invalid login credentials/i.test(message)) return "البريد الإلكتروني أو كلمة المرور غير صحيحة.";
      if (/email not confirmed/i.test(message)) return "أكد بريدك الإلكتروني من الرسالة التي وصلتك، ثم سجّل الدخول.";
      if (/user already registered/i.test(message)) return "هذا البريد مسجل مسبقاً. سجّل الدخول بدلاً من ذلك.";
      if (/password should be at least/i.test(message)) return "كلمة المرور قصيرة جداً؛ استخدم 8 أحرف على الأقل.";
      if (/failed to fetch|network/i.test(message)) return "تعذر الاتصال بالخدمة. تحقق من الإنترنت وحاول مرة أخرى.";
      return message || "تعذر إكمال العملية. حاول مرة أخرى.";
    },

    renderLayout() {
      const page = document.body.dataset.page;
      const sidebar = document.querySelector("#sidebar");
      const header = document.querySelector("#app-header");
      sidebar.innerHTML = `
        <a class="brand sidebar-brand" href="./new-sale.html" aria-label="SimSell">
          <span class="brand-icon" aria-hidden="true">S</span><span>Sim<span class="brand-accent">Sell</span></span>
        </a>
        <div class="sidebar-label">القائمة الرئيسية</div>
        <nav class="side-nav" aria-label="القائمة الرئيسية">
          ${NAV_ITEMS.map((item) => `<a class="nav-link${item.page === page ? " active" : ""}" href="${item.href}"${item.page === page ? ' aria-current="page"' : ""}>
            <span class="nav-symbol" aria-hidden="true">${item.icon}</span><span>${item.label}</span>
          </a>`).join("")}
        </nav>
        <div class="sidebar-bottom">
          <div class="sidebar-user">
            <span class="avatar" id="user-avatar">س</span>
            <span class="sidebar-user-copy"><strong id="sidebar-office-name">مكتبي</strong><small id="sidebar-user-email"></small></span>
          </div>
          <button class="nav-link signout-link" id="signout-button" type="button"><span class="nav-symbol" aria-hidden="true">↪</span><span>تسجيل الخروج</span></button>
        </div>`;
      header.innerHTML = `
        <button id="menu-button" class="icon-button menu-button" type="button" aria-label="فتح القائمة" aria-expanded="false">☰</button>
        <div><div class="topbar-eyebrow">مساحة العمل</div><strong id="topbar-office-name">مكتبي</strong></div>
        <div class="topbar-end"><span id="topbar-date"></span><span class="topbar-avatar" id="topbar-avatar">س</span></div>`;

      document.querySelector("#menu-button").addEventListener("click", () => {
        const isOpen = !sidebar.classList.contains("open");
        sidebar.classList.toggle("open", isOpen);
        document.querySelector("#sidebar-scrim").hidden = !isOpen;
        document.querySelector("#menu-button").setAttribute("aria-expanded", String(isOpen));
      });
      document.querySelector("#sidebar-scrim").addEventListener("click", () => this.closeSidebar());
      document.querySelector("#signout-button").addEventListener("click", () => this.signOut());

      document.querySelector("#topbar-date").textContent = new Intl.DateTimeFormat("ar-IQ", {
        weekday: "long", day: "numeric", month: "long"
      }).format(new Date());
      document.querySelector("#sidebar-user-email").textContent = this.user.email || "";
      this.updateOfficeName(this.settings.office_name);
      this.applyTheme(this.settings.theme);
    },

    closeSidebar() {
      document.querySelector("#sidebar").classList.remove("open");
      document.querySelector("#sidebar-scrim").hidden = true;
      const menu = document.querySelector("#menu-button");
      if (menu) menu.setAttribute("aria-expanded", "false");
    },

    updateOfficeName(name) {
      const officeName = name || "مكتبي";
      this.settings.office_name = officeName;
      const sidebarName = document.querySelector("#sidebar-office-name");
      if (!sidebarName) return;
      sidebarName.textContent = officeName;
      document.querySelector("#topbar-office-name").textContent = officeName;
      document.querySelector("#user-avatar").textContent = officeName.trim().charAt(0) || "س";
      document.querySelector("#topbar-avatar").textContent = officeName.trim().charAt(0) || "س";
    },

    applyTheme(theme) {
      this.settings.theme = theme === "dark" ? "dark" : "light";
      document.documentElement.dataset.theme = this.settings.theme;
      const selector = document.querySelector("#theme-select");
      if (selector) selector.value = this.settings.theme;
    },

    async initApp() {
      if (!this.client) {
        this.notify("تعذر تحميل خدمة الحسابات. تحقق من اتصال الإنترنت.", "error");
        return null;
      }

      const { data, error } = await this.client.auth.getSession();
      if (error) throw new Error(this.authError(error));
      if (!data.session) {
        window.location.replace("./index.html");
        return null;
      }

      this.user = data.session.user;
      const [profileResult, settingsResult] = await Promise.all([
        this.client.from("profiles")
          .select("full_name,phone,trial_started_at,trial_ends_at")
          .eq("id", this.user.id)
          .single(),
        this.client.from("user_settings")
          .select("office_name,theme")
          .eq("id", this.user.id)
          .maybeSingle()
      ]);

      if (profileResult.error) throw new Error("تعذر تحميل ملف الحساب. شغّل ملف setup-supabase.sql في Supabase أولاً.");
      if (settingsResult.error) throw new Error("تعذر تحميل إعدادات الحساب. تأكد من تطبيق تحديث قاعدة البيانات.");

      this.profile = profileResult.data;
      this.settings = settingsResult.data || { office_name: "مكتبي", theme: "light" };
      this.renderLayout();
      return this.user;
    },

    async saveSettings(changes) {
      const updated = {
        id: this.user.id,
        office_name: this.settings.office_name,
        theme: this.settings.theme,
        ...changes
      };
      const { error } = await this.client.from("user_settings").upsert(updated, { onConflict: "id" });
      if (error) throw new Error("تعذر حفظ الإعدادات. تحقق من صلاحيات قاعدة البيانات.");
      this.settings = { ...this.settings, ...changes };
      this.updateOfficeName(this.settings.office_name);
      this.applyTheme(this.settings.theme);
    },

    async signOut() {
      const { error } = await this.client.auth.signOut();
      if (error) {
        this.notify("تعذر تسجيل الخروج. حاول مرة أخرى.", "error");
        return;
      }
      window.location.replace("./index.html");
    }
  };

  window.simSell = app;
})();
