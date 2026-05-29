/* ============================================================
   BarangayCare – script_new.js
   Frontend → PHP API bridge version
   All data now fetched from / saved to SQL Server via PHP API
   ============================================================ */

// ── API Base URL (adjust if your PHP folder differs) ────────
const API = {
  auth:         'api/auth.php',
  patients:     'api/patients.php',
  queue:        'api/queue.php',
  consultation: 'api/consultation.php',
  billing:      'api/billing.php',
  inventory:    'api/inventory.php',
  staff:        'api/staff.php',
  users:        'api/users.php',
  reports:      'api/reports.php',
};

// ── Role-page access map (unchanged) ─────────────────────────
const ROLE_PAGES = {
  admin:        ['dashboard','registration','queue','consultation','billing','inventory','staff','reports','usermgmt'],
  receptionist: ['dashboard','registration','queue','billing'],
  doctor:       ['dashboard','queue','consultation'],
  pharmacist:   ['dashboard','inventory','billing'],
};

const NAV_CONFIG = [
  { page:'dashboard',    label:'Dashboard',       icon:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="7" height="7" rx="1.5" stroke="currentColor" stroke-width="1.8"/><rect x="14" y="3" width="7" height="7" rx="1.5" stroke="currentColor" stroke-width="1.8"/><rect x="3" y="14" width="7" height="7" rx="1.5" stroke="currentColor" stroke-width="1.8"/><rect x="14" y="14" width="7" height="7" rx="1.5" stroke="currentColor" stroke-width="1.8"/></svg>' },
  { page:'registration', label:'Registration',    icon:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="9" cy="7" r="4" stroke="currentColor" stroke-width="1.8"/><path d="M19 8v6M22 11h-6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>' },
  { page:'queue',        label:'Queue',           icon:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>' },
  { page:'consultation', label:'Consultation',    icon:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.15 12 19.79 19.79 0 0 1 1.08 3.4 2 2 0 0 1 3.05 1.27h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L7.09 9a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 21 16v.92z" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>' },
  { page:'billing',      label:'POS / Billing',   icon:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><rect x="2" y="5" width="20" height="14" rx="2" stroke="currentColor" stroke-width="1.8"/><path d="M2 10h20" stroke="currentColor" stroke-width="1.8"/></svg>' },
  { page:'inventory',    label:'Inventory',       icon:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" stroke="currentColor" stroke-width="1.8"/></svg>' },
  { page:'staff',        label:'Staff',           icon:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="9" cy="7" r="4" stroke="currentColor" stroke-width="1.8"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>' },
  { page:'reports',      label:'Reports',         icon:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><line x1="18" y1="20" x2="18" y2="10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><line x1="12" y1="20" x2="12" y2="4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><line x1="6" y1="20" x2="6" y2="14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>' },
  { page:'usermgmt',     label:'User Management', icon:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="8" r="4" stroke="currentColor" stroke-width="1.8"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>', adminOnly:true },
];

// ── Current logged-in user (populated after login) ───────────
let currentUser = null;

// ── Lightweight in-session cache (cleared on logout) ─────────
const cache = { billingItems: [], consultPatient: null, currentQueueEntry: null };

/* ============================================================
   FETCH HELPERS
   ============================================================ */
async function api(url, options = {}) {
  try {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      ...options,
    });
    const data = await res.json();
    if (!res.ok || data.error) {
      showToast(data.error || data.message || 'Request failed.', 'error');
      return null;
    }
    return data;
  } catch (err) {
    showToast('Network error. Check server connection.', 'error');
    console.error(err);
    return null;
  }
}

const GET    = (url)          => api(url);
const POST   = (url, body)    => api(url, { method:'POST',   body: JSON.stringify(body) });
const PUT    = (url, body)    => api(url, { method:'PUT',    body: JSON.stringify(body) });
const DELETE = (url)          => api(url, { method:'DELETE' });

/* ============================================================
   HELPERS (unchanged from original)
   ============================================================ */
function calcAge(dob) {
  if (!dob) return '—';
  const b = new Date(dob), n = new Date();
  let age = n.getFullYear() - b.getFullYear();
  if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) age--;
  return isNaN(age) ? '—' : age;
}
function fmtMoney(n)  { return '₱' + (parseFloat(n)||0).toFixed(2); }
function fmtDate(d)   { return d ? new Date(d).toLocaleDateString('en-PH',{year:'numeric',month:'short',day:'numeric'}) : '—'; }
function showToast(msg, type='') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'toast show' + (type ? ' toast-'+type : '');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove('show'), 2800);
}
function openModal(id)  { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }
function getStatusBadge(status) {
  const map = { instock:'badge-instock', lowstock:'badge-lowstock', critical:'badge-critical' };
  const label = { instock:'In Stock', lowstock:'Low Stock', critical:'Critical' };
  return `<span class="badge ${map[status]||''}">${label[status]||status}</span>`;
}

/* ============================================================
   AUTH
   ============================================================ */
async function login() {
  const username = document.getElementById('loginUsername').value.trim();
  const password = document.getElementById('loginPassword').value.trim();
  if (!username || !password) { showToast('Enter username and password.', 'error'); return; }

  const res = await POST(`${API.auth}?action=login`, { username, password });
  if (!res) return;

  currentUser = res.user;
  document.getElementById('loginOverlay').classList.remove('active');
  document.getElementById('appShell').classList.add('active');
  document.getElementById('currentUserName').textContent = currentUser.full_name;
  document.getElementById('currentUserRole').textContent = currentUser.role_name;

  buildNav();
  navigateTo('dashboard');
}

async function logout() {
  await POST(`${API.auth}?action=logout`, {});
  currentUser = null;
  Object.keys(cache).forEach(k => cache[k] = null);
  cache.billingItems = [];
  document.getElementById('appShell').classList.remove('active');
  document.getElementById('loginOverlay').classList.add('active');
  document.getElementById('loginUsername').value = '';
  document.getElementById('loginPassword').value = '';
}

// Check existing session on page load
window.addEventListener('DOMContentLoaded', async () => {
  const res = await GET(`${API.auth}?action=me`);
  if (res?.authenticated) {
    currentUser = res.user;
    document.getElementById('loginOverlay').classList.remove('active');
    document.getElementById('appShell').classList.add('active');
    document.getElementById('currentUserName').textContent = currentUser.full_name;
    document.getElementById('currentUserRole').textContent = currentUser.role_name;
    buildNav();
    navigateTo('dashboard');
  }
});

/* ============================================================
   NAVIGATION
   ============================================================ */
function buildNav() {
  const allowed = ROLE_PAGES[currentUser.role_name] || [];
  const nav = document.getElementById('mainNav');
  nav.innerHTML = NAV_CONFIG
    .filter(n => allowed.includes(n.page))
    .map(n => `<button class="nav-btn" onclick="navigateTo('${n.page}')" data-page="${n.page}">
                 ${n.icon}<span>${n.label}</span></button>`).join('');
}

function navigateTo(page) {
  document.querySelectorAll('.page-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  const section = document.getElementById(`page-${page}`);
  if (section) section.classList.add('active');
  document.querySelector(`[data-page="${page}"]`)?.classList.add('active');

  const loaders = {
    dashboard:    loadDashboard,
    registration: loadPatients,
    queue:        loadQueue,
    consultation: loadConsultation,
    billing:      loadBilling,
    inventory:    loadInventory,
    staff:        loadStaff,
    reports:      loadReports,
    usermgmt:     loadUsers,
  };
  loaders[page]?.();
}

/* ============================================================
   DASHBOARD
   ============================================================ */
async function loadDashboard() {
  const res = await GET(`${API.reports}?type=dashboard`);
  if (!res) return;
  const s = res.stats;

  document.getElementById('dashTotalPatients').textContent = s.total_patients  ?? 0;
  document.getElementById('dashQueueWaiting').textContent  = s.queue_waiting   ?? 0;
  document.getElementById('dashTodayRevenue').textContent  = fmtMoney(s.today_revenue ?? 0);
  document.getElementById('dashLowStock').textContent      = s.low_stock_count ?? 0;

  // Recent patients table
  const tbody = document.getElementById('dashRecentPatients');
  if (tbody) tbody.innerHTML = (res.recent_patients || []).map(p =>
    `<tr>
       <td>${p.patient_id}</td>
       <td>${p.full_name}</td>
       <td>${p.gender}</td>
       <td><span class="badge">${p.category}</span></td>
       <td>${fmtDate(p.last_visit)}</td>
     </tr>`).join('') || '<tr><td colspan="5">No recent patients.</td></tr>';

  loadNotifications();
}

async function loadNotifications() {
  const res = await GET(`${API.reports}?type=inventory`);
  if (!res) return;
  const low       = (res.summary || []).find(r => r.status === 'lowstock');
  const critical  = (res.summary || []).find(r => r.status === 'critical');
  const expiring  = res.expiring || [];
  const count     = (low?.count ?? 0) + (critical?.count ?? 0) + expiring.length;
  const bell      = document.getElementById('notifBadge');
  if (bell) bell.textContent = count > 0 ? count : '';
}

/* ============================================================
   REGISTRATION / PATIENTS
   ============================================================ */
async function loadPatients(search = '') {
  const url = search ? `${API.patients}?search=${encodeURIComponent(search)}` : API.patients;
  const res = await GET(url);
  if (!res) return;

  const tbody = document.getElementById('patientTableBody');
  if (!tbody) return;
  tbody.innerHTML = (res.data || []).map(p => `
    <tr>
      <td>${p.patient_id}</td>
      <td>${p.full_name}</td>
      <td>${calcAge(p.dob)}</td>
      <td>${p.gender}</td>
      <td><span class="badge">${p.category}</span></td>
      <td>${fmtDate(p.last_visit)}</td>
      <td>
        <button class="btn btn-sm" onclick="editPatient('${p.patient_id}')">Edit</button>
        <button class="btn btn-sm btn-danger" onclick="deletePatient('${p.patient_id}')">Delete</button>
        <button class="btn btn-sm" onclick="addToQueue('${p.patient_id}','${p.full_name}')">+ Queue</button>
      </td>
    </tr>`).join('') || '<tr><td colspan="7">No patients found.</td></tr>';
}

async function savePatient() {
  const id = document.getElementById('patientModalId').value;
  const body = {
    full_name:   document.getElementById('patientName').value.trim(),
    dob:         document.getElementById('patientDob').value,
    gender:      document.getElementById('patientGender').value,
    contact:     document.getElementById('patientContact').value.trim(),
    address:     document.getElementById('patientAddress').value.trim(),
    category:    document.getElementById('patientCategory').value,
    med_history: document.getElementById('patientMedHistory').value.trim(),
  };
  if (!body.full_name || !body.dob || !body.gender) { showToast('Fill required fields.','error'); return; }

  const res = id
    ? await PUT(`${API.patients}?id=${id}`, body)
    : await POST(API.patients, body);

  if (!res) return;
  showToast(res.message || 'Saved.', 'success');
  closeModal('patientModal');
  loadPatients();
}

async function editPatient(id) {
  const res = await GET(`${API.patients}?id=${id}`);
  if (!res?.data) return;
  const p = res.data;
  document.getElementById('patientModalId').value     = p.patient_id;
  document.getElementById('patientName').value         = p.full_name;
  document.getElementById('patientDob').value          = p.dob?.split('T')[0] ?? '';
  document.getElementById('patientGender').value       = p.gender;
  document.getElementById('patientContact').value      = p.contact ?? '';
  document.getElementById('patientAddress').value      = p.address ?? '';
  document.getElementById('patientCategory').value     = p.category;
  document.getElementById('patientMedHistory').value   = p.med_history ?? '';
  openModal('patientModal');
}

async function deletePatient(id) {
  if (!confirm('Soft-delete this patient? They can be restored later.')) return;
  const res = await DELETE(`${API.patients}?id=${id}`);
  if (res) { showToast('Patient deleted (restorable).', 'success'); loadPatients(); }
}

async function loadDeletedPatients() {
  const res = await GET(`${API.patients}?action=deleted`);
  if (!res) return;
  const tbody = document.getElementById('deletedPatientBody');
  if (!tbody) return;
  tbody.innerHTML = (res.data || []).map(p => `
    <tr>
      <td>${p.patient_id}</td><td>${p.full_name}</td>
      <td>${fmtDate(p.deleted_at)}</td><td>${p.deleted_by ?? '—'}</td>
      <td><button class="btn btn-sm" onclick="restorePatient('${p.patient_id}')">Restore</button></td>
    </tr>`).join('') || '<tr><td colspan="5">No deleted patients.</td></tr>';
}

async function restorePatient(id) {
  const res = await POST(`${API.patients}?action=restore&id=${id}`, {});
  if (res) { showToast('Patient restored.', 'success'); loadDeletedPatients(); loadPatients(); }
}

/* ============================================================
   QUEUE
   ============================================================ */
async function loadQueue() {
  const res = await GET(API.queue);
  if (!res) return;
  const all     = res.data || [];
  const waiting = all.filter(q => q.status === 'waiting');
  const serving = all.find(q  => q.status === 'serving');
  const done    = all.filter(q => q.status === 'done').length;

  document.getElementById('queueDoneCount').textContent    = done;
  document.getElementById('queueWaitingCount').textContent = waiting.length;

  if (serving) {
    document.getElementById('currentTicket').textContent  = serving.ticket_num;
    document.getElementById('currentPatient').textContent = serving.patient_name;
  }

  const tbody = document.getElementById('queueTableBody');
  if (tbody) tbody.innerHTML = waiting.map(q => `
    <tr>
      <td><strong>${q.ticket_num}</strong></td>
      <td>${q.patient_name}</td>
      <td>${q.is_priority ? '<span class="badge badge-priority">Priority</span>' : 'Regular'}</td>
      <td>${q.wait_minutes ?? 0} min</td>
      <td>
        <button class="btn btn-sm" onclick="serveQueue(${q.queue_id})">Serve</button>
        <button class="btn btn-sm btn-danger" onclick="cancelQueue(${q.queue_id})">Cancel</button>
      </td>
    </tr>`).join('') || '<tr><td colspan="5">Queue is empty.</td></tr>';
}

async function addToQueue(patientId, patientName) {
  const res = await POST(API.queue, { patient_id: patientId });
  if (res) { showToast(`Ticket ${res.data?.ticket_num} issued for ${patientName}.`, 'success'); loadQueue(); }
}

async function serveQueue(queueId) {
  const res = await PUT(`${API.queue}?id=${queueId}`, { status: 'serving' });
  if (res) { showToast('Now serving.', 'success'); loadQueue(); }
}

async function cancelQueue(queueId) {
  if (!confirm('Cancel this queue entry?')) return;
  const res = await PUT(`${API.queue}?id=${queueId}`, { status: 'cancelled' });
  if (res) { showToast('Queue entry cancelled.', 'success'); loadQueue(); }
}

/* ============================================================
   CONSULTATION
   ============================================================ */
async function loadConsultation() {
  // Load today's serving patient
  const qRes = await GET(API.queue);
  const serving = (qRes?.data || []).find(q => q.status === 'serving');
  if (serving) {
    cache.currentQueueEntry = serving;
    document.getElementById('consultPatientName').textContent = serving.patient_name;
    document.getElementById('consultTicket').textContent      = serving.ticket_num;
    // Check for existing consultation
    const cRes = await GET(`${API.consultation}?queue_id=${serving.queue_id}`);
    if (cRes?.data) fillConsultForm(cRes.data);
  }
}

function fillConsultForm(c) {
  document.getElementById('consultComplaint').value = c.chief_complaint ?? '';
  document.getElementById('consultDiagnosis').value = c.diagnosis ?? '';
  document.getElementById('consultNotes').value     = c.doctor_notes ?? '';
  document.getElementById('consultPatientHistory').textContent = c.med_history ?? 'None on record.';
  document.getElementById('consultAge').textContent   = calcAge(c.dob);
  document.getElementById('consultGender').textContent = c.gender ?? '—';
}

async function saveConsultation(complete = false) {
  const q = cache.currentQueueEntry;
  if (!q) { showToast('No active patient in queue.', 'error'); return; }

  const body = {
    queue_id:        q.queue_id,
    patient_id:      q.patient_id,
    chief_complaint: document.getElementById('consultComplaint').value,
    diagnosis:       document.getElementById('consultDiagnosis').value,
    doctor_notes:    document.getElementById('consultNotes').value,
    status:          complete ? 'completed' : 'ongoing',
    prescriptions:   cache.prescription || [],
  };

  // Check if consult already exists
  const existing = await GET(`${API.consultation}?queue_id=${q.queue_id}`);
  let res;
  if (existing?.data?.consultation_id) {
    res = await PUT(`${API.consultation}?id=${existing.data.consultation_id}`, body);
  } else {
    res = await POST(API.consultation, body);
  }

  if (res) {
    showToast(complete ? 'Consultation completed.' : 'Saved.', 'success');
    if (complete) loadQueue();
  }
}

/* ============================================================
   BILLING / POS
   ============================================================ */
async function loadBilling() {
  // Load inventory items for the item picker
  const invRes = await GET(API.inventory);
  const items  = invRes?.data || [];
  const sel    = document.getElementById('billingItemSelect');
  if (sel) {
    sel.innerHTML = '<option value="">-- Select Item --</option>' +
      items.map(i => `<option value="${i.item_code}" data-price="${i.unit_price}">${i.item_name} (${fmtMoney(i.unit_price)})</option>`).join('');
  }
  renderBillingTable();
}

function renderBillingTable() {
  const tbody = document.getElementById('billingItemBody');
  if (!tbody) return;
  let sub = 0;
  tbody.innerHTML = (cache.billingItems || []).map((item, i) => {
    const line = item.unit_price * item.qty;
    sub += line;
    return `<tr>
      <td>${item.description}</td>
      <td>${fmtMoney(item.unit_price)}</td>
      <td>${item.qty}</td>
      <td>${fmtMoney(line)}</td>
      <td><button class="btn btn-sm btn-danger" onclick="removeBillingItem(${i})">✕</button></td>
    </tr>`;
  }).join('') || '<tr><td colspan="5">No items.</td></tr>';

  const disc    = (parseFloat(document.getElementById('billingDiscount')?.value) || 0) / 100;
  const discAmt = sub * disc;
  const total   = sub - discAmt;
  const cash    = parseFloat(document.getElementById('billingCash')?.value) || 0;
  const change  = cash - total;

  if (document.getElementById('billingSubtotal')) document.getElementById('billingSubtotal').textContent = fmtMoney(sub);
  if (document.getElementById('billingDiscAmt'))  document.getElementById('billingDiscAmt').textContent  = fmtMoney(discAmt);
  if (document.getElementById('billingTotal'))    document.getElementById('billingTotal').textContent    = fmtMoney(total);
  if (document.getElementById('billingChange'))   document.getElementById('billingChange').textContent   = fmtMoney(change < 0 ? 0 : change);
}

function addBillingItem() {
  const sel   = document.getElementById('billingItemSelect');
  const qty   = parseInt(document.getElementById('billingQty')?.value) || 1;
  const code  = sel?.value;
  const opt   = sel?.options[sel.selectedIndex];
  if (!code || !opt) { showToast('Select an item.', 'error'); return; }
  cache.billingItems.push({
    item_code:   code,
    description: opt.text.split(' (')[0],
    unit_price:  parseFloat(opt.dataset.price) || 0,
    qty,
    is_service:  code.startsWith('SVC'),
  });
  renderBillingTable();
}

function removeBillingItem(idx) {
  cache.billingItems.splice(idx, 1);
  renderBillingTable();
}

async function processPayment() {
  if (!cache.billingItems.length) { showToast('Add at least one item.', 'error'); return; }
  const cash = parseFloat(document.getElementById('billingCash')?.value) || 0;
  if (cash <= 0) { showToast('Enter cash amount.', 'error'); return; }

  const body = {
    patient_id:      cache.billingPatient?.patient_id || null,
    walk_in_name:    cache.billingPatient ? null : 'Walk-in',
    consultation_id: cache.currentConsultationId || null,
    discount_pct:    parseFloat(document.getElementById('billingDiscount')?.value) || 0,
    cash_received:   cash,
    items:           cache.billingItems.map(i => ({
      item_code:   i.item_code,
      description: i.description,
      unit_price:  i.unit_price,
      quantity:    i.qty,
      is_service:  i.is_service ? 1 : 0,
    })),
  };

  const res = await POST(API.billing, body);
  if (res) {
    showToast(`Payment processed! Change: ${fmtMoney(res.data?.change_amt ?? 0)}`, 'success');
    cache.billingItems = [];
    renderBillingTable();
    loadDashboard();
  }
}

/* ============================================================
   INVENTORY
   ============================================================ */
async function loadInventory(filter = '') {
  const url = filter ? `${API.inventory}?status=${filter}` : API.inventory;
  const res = await GET(url);
  if (!res) return;

  const tbody = document.getElementById('inventoryTableBody');
  if (!tbody) return;
  tbody.innerHTML = (res.data || []).map(i => `
    <tr>
      <td>${i.item_code}</td>
      <td>${i.item_name}</td>
      <td>${i.category_name}</td>
      <td>${i.stock_qty}</td>
      <td>${i.threshold}</td>
      <td>${fmtMoney(i.unit_price)}</td>
      <td>${fmtDate(i.expiry_date)}</td>
      <td>${getStatusBadge(i.status)}${i.expiring_soon ? ' <span class="badge badge-warning">Expiring</span>' : ''}</td>
      <td>
        <button class="btn btn-sm" onclick="editInventory('${i.item_code}')">Edit</button>
        <button class="btn btn-sm btn-danger" onclick="deleteInventory('${i.item_code}')">Remove</button>
      </td>
    </tr>`).join('') || '<tr><td colspan="9">No items found.</td></tr>';
}

async function saveInventory() {
  const code = document.getElementById('invCode').value.trim();
  const body = {
    item_name:   document.getElementById('invName').value.trim(),
    category_id: parseInt(document.getElementById('invCategory').value),
    supplier_id: parseInt(document.getElementById('invSupplier').value),
    stock_qty:   parseInt(document.getElementById('invStock').value) || 0,
    threshold:   parseInt(document.getElementById('invThreshold').value) || 20,
    unit_price:  parseFloat(document.getElementById('invPrice').value) || 0,
    expiry_date: document.getElementById('invExpiry').value || null,
  };
  if (!code || !body.item_name) { showToast('Code and name required.', 'error'); return; }

  const isEdit = document.getElementById('invModalIsEdit')?.value === '1';
  const res = isEdit
    ? await PUT(`${API.inventory}?id=${code}`, body)
    : await POST(API.inventory, { item_code: code, ...body });

  if (res) { showToast('Inventory saved.', 'success'); closeModal('inventoryModal'); loadInventory(); }
}

async function editInventory(code) {
  const res = await GET(API.inventory);
  const item = (res?.data || []).find(i => i.item_code === code);
  if (!item) return;
  document.getElementById('invCode').value           = item.item_code;
  document.getElementById('invName').value           = item.item_name;
  document.getElementById('invStock').value          = item.stock_qty;
  document.getElementById('invThreshold').value      = item.threshold;
  document.getElementById('invPrice').value          = item.unit_price;
  document.getElementById('invExpiry').value         = item.expiry_date?.split('T')[0] ?? '';
  document.getElementById('invModalIsEdit').value    = '1';
  openModal('inventoryModal');
}

async function deleteInventory(code) {
  if (!confirm('Remove this item? It can be restored.')) return;
  const res = await DELETE(`${API.inventory}?id=${code}`);
  if (res) { showToast('Item removed (restorable).', 'success'); loadInventory(); }
}

/* ============================================================
   STAFF
   ============================================================ */
async function loadStaff() {
  const res = await GET(API.staff);
  if (!res) return;
  const tbody = document.getElementById('staffTableBody');
  if (!tbody) return;
  tbody.innerHTML = (res.data || []).map(s => `
    <tr>
      <td>${s.staff_id}</td><td>${s.full_name}</td><td>${s.role}</td>
      <td>${s.specialization ?? '—'}</td><td>${s.contact ?? '—'}</td>
      <td>${s.schedule ?? '—'}</td>
      <td><span class="badge">${s.status}</span></td>
      <td>
        <button class="btn btn-sm" onclick="editStaff('${s.staff_id}')">Edit</button>
        <button class="btn btn-sm btn-danger" onclick="deleteStaff('${s.staff_id}')">Remove</button>
      </td>
    </tr>`).join('') || '<tr><td colspan="8">No staff found.</td></tr>';
}

async function saveStaff() {
  const id   = document.getElementById('staffModalId').value;
  const body = {
    full_name:      document.getElementById('staffName').value.trim(),
    role:           document.getElementById('staffRole').value,
    specialization: document.getElementById('staffSpec').value.trim(),
    contact:        document.getElementById('staffContact').value.trim(),
    schedule:       document.getElementById('staffSchedule').value.trim(),
    status:         document.getElementById('staffStatus').value,
  };
  if (!body.full_name || !body.role) { showToast('Name and role required.', 'error'); return; }
  const res = id
    ? await PUT(`${API.staff}?id=${id}`, body)
    : await POST(API.staff, body);
  if (res) { showToast('Staff saved.', 'success'); closeModal('staffModal'); loadStaff(); }
}

async function deleteStaff(id) {
  if (!confirm('Remove this staff member?')) return;
  const res = await DELETE(`${API.staff}?id=${id}`);
  if (res) { showToast('Staff removed (restorable).', 'success'); loadStaff(); }
}

/* ============================================================
   USER MANAGEMENT
   ============================================================ */
async function loadUsers() {
  const res = await GET(API.users);
  if (!res) return;
  const tbody = document.getElementById('usersTableBody');
  if (!tbody) return;
  tbody.innerHTML = (res.data || []).map(u => `
    <tr>
      <td>${u.username}</td><td>${u.full_name}</td><td>${u.role_name}</td>
      <td><span class="badge">${u.status}</span></td>
      <td>${fmtDate(u.last_login)}</td>
      <td>
        <button class="btn btn-sm" onclick="editUser(${u.user_id})">Edit</button>
        <button class="btn btn-sm btn-danger" onclick="deleteUser(${u.user_id})">Deactivate</button>
      </td>
    </tr>`).join('') || '<tr><td colspan="6">No users found.</td></tr>';
}

async function saveUser() {
  const id   = document.getElementById('userModalId').value;
  const body = {
    username:  document.getElementById('userUsername').value.trim(),
    full_name: document.getElementById('userFullName').value.trim(),
    role_name: document.getElementById('userRole').value,
    password:  document.getElementById('userPassword').value.trim(),
    status:    document.getElementById('userStatus').value,
  };
  if (!body.username || !body.role_name) { showToast('Username and role required.', 'error'); return; }
  if (!id && !body.password) { showToast('Password required for new user.', 'error'); return; }

  const res = id
    ? await PUT(`${API.users}?id=${id}`, body)
    : await POST(API.users, body);
  if (res) { showToast('User saved.', 'success'); closeModal('userModal'); loadUsers(); }
}

async function deleteUser(id) {
  if (!confirm('Deactivate this user? They can be restored.')) return;
  const res = await DELETE(`${API.users}?id=${id}`);
  if (res) { showToast('User deactivated.', 'success'); loadUsers(); }
}

/* ============================================================
   REPORTS
   ============================================================ */
async function loadReports() {
  const [salesRes, topMedRes, visitsRes] = await Promise.all([
    GET(`${API.reports}?type=daily_sales&days=7`),
    GET(`${API.reports}?type=top_medicines`),
    GET(`${API.reports}?type=visits`),
  ]);

  // Revenue chart (last 7 days)
  const sales = salesRes?.data || [];
  const revenueCtx = document.getElementById('revenueChart');
  if (revenueCtx && window.Chart) {
    new Chart(revenueCtx, {
      type: 'bar',
      data: {
        labels:   sales.map(r => r.sale_date).reverse(),
        datasets: [{ label: 'Revenue (₱)', data: sales.map(r => r.net_revenue).reverse(),
                     backgroundColor: '#2c6e49' }],
      },
      options: { responsive: true, plugins: { legend: { display: false } } }
    });
  }

  // Top medicines table
  const medTbody = document.getElementById('topMedTableBody');
  if (medTbody) {
    medTbody.innerHTML = (topMedRes?.data || []).map(m =>
      `<tr><td>${m.item_name}</td><td>${m.total_dispensed}</td><td>${fmtMoney(m.total_revenue)}</td></tr>`
    ).join('') || '<tr><td colspan="3">No data.</td></tr>';
  }

  // Visits summary
  const visitTbody = document.getElementById('visitTableBody');
  if (visitTbody) {
    visitTbody.innerHTML = (visitsRes?.data || []).slice(0,6).map(v =>
      `<tr><td>${v.month_name} ${v.yr}</td><td>${v.visit_count}</td></tr>`
    ).join('') || '<tr><td colspan="2">No data.</td></tr>';
  }
}

/* ============================================================
   GLOBAL SEARCH
   ============================================================ */
async function globalSearch(query) {
  if (!query.trim()) return;
  const res = await GET(`${API.patients}?search=${encodeURIComponent(query)}`);
  const results = res?.data || [];
  const box = document.getElementById('globalSearchResults');
  if (box) {
    box.innerHTML = results.length
      ? results.map(p => `<div class="search-result" onclick="navigateTo('registration');loadPatients('${p.full_name}')">
            <strong>${p.patient_id}</strong> – ${p.full_name} (${p.category})</div>`).join('')
      : '<div class="search-result">No results found.</div>';
    box.style.display = 'block';
  }
}
