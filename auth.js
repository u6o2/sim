(() => {
  "use strict";

  const app = window.simSell;
  const loginForm = document.querySelector("#login-form");
  const signupForm = document.querySelector("#signup-form");

  function showMode(mode) {
    document.querySelector("#auth-login-view").hidden = mode !== "login";
    document.querySelector("#auth-signup-view").hidden = mode !== "signup";
    app.clearNotice(document.querySelector("#auth-login-notice"));
    app.clearNotice(document.querySelector("#auth-signup-notice"));
  }

  function setBusy(form, busy, label) {
    const button = form.querySelector('button[type="submit"]');
    if (!button.dataset.originalHtml) button.dataset.originalHtml = button.innerHTML;
    button.disabled = busy;
    button.innerHTML = busy ? app.escapeHtml(label) : button.dataset.originalHtml;
  }

  document.querySelectorAll("[data-auth-mode]").forEach((button) => {
    button.addEventListener("click", () => showMode(button.dataset.authMode));
  });

  if (!app.client) {
    app.showNotice(document.querySelector("#auth-login-notice"), "تعذر تحميل خدمة الحسابات. تحقق من اتصال الإنترنت.", "error");
  } else {
    app.client.auth.getSession().then(({ data, error }) => {
      if (error) {
        app.showNotice(document.querySelector("#auth-login-notice"), app.authError(error), "error");
      } else if (data.session) {
        window.location.replace("./new-sale.html");
      }
    }).catch((error) => {
      app.showNotice(document.querySelector("#auth-login-notice"), app.authError(error), "error");
    });
  }

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const notice = document.querySelector("#auth-login-notice");
    app.clearNotice(notice);
    if (!app.client) {
      app.showNotice(notice, "خدمة الحسابات غير متاحة حالياً.", "error");
      return;
    }

    setBusy(loginForm, true, "جارٍ تسجيل الدخول...");
    const formData = new FormData(loginForm);
    try {
      const { error } = await app.client.auth.signInWithPassword({
        email: formData.get("email").trim(),
        password: formData.get("password")
      });
      if (error) throw error;
      window.location.assign("./new-sale.html");
    } catch (error) {
      app.showNotice(notice, app.authError(error), "error");
    } finally {
      setBusy(loginForm, false);
    }
  });

  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const notice = document.querySelector("#auth-signup-notice");
    app.clearNotice(notice);
    if (!app.client) {
      app.showNotice(notice, "خدمة الحسابات غير متاحة حالياً.", "error");
      return;
    }

    const formData = new FormData(signupForm);
    if (formData.get("password") !== formData.get("password_confirmation")) {
      app.showNotice(notice, "كلمتا المرور غير متطابقتين.", "error");
      return;
    }

    const redirectTo = window.location.protocol === "file:"
      ? undefined
      : new URL("./confirm-email.html", window.location.href).href;
    setBusy(signupForm, true, "جارٍ إنشاء الحساب...");
    try {
      const { data, error } = await app.client.auth.signUp({
        email: formData.get("email").trim(),
        password: formData.get("password"),
        options: {
          data: {
            full_name: formData.get("full_name").trim(),
            phone: formData.get("phone").trim() || null
          },
          ...(redirectTo ? { emailRedirectTo: redirectTo } : {})
        }
      });
      if (error) throw error;

      if (data.session && data.user) {
        window.location.assign("./new-sale.html");
      } else {
        app.showNotice(notice, "تم إنشاء الحساب. افتح رسالة البريد لتأكيد حسابك؛ رابط التفعيل يفتح صفحة تأكيد مستقلة.");
      }
    } catch (error) {
      app.showNotice(notice, app.authError(error), "error");
    } finally {
      setBusy(signupForm, false);
    }
  });
})();
