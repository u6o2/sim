(() => {
  "use strict";

  const app = window.simSell;
  const PAGE_SIZE = 50;
  const SALES_COLUMNS = "id,customer_name,phone_number,sold_at,service_name,carrier,sale_price,line_cost,recharge_amount,monthly_return,gb_credit_value,net_profit,created_at";
  const filterForm = document.querySelector("#sales-filter-form");
  let page = 0;
  let count = 0;
  let filters = {};

  function getFilters() {
    const data = new FormData(filterForm);
    return {
      dateFrom: data.get("date_from"),
      dateTo: data.get("date_to"),
      name: data.get("customer_name").trim(),
      phone: data.get("phone_number").trim()
    };
  }

  function buildQuery(search) {
    let query = app.client.from("sales")
      .select(SALES_COLUMNS, { count: "exact" })
      .eq("user_id", app.user.id)
      .order("sold_at", { ascending: false })
      .order("created_at", { ascending: false });
    if (search.dateFrom) query = query.gte("sold_at", search.dateFrom);
    if (search.dateTo) query = query.lte("sold_at", search.dateTo);
    if (search.name) query = query.ilike("customer_name", `%${search.name}%`);
    if (search.phone) query = query.ilike("phone_number", `%${search.phone}%`);
    return query;
  }

  function renderSales(rows) {
    document.querySelector("#sales-table-body").innerHTML = rows.map((sale) => `
      <tr>
        <td><span class="table-primary">${app.escapeHtml(sale.customer_name)}</span></td>
        <td><span class="table-primary">${app.escapeHtml(sale.service_name)}</span><span class="${app.carrierClass(sale.carrier)}">${app.escapeHtml(app.carrierName(sale.carrier))}</span></td>
        <td dir="ltr">${app.escapeHtml(sale.phone_number)}</td>
        <td>${app.escapeHtml(new Intl.DateTimeFormat("ar-IQ", { year: "numeric", month: "short", day: "numeric" }).format(new Date(`${sale.sold_at}T00:00:00`)))}</td>
        <td>${app.escapeHtml(app.money(sale.sale_price))}</td>
        <td class="${app.numeric(sale.net_profit) < 0 ? "profit-negative" : "profit-positive"}">${app.escapeHtml(app.money(sale.net_profit))}</td>
      </tr>`).join("");

    document.querySelector("#sales-empty").hidden = rows.length > 0;
    document.querySelector("#sales-result-count").textContent = `${count.toLocaleString("ar-IQ")} عملية`;
    const lastPage = Math.max(0, Math.ceil(count / PAGE_SIZE) - 1);
    document.querySelector("#sales-page-label").textContent = `صفحة ${(page + 1).toLocaleString("ar-IQ")} من ${(lastPage + 1).toLocaleString("ar-IQ")}`;
    document.querySelector("#sales-prev").disabled = page <= 0;
    document.querySelector("#sales-next").disabled = page >= lastPage;
  }

  async function loadSales() {
    if (filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo) {
      throw new Error("تاريخ البداية يجب أن يكون قبل تاريخ النهاية.");
    }
    const { data, error, count: resultCount } = await buildQuery(filters)
      .range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);
    if (error) throw new Error("تعذر تحميل سجل البيعات. حاول مرة أخرى.");
    count = resultCount || 0;
    renderSales(data || []);
  }

  async function fetchAllSales(search) {
    const rows = [];
    const batchSize = 500;
    for (let offset = 0; ; offset += batchSize) {
      const { data, error } = await buildQuery(search).range(offset, offset + batchSize - 1);
      if (error) throw new Error("تعذر تجهيز ملف Excel. حاول مرة أخرى.");
      rows.push(...(data || []));
      if (!data || data.length < batchSize) return rows;
    }
  }

  async function exportSales() {
    if (!window.XLSX) {
      app.notify("مكتبة Excel غير متاحة. تحقق من اتصال الإنترنت وحاول مرة أخرى.", "error");
      return;
    }
    const button = document.querySelector("#export-sales");
    button.disabled = true;
    try {
      const rows = await fetchAllSales(filters);
      if (!rows.length) {
        app.notify("لا توجد مبيعات ضمن عوامل التصفية المحددة.", "error");
        return;
      }
      const sheetRows = rows.map((sale) => ({
        "اسم الزبون": sale.customer_name,
        "نوع الخط": app.carrierName(sale.carrier),
        "اسم الخدمة": sale.service_name,
        "رقم الخط": sale.phone_number,
        "تاريخ البيع": sale.sold_at,
        "سعر البيع (د.ع)": Number(sale.sale_price),
        "سعر الخط (د.ع)": Number(sale.line_cost),
        "الرصيد المعبأ (د.ع)": Number(sale.recharge_amount),
        "الراجع الشهري (د.ع)": Number(sale.monthly_return),
        "رصيد GB الراجع (د.ع)": Number(sale.gb_credit_value),
        "صافي الربح (د.ع)": Number(sale.net_profit)
      }));
      const workbook = window.XLSX.utils.book_new();
      const sheet = window.XLSX.utils.json_to_sheet(sheetRows);
      window.XLSX.utils.book_append_sheet(workbook, sheet, "البيعات");
      const today = new Date();
      const date = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      window.XLSX.writeFile(workbook, `simsell-sales-${date}.xlsx`);
      app.notify(`تم تجهيز ملف Excel ويحتوي على ${rows.length.toLocaleString("ar-IQ")} عملية.`);
    } catch (error) {
      app.notify(error.message || "تعذر تنزيل ملف Excel.", "error");
    } finally {
      button.disabled = false;
    }
  }

  filterForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    filters = getFilters();
    page = 0;
    try {
      await loadSales();
    } catch (error) {
      app.notify(error.message, "error");
    }
  });

  document.querySelector("#clear-sales-filters").addEventListener("click", async () => {
    filterForm.reset();
    filters = {};
    page = 0;
    try {
      await loadSales();
    } catch (error) {
      app.notify(error.message, "error");
    }
  });

  document.querySelector("#sales-prev").addEventListener("click", async () => {
    if (page <= 0) return;
    page -= 1;
    try {
      await loadSales();
    } catch (error) {
      app.notify(error.message, "error");
    }
  });

  document.querySelector("#sales-next").addEventListener("click", async () => {
    if ((page + 1) * PAGE_SIZE >= count) return;
    page += 1;
    try {
      await loadSales();
    } catch (error) {
      app.notify(error.message, "error");
    }
  });

  document.querySelector("#export-sales").addEventListener("click", exportSales);

  app.initApp().then((user) => {
    if (user) return loadSales();
    return null;
  }).catch((error) => app.notify(error.message, "error"));
})();
