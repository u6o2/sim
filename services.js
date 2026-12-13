(() => {
  "use strict";

  const app = window.simSell;
  const form = document.querySelector("#service-form");
  const tableBody = document.querySelector("#services-table-body");
  let services = [];
  let editingServiceId = null;

  function profitFromForm() {
    const data = new FormData(form);
    return app.profitFor({
      line_cost: data.get("line_cost"),
      recharge_amount: data.get("recharge_amount"),
      monthly_return: data.get("monthly_return"),
      gb_credit_value: data.get("gb_credit_value")
    }, data.get("sale_price"));
  }

  function updateProfitPreview() {
    const profit = profitFromForm();
    const preview = document.querySelector("#service-profit-preview");
    preview.textContent = app.money(profit);
    preview.className = profit < 0 ? "profit-negative" : "";
  }

  function renderServices() {
    tableBody.innerHTML = services.map((service) => {
      const profit = app.profitFor(service, service.sale_price);
      return `<tr>
        <td><span class="table-primary">${app.escapeHtml(service.service_name)}</span><span class="${app.carrierClass(service.carrier)}">${app.escapeHtml(app.carrierName(service.carrier))}</span></td>
        <td>${app.escapeHtml(app.money(service.line_cost))}</td>
        <td>${app.escapeHtml(app.money(service.recharge_amount))}</td>
        <td>${app.escapeHtml(app.money(service.monthly_return))}</td>
        <td>${app.escapeHtml(app.money(service.gb_credit_value))}</td>
        <td>${app.escapeHtml(app.money(service.sale_price))}</td>
        <td class="${profit < 0 ? "profit-negative" : "profit-positive"}">${app.escapeHtml(app.money(profit))}</td>
        <td><div class="row-actions">
          <button class="row-action" type="button" data-edit-service="${app.escapeHtml(service.id)}">تعديل</button>
          <button class="row-action row-action-danger" type="button" data-delete-service="${app.escapeHtml(service.id)}">حذف</button>
        </div></td>
      </tr>`;
    }).join("");
    document.querySelector("#service-count").textContent = `${services.length.toLocaleString("ar-IQ")} خدمة`;
    document.querySelector("#services-empty").hidden = services.length > 0;
  }

  async function loadServices() {
    const { data, error } = await app.client.from("services")
      .select("id,service_name,carrier,line_cost,recharge_amount,monthly_return,gb_credit_value,sale_price")
      .eq("user_id", app.user.id)
      .order("created_at", { ascending: false });
    if (error) throw new Error("تعذر تحميل الخدمات. تحقق من جداول قاعدة البيانات وصلاحياتها.");
    services = data || [];
    renderServices();
  }

  function resetForm() {
    form.reset();
    editingServiceId = null;
    document.querySelector("#service-id").value = "";
    document.querySelector("#service-form-title").textContent = "إضافة خدمة جديدة";
    document.querySelector("#save-service-button").textContent = "حفظ الخدمة";
    document.querySelector("#cancel-service-edit").hidden = true;
    updateProfitPreview();
  }

  function beginEdit(service) {
    editingServiceId = service.id;
    document.querySelector("#service-id").value = service.id;
    form.elements.service_name.value = service.service_name;
    form.elements.carrier.value = service.carrier;
    form.elements.line_cost.value = service.line_cost;
    form.elements.recharge_amount.value = service.recharge_amount;
    form.elements.monthly_return.value = service.monthly_return;
    form.elements.gb_credit_value.value = service.gb_credit_value;
    form.elements.sale_price.value = service.sale_price;
    document.querySelector("#service-form-title").textContent = "تعديل الخدمة";
    document.querySelector("#save-service-button").textContent = "حفظ التعديلات";
    document.querySelector("#cancel-service-edit").hidden = false;
    updateProfitPreview();
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function saveService(event) {
    event.preventDefault();
    const wasEditing = Boolean(editingServiceId);
    const values = new FormData(form);
    const record = {
      user_id: app.user.id,
      service_name: values.get("service_name").trim(),
      carrier: values.get("carrier"),
      line_cost: Number(values.get("line_cost")),
      recharge_amount: Number(values.get("recharge_amount")),
      monthly_return: Number(values.get("monthly_return")),
      gb_credit_value: Number(values.get("gb_credit_value")),
      sale_price: Number(values.get("sale_price"))
    };

    const invalidPrice = Object.entries(record).some(([key, value]) =>
      !["user_id", "service_name", "carrier"].includes(key) && (!Number.isSafeInteger(value) || value < 0)
    );
    if (invalidPrice) {
      app.notify("تأكد من إدخال أسعار صحيحة كأرقام صحيحة بالدينار.", "error");
      return;
    }

    const button = document.querySelector("#save-service-button");
    button.disabled = true;
    try {
      const result = wasEditing
        ? await app.client.from("services").update(record).eq("id", editingServiceId).eq("user_id", app.user.id)
        : await app.client.from("services").insert(record);
      if (result.error) throw result.error;
      resetForm();
      await loadServices();
      app.notify(wasEditing ? "تم تحديث الخدمة." : "تمت إضافة الخدمة.");
    } catch (error) {
      app.notify(error.message || "تعذر حفظ الخدمة.", "error");
    } finally {
      button.disabled = false;
    }
  }

  async function deleteService(id) {
    const service = services.find((item) => item.id === id);
    if (!service || !window.confirm(`حذف خدمة «${service.service_name}»؟ ستبقى عمليات البيع السابقة محفوظة.`)) return;
    const { error } = await app.client.from("services").delete()
      .eq("id", id)
      .eq("user_id", app.user.id);
    if (error) {
      app.notify("تعذر حذف الخدمة. حاول مرة أخرى.", "error");
      return;
    }
    await loadServices();
    app.notify("تم حذف الخدمة.");
  }

  form.addEventListener("input", updateProfitPreview);
  form.addEventListener("change", updateProfitPreview);
  form.addEventListener("submit", saveService);
  document.querySelector("#cancel-service-edit").addEventListener("click", resetForm);
  tableBody.addEventListener("click", (event) => {
    const editButton = event.target.closest("[data-edit-service]");
    const deleteButton = event.target.closest("[data-delete-service]");
    if (editButton) {
      const service = services.find((item) => item.id === editButton.dataset.editService);
      if (service) beginEdit(service);
    }
    if (deleteButton) deleteService(deleteButton.dataset.deleteService);
  });

  app.initApp().then((user) => {
    if (user) return loadServices();
    return null;
  }).catch((error) => app.notify(error.message, "error"));
})();
