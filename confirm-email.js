(() => {
  "use strict";

  const app = window.simSell;
  const title = document.querySelector("#confirmation-title");
  const description = document.querySelector("#confirmation-description");
  const icon = document.querySelector("#confirmation-icon");
  const notice = document.querySelector("#confirmation-notice");
  const action = document.querySelector("#confirmation-action");

  function showSuccess() {
    icon.textContent = "✓";
    title.textContent = "تم تأكيد بريدك الإلكتروني";
    description.textContent = "حسابك جاهز. تقدر الآن الدخول وإدارة مبيعاتك.";
    action.href = "./new-sale.html";
    action.textContent = "الانتقال إلى لوحة التحكم";
    app.clearNotice(notice);
  }

  function showFailure(message) {
    icon.textContent = "!";
    title.textContent = "تعذر تأكيد البريد";
    description.textContent = "قد يكون رابط التأكيد غير صالح أو انتهت صلاحيته.";
    app.showNotice(notice, message || "ارجع لصفحة الدخول واطلب رابط تأكيد جديداً.", "error");
    action.href = "./index.html";
    action.textContent = "العودة لتسجيل الدخول";
  }

  if (!app.client) {
    showFailure("تعذر الاتصال بخدمة الحسابات. تحقق من الإنترنت وأعد فتح رابط التفعيل.");
    return;
  }

  const hashParams = new URLSearchParams(window.location.hash.slice(1));
  const queryParams = new URLSearchParams(window.location.search);
  const authError = hashParams.get("error_description")
    || queryParams.get("error_description")
    || queryParams.get("error");

  if (authError) {
    showFailure(authError);
    return;
  }

  app.client.auth.onAuthStateChange((event, session) => {
    if ((event === "SIGNED_IN" || event === "INITIAL_SESSION") && session) showSuccess();
  });

  app.client.auth.getSession().then(({ data, error }) => {
    if (error) {
      showFailure(app.authError(error));
    } else if (data.session) {
      showSuccess();
    } else {
      showFailure("لم نجد جلسة مفعّلة لهذا الرابط. افتح رابط التأكيد الأصلي أو سجّل الدخول إذا سبق أن أكدت بريدك.");
    }
  }).catch((error) => {
    showFailure(app.authError(error));
  });
})();
