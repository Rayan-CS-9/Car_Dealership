/* ==========================================================================
   Al-Shaqra Motors — Static GitHub Pages Interactive Engine (localStorage)
   Mirrors the exact Flask + MySQL experience on GitHub Pages without a server:
   live inventory filters, vehicle photo uploads, sales + triggers, payments,
   sale cancellation (cascade), customer search, and employee management.
   ========================================================================== */
(() => {
  const BASE = window.__DEALERSHIP_BASE__ || "/Car_Dealership";
  const LANG = document.documentElement.lang === "en" ? "en" : "ar";
  const KEY = "alshaqra_motors_demo_v1";

  const BRAND_LOGOS = {
    Toyota: "toyota.svg", Hyundai: "hyundai.svg", Nissan: "nissan.svg",
    Lexus: "lexus.svg", Ford: "ford.svg", GMC: "gmc.svg", Honda: "honda.svg",
  };
  const BODY_AR = { Sedan: "سيدان", SUV: "دفع رباعي", Luxury: "فاخرة", "Off-Road": "طرق وعرة" };
  const NAMES_AR = {
    "Abdullah Alharbi": "عبدالله الحربي", "Khalid Alqahtani": "خالد القحطاني",
    "Nasser Alotaibi": "ناصر العتيبي", "Maha Alshehri": "مها الشهري",
    "Ahmed Almutairi": "أحمد المطيري", "Faisal Alsubaie": "فيصل السبيعي",
    "Fares Alzahrani": "فارس الزهراني", "Mohammed Alyousef": "محمد اليوسف",
  };
  const ROLE_AR = { Salesperson: "مستشار مبيعات", Manager: "مدير معرض" };
  const METHOD_AR = { Cash: "نقدي", "Bank Transfer": "تحويل بنكي", Financing: "تمويل", Card: "بطاقة" };
  const STATUS_AR = { Available: "متاحة", Sold: "مباعة", Reserved: "محجوزة" };

  const SEED = window.__DEALERSHIP_SEED__;
  if (!SEED) return;

  function loadState() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.cars) && Array.isArray(parsed.brands)) return parsed;
      }
    } catch {}
    const copy = JSON.parse(JSON.stringify(SEED));
    saveState(copy);
    return copy;
  }

  function saveState(st) {
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {}
  }

  const state = loadState();
  const fmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
  const cur = LANG === "ar" ? "ريال" : "SAR";
  const tName = (n) => (LANG === "ar" ? (NAMES_AR[n] || n) : n);
  const tBody = (b) => (LANG === "ar" ? (BODY_AR[b] || b) : b);
  const tRole = (r) => (LANG === "ar" ? (ROLE_AR[r] || r) : r);
  const tMethod = (m) => (LANG === "ar" ? (METHOD_AR[m] || m) : m);
  const tStatus = (s) => (LANG === "ar" ? (STATUS_AR[s] || s) : s);

  function imgSrc(file) {
    if (!file) return `${BASE}/static/img/cars/toyota-camry.jpg`;
    if (file.startsWith("data:") || file.startsWith("http")) return file;
    return `${BASE}/static/img/cars/${file}`;
  }

  function showToast(msg, isError = false) {
    let stack = document.querySelector(".flash-stack");
    if (!stack) {
      stack = document.createElement("div");
      stack.className = "flash-stack";
      stack.setAttribute("role", "status");
      document.body.appendChild(stack);
    }
    const el = document.createElement("div");
    el.className = `flash${isError ? " is-error" : ""}`;
    el.innerHTML = `<span></span><button type="button" class="flash-close" aria-label="Close">×</button>`;
    el.querySelector("span").textContent = msg;
    el.querySelector("button").addEventListener("click", () => el.remove());
    stack.appendChild(el);
    setTimeout(() => el.remove(), 4500);
  }

  function getBrandName(brandId) {
    return (state.brands.find((b) => b.brand_id === Number(brandId)) || {}).name || "Toyota";
  }

  function enrichedCars() {
    return state.cars.map((c) => {
      const brand = getBrandName(c.brand_id);
      return { ...c, brand, brand_logo: BRAND_LOGOS[brand] || "" };
    }).sort((a, b) => {
      const sa = a.status === "Available" ? 0 : (a.status === "Reserved" ? 1 : 2);
      const sb = b.status === "Available" ? 0 : (b.status === "Reserved" ? 1 : 2);
      if (sa !== sb) return sa - sb;
      const ha = (a.brand === "Honda" && a.model === "Accord") ? 0 : 1;
      const hb = (b.brand === "Honda" && b.model === "Accord") ? 0 : 1;
      if (ha !== hb) return ha - hb;
      return b.year - a.year || a.car_id - b.car_id;
    });
  }

  function getSalesSummary() {
    return state.sales.map((s) => {
      const car = state.cars.find((c) => c.car_id === s.car_id) || {};
      const brand = getBrandName(car.brand_id);
      const cust = state.customers.find((cu) => cu.customer_id === s.customer_id) || {};
      const emp = state.employees.find((e) => e.emp_id === s.emp_id) || {};
      const pays = state.payments.filter((p) => p.sale_id === s.sale_id);
      const paid = pays.reduce((acc, p) => acc + Number(p.amount), 0);
      return {
        ...s,
        brand, model: car.model || "", year: car.year || 2024,
        customer_name: cust.name || "", customer_phone: cust.phone || "",
        employee_name: emp.name || "",
        payment_count: pays.length, paid_amount: paid, balance_due: Math.max(0, Number(s.total) - paid),
      };
    }).sort((a, b) => b.sale_id - a.sale_id);
  }

  function refreshSellModal() {
    const sel = document.querySelector('#sellModal select[name="car_id"]');
    const custSel = document.querySelector('#sellModal select[name="customer_id"]');
    const empSel = document.querySelector('#sellModal select[name="emp_id"]');
    const amtIn = document.querySelector('#sellModal input[name="amount"]');
    const avail = enrichedCars().filter((c) => c.status === "Available");
    if (sel) {
      sel.innerHTML = avail.map((c) =>
        `<option value="${c.car_id}" data-price="${c.price}">${c.brand} ${c.model} (${c.year}) — ${fmt.format(c.price)} ${cur}</option>`
      ).join("");
      if (amtIn && avail[0]) amtIn.value = Math.round(avail[0].price);
    }
    if (custSel) {
      custSel.innerHTML = state.customers.map((cu) =>
        `<option value="${cu.customer_id}">${tName(cu.name)} (${cu.phone})</option>`
      ).join("");
    }
    if (empSel) {
      empSel.innerHTML = state.employees.map((e) =>
        `<option value="${e.emp_id}">${tName(e.name)} · ${tRole(e.role)}</option>`
      ).join("");
    }
  }

  function bindDynamicModalButtons(root = document) {
    root.querySelectorAll("[data-open-modal]").forEach((btn) => {
      if (btn.dataset.demoBound) return;
      btn.dataset.demoBound = "1";
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-open-modal");
        const dlg = document.getElementById(id);
        if (!dlg) return;
        if (id === "sellModal") {
          refreshSellModal();
          const cid = btn.getAttribute("data-car-id");
          const cprice = btn.getAttribute("data-car-price");
          if (cid) {
            const s = dlg.querySelector('select[name="car_id"]');
            const a = dlg.querySelector('input[name="amount"]');
            if (s) s.value = cid;
            if (a && cprice) a.value = Math.round(Number(cprice));
          }
        }
        if (id === "paymentModal") {
          const sid = btn.getAttribute("data-sale-id");
          const bal = btn.getAttribute("data-sale-balance");
          const si = dlg.querySelector('input[name="sale_id"]');
          const ai = dlg.querySelector('input[name="amount"]');
          const lb = dlg.querySelector("[data-payment-sale-label]");
          if (si) si.value = sid;
          if (ai && bal) ai.value = Math.max(1000, Math.round(Number(bal)));
          if (lb) lb.textContent = `#${sid}`;
        }
        if (id === "voidModal") {
          const sid = btn.getAttribute("data-sale-id");
          const form = dlg.querySelector("form");
          const lb = dlg.querySelector("[data-void-sale-label]");
          if (form) form.dataset.voidSaleId = sid;
          if (lb) lb.textContent = btn.getAttribute("data-sale-summary") || `#${sid}`;
        }
        dlg.showModal();
      });
    });
  }

  function renderCarCard(car, isInventory) {
    const kmTxt = car.mileage_km === 0
      ? (LANG === "ar" ? "أصفار · جديدة" : "0 km · New")
      : `${fmt.format(car.mileage_km)} ${LANG === "ar" ? "كم" : "km"}`;
    const sellLabel = LANG === "ar" ? "بيع السيارة" : "Sell Vehicle";
    const salesLabel = LANG === "ar" ? "المبيعات والدفعات" : "Sales & Payments";
    const delLabel = LANG === "ar" ? "حذف" : "Remove";
    const salesUrl = LANG === "ar" ? `${BASE}/sales/` : `${BASE}/en/sales/`;
    const emblem = car.brand_logo
      ? `<img class="car-brand-emblem ${car.brand === "GMC" ? "" : "brand-logo-mono"}" src="${BASE}/static/img/brands/${car.brand_logo}" alt="" width="20" height="18" loading="lazy">`
      : "";
    const actionsHtml = car.status === "Available"
      ? `<button type="button" class="btn btn-primary btn-sm" data-open-modal="sellModal" data-car-id="${car.car_id}" data-car-price="${car.price}">${sellLabel}</button>` +
        (isInventory ? `<button type="button" class="btn btn-ghost btn-sm" data-demo-delete-car="${car.car_id}">${delLabel}</button>` : "")
      : `<a class="btn btn-secondary btn-sm" href="${salesUrl}">${salesLabel}</a>`;

    return `
      <article class="car-card ${car.status === "Sold" ? "is-sold" : ""}">
        <div class="car-photo">
          <img src="${imgSrc(car.image_file)}" alt="${car.year} ${car.brand} ${car.model}" width="960" height="600" loading="lazy">
        </div>
        <div class="car-body">
          <div class="car-top">
            <div class="car-title-wrap">
              ${emblem}
              <h3 class="car-title"><bdi>${car.brand} ${car.model} <span class="car-year num">${car.year}</span></bdi></h3>
            </div>
            <span class="car-status status-${car.status.toLowerCase()}">
              <span class="status-dot" aria-hidden="true"></span>
              <span>${tStatus(car.status)}</span>
            </span>
          </div>
          <div class="car-specs">
            <span>${tBody(car.body_type)}</span><span>·</span>
            <span><bdi>${car.engine_spec}</bdi></span><span>·</span>
            <span class="num">${isInventory ? car.exterior_color : kmTxt}</span>
          </div>
          <hr class="car-divider">
          <div class="car-footer">
            <div class="car-price">
              <span class="price-val">${fmt.format(car.price)}</span>
              <span class="price-cur">${cur}</span>
            </div>
            <div class="car-actions">${actionsHtml}</div>
          </div>
        </div>
      </article>`;
  }

  function renderPage() {
    refreshSellModal();
    const path = location.pathname;
    const isInv = path.includes("/inventory");
    const isSales = path.includes("/sales");
    const isPeople = path.includes("/people");
    const isHome = !isInv && !isSales && !isPeople;

    // 1. Home & Inventory grids + filters
    if (isHome || isInv) {
      const params = new URLSearchParams(location.search);
      const bId = params.get("brand_id") ? Number(params.get("brand_id")) : null;
      const stFilter = params.get("status") || "";
      const qFilter = (params.get("q") || "").trim().toLowerCase();
      const maxP = params.get("max_price") ? Number(params.get("max_price")) : null;

      // Sync filter form controls
      const fBrand = document.querySelector('.finder-form select[name="brand_id"]');
      const fStatus = document.querySelector('.finder-form select[name="status"]');
      const fQ = document.querySelector('.finder-form input[name="q"]');
      const fMax = document.querySelector('.finder-form select[name="max_price"]');
      if (fBrand && bId) fBrand.value = String(bId);
      if (fStatus && stFilter) fStatus.value = stFilter;
      if (fQ && qFilter) fQ.value = params.get("q");
      if (fMax && maxP) fMax.value = String(maxP);

      // Update brand cards live counts
      const brandsGrid = document.querySelector(".brands-grid");
      if (brandsGrid) {
        const availWord = LANG === "ar" ? "سيارة متاحة" : "available now";
        brandsGrid.innerHTML = state.brands.map((b) => {
          const cnt = state.cars.filter((c) => c.brand_id === b.brand_id && c.status === "Available").length;
          const logo = BRAND_LOGOS[b.name] || "";
          const href = `${LANG === "ar" ? BASE + "/" : BASE + "/en/"}?brand_id=${b.brand_id}#showroom-stock`;
          return `
            <a class="brand-card ${bId === b.brand_id ? "is-selected" : ""}" href="${href}">
              <span class="brand-logo-wrap">
                ${logo ? `<img class="${b.name === "GMC" ? "" : "brand-logo-mono"}" src="${BASE}/static/img/brands/${logo}" alt="${b.name}" loading="lazy">` : `<span>${b.name}</span>`}
              </span>
              <span class="brand-card-name"><bdi>${b.name}</bdi></span>
              <span class="brand-card-meta num">${cnt} ${availWord}</span>
            </a>`;
        }).join("");
      }

      let list = enrichedCars();
      const hasFilter = Boolean(bId || stFilter || qFilter || maxP);
      if (bId) list = list.filter((c) => c.brand_id === bId);
      if (stFilter) list = list.filter((c) => c.status === stFilter);
      if (qFilter) list = list.filter((c) => `${c.brand} ${c.model} ${c.year}`.toLowerCase().includes(qFilter));
      if (maxP) list = list.filter((c) => Number(c.price) <= maxP);
      if (isHome && !hasFilter) list = list.slice(0, 6);

      const grid = document.querySelector(".car-grid");
      if (grid) {
        if (list.length) {
          grid.innerHTML = list.map((c) => renderCarCard(c, isInv)).join("");
          bindDynamicModalButtons(grid);
          grid.querySelectorAll("[data-demo-delete-car]").forEach((btn) => {
            btn.addEventListener("click", () => {
              const cid = Number(btn.getAttribute("data-demo-delete-car"));
              state.cars = state.cars.filter((c) => c.car_id !== cid);
              saveState(state);
              showToast(LANG === "ar" ? "تم حذف السيارة من المخزون." : "Vehicle removed from inventory.");
              renderPage();
            });
          });
        } else {
          grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><p>${LANG === "ar" ? "لا توجد سيارات مطابقة للبحث الحالي." : "No vehicles match the selected filters."}</p></div>`;
        }
      }
    }

    // 2. Sales & Payments page
    if (isSales) {
      const sales = getSalesSummary();
      const availCount = state.cars.filter((c) => c.status === "Available").length;
      const soldCount = state.cars.filter((c) => c.status === "Sold").length;
      const rev = state.sales.reduce((a, s) => a + Number(s.total), 0);
      const col = state.payments.reduce((a, p) => a + Number(p.amount), 0);
      const bal = Math.max(0, rev - col);

      const kpiVals = document.querySelectorAll(".kpi-card .kpi-value");
      const kpiMeta0 = document.querySelector(".kpi-card .kpi-meta");
      if (kpiVals.length >= 4) {
        kpiVals[0].textContent = String(availCount);
        if (kpiMeta0) kpiMeta0.textContent = `${soldCount} ${LANG === "ar" ? "سيارات مباعة" : "Vehicles Sold"}`;
        kpiVals[1].textContent = fmt.format(rev);
        kpiVals[2].textContent = fmt.format(col);
        kpiVals[3].textContent = fmt.format(bal);
      }

      const tables = document.querySelectorAll(".data-table tbody");
      if (tables[0]) {
        const settledLbl = LANG === "ar" ? "مسدّد بالكامل" : "Settled";
        const addPayLbl = LANG === "ar" ? "إضافة دفعة" : "Add Payment";
        const voidLbl = LANG === "ar" ? "إلغاء البيع" : "Cancel Sale";
        tables[0].innerHTML = sales.map((s) => `
          <tr>
            <th class="num">#${s.sale_id}</th>
            <td><strong><bdi>${s.brand} ${s.model}</bdi></strong><span class="cell-sub num">${s.year}</span></td>
            <td><span>${tName(s.customer_name)}</span><span class="cell-sub num"><bdi>${s.customer_phone}</bdi></span></td>
            <td>${tName(s.employee_name)}</td>
            <td class="num"><bdi>${s.sale_date}</bdi></td>
            <td class="num">${fmt.format(s.total)} ${cur}</td>
            <td class="num">${fmt.format(s.paid_amount)} ${cur}</td>
            <td class="num">${s.balance_due <= 0 ? `<span class="status-cell is-ok">${settledLbl}</span>` : `<span class="status-cell is-warn">${fmt.format(s.balance_due)} ${cur}</span>`}</td>
            <td><div class="cell-actions">
              ${s.balance_due > 0 ? `<button type="button" class="btn btn-secondary btn-sm" data-open-modal="paymentModal" data-sale-id="${s.sale_id}" data-sale-balance="${s.balance_due}">${addPayLbl}</button>` : ""}
              <button type="button" class="btn btn-danger btn-sm" data-open-modal="voidModal" data-sale-id="${s.sale_id}" data-sale-summary="#${s.sale_id} — ${s.brand} ${s.model} (${s.year})">${voidLbl}</button>
            </div></td>
          </tr>`).join("");
        bindDynamicModalButtons(tables[0]);
      }

      if (tables[1]) {
        const pays = [...state.payments].sort((a, b) => b.payment_id - a.payment_id);
        tables[1].innerHTML = pays.map((p) => {
          const sale = state.sales.find((s) => s.sale_id === p.sale_id) || {};
          const car = state.cars.find((c) => c.car_id === sale.car_id) || {};
          const cust = state.customers.find((cu) => cu.customer_id === sale.customer_id) || {};
          const brand = getBrandName(car.brand_id);
          return `
            <tr>
              <th class="num">PAY-${String(p.payment_id).padStart(3, "0")}</th>
              <td class="num">#${p.sale_id}</td>
              <td><bdi>${brand} ${car.model || ""} ${car.year || ""}</bdi></td>
              <td>${tName(cust.name || "")}</td>
              <td>${tMethod(p.method)}</td>
              <td class="num"><bdi>${p.pay_date}</bdi></td>
              <td class="num"><strong>${fmt.format(p.amount)} ${cur}</strong></td>
            </tr>`;
        }).join("");
      }
    }

    // 3. Customers & Team page
    if (isPeople) {
      const q = (new URLSearchParams(location.search).get("q") || "").trim().toLowerCase();
      const qInput = document.querySelector('#cust_q');
      if (qInput && q) qInput.value = new URLSearchParams(location.search).get("q");
      const tables = document.querySelectorAll(".data-table tbody");
      if (tables[0]) {
        const list = state.customers.filter((cu) =>
          !q || `${cu.name} ${tName(cu.name)} ${cu.phone} ${cu.email || ""}`.toLowerCase().includes(q)
        );
        tables[0].innerHTML = list.map((cu) => {
          const buys = state.sales.filter((s) => s.customer_id === cu.customer_id);
          const spent = buys.reduce((a, s) => a + Number(s.total), 0);
          return `
            <tr>
              <th>${tName(cu.name)}</th>
              <td class="num"><bdi>${cu.phone}</bdi></td>
              <td><bdi>${cu.email || "—"}</bdi></td>
              <td class="num">${buys.length}${spent > 0 ? `<span class="cell-sub">${fmt.format(spent)} ${cur}</span>` : ""}</td>
            </tr>`;
        }).join("");
      }
      if (tables[1]) {
        tables[1].innerHTML = state.employees.map((e) => {
          const deals = state.sales.filter((s) => s.emp_id === e.emp_id).length;
          return `
            <tr>
              <th>${tName(e.name)}</th>
              <td>${tRole(e.role)}</td>
              <td class="num">${fmt.format(e.salary)} ${cur}</td>
              <td class="num">${deals}</td>
            </tr>`;
        }).join("");
      }
    }
  }

  // Intercept all POST forms so every modal works seamlessly on GitHub Pages!
  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    if ((form.method || "get").toLowerCase() !== "post") return;
    event.preventDefault();

    const modal = form.closest("dialog");
    const today = new Date().toISOString().slice(0, 10);

    if (modal?.id === "sellModal") {
      const carId = Number(form.car_id.value);
      const custId = Number(form.customer_id.value);
      const empId = Number(form.emp_id.value);
      const amount = Number(form.amount.value);
      const method = form.method.value;
      const car = state.cars.find((c) => c.car_id === carId);
      if (!car || car.status === "Sold") {
        showToast(LANG === "ar" ? "السيارة غير متاحة للبيع." : "Vehicle is not available.", true);
        return;
      }
      const nextSaleId = (state.sales.reduce((m, s) => Math.max(m, s.sale_id), 0) || 0) + 1;
      const nextPayId = (state.payments.reduce((m, p) => Math.max(m, p.payment_id), 0) || 0) + 1;
      state.sales.push({ sale_id: nextSaleId, car_id: carId, customer_id: custId, emp_id: empId, sale_date: today, total: Number(car.price) });
      state.payments.push({ payment_id: nextPayId, sale_id: nextSaleId, amount, pay_date: today, method });
      car.status = "Sold";
      saveState(state);
      modal.close();
      showToast(LANG === "ar" ? "تم تسجيل عملية البيع وتحديث حالة السيارة إلى مباعة." : "Sale recorded and vehicle updated to Sold.");
      renderPage();
      return;
    }

    if (modal?.id === "paymentModal") {
      const saleId = Number(form.sale_id.value);
      const amount = Number(form.amount.value);
      const method = form.method.value;
      const nextPayId = (state.payments.reduce((m, p) => Math.max(m, p.payment_id), 0) || 0) + 1;
      state.payments.push({ payment_id: nextPayId, sale_id: saleId, amount, pay_date: today, method });
      saveState(state);
      modal.close();
      showToast(LANG === "ar" ? "تم تسجيل إيصال الدفعة." : "Payment receipt recorded.");
      renderPage();
      return;
    }

    if (modal?.id === "voidModal") {
      const saleId = Number(form.dataset.voidSaleId);
      const sale = state.sales.find((s) => s.sale_id === saleId);
      if (sale) {
        const car = state.cars.find((c) => c.car_id === sale.car_id);
        if (car) car.status = "Available";
        state.sales = state.sales.filter((s) => s.sale_id !== saleId);
        state.payments = state.payments.filter((p) => p.sale_id !== saleId);
        saveState(state);
      }
      modal.close();
      showToast(LANG === "ar" ? "تم إلغاء العقد وإعادة السيارة إلى السيارات المتاحة." : "Sale cancelled and vehicle returned to available stock.");
      renderPage();
      return;
    }

    if (modal?.id === "carModal") {
      const brandId = Number(form.brand_id.value);
      const model = form.model.value.trim();
      const year = Number(form.year.value);
      const price = Number(form.price.value);
      const bodyType = form.body_type.value || "Sedan";
      const color = form.exterior_color.value.trim() || "Pearl White";
      const engine = form.engine_spec.value.trim() || "2.5L 4-Cylinder";
      const fileInput = form.querySelector('input[name="image_file"]');
      const file = fileInput?.files?.[0];

      const commitCar = (imgData) => {
        const nextId = (state.cars.reduce((m, c) => Math.max(m, c.car_id), 0) || 0) + 1;
        const brandName = getBrandName(brandId);
        const fallback = { Toyota: "toyota-camry.jpg", Hyundai: "hyundai-sonata.jpg", Nissan: "nissan-patrol.jpg", Lexus: "lexus-es350.jpg", Ford: "ford-bronco.jpg", GMC: "gmc-yukon.jpg", Honda: "honda-accord.jpg" }[brandName] || "toyota-camry.jpg";
        state.cars.push({
          car_id: nextId, brand_id: brandId, model, year, price, status: "Available",
          image_file: imgData || fallback, body_type: bodyType, exterior_color: color,
          engine_spec: engine, mileage_km: 0,
        });
        saveState(state);
        form.reset();
        modal.close();
        showToast(LANG === "ar" ? "تمت إضافة السيارة إلى المخزون." : "Vehicle added to inventory.");
        renderPage();
      };

      if (file && file.type.startsWith("image/")) {
        const reader = new FileReader();
        reader.onload = () => commitCar(reader.result);
        reader.readAsDataURL(file);
      } else {
        commitCar(null);
      }
      return;
    }

    if (modal?.id === "customerModal") {
      const nextId = (state.customers.reduce((m, c) => Math.max(m, c.customer_id), 0) || 0) + 1;
      state.customers.push({
        customer_id: nextId, name: form.name.value.trim(),
        phone: form.phone.value.trim(), email: form.email.value.trim(),
      });
      saveState(state);
      form.reset();
      modal.close();
      showToast(LANG === "ar" ? "تم حفظ بيانات العميل." : "Customer profile saved.");
      renderPage();
      return;
    }

    if (modal?.id === "employeeModal") {
      const nextId = (state.employees.reduce((m, e) => Math.max(m, e.emp_id), 0) || 0) + 1;
      state.employees.push({
        emp_id: nextId, name: form.name.value.trim(),
        role: form.role.value, salary: Number(form.salary.value),
      });
      saveState(state);
      form.reset();
      modal.close();
      showToast(LANG === "ar" ? "تمت إضافة الموظف إلى فريق المعرض." : "Employee added to team roster.");
      renderPage();
    }
  });

  renderPage();
})();
