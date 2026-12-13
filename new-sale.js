(() => {
  "use strict";

  const app = window.simSell;
  const form = document.querySelector("#sale-form");
  const serviceSelect = document.querySelector("#sale-service");
  const salePrice = document.querySelector("#sale-price");
  let services = [];

  function localDate() {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }

  function updateProfitPreview() {
    const service = services.find((item) => item.id === serviceSelect.value);
    const preview = document.querySelector("#sale-profit-preview");
    const breakdown = document.querySelector("#sale-profit-breakdown");
    if (!service) {
      preview.textContent = "— د.ع";
      preview.className = "";
      breakdown.textContent = "اختر خدمة لعرض تفاصيل الحسبة.";
      return;
    }

    const price = salePrice.value === "" ? service.sale_price : salePrice.value;
    const profit = app.profitFor(service, price);
    preview.textContent = app.money(profit);
    preview.className = profit < 0 ? "profit-negative" : "";
    breakdown.textContent = `${app.money(price)} بيع + ${app.money(service.monthly_return)} راجع شهري + ${app.money(service.gb_credit_value)} رصيد GB − ${app.money(service.line_cost)} سعر الخط − ${app.money(service.recharge_amount)} رصيد معبأ`;
  }

  async function loadServices() {
    const { data, error } = await app.client.from("services")
      .select("id,service_name,carrier,line_cost,recharge_amount,monthly_return,gb_credit_value,sale_price")
      .eq("user_id", app.user.id)
      .order("created_at", { ascending: false });
    if (error) throw new Error("تعذر تحميل الخدمات المسجلة.");
    services = data || [];
    serviceSelect.innerHTML = '<option value="">اختر الخدمة المسجلة</option>' + services.map((service) =>
      `<option value="${app.escapeHtml(service.id)}">${app.escapeHtml(service.service_name)} · ${app.escapeHtml(app.carrierName(service.carrier))} · ${app.escapeHtml(app.money(service.sale_price))}</option>`
    ).join("");
    document.querySelector("#stat-services").textContent = services.length.toLocaleString("ar-IQ");
    document.querySelector("#no-services-hint").hidden = services.length > 0;
  }

  async function loadMonthlyStats() {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthStart = new Date(start.getTime() - start.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const monthlySales = [];
    const batchSize = 500;

    for (let offset = 0; ; offset += batchSize) {
      const { data, error } = await app.client.from("sales")
        .select("id,net_profit")
        .eq("user_id", app.user.id)
        .gte("sold_at", monthStart)
        .order("sold_at", { ascending: false })
        .range(offset, offset + batchSize - 1);
      if (error) throw new Error("تعذر تحميل إحصائيات هذا الشهر.");
      monthlySales.push(...(data || []));
      if (!data || data.length < batchSize) break;
    }

    document.querySelector("#stat-month-sales").textContent = monthlySales.length.toLocaleString("ar-IQ");
    document.querySelector("#stat-month-profit").textContent = app.money(
      monthlySales.reduce((sum, sale) => sum + app.numeric(sale.net_profit), 0)
    );
  }

  async function saveSale(event) {
    event.preventDefault();
    const service = services.find((item) => item.id === serviceSelect.value);
    if (!service) {
      app.notify("اختر خدمة مسجلة قبل حفظ البيع.", "error");
      return;
    }

    const values = new FormData(form);
    const price = Number(values.get("sale_price"));
    if (!Number.isSafeInteger(price) || price < 0) {
      app.notify("أدخل سعر بيع صحيحاً بالدينار.", "error");
      return;
    }

    const record = {
      user_id: app.user.id,
      service_id: service.id,
      customer_name: values.get("customer_name").trim(),
      phone_number: values.get("phone_number").trim(),
      sold_at: values.get("sold_at"),
      service_name: service.service_name,
      carrier: service.carrier,
      line_cost: Number(service.line_cost),
      recharge_amount: Number(service.recharge_amount),
      monthly_return: Number(service.monthly_return),
      gb_credit_value: Number(service.gb_credit_value),
      sale_price: price
    };

    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    button.textContent = "جارٍ حفظ البيع...";
    try {
      const { error } = await app.client.from("sales").insert(record);
      if (error) throw error;
      form.reset();
      document.querySelector("#sale-date").value = localDate();
      updateProfitPreview();
      await Promise.all([loadMonthlyStats(), loadServices()]);
      app.notify("تم حفظ عملية البيع بنجاح.");
    } catch (error) {
      app.notify(error.message || "تعذر حفظ عملية البيع.", "error");
    } finally {
      button.disabled = false;
      button.textContent = "حفظ عملية البيع";
    }
  }

  serviceSelect.addEventListener("change", () => {
    const service = services.find((item) => item.id === serviceSelect.value);
    salePrice.value = service ? service.sale_price : "";
    updateProfitPreview();
  });
  salePrice.addEventListener("input", updateProfitPreview);
  form.addEventListener("reset", () => window.setTimeout(() => {
    document.querySelector("#sale-date").value = localDate();
    updateProfitPreview();
  }, 0));
  form.addEventListener("submit", saveSale);

  app.initApp().then(async (user) => {
    if (!user) return;
    document.querySelector("#sale-date").value = localDate();
    await Promise.all([loadServices(), loadMonthlyStats()]);
    updateProfitPreview();
  }).catch((error) => app.notify(error.message, "error"));
})();
