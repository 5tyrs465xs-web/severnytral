// Данные через PHP API; схема БД: database/schema.sql.
// Сайт: папка в htdocs, например http://localhost:8888/severny-tral/orders.html

const CONFIG = {
  processingLossRate: 0.12,
  maxCatchMonthTons: 320,
  maxProcessingMonthTons: 280,
};

const SPECIES = [
  { id: "mussels", name: "Мидии", unit: "тонн" },
  { id: "squid", name: "Кальмар", unit: "тонн" },
  { id: "shrimp", name: "Креветка", unit: "тонн" },
  { id: "fish", name: "Рыба", unit: "тонн" },
];

function $(sel, root = document) {
  return root.querySelector(sel);
}

function $all(sel, root = document) {
  return Array.from(root.querySelectorAll(sel));
}

function formatTons(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "-";
  return n.toLocaleString("ru-RU", { maximumFractionDigits: 2 });
}

function monthLabel(ym) {
  const [y, m] = ym.split("-").map((x) => Number(x));
  const dt = new Date(y, m - 1, 1);
  return dt.toLocaleDateString("ru-RU", { year: "numeric", month: "long" });
}

function currentMonthYMDash() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function dateInMonth(isoDate, ym) {
  if (!isoDate) return false;
  return isoDate.startsWith(`${ym}-`);
}

function uid(prefix = "id") {
  return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function isFileProtocol() {
  return window.location.protocol === "file:";
}

async function fetchMe() {
  if (isFileProtocol()) return null;
  const data = await apiJson("api/auth.php", { method: "GET" });
  return data.user || null;
}

async function apiJson(path, options = {}) {
  const { body, headers: hdrs, ...rest } = options;
  const headers = { Accept: "application/json", ...(hdrs || {}) };
  const init = { ...rest, credentials: rest.credentials ?? "same-origin", headers };
  if (body !== undefined && body !== null) {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }
  const res = await fetch(path, init);
  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }
  }
  if (!res.ok) {
    const msg = data?.error || data?.message || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data;
}

async function fetchOrders() {
  return apiJson("api/orders.php", { method: "GET" });
}

async function createOrderOnServer(payload) {
  return apiJson("api/orders.php", { method: "POST", body: { action: "create", ...payload } });
}

async function patchOrderStatus(id, status) {
  return apiJson("api/orders.php", { method: "POST", body: { action: "updateStatus", id, status } });
}

async function deleteOrderOnServer(id) {
  return apiJson("api/orders.php", { method: "POST", body: { action: "delete", id } });
}

async function deleteAllOrdersOnServer() {
  return apiJson("api/orders.php", { method: "POST", body: { action: "deleteAll" } });
}

async function fetchPlan(ym) {
  return apiJson(`api/plan.php?ym=${encodeURIComponent(ym)}`, { method: "GET" });
}

async function savePlanOnServer(record) {
  return apiJson("api/plan.php", { method: "POST", body: record });
}

function computeRecommendedCatchBySpecies(orders, ym) {
  const active = orders.filter((o) => o.status !== "done" && dateInMonth(o.deliveryDate, ym));
  const totals = {};
  for (const sp of SPECIES) totals[sp.id] = 0;

  for (const o of active) {
    if (!totals[o.speciesId]) totals[o.speciesId] = 0;
    totals[o.speciesId] += Number(o.quantityTons) || 0;
  }

  const recommended = {};
  for (const sp of SPECIES) {
    const demand = totals[sp.id] || 0;
    recommended[sp.id] = demand * (1 + CONFIG.processingLossRate);
  }
  return { recommended, activeOrdersCount: active.length };
}

function calcCapacity(orders, plan, ym) {
  const plannedCatchTotal = SPECIES.reduce((sum, sp) => sum + (Number(plan?.[sp.id]) || 0), 0);
  const readyProduced = plannedCatchTotal * (1 - CONFIG.processingLossRate);

  const demandTotal = orders
    .filter((o) => o.status !== "done" && dateInMonth(o.deliveryDate, ym))
    .reduce((sum, o) => sum + (Number(o.quantityTons) || 0), 0);

  const processingOk = readyProduced <= CONFIG.maxProcessingMonthTons ? true : false;
  const catchOk = plannedCatchTotal <= CONFIG.maxCatchMonthTons ? true : false;
  const demandCovered = readyProduced >= demandTotal ? true : false;

  return {
    plannedCatchTotal,
    readyProduced,
    demandTotal,
    processingOk,
    catchOk,
    demandCovered,
  };
}

function badgeClassFromFlags({ catchOk, processingOk, demandCovered }) {
  if (!catchOk || !processingOk) return "bad";
  if (!demandCovered) return "warn";
  return "ok";
}

function setActiveNav() {
  const path = window.location.pathname.split("/").filter(Boolean).pop() || "index.html";
  const navLinks = $all("[data-navlink]");
  for (const a of navLinks) {
    const href = a.getAttribute("data-href") || "";
    a.classList.toggle("active", href === path);
  }
}

function showServerRequiredBanner(message) {
  const id = "apiServerBanner";
  if (document.getElementById(id)) return;
  const el = document.createElement("div");
  el.id = id;
  el.className = "panel";
  el.style.cssText = "margin:12px 0; border-color:#c0392b; background:#fdecea;";
  el.innerHTML = `<p style="margin:0;"><strong>Нужен веб‑сервер.</strong> ${message}</p>`;
  const main = document.querySelector("main.container");
  if (main) main.prepend(el);
}

const MAMP_HINT =
  "Скопируйте папку <code>severny-tral-mamp</code> в <code>/Applications/MAMP/htdocs/severny-tral</code> (или запускайте из текущей папки через MAMP), импортируйте <code>database/schema.sql</code> в phpMyAdmin, затем откройте сайт по адресу Apache MAMP (часто <code>http://localhost:8888/severny-tral/</code>).";

async function initOrdersPage() {
  if (isFileProtocol()) {
    showServerRequiredBanner(MAMP_HINT);
    return;
  }

  const monthHint = $("#ordersMonthHint");
  if (monthHint) monthHint.textContent = monthLabel(currentMonthYMDash());

  const form = $("#orderForm");
  const tableBody = $("#ordersTbody");
  const filter = $("#ordersFilterStatus");
  const resetBtn = $("#ordersReset");

  if (!form || !tableBody) return;

  const isAdmin = (await fetchMe())?.role === "admin";
  const adminHint = $("#ordersAdminHint");
  if (adminHint) {
    adminHint.textContent = isAdmin
      ? "Вы вошли как администратор: можно менять статусы и удалять заказы."
      : "Изменение статусов и удаление заказов доступны после входа администратора (раздел «Админ»).";
  }

  async function render() {
    let orders = [];
    try {
      orders = await fetchOrders();
    } catch (e) {
      tableBody.innerHTML = "";
      const tr = document.createElement("tr");
      tr.innerHTML = `<td colspan="7" class="muted" style="padding:18px;">Ошибка загрузки: ${String(e.message || e)}<br/><span class="hint">Проверьте сервер, импорт database/schema.sql и настройки api/config.php.</span></td>`;
      tableBody.appendChild(tr);
      return;
    }

    const statusFilter = filter ? filter.value : "all";
    const visible = statusFilter === "all" ? orders : orders.filter((o) => o.status === statusFilter);

    tableBody.innerHTML = "";
    if (visible.length === 0) {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td colspan="7" class="muted" style="padding:18px;">
          Нет заказов. Заполните форму слева.
        </td>`;
      tableBody.appendChild(tr);
      return;
    }

    const statusLabel = (st) => {
      if (st === "in_progress") return "В обработке";
      if (st === "done") return "Выполнен";
      return "Новый";
    };

    for (const o of visible.sort((a, b) => (a.deliveryDate || "").localeCompare(b.deliveryDate || ""))) {
      const tr = document.createElement("tr");
      const sp = SPECIES.find((s) => s.id === o.speciesId)?.name ?? o.speciesId;
      const statusCell = isAdmin
        ? `<select data-order-status="${escapeHtml(o.id)}" style="width:100%;">
            <option value="new" ${o.status === "new" ? "selected" : ""}>Новый</option>
            <option value="in_progress" ${o.status === "in_progress" ? "selected" : ""}>В обработке</option>
            <option value="done" ${o.status === "done" ? "selected" : ""}>Выполнен</option>
          </select>`
        : `<span class="muted">${escapeHtml(statusLabel(o.status))}</span>`;
      const actionsCell = isAdmin
        ? `<div class="actions-right" style="justify-content:flex-start;">
            <button class="btn" data-order-delete="${escapeHtml(o.id)}" type="button">Удалить</button>
          </div>`
        : `<span class="muted">—</span>`;
      tr.innerHTML = `
        <td>${escapeHtml(o.customerName)}</td>
        <td>${escapeHtml(o.phoneOrEmail)}</td>
        <td>${escapeHtml(sp)}</td>
        <td>${formatTons(o.quantityTons)}</td>
        <td>${escapeHtml(o.deliveryDate || "-")}</td>
        <td>${statusCell}</td>
        <td>${actionsCell}</td>
      `;
      tableBody.appendChild(tr);
    }
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const customerName = String(data.get("customerName") || "").trim();
    const phoneOrEmail = String(data.get("phoneOrEmail") || "").trim();
    const speciesId = String(data.get("speciesId") || "");
    const quantityTons = Number(data.get("quantityTons") || 0);
    const deliveryDate = String(data.get("deliveryDate") || "");
    const notes = String(data.get("notes") || "").trim();

    if (!customerName) return alert("Укажите имя клиента.");
    if (!phoneOrEmail) return alert("Укажите телефон или email.");
    if (!speciesId) return alert("Выберите вид морепродукта.");
    if (!Number.isFinite(quantityTons) || quantityTons <= 0) return alert("Укажите количество (тонн) > 0.");
    if (!deliveryDate) return alert("Укажите дату доставки.");

    try {
      await createOrderOnServer({
        id: uid("order"),
        customerName,
        phoneOrEmail,
        speciesId,
        quantityTons,
        deliveryDate,
        notes,
        status: "new",
        createdAt: new Date().toISOString(),
      });
      form.reset();
      await render();
    } catch (err) {
      alert(String(err.message || err));
    }
  });

  tableBody.addEventListener("change", async (e) => {
    if (!isAdmin) return;
    const sel = e.target?.closest?.("select[data-order-status]");
    if (!sel) return;
    const orderId = sel.getAttribute("data-order-status");
    const status = sel.value;
    try {
      await patchOrderStatus(orderId, status);
      await render();
    } catch (err) {
      alert(String(err.message || err));
      await render();
    }
  });

  tableBody.addEventListener("click", async (e) => {
    if (!isAdmin) return;
    const btn = e.target?.closest?.("[data-order-delete]");
    if (!btn) return;
    const orderId = btn.getAttribute("data-order-delete");
    if (!confirm("Удалить заказ?")) return;
    try {
      await deleteOrderOnServer(orderId);
      await render();
    } catch (err) {
      alert(String(err.message || err));
      await render();
    }
  });

  if (filter) filter.addEventListener("change", () => void render());

  if (resetBtn) {
    resetBtn.style.display = isAdmin ? "" : "none";
    resetBtn.addEventListener("click", async () => {
      if (!isAdmin) return;
      if (!confirm("Очистить все заказы?")) return;
      try {
        await deleteAllOrdersOnServer();
        await render();
      } catch (err) {
        alert(String(err.message || err));
      }
    });
  }

  await render();
}

async function initPlanningPage() {
  if (isFileProtocol()) {
    showServerRequiredBanner(MAMP_HINT);
    return;
  }

  const ymSelect = $("#planMonth");
  const tableBody = $("#planTbody");
  const buildBtn = $("#planBuildFromOrders");

  const summaryCatch = $("#summaryPlannedCatch");
  const summaryReady = $("#summaryReadyProduced");
  const summaryDemand = $("#summaryDemandFromOrders");
  const summaryBadge = $("#summaryBadge");

  if (!ymSelect || !tableBody) return;

  const planHint = $("#planAdminHint");
  if (planHint) {
    planHint.textContent =
      "Утверждённый план задаётся администратором в разделе «Админ-панель»; здесь отображаются сохранённые объёмы.";
  }

  let ordersCache = [];

  async function refreshOrders() {
    ordersCache = await fetchOrders();
  }

  function renderRowInputs(plan) {
    tableBody.innerHTML = "";
    for (const sp of SPECIES) {
      const value = Number(plan?.[sp.id]) || 0;
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${sp.name}</td>
        <td>
          <input
            type="number"
            min="0"
            step="0.1"
            inputmode="decimal"
            name="tons_${sp.id}"
            value="${value}"
            data-plan-input="${sp.id}"
            style="width: 160px;"
          />
          <div class="hint">тонн сырья для вылова</div>
        </td>
      `;
      tableBody.appendChild(tr);
    }
  }

  function readPlanFromInputs() {
    const inputs = $all("[data-plan-input]");
    const plan = {};
    for (const input of inputs) {
      const id = input.getAttribute("data-plan-input");
      const v = Number(input.value || 0);
      plan[id] = Number.isFinite(v) ? v : 0;
    }
    return plan;
  }

  function renderSummary() {
    const ym = ymSelect.value;
    const plan = readPlanFromInputs();
    const cap = calcCapacity(ordersCache, plan, ym);
    if (summaryCatch) summaryCatch.textContent = `${formatTons(cap.plannedCatchTotal)} т`;
    if (summaryReady) summaryReady.textContent = `${formatTons(cap.readyProduced)} т`;
    if (summaryDemand) summaryDemand.textContent = `${formatTons(cap.demandTotal)} т`;

    if (summaryBadge) {
      const cls = badgeClassFromFlags(cap);
      summaryBadge.className = `badge ${cls}`;

      const plannedPart = cap.plannedCatchTotal <= 0 ? "План пока пуст." : "План заполнен.";
      let msg = plannedPart;
      if (!cap.catchOk) msg = "Превышен лимит вылова на месяц.";
      else if (!cap.processingOk) msg = "Не хватает мощности переработки на месяц.";
      else if (!cap.demandCovered) msg = "С планом по потерь/производству спрос покрыт не полностью.";
      else msg = "Спрос заказов покрыт, лимиты соблюдены.";
      summaryBadge.textContent = msg;
    }
  }

  async function loadAndRender() {
    const ym = ymSelect.value;
    try {
      await refreshOrders();
      const stored = await fetchPlan(ym);
      const plan =
        stored && stored.updatedAt
          ? { mussels: stored.mussels, squid: stored.squid, shrimp: stored.shrimp, fish: stored.fish }
          : null;
      renderRowInputs(plan);
      renderSummary();
    } catch (e) {
      tableBody.innerHTML = "";
      const tr = document.createElement("tr");
      tr.innerHTML = `<td colspan="2" class="muted" style="padding:18px;">Ошибка загрузки: ${String(e.message || e)}</td>`;
      tableBody.appendChild(tr);
    }
  }

  ymSelect.addEventListener("change", () => void loadAndRender());

  tableBody.addEventListener("input", (e) => {
    if (!e.target?.matches?.("[data-plan-input]")) return;
    renderSummary();
  });

  if (buildBtn) {
    buildBtn.addEventListener("click", async () => {
      const ym = ymSelect.value;
      try {
        await refreshOrders();
        const { recommended } = computeRecommendedCatchBySpecies(ordersCache, ym);
        for (const sp of SPECIES) {
          const input = $(`[data-plan-input="${sp.id}"]`, tableBody);
          if (input) input.value = recommended[sp.id].toFixed(1);
        }
        renderSummary();
      } catch (e) {
        alert(String(e.message || e));
      }
    });
  }

  const nowYm = currentMonthYMDash();
  if (!ymSelect.value) ymSelect.value = nowYm;
  await loadAndRender();
}

async function injectAuthNav() {
  const nav = document.querySelector('header nav[aria-label="Навигация"]');
  if (!nav || nav.querySelector("[data-auth-slot]")) return;
  const wrap = document.createElement("span");
  wrap.className = "nav-auth";
  wrap.setAttribute("data-auth-slot", "1");
  if (isFileProtocol()) {
    wrap.innerHTML = `<a class="navlink" href="login.html">Вход</a>`;
    nav.appendChild(wrap);
    return;
  }
  let me = null;
  try {
    me = await fetchMe();
  } catch {
    me = null;
  }
  if (me?.role === "admin") {
    wrap.innerHTML = `<a class="navlink" href="admin.html">Админ</a><span class="muted-nav" title="${escapeHtml(me.email)}">${escapeHtml(
      me.email
    )}</span><a class="navlink" href="#" data-logout>Выйти</a>`;
  } else if (me) {
    wrap.innerHTML = `<span class="muted-nav" title="${escapeHtml(me.email)}">${escapeHtml(me.email)}</span><a class="navlink" href="#" data-logout>Выйти</a>`;
  } else {
    wrap.innerHTML = `<a class="navlink" href="login.html">Вход</a><a class="navlink" href="register.html">Регистрация</a>`;
  }
  nav.appendChild(wrap);
  const lo = wrap.querySelector("[data-logout]");
  if (lo) {
    lo.addEventListener("click", async (e) => {
      e.preventDefault();
      try {
        await apiJson("api/auth.php", { method: "POST", body: { action: "logout" } });
      } catch {
        /* ignore */
      }
      window.location.reload();
    });
  }
}

async function initLoginPage() {
  if (isFileProtocol()) {
    showServerRequiredBanner(MAMP_HINT);
    return;
  }
  const form = $("#loginForm");
  const hint = $("#loginHint");
  if (!form) return;
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const email = String(fd.get("email") || "").trim();
    const password = String(fd.get("password") || "");
    if (hint) hint.textContent = "";
    try {
      await apiJson("api/auth.php", { method: "POST", body: { action: "login", email, password } });
      const next = new URLSearchParams(window.location.search).get("next") || "index.html";
      window.location.href = next;
    } catch (err) {
      const msg = String(err.message || err);
      if (hint) hint.textContent = msg;
      else alert(msg);
    }
  });
}

async function initRegisterPage() {
  if (isFileProtocol()) {
    showServerRequiredBanner(MAMP_HINT);
    return;
  }
  const form = $("#registerForm");
  const hint = $("#registerHint");
  if (!form) return;
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const email = String(fd.get("email") || "").trim();
    const password = String(fd.get("password") || "");
    if (hint) hint.textContent = "";
    try {
      await apiJson("api/auth.php", { method: "POST", body: { action: "register", email, password } });
      window.location.href = "index.html";
    } catch (err) {
      const msg = String(err.message || err);
      if (hint) hint.textContent = msg;
      else alert(msg);
    }
  });
}

async function initAdminPage() {
  if (isFileProtocol()) {
    showServerRequiredBanner(MAMP_HINT);
    return;
  }
  const me = await fetchMe();
  if (!me || me.role !== "admin") {
    window.location.href = "login.html?next=" + encodeURIComponent("admin.html");
    return;
  }
  const who = $("#adminWho");
  if (who) who.textContent = me.email;

  const msgBody = $("#adminMessagesTbody");
  const ordBody = $("#adminOrdersTbody");
  const refresh = $("#adminRefresh");

  const adminYm = $("#adminPlanMonth");
  const adminPlanBody = $("#adminPlanTbody");
  const adminPlanSave = $("#adminPlanSave");
  const adminPlanClear = $("#adminPlanClear");
  const adminPlanBuild = $("#adminPlanBuildFromOrders");
  let adminOrdersCache = [];

  async function refreshAdminOrders() {
    adminOrdersCache = await fetchOrders();
  }

  function renderAdminPlanInputs(plan) {
    if (!adminPlanBody) return;
    adminPlanBody.innerHTML = "";
    for (const sp of SPECIES) {
      const value = Number(plan?.[sp.id]) || 0;
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${sp.name}</td>
        <td>
          <input
            type="number"
            min="0"
            step="0.1"
            inputmode="decimal"
            value="${value}"
            data-admin-plan-input="${sp.id}"
            style="width: 160px;"
          />
          <div class="hint">тонн сырья для вылова</div>
        </td>`;
      adminPlanBody.appendChild(tr);
    }
  }

  function readAdminPlanFromInputs() {
    const plan = {};
    for (const sp of SPECIES) {
      const input = $(`[data-admin-plan-input="${sp.id}"]`, adminPlanBody);
      const v = Number(input?.value || 0);
      plan[sp.id] = Number.isFinite(v) ? v : 0;
    }
    return plan;
  }

  async function loadAdminPlan() {
    if (!adminYm || !adminPlanBody) return;
    const ym = adminYm.value;
    try {
      await refreshAdminOrders();
      const stored = await fetchPlan(ym);
      const plan =
        stored && stored.updatedAt
          ? { mussels: stored.mussels, squid: stored.squid, shrimp: stored.shrimp, fish: stored.fish }
          : null;
      renderAdminPlanInputs(plan);
    } catch (e) {
      adminPlanBody.innerHTML = "";
      const tr = document.createElement("tr");
      tr.innerHTML = `<td colspan="2" class="muted" style="padding:18px;">Ошибка загрузки: ${escapeHtml(
        String(e.message || e)
      )}</td>`;
      adminPlanBody.appendChild(tr);
    }
  }

  adminYm?.addEventListener("change", () => void loadAdminPlan());

  adminPlanSave?.addEventListener("click", async () => {
    if (!adminYm) return;
    const ym = adminYm.value;
    const plan = readAdminPlanFromInputs();
    try {
      await savePlanOnServer({
        ym,
        mussels: plan.mussels,
        squid: plan.squid,
        shrimp: plan.shrimp,
        fish: plan.fish,
      });
      alert("План сохранён.");
    } catch (e) {
      alert(String(e.message || e));
    }
  });

  adminPlanClear?.addEventListener("click", () => {
    if (!confirm("Обнулить введённые значения на экране? (чтобы записать нули в базе, нажмите «Сохранить план».)")) return;
    for (const sp of SPECIES) {
      const input = $(`[data-admin-plan-input="${sp.id}"]`, adminPlanBody);
      if (input) input.value = "0";
    }
  });

  adminPlanBuild?.addEventListener("click", async () => {
    if (!adminYm) return;
    const ym = adminYm.value;
    try {
      await refreshAdminOrders();
      const { recommended } = computeRecommendedCatchBySpecies(adminOrdersCache, ym);
      for (const sp of SPECIES) {
        const input = $(`[data-admin-plan-input="${sp.id}"]`, adminPlanBody);
        if (input) input.value = recommended[sp.id].toFixed(1);
      }
    } catch (e) {
      alert(String(e.message || e));
    }
  });

  async function loadMessages() {
    if (!msgBody) return;
    const data = await apiJson("api/contact_admin.php", { method: "GET" });
    const list = data.messages || [];
    msgBody.innerHTML = "";
    if (list.length === 0) {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td colspan="5" class="muted">Нет сообщений.</td>`;
      msgBody.appendChild(tr);
      return;
    }
    for (const m of list) {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td class="muted">${escapeHtml(m.createdAt)}</td>
        <td>${escapeHtml(m.name)}</td>
        <td>${escapeHtml(m.phoneOrEmail)}</td>
        <td>${escapeHtml(m.subject)}</td>
        <td>
          <div class="muted" style="max-width:280px;white-space:pre-wrap;margin-bottom:8px;">${escapeHtml(m.message)}</div>
          <button type="button" class="btn" data-msg-del="${escapeHtml(m.id)}">Удалить</button>
        </td>`;
      msgBody.appendChild(tr);
    }
  }

  async function loadOrders() {
    if (!ordBody) return;
    let orders = [];
    try {
      orders = await fetchOrders();
    } catch (e) {
      ordBody.innerHTML = `<tr><td colspan="7" class="muted">Ошибка: ${escapeHtml(String(e.message || e))}</td></tr>`;
      return;
    }
    ordBody.innerHTML = "";
    for (const o of orders.sort((a, b) => (a.deliveryDate || "").localeCompare(b.deliveryDate || ""))) {
      const sp = SPECIES.find((s) => s.id === o.speciesId)?.name ?? o.speciesId;
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${escapeHtml(o.customerName)}</td>
        <td>${escapeHtml(o.phoneOrEmail)}</td>
        <td>${escapeHtml(sp)}</td>
        <td>${formatTons(o.quantityTons)}</td>
        <td>${escapeHtml(o.deliveryDate || "-")}</td>
        <td>
          <select data-adm-order-status="${escapeHtml(o.id)}" style="width:100%;">
            <option value="new" ${o.status === "new" ? "selected" : ""}>Новый</option>
            <option value="in_progress" ${o.status === "in_progress" ? "selected" : ""}>В обработке</option>
            <option value="done" ${o.status === "done" ? "selected" : ""}>Выполнен</option>
          </select>
        </td>
        <td><button type="button" class="btn" data-adm-order-del="${escapeHtml(o.id)}">Удалить</button></td>`;
      ordBody.appendChild(tr);
    }
  }

  msgBody?.addEventListener("click", async (e) => {
    const b = e.target?.closest?.("[data-msg-del]");
    if (!b) return;
    const id = b.getAttribute("data-msg-del");
    if (!id || !confirm("Удалить сообщение?")) return;
    try {
      await apiJson("api/contact_admin.php", { method: "POST", body: { action: "delete", id } });
      await loadMessages();
    } catch (err) {
      alert(String(err.message || err));
    }
  });

  ordBody?.addEventListener("change", async (e) => {
    const sel = e.target?.closest?.("select[data-adm-order-status]");
    if (!sel) return;
    const orderId = sel.getAttribute("data-adm-order-status");
    try {
      await patchOrderStatus(orderId, sel.value);
      await loadOrders();
    } catch (err) {
      alert(String(err.message || err));
      await loadOrders();
    }
  });

  ordBody?.addEventListener("click", async (e) => {
    const b = e.target?.closest?.("[data-adm-order-del]");
    if (!b) return;
    const id = b.getAttribute("data-adm-order-del");
    if (!id || !confirm("Удалить заказ?")) return;
    try {
      await deleteOrderOnServer(id);
      await loadOrders();
    } catch (err) {
      alert(String(err.message || err));
    }
  });

  refresh?.addEventListener("click", async () => {
    try {
      await loadAdminPlan();
      await loadMessages();
      await loadOrders();
    } catch (e) {
      alert(String(e.message || e));
    }
  });

  const purge = $("#adminPurgeOrders");
  purge?.addEventListener("click", async () => {
    if (!confirm("Удалить все заказы?")) return;
    try {
      await deleteAllOrdersOnServer();
      await loadOrders();
    } catch (e) {
      alert(String(e.message || e));
    }
  });

  const nowYm = currentMonthYMDash();
  if (adminYm) {
    const hasNow = Array.from(adminYm.options).some((o) => o.value === nowYm);
    if (hasNow) adminYm.value = nowYm;
  }

  try {
    await loadAdminPlan();
    await loadMessages();
    await loadOrders();
  } catch (e) {
    alert(String(e.message || e));
  }
}

async function initContactPage() {
  if (isFileProtocol()) {
    showServerRequiredBanner(MAMP_HINT);
    return;
  }

  const form = $("#contactForm");
  const hint = $("#contactFormHint");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const payload = {
      name: String(data.get("name") || "").trim(),
      phoneOrEmail: String(data.get("phoneOrEmail") || "").trim(),
      subject: String(data.get("subject") || "").trim(),
      message: String(data.get("message") || "").trim(),
    };
    try {
      await apiJson("api/contact.php", { method: "POST", body: payload });
      form.reset();
      alert("Сообщение сохранено. Мы свяжемся с вами.");
      if (hint) hint.textContent = "Сообщение принято.";
    } catch (err) {
      alert(String(err.message || err));
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  setActiveNav();
  void injectAuthNav();
  const page = document.body?.dataset?.page;
  if (!page) return;

  if (page === "orders") void initOrdersPage();
  if (page === "planning") void initPlanningPage();
  if (page === "contact") void initContactPage();
  if (page === "login") void initLoginPage();
  if (page === "register") void initRegisterPage();
  if (page === "admin") void initAdminPage();
});
