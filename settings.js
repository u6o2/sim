(() => {
  "use strict";

  const app = window.simSell;
  const officeForm = document.querySelector("#office-form");
  const passwordForm = document.querySelector("#password-form");
  const supportForm = document.querySelector("#support-form");

  function showTrialStatus() {
    const expires = app.profile && app.profile.trial_ends_at ? new Date(app.profile.trial_ends_at) : null;
    const validDate = expires && !Number.isNaN(expires.getTime());
    const remaining = validDate ? Math.ceil((expires.getTime() - Date.now()) / 86400000) : 0;
    document.querySelector("#settings-trial-end").textContent = validDate
      ? new Intl.DateTimeFormat("ar-IQ", { year: "numeric", month: "long", day: "numeric" }).format(expires)
      : "غير متاح";
    document.querySelector("#subscription-status").textContent = remaining > 0
      ? `تجربة مجانية · ${remaining} يوم`
      : "انتهت التجربة";
    document.querySelector("#subscription-help").textContent = remaining > 0
      ? "يمكنك إرسال طلب اشتراك للإدارة قبل انتهاء التجربة."
      : "انتهت الفترة التجريبية؛ أرسل طلب اشتراك للإدارة.";
  }

  officeForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const officeName = officeForm.elements.office_name.value.trim();
    if (!officeName) return;
    try {
      await app.saveSettings({ office_name: officeName });
      app.notify("تم حفظ اسم المكتب.");
    } catch (error) {
      app.notify(error.message, "error");
    }
  });

  document.querySelector("#theme-select").addEventListener("change", async (event) => {
    const previousTheme = app.settings.theme;
    app.applyTheme(event.target.value);
    try {
      await app.saveSettings({ theme: app.settings.theme });
      app.notify("تم حفظ الثيم.");
    } catch (error) {
      app.applyTheme(previousTheme);
      app.notify(error.message, "error");
    }
  });

  passwordForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const values = new FormData(passwordForm);
    if (values.get("password") !== values.get("password_confirmation")) {
      app.notify("كلمتا المرور غير متطابقتين.", "error");
      return;
    }
    const button = passwordForm.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const { error } = await app.client.auth.updateUser({ password: values.get("password") });
      if (error) throw error;
      passwordForm.reset();
      app.notify("تم تحديث كلمة المرور.");
    } catch (error) {
      app.notify(app.authError(error), "error");
    } finally {
      button.disabled = false;
    }
  });

  supportForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const values = new FormData(supportForm);
    const button = supportForm.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const { error } = await app.client.from("support_requests").insert({
        user_id: app.user.id,
        subject: values.get("subject").trim(),
        message: values.get("message").trim()
      });
      if (error) throw error;
      supportForm.reset();
      app.notify("تم حفظ طلبك للدعم.");
    } catch (error) {
      app.notify(error.message || "تعذر إرسال الرسالة. تحقق من إعدادات قاعدة البيانات.", "error");
    } finally {
      button.disabled = false;
    }
  });

  document.querySelector("#request-subscription").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const { error } = await app.client.from("subscription_requests").insert({ user_id: app.user.id });
      if (error) throw error;
      app.notify("تم تسجيل طلب الاشتراك، وسيظهر للإدارة في قاعدة البيانات.");
    } catch (error) {
      app.notify(error.message || "تعذر تسجيل طلب الاشتراك.", "error");
    } finally {
      button.disabled = false;
    }
  });

  document.querySelector("#settings-signout").addEventListener("click", () => app.signOut());

  document.querySelector("#delete-account").addEventListener("click", async (event) => {
    const confirmed = window.confirm("هل أنت متأكد من حذف حسابك؟ سيتم حذف بيانات المكتب والخدمات والبيعات نهائياً، ولا يمكن التراجع عن ذلك.");
    if (!confirmed) return;
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const { error } = await app.client.functions.invoke("delete-account");
      if (error) throw error;
      await app.client.auth.signOut({ scope: "local" });
      window.location.replace("./index.html");
    } catch (error) {
      app.notify("لم يتم حذف الحساب. تأكد من نشر دالة delete-account على Supabase ثم حاول مجدداً.", "error");
    } finally {
      button.disabled = false;
    }
  });

  app.initApp().then((user) => {
    if (!user) return;
    officeForm.elements.office_name.value = app.settings.office_name;
    document.querySelector("#theme-select").value = app.settings.theme;
    showTrialStatus();
  }).catch((error) => app.notify(error.message, "error"));
})();
