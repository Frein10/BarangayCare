/* ============================================
   BarangayCare – script.js  (SQL Server Edition)
   All state now persisted via PHP → SQL Server.
   UI, events, and logic are unchanged from original.
   ============================================ */

/* =============================================
   API LAYER  –  replaces the old `state` object
   ============================================= */
const API_BASE = 'api';          // folder where your PHP files live
const API = {
  auth:         `${API_BASE}/auth.php`,
  patients:     `${API_BASE}/patients.php`,
  queue:        `${API_BASE}/queue.php`,
  consultation: `${API_BASE}/consultation.php`,
  billing:      `${API_BASE}/billing.php`,
  inventory:    `${API_BASE}/inventory.php`,
  staff:        `${API_BASE}/staff.php`,
  users:        `${API_BASE}/users.php`,
  reports:      `${API_BASE}/reports.php`,
};

async function apiFetch(url, options = {}) {
  try {
    const res  = await fetch(url, { headers:{ 'Content-Type':'application/json' }, credentials:'same-origin', ...options });
    const data = await res.json();
    if (data.error)   { showToast(data.error,   'warn'); return null; }
    if (data.message && !data.success) { showToast(data.message, 'warn'); return null; }
    return data;
  } catch(e) {
    showToast('Server error. Is the API running?', 'warn');
    console.error(e);
    return null;
  }
}
const GET    = url        => apiFetch(url);
const POST   = (url,body) => apiFetch(url, { method:'POST',   body: JSON.stringify(body) });
const PUT    = (url,body) => apiFetch(url, { method:'PUT',    body: JSON.stringify(body) });
const Delete = url        => apiFetch(url, { method:'DELETE' });

/* =============================================
   AUTH & ROLES  (unchanged structure)
   ============================================= */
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

let currentUser = null;

/* =============================================
   IN-SESSION CACHE
   Lightweight – only lives during this browser tab.
   No data is lost; it's just speed optimisation.
   Real data always comes from / goes to the DB.
   ============================================= */
const cache = {
  patients:        [],   // last loaded patient list
  inventory:       [],   // last loaded inventory list
  billing:         [],   // current billing row items
  billingPatient:  null, // { patient_id, name, category }
  prescription:    [],   // current consultation prescriptions
  consultPatient:  null, // { name, id, queueNum, age, gender, medHistory, category, queue_id, consultation_id }
  currentServing:  null, // active queue entry
  queue:           [],   // current queue list
  transactions:    [],   // transaction history cache
  staff:           [],
  users:           [],
  queueDoneCount:  0,
};

/* =============================================
   HELPERS  (identical to original)
   ============================================= */
function calcAge(dob) {
  if (!dob) return '—';
  const b = new Date(dob), n = new Date();
  let age = n.getFullYear() - b.getFullYear();
  if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) age--;
  return isNaN(age) ? '—' : age;
}

function fmtMoney(n) { return '₱' + (parseFloat(n)||0).toFixed(2); }
function fmtDate(d)  { return d ? new Date(d).toLocaleDateString('en-PH', {year:'numeric',month:'short',day:'numeric'}) : '—'; }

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
  const lbl = { instock:'In Stock', lowstock:'Low Stock', critical:'Critical' };
  return `<span class="badge ${map[status]||''}">${lbl[status]||status}</span>`;
}

function getCategoryBadge(cat) {
  if (cat==='senior') return '<span class="badge badge-senior">Senior</span>';
  if (cat==='pwd')    return '<span class="badge badge-pwd">PWD</span>';
  return '<span class="badge badge-regular">Regular</span>';
}

/* =============================================
   LOGIN  –  now calls api/auth.php
   ============================================= */
document.getElementById('loginBtn').addEventListener('click', doLogin);
document.getElementById('loginPass').addEventListener('keydown', e => { if(e.key==='Enter') doLogin(); });
document.getElementById('togglePass').addEventListener('click', () => {
  const inp = document.getElementById('loginPass');
  inp.type = inp.type === 'password' ? 'text' : 'password';
});

async function doLogin() {
  const u   = document.getElementById('loginUser').value.trim().toLowerCase();
  const p   = document.getElementById('loginPass').value;
  const err = document.getElementById('loginError');

  const res = await POST(`${API.auth}?action=login`, { username: u, password: p });
  if (!res) { err.style.display = 'block'; return; }

  err.style.display = 'none';
  // Map DB response → same shape original code expected
  currentUser = {
    username:  res.user.username,
    name:      res.user.full_name,
    role:      res.user.role_name,
    roleLabel: res.user.role_name.charAt(0).toUpperCase() + res.user.role_name.slice(1),
  };

  document.getElementById('loginOverlay').style.display = 'none';
  document.getElementById('appShell').style.display = 'flex';
  initApp();
}

/* Auto-restore session on page reload */
window.addEventListener('DOMContentLoaded', async () => {
  const res = await GET(`${API.auth}?action=me`);
  if (res?.authenticated) {
    currentUser = {
      username:  res.user.username,
      name:      res.user.full_name,
      role:      res.user.role_name,
      roleLabel: res.user.role_name.charAt(0).toUpperCase() + res.user.role_name.slice(1),
    };
    document.getElementById('loginOverlay').style.display = 'none';
    document.getElementById('appShell').style.display = 'flex';
    initApp();
  }
});

/* =============================================
   APP INIT  (same structure as original)
   ============================================= */
function initApp() {
  buildSidebar();
  updateSidebarUser();
  document.getElementById('todayDate').textContent =
    new Date().toLocaleDateString('en-PH', { weekday:'short', year:'numeric', month:'long', day:'numeric' });

  const pages = ROLE_PAGES[currentUser.role];
  navigate(pages[0]);

  // Wire up all events (unchanged from original)
  wireRegistration();
  wireQueue();
  wireConsultation();
  wireBilling();
  wireInventory();
  wireStaff();
  wireReports();
  wireUserMgmt();
  wireGlobalSearch();
  wireTopbar();

  // Load initial data
  renderRegTable();
  renderQueue();
  renderInventory();
  renderStaffTable();
  renderUserTable();
  updateDashboard();
  buildNotifications();
  populateTicketPatientSelect();
}

/* =============================================
   SIDEBAR & NAVIGATION  (unchanged)
   ============================================= */
function buildSidebar() {
  const nav = document.getElementById('sidebarNav');
  const allowed = ROLE_PAGES[currentUser.role];
  nav.innerHTML = '';
  NAV_CONFIG.forEach(item => {
    if (!allowed.includes(item.page)) return;
    const a = document.createElement('a');
    a.className = 'nav-item';
    a.dataset.page = item.page;
    a.href = '#';
    a.innerHTML = item.icon + item.label;
    a.addEventListener('click', e => { e.preventDefault(); navigate(item.page); });
    nav.appendChild(a);
  });
}

function updateSidebarUser() {
  const u = currentUser;
  document.getElementById('sidebarAvatar').textContent = u.name.split(' ').map(w=>w[0]).join('').substring(0,2).toUpperCase();
  document.getElementById('sidebarName').textContent   = u.name;
  document.getElementById('sidebarRole').textContent   = u.roleLabel;
}

function navigate(pageId) {
  document.querySelectorAll('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.page === pageId));
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('active', p.id === `page-${pageId}`));
  if (pageId === 'reports')   { chartsDrawn = false; drawCharts(); }
  if (pageId === 'dashboard') updateDashboard();
  const sb = document.getElementById('sidebar');
  if (sb.classList.contains('open')) sb.classList.remove('open');
}

document.getElementById('logoutBtn').addEventListener('click', async () => {
  await POST(`${API.auth}?action=logout`, {});
  currentUser = null;
  Object.keys(cache).forEach(k => Array.isArray(cache[k]) ? cache[k] = [] : cache[k] = null);
  cache.queueDoneCount = 0;
  document.getElementById('appShell').style.display    = 'none';
  document.getElementById('loginOverlay').style.display = 'flex';
  document.getElementById('loginUser').value = '';
  document.getElementById('loginPass').value = '';
});

document.getElementById('hamburger').addEventListener('click', () => {
  document.getElementById('sidebar').classList.toggle('open');
});
document.addEventListener('click', e => {
  const sb = document.getElementById('sidebar');
  const hb = document.getElementById('hamburger');
  if (sb.classList.contains('open') && !sb.contains(e.target) && !hb.contains(e.target))
    sb.classList.remove('open');
});

/* =============================================
   TOPBAR (notifications)  –  unchanged wiring,
   data now from DB via buildNotifications()
   ============================================= */
function wireTopbar() {
  const btn = document.getElementById('notifBtn');
  const dd  = document.getElementById('notifDropdown');
  btn.addEventListener('click', e => { e.stopPropagation(); dd.classList.toggle('open'); });
  document.addEventListener('click', e => { if(!dd.contains(e.target) && !btn.contains(e.target)) dd.classList.remove('open'); });
  document.getElementById('clearNotif').addEventListener('click', () => {
    document.getElementById('notifList').innerHTML = '<div class="notif-empty">No notifications</div>';
    document.getElementById('notifDot').classList.remove('show');
  });
}

async function buildNotifications() {
  const res = await GET(`${API.reports}?type=dashboard`);
  if (!res) return;
  const stats    = res.stats     || {};
  const lowStock = res.low_stock || [];
  const items    = [];

  if (lowStock.length)
    items.push({ warn:true, title:`${lowStock.length} medicines need restocking`, body: lowStock.map(i=>i.item_name).join(', ') });
  if (stats.expiring_soon > 0)
    items.push({ warn:true, title:`${stats.expiring_soon} medicines expiring within 30 days`, body:'Check inventory for details.' });
  if (stats.queue_waiting > 0)
    items.push({ warn:false, title:`${stats.queue_waiting} patients in queue`, body:'Waiting for consultation' });

  const list = document.getElementById('notifList');
  if (!items.length) { list.innerHTML = '<div class="notif-empty">No notifications</div>'; return; }
  list.innerHTML = items.map(i=>`<div class="notif-item ${i.warn?'notif-warn':''}"><div class="notif-title">${i.title}</div><div class="notif-body">${i.body}</div></div>`).join('');
  if (items.some(i=>i.warn)) document.getElementById('notifDot').classList.add('show');
}

/* =============================================
   DASHBOARD  –  data from vw_DashboardStats
   ============================================= */
async function updateDashboard() {
  const res = await GET(`${API.reports}?type=dashboard`);
  if (!res) return;
  const s = res.stats || {};

  document.getElementById('dashTotalPatients').textContent = s.total_patients  || 0;
  document.getElementById('dashQueueCount').textContent    = s.queue_waiting   || 0;
  document.getElementById('dashLowStock').textContent      = s.low_stock_count || 0;
  document.getElementById('dashSales').textContent         = fmtMoney(s.today_revenue || 0);

  // Recent patients  (last 5)
  const tbody = document.getElementById('dashRecentPatients');
  tbody.innerHTML = (res.recent_patients||[]).map(p=>`
    <tr>
      <td class="fw-600">${p.full_name}</td>
      <td><span class="patient-id-link">${p.patient_id}</span></td>
      <td><span class="badge badge-waiting">Registered</span></td>
    </tr>`).join('') || '<tr><td colspan="3" style="text-align:center;color:var(--text-muted)">No patients yet</td></tr>';

  // Queue serving / waiting (use cache if queue page is loaded)
  const serving = cache.currentServing;
  document.getElementById('dashServingNum').textContent  = serving?.ticket_num  || cache.currentServing?.num || '—';
  document.getElementById('dashServingName').textContent = serving?.patient_name || cache.currentServing?.name || 'No patient';

  const qlist = document.getElementById('dashQueueList');
  qlist.innerHTML = (cache.queue||[]).slice(0,3).map(q=>`
    <div class="queue-item">
      <span class="queue-num">${q.ticket_num||q.num}</span>
      <span class="queue-patient">${q.patient_name||q.name}</span>
      <span class="badge ${q.is_priority?'badge-priority':'badge-regular'}">${q.is_priority?'Priority':'Regular'}</span>
    </div>`).join('') || '<p style="color:var(--text-muted);font-size:.85rem;padding:.5rem 0">Queue is empty</p>';
}

/* =============================================
   REGISTRATION / PATIENTS
   ============================================= */
function wireRegistration() {
  document.getElementById('addPatientBtn').addEventListener('click', () => {
    document.getElementById('newPatientForm').style.display='block';
    document.getElementById('newPatientForm').scrollIntoView({behavior:'smooth'});
  });
  document.getElementById('cancelPatientBtn').addEventListener('click', () => {
    document.getElementById('newPatientForm').style.display='none'; clearPatientForm();
  });
  document.getElementById('savePatientBtn').addEventListener('click', savePatient);
  document.getElementById('regSearch').addEventListener('input', e => renderRegTable(e.target.value));
  document.getElementById('regFilterGender').addEventListener('change',   () => renderRegTable(document.getElementById('regSearch').value));
  document.getElementById('regFilterCategory').addEventListener('change', () => renderRegTable(document.getElementById('regSearch').value));
}

async function renderRegTable(filter='') {
  const genderF   = document.getElementById('regFilterGender')?.value   || '';
  const categoryF = document.getElementById('regFilterCategory')?.value || '';

  const url = filter ? `${API.patients}?search=${encodeURIComponent(filter)}` : API.patients;
  const res = await GET(url);
  if (!res) return;

  // Cache patients for queue ticket select, billing search, consultation, global search
  cache.patients = res.data || [];

  const tbody = document.getElementById('regTableBody');
  let list = cache.patients.filter(p =>
    (genderF   ? p.gender   === genderF   : true) &&
    (categoryF ? p.category === categoryF : true)
  );

  tbody.innerHTML = list.map(p=>`
    <tr>
      <td><span class="patient-id-link" data-id="${p.patient_id}">${p.patient_id}</span></td>
      <td class="fw-600">${p.full_name}</td>
      <td>${calcAge(p.dob)} / ${p.gender}</td>
      <td>${p.contact||'—'}</td>
      <td>${getCategoryBadge(p.category)}</td>
      <td>${fmtDate(p.last_visit)}</td>
      <td>
        <button class="action-link" data-view="${p.patient_id}">View</button>
        <button class="action-link" data-edit="${p.patient_id}">Edit</button>
        <button class="action-link" data-queue-add="${p.patient_id}" style="color:var(--green)">+ Queue</button>
      </td>
    </tr>`).join('') || '<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:1rem">No patients found</td></tr>';

  tbody.querySelectorAll('[data-id]').forEach(el      => el.addEventListener('click', ()=>openPatientModal(el.dataset.id)));
  tbody.querySelectorAll('[data-view]').forEach(el    => el.addEventListener('click', ()=>openPatientModal(el.dataset.view)));
  tbody.querySelectorAll('[data-edit]').forEach(el    => el.addEventListener('click', ()=>openPatientModalEdit(el.dataset.edit)));
  tbody.querySelectorAll('[data-queue-add]').forEach(el => el.addEventListener('click', ()=>addPatientToQueue(el.dataset.queueAdd)));

  populateTicketPatientSelect();
}

async function savePatient() {
  const name    = document.getElementById('newName').value.trim();
  const dob     = document.getElementById('newDob').value;
  const gender  = document.getElementById('newGender').value;
  const contact = document.getElementById('newContact').value.trim();
  const address = document.getElementById('newAddress').value.trim();
  const cat     = document.getElementById('newCategory').value;
  const med     = document.getElementById('newMedHistory').value.trim();
  if (!name || !gender) { showToast('Please fill required fields.','warn'); return; }

  const res = await POST(API.patients, {
    full_name: name, dob, gender, contact, address,
    category: cat||'regular', med_history: med,
  });
  if (!res) return;

  renderRegTable();
  document.getElementById('newPatientForm').style.display = 'none';
  clearPatientForm();
  updateDashboard();
  showToast(`Patient ${name} saved!`, 'success');
}

function clearPatientForm() {
  ['newName','newDob','newContact','newAddress','newMedHistory'].forEach(id=>{
    const el=document.getElementById(id); if(el) el.value='';
  });
  const g=document.getElementById('newGender');   if(g) g.value='';
  const c=document.getElementById('newCategory'); if(c) c.value='regular';
}

/* Patient Detail Modal – read-only view */
async function openPatientModal(id) {
  const p = cache.patients.find(x=>x.patient_id===id);
  if (!p) return;
  document.getElementById('patientModalTitle').textContent = p.full_name;
  document.getElementById('patientModalId').textContent    = p.patient_id;
  document.getElementById('pdName').textContent       = p.full_name;
  document.getElementById('pdDob').textContent        = fmtDate(p.dob);
  document.getElementById('pdAge').textContent        = calcAge(p.dob)+' yrs';
  document.getElementById('pdGender').textContent     = p.gender;
  document.getElementById('pdContact').textContent    = p.contact||'—';
  document.getElementById('pdCategory').innerHTML     = getCategoryBadge(p.category);
  document.getElementById('pdAddress').textContent    = p.address||'—';
  document.getElementById('pdMedHistory').textContent = p.med_history||'—';
  document.getElementById('patientModalQueueBtn').onclick = ()=>{ addPatientToQueue(id); closeModal('patientModal'); };
  document.getElementById('patientModalEditBtn').onclick  = ()=>{ closeModal('patientModal'); openPatientModalEdit(id); };
  openModal('patientModal');
}

/* Patient Edit Modal – pre-fills form */
function openPatientModalEdit(id) {
  const p = cache.patients.find(x=>x.patient_id===id);
  if (!p) return;
  document.getElementById('newName').value       = p.full_name;
  document.getElementById('newDob').value        = p.dob ? p.dob.split('T')[0] : '';
  document.getElementById('newGender').value     = p.gender;
  document.getElementById('newContact').value    = p.contact||'';
  document.getElementById('newAddress').value    = p.address||'';
  document.getElementById('newCategory').value   = p.category;
  document.getElementById('newMedHistory').value = p.med_history||'';
  // Change save button to update
  const btn = document.getElementById('savePatientBtn');
  btn.dataset.editId = id;
  btn.onclick = async () => {
    const body = {
      full_name:   document.getElementById('newName').value.trim(),
      dob:         document.getElementById('newDob').value,
      gender:      document.getElementById('newGender').value,
      contact:     document.getElementById('newContact').value.trim(),
      address:     document.getElementById('newAddress').value.trim(),
      category:    document.getElementById('newCategory').value,
      med_history: document.getElementById('newMedHistory').value.trim(),
    };
    const res = await PUT(`${API.patients}?id=${id}`, body);
    if (!res) return;
    delete btn.dataset.editId;
    btn.onclick = savePatient;
    renderRegTable();
    document.getElementById('newPatientForm').style.display='none';
    clearPatientForm();
    showToast('Patient updated!','success');
  };
  document.getElementById('newPatientForm').style.display='block';
  document.getElementById('newPatientForm').scrollIntoView({behavior:'smooth'});
}

document.getElementById('closePatientModal').addEventListener('click',()=>closeModal('patientModal'));

/* =============================================
   QUEUE  –  data from vw_TodayQueue
   ============================================= */
function wireQueue() {
  document.getElementById('callNextBtn').addEventListener('click', callNext);
  document.getElementById('markDoneBtn').addEventListener('click', async ()=>{
    if (!cache.currentServing) { showToast('No patient serving.','warn'); return; }
    const res = await PUT(`${API.queue}?id=${cache.currentServing.queue_id}`, { status:'done' });
    if (!res) return;
    cache.queueDoneCount++;
    showToast(`${cache.currentServing.patient_name||cache.currentServing.name} marked as done.`,'success');
    cache.currentServing = null;
    updateQueueDisplay(); await renderQueue(); updateQueueStats(); updateDashboard();
  });
  document.getElementById('markMissedBtn').addEventListener('click', async ()=>{
    if (!cache.currentServing) { showToast('No patient serving.','warn'); return; }
    const res = await PUT(`${API.queue}?id=${cache.currentServing.queue_id}`, { status:'cancelled' });
    if (!res) return;
    showToast(`${cache.currentServing.patient_name||cache.currentServing.name} marked as missed.`,'warn');
    cache.currentServing = null;
    updateQueueDisplay(); await renderQueue(); updateQueueStats(); updateDashboard();
  });
  document.getElementById('toConsultationBtn').addEventListener('click', async ()=>{
    if (!cache.currentServing) { showToast('No patient serving.','warn'); return; }
    const s = cache.currentServing;
    const p = cache.patients.find(x=>x.patient_id===s.patient_id);
    cache.consultPatient = {
      name:      s.patient_name || s.name,
      id:        s.patient_id,
      queueNum:  s.ticket_num || s.num,
      queue_id:  s.queue_id,
      age:       p ? calcAge(p.dob) : '?',
      gender:    p ? p.gender : '?',
      medHistory:p ? p.med_history : '—',
      category:  p ? p.category : 'regular',
    };
    updateConsultDisplay();
    navigate('consultation');
    showToast(`${cache.consultPatient.name} moved to consultation.`);
  });
  document.getElementById('announceBtn').addEventListener('click', ()=>{
    if (cache.currentServing)
      showToast(`Now serving: ${cache.currentServing.ticket_num||cache.currentServing.num} – ${cache.currentServing.patient_name||cache.currentServing.name}`);
    else showToast('No patient currently serving.','warn');
  });
  document.getElementById('addRegularTicketBtn').addEventListener('click', ()=>{
    document.getElementById('ticketModalTitle').textContent = 'Issue Regular Ticket';
    document.getElementById('ticketType').value = 'regular';
    openModal('addTicketModal');
  });
  document.getElementById('addPriorityTicketBtn').addEventListener('click', ()=>{
    document.getElementById('ticketModalTitle').textContent = 'Issue Priority Ticket';
    document.getElementById('ticketType').value = 'priority';
    openModal('addTicketModal');
  });
  document.getElementById('cancelTicketModal').addEventListener('click',()=>closeModal('addTicketModal'));
  document.getElementById('saveTicketModal').addEventListener('click', issueTicket);
  document.getElementById('openQueueMonitorBtn').addEventListener('click', ()=>{ updateQueueMonitor(); openModal('queueMonitorModal'); });
  document.getElementById('closeQueueMonitor').addEventListener('click',()=>closeModal('queueMonitorModal'));
}

function populateTicketPatientSelect() {
  const sel = document.getElementById('ticketPatientSelect');
  sel.innerHTML = '<option value="">Walk-in (no record)</option>' +
    cache.patients.map(p=>`<option value="${p.patient_id}">${p.full_name} (${p.patient_id})</option>`).join('');
}

async function issueTicket() {
  const type  = document.getElementById('ticketType').value;
  const patId = document.getElementById('ticketPatientSelect').value;
  const res   = await POST(API.queue, {
    patient_id:   patId || null,
    ticket_type:  type,
  });
  if (!res) return;
  const ticketNum = res.data?.ticket_num || '?';
  const name = patId ? (cache.patients.find(p=>p.patient_id===patId)?.full_name||'Patient') : 'Walk-in Patient';
  await renderQueue();
  updateQueueStats();
  updateDashboard();
  closeModal('addTicketModal');
  showToast(`Ticket ${ticketNum} issued for ${name}`, 'success');
  buildNotifications();
}

async function callNext() {
  // Sort queue: priority first, then by issued time
  if (!cache.queue.length) { showToast('No patients in queue.','warn'); return; }
  const sorted  = [...cache.queue].sort((a,b)=>(b.is_priority?1:0)-(a.is_priority?1:0));
  const next    = sorted[0];
  const res     = await PUT(`${API.queue}?id=${next.queue_id}`, { status:'serving' });
  if (!res) return;
  cache.currentServing = next;
  await renderQueue();
  updateQueueDisplay(); updateQueueStats(); updateDashboard();
  showToast(`Now serving: ${next.patient_name||next.name}`,'success');
  updateQueueMonitor();
}

async function renderQueue() {
  const res = await GET(API.queue);
  if (!res) return;
  const all = res.data || [];

  // Separate serving from waiting
  cache.currentServing = all.find(q=>q.status==='serving') || cache.currentServing;
  cache.queue          = all.filter(q=>q.status==='waiting');
  cache.queueDoneCount = all.filter(q=>q.status==='done').length;

  const list  = document.getElementById('waitingList');
  const count = document.getElementById('waitingCount');
  count.textContent = `${cache.queue.length} waiting`;

  if (!cache.queue.length) {
    list.innerHTML = '<p style="color:var(--text-muted);font-size:.85rem;text-align:center;padding:1.5rem 0">Queue is empty</p>';
    updateQueueDisplay();
    return;
  }
  list.innerHTML = cache.queue.map((q,i)=>`
    <div class="waiting-entry ${q.is_priority?'priority-entry':''}">
      <span class="waiting-entry-num">${q.ticket_num}</span>
      <div class="waiting-entry-info">
        <p class="waiting-entry-name">${q.patient_name}</p>
        <p class="waiting-entry-type">${q.is_priority?'Priority Patient':'Regular Patient'}</p>
      </div>
      ${q.is_priority?'<span class="badge badge-priority">Priority</span>':''}
      ${i===0?'<span class="next-btn">Next</span>':''}
    </div>`).join('');

  updateQueueDisplay();
}

function updateQueueDisplay() {
  const cs    = cache.currentServing;
  const numEl  = document.getElementById('queueCurrentNum');
  const nameEl = document.getElementById('queueCurrentName');
  const indEl  = document.getElementById('queueStatusIndicator');
  if (cs) {
    numEl.textContent  = cs.ticket_num || cs.num || '—';
    nameEl.textContent = cs.patient_name || cs.name || '—';
    indEl.innerHTML    = cs.is_priority
      ? '<span class="badge badge-priority">Priority Patient</span>'
      : '<span class="badge badge-serving">In Service</span>';
  } else {
    numEl.textContent  = '—';
    nameEl.textContent = 'No current patient';
    indEl.innerHTML    = '';
  }
}

function updateQueueStats() {
  document.getElementById('qStatWaiting').textContent  = cache.queue.length;
  document.getElementById('qStatPriority').textContent = cache.queue.filter(q=>q.is_priority).length;
  document.getElementById('qStatDone').textContent     = cache.queueDoneCount;
}

async function addPatientToQueue(patId) {
  const p = cache.patients.find(x=>x.patient_id===patId); if(!p) return;
  const res = await POST(API.queue, { patient_id: patId });
  if (!res) return;
  const ticketNum = res.data?.ticket_num || '?';
  await renderQueue(); updateQueueStats(); updateDashboard(); buildNotifications();
  showToast(`${p.full_name} added to queue as ${ticketNum}`, 'success');
}

function updateQueueMonitor() {
  const cs = cache.currentServing;
  document.getElementById('qmNowNum').textContent  = cs?.ticket_num  || cs?.num  || '—';
  document.getElementById('qmNowName').textContent = cs?.patient_name || cs?.name || 'No current patient';
  document.getElementById('qmDate').textContent    = new Date().toLocaleString('en-PH',{weekday:'long',year:'numeric',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit'});
  const nl = document.getElementById('qmNextList');
  nl.innerHTML = cache.queue.slice(0,3).map(q=>`
    <div class="qm-next-item">
      <div class="qm-next-num">${q.ticket_num}</div>
      <div class="qm-next-info"><div class="qm-next-name">${q.patient_name}</div><div class="qm-next-type">${q.is_priority?'Priority Patient':'Regular Patient'}</div></div>
      ${q.is_priority?'<span class="badge badge-priority">Priority</span>':''}
    </div>`).join('') || '<p style="color:rgba(255,255,255,.4);text-align:center;padding:2rem 0">No patients waiting</p>';
}

/* =============================================
   CONSULTATION
   ============================================= */
function wireConsultation() {
  document.getElementById('addMedBtn').addEventListener('click',     ()=>openModal('addMedModal'));
  document.getElementById('cancelMedModal').addEventListener('click',()=>closeModal('addMedModal'));
  document.getElementById('saveMedModal').addEventListener('click', savePrescrMed);
  document.getElementById('completeConsultBtn').addEventListener('click', completeConsultation);
  document.getElementById('printRxBtn').addEventListener('click', showRxPrint);
  document.getElementById('closeRxModal').addEventListener('click', ()=>closeModal('rxModal'));
}

function updateConsultDisplay() {
  const cp = cache.consultPatient;
  if (!cp) return;
  document.getElementById('consultQueueTag').textContent       = cp.queueNum || '—';
  document.getElementById('consultPatientName').textContent    = cp.name || 'No patient selected';
  document.getElementById('consultPatientMeta').textContent    = cp.id
    ? `${cp.id} · ${cp.age||'?'} yrs · ${cp.gender||'?'}`
    : 'Select a patient from queue';
  document.getElementById('consultMedHistory').textContent     = cp.medHistory || '—';
  document.getElementById('chiefComplaint').value  = '';
  document.getElementById('diagnosis').value       = '';
  document.getElementById('doctorNotes').value     = '';
  cache.prescription = [];
  renderPresc();
}

function renderPresc() {
  const tbody = document.getElementById('prescBody');
  if (!cache.prescription.length) {
    tbody.innerHTML = '<tr><td colspan="4" style="color:var(--text-muted);text-align:center;padding:1rem">No medicines prescribed</td></tr>';
    return;
  }
  tbody.innerHTML = cache.prescription.map((p,i)=>`
    <tr>
      <td class="fw-600">${p.name||p.medicine_name}</td>
      <td>${p.dosage}</td>
      <td>${p.duration}</td>
      <td><button class="remove-link remove-presc" data-idx="${i}">Remove</button></td>
    </tr>`).join('');
  tbody.querySelectorAll('.remove-presc').forEach(btn =>
    btn.addEventListener('click', ()=>{ cache.prescription.splice(+btn.dataset.idx,1); renderPresc(); })
  );
}

function savePrescrMed() {
  const name     = document.getElementById('modalMedName').value.trim();
  const dosage   = document.getElementById('modalDosage').value.trim();
  const duration = document.getElementById('modalDuration').value.trim();
  if (!name) { showToast('Enter a medicine name.','warn'); return; }
  cache.prescription.push({ name, medicine_name:name, dosage, duration });
  renderPresc();
  closeModal('addMedModal');
  ['modalMedName','modalDosage','modalDuration'].forEach(id=>document.getElementById(id).value='');
  showToast('Medicine added to prescription.','success');
}

async function completeConsultation() {
  const cp = cache.consultPatient;
  if (!cp?.name) { showToast('No patient in consultation.','warn'); return; }

  const body = {
    queue_id:        cp.queue_id,
    patient_id:      cp.id,
    chief_complaint: document.getElementById('chiefComplaint').value,
    diagnosis:       document.getElementById('diagnosis').value,
    doctor_notes:    document.getElementById('doctorNotes').value,
    status:          'completed',
    prescriptions:   cache.prescription.map(p=>({ medicine_name: p.name||p.medicine_name, dosage:p.dosage, duration:p.duration })),
  };

  // Create or update consultation
  let res;
  if (cp.consultation_id) {
    res = await PUT(`${API.consultation}?id=${cp.consultation_id}`, body);
  } else {
    res = await POST(API.consultation, body);
    if (res) cp.consultation_id = res.consultation_id;
  }
  if (!res) return;

  // Pre-load billing with consult fee + prescriptions
  cache.billingPatient = { patient_id: cp.id, name: cp.name, category: cp.category||'regular' };
  cache.billing = [{ item_code:'SVC-001', desc:'Consultation Fee', price:150, qty:1, isService:true }];

  cache.prescription.forEach(rx => {
    const inv = cache.inventory.find(i=>(i.item_name||'').toLowerCase().includes((rx.name||rx.medicine_name||'').toLowerCase()));
    if (inv) cache.billing.push({ item_code: inv.item_code, desc: inv.item_name, price: parseFloat(inv.unit_price), qty:5, isService:false });
  });

  cache.queueDoneCount++;
  renderBilling();
  navigate('billing');
  showToast('Consultation completed! Billing pre-loaded.','success');
}

function showRxPrint() {
  const cp = cache.consultPatient;
  if (!cp?.name) { showToast('No patient in consultation.','warn'); return; }
  const today = new Date().toLocaleDateString('en-PH',{year:'numeric',month:'long',day:'numeric'});
  const rxc = document.getElementById('rxContent');
  rxc.innerHTML = `
    <div class="rx-print">
      <h3>BarangayCare Clinic</h3>
      <p class="rx-sub">Prescription — ${today}</p>
      <div class="rx-patient">
        <strong>${cp.name}</strong> &nbsp;|&nbsp; ${cp.age||'?'} yrs, ${cp.gender||'?'} &nbsp;|&nbsp; ${cp.id||'Walk-in'}
      </div>
      <p style="font-size:.78rem;font-weight:700;color:var(--text-muted);margin-bottom:.5rem;">Rx:</p>
      ${cache.prescription.map(p=>`
        <div class="rx-item">
          <div class="rx-med">${p.name||p.medicine_name}</div>
          <div class="rx-dosage">${p.dosage}${p.duration?' · '+p.duration:''}</div>
        </div>`).join('') || '<p style="color:var(--text-muted);font-size:.82rem">No medicines prescribed.</p>'}
      <div class="rx-footer">
        <span>Diagnosis: ${document.getElementById('diagnosis')?.value||'—'}</span>
        <div class="rx-sig">
          <div class="rx-sig-line">${currentUser.name}</div>
          <div style="font-size:.72rem;color:var(--text-muted)">Physician</div>
        </div>
        <div style="clear:both"></div>
      </div>
    </div>`;
  openModal('rxModal');
}

/* =============================================
   BILLING / POS
   ============================================= */
function wireBilling() {
  document.getElementById('cashReceived').addEventListener('input', calcBilling);
  document.getElementById('processPaymentBtn').addEventListener('click', processPayment);
  document.getElementById('printReceiptBtn').addEventListener('click', showReceiptPrint);
  document.getElementById('seniorToggle').addEventListener('change', calcBilling);
  document.getElementById('viewTransHistoryBtn').addEventListener('click', ()=>{ renderTransTable(); openModal('transHistoryModal'); });
  document.getElementById('closeTransModal').addEventListener('click',()=>closeModal('transHistoryModal'));
  document.getElementById('transSearch').addEventListener('input', e=>renderTransTable(e.target.value));

  const bSearch = document.getElementById('billingSearch');
  const bRes    = document.getElementById('billingSearchResults');
  bSearch.addEventListener('input', ()=>{
    const q = bSearch.value.trim().toLowerCase();
    if (!q) { bRes.style.display='none'; return; }
    const results = [
      { desc:'Consultation Fee', price:150, code:'SVC-001' },
      ...cache.inventory.map(i=>({ desc:i.item_name, price:parseFloat(i.unit_price), code:i.item_code }))
    ].filter(i=>i.desc.toLowerCase().includes(q));
    if (!results.length) { bRes.style.display='none'; return; }
    bRes.style.display='block';
    bRes.innerHTML = results.slice(0,6).map(r=>`
      <div class="billing-search-item" data-desc="${r.desc}" data-price="${r.price}" data-code="${r.code}">
        <span>${r.desc}</span>
        <span class="bsi-price">${fmtMoney(r.price)}</span>
      </div>`).join('');
    bRes.querySelectorAll('.billing-search-item').forEach(el=>{
      el.addEventListener('click',()=>{
        addBillingItem(el.dataset.desc, +el.dataset.price, el.dataset.code);
        bSearch.value=''; bRes.style.display='none';
      });
    });
  });
  document.addEventListener('click', e=>{ if(!bRes.contains(e.target)&&e.target!==bSearch) bRes.style.display='none'; });
}

function addBillingItem(desc, price, code='') {
  const existing = cache.billing.find(i=>i.desc===desc);
  if (existing) { existing.qty++; }
  else cache.billing.push({ item_code:code, desc, price, qty:1, isService: desc==='Consultation Fee' || (code||'').startsWith('SVC') });
  renderBilling();
}

function renderBilling() {
  const bp = cache.billingPatient;
  document.getElementById('billingPatientName').textContent = bp?.name || 'Walk-in Patient';
  const isPwd = bp?.category==='senior' || bp?.category==='pwd';
  document.getElementById('seniorToggle').checked = isPwd;

  const tbody = document.getElementById('billingBody');
  tbody.innerHTML = cache.billing.map((item,i)=>`
    <tr>
      <td class="fw-600">${item.desc}</td>
      <td>${fmtMoney(item.price)}</td>
      <td>
        <div class="qty-ctrl">
          <button class="qty-btn" data-idx="${i}" data-action="dec">-</button>
          <span class="qty-val">${item.qty}</span>
          <button class="qty-btn" data-idx="${i}" data-action="inc">+</button>
        </div>
      </td>
      <td class="item-total">${fmtMoney(item.price*item.qty)}</td>
      <td><button class="del-btn" data-idx="${i}">🗑</button></td>
    </tr>`).join('');
  tbody.querySelectorAll('.qty-btn').forEach(btn=>{
    btn.addEventListener('click',()=>{
      const idx=+btn.dataset.idx;
      if (btn.dataset.action==='inc') cache.billing[idx].qty++;
      else if (cache.billing[idx].qty>1) cache.billing[idx].qty--;
      renderBilling(); calcBilling();
    });
  });
  tbody.querySelectorAll('.del-btn').forEach(btn=>{
    btn.addEventListener('click',()=>{ cache.billing.splice(+btn.dataset.idx,1); renderBilling(); calcBilling(); });
  });
  calcBilling();
}

function calcBilling() {
  const sub      = cache.billing.reduce((s,b)=>s+b.price*b.qty,0);
  const isSenior = document.getElementById('seniorToggle').checked;
  const discount = isSenior ? sub*0.20 : 0;
  const total    = sub - discount;
  const cash     = parseFloat(document.getElementById('cashReceived').value)||0;
  const change   = cash - total;
  document.getElementById('subtotal').textContent  = fmtMoney(sub);
  document.getElementById('totalDue').textContent  = fmtMoney(total);
  document.getElementById('changeAmt').textContent = change>=0 ? fmtMoney(change) : '—';
  const dRow = document.getElementById('discountRow');
  dRow.style.display = isSenior ? 'flex' : 'none';
  document.getElementById('discountAmt').textContent = '-'+fmtMoney(discount);
}

async function processPayment() {
  const sub      = cache.billing.reduce((s,b)=>s+b.price*b.qty,0);
  const isSenior = document.getElementById('seniorToggle').checked;
  const discount = isSenior ? sub*0.20 : 0;
  const total    = sub - discount;
  const cash     = parseFloat(document.getElementById('cashReceived').value)||0;
  if (!cache.billing.length) { showToast('No items in billing.','warn'); return; }
  if (cash < total) { showToast('Insufficient cash amount.','warn'); return; }

  const res = await POST(API.billing, {
    patient_id:      cache.billingPatient?.patient_id || null,
    walk_in_name:    cache.billingPatient ? null : 'Walk-in',
    consultation_id: cache.consultPatient?.consultation_id || null,
    discount_pct:    isSenior ? 20 : 0,
    cash_received:   cash,
    items: cache.billing.map(i=>({
      item_code:   i.item_code || null,
      description: i.desc,
      unit_price:  i.price,
      quantity:    i.qty,
      is_service:  i.isService ? 1 : 0,
    })),
  });
  if (!res) return;

  showToast(`Payment of ${fmtMoney(total)} processed! Change: ${fmtMoney(cash-total)}`,'success');
  cache.billing = [{ item_code:'SVC-001', desc:'Consultation Fee', price:150, qty:1, isService:true }];
  cache.billingPatient = null;
  document.getElementById('cashReceived').value = '';
  document.getElementById('seniorToggle').checked = false;
  renderBilling();
  updateDashboard();
}

function showReceiptPrint() {
  const sub      = cache.billing.reduce((s,b)=>s+b.price*b.qty,0);
  const isSenior = document.getElementById('seniorToggle').checked;
  const discount = isSenior ? sub*0.20 : 0;
  const total    = sub - discount;
  const cash     = parseFloat(document.getElementById('cashReceived').value)||0;
  const today    = new Date().toLocaleString('en-PH',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
  const rc = document.getElementById('receiptContent');
  rc.innerHTML = `
    <div class="receipt">
      <h3>BarangayCare Clinic</h3>
      <p class="rcpt-sub">Official Receipt</p>
      <hr/>
      <p>${today}</p>
      <p>Patient: ${cache.billingPatient?.name||'Walk-in'}</p>
      <hr/>
      ${cache.billing.map(i=>`<div class="rcpt-row"><span>${i.desc} x${i.qty}</span><span>${fmtMoney(i.price*i.qty)}</span></div>`).join('')}
      <hr/>
      <div class="rcpt-row"><span>Subtotal</span><span>${fmtMoney(sub)}</span></div>
      ${discount>0?`<div class="rcpt-row"><span>Discount (20%)</span><span>-${fmtMoney(discount)}</span></div>`:''}
      <div class="rcpt-row rcpt-total"><span>TOTAL</span><span>${fmtMoney(total)}</span></div>
      ${cash>0?`<div class="rcpt-row"><span>Cash</span><span>${fmtMoney(cash)}</span></div>`:''}
      ${cash>=total?`<div class="rcpt-row"><span>Change</span><span>${fmtMoney(cash-total)}</span></div>`:''}
      <hr/>
      <p style="text-align:center;font-size:.72rem;margin-top:.5rem">Thank you for visiting BarangayCare!</p>
    </div>`;
  openModal('receiptModal');
}
document.getElementById('closeReceiptModal').addEventListener('click',()=>closeModal('receiptModal'));

async function renderTransTable(filter='') {
  const res = await GET(`${API.billing}?limit=50`);
  if (!res) return;
  cache.transactions = res.data || [];
  const tbody = document.getElementById('transTableBody');
  const list = cache.transactions.filter(t=>
    (t.patient_name||'').toLowerCase().includes(filter.toLowerCase()) ||
    (t.transaction_id||'').toLowerCase().includes(filter.toLowerCase())
  );
  tbody.innerHTML = list.map(t=>`
    <tr>
      <td class="fw-600">${t.transaction_id}</td>
      <td>${fmtDate(t.created_at)}</td>
      <td>${t.patient_name||'Walk-in'}</td>
      <td class="fw-600">${fmtMoney(t.total_amt)}</td>
      <td>${t.discount_amt>0?'<span class="badge badge-senior">'+fmtMoney(t.discount_amt)+'</span>':'—'}</td>
      <td>${t.cashier_name}</td>
    </tr>`).join('') || '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:1.5rem">No transactions found</td></tr>';
}

/* =============================================
   INVENTORY
   ============================================= */
function wireInventory() {
  document.getElementById('addMedicineBtn').addEventListener('click', ()=>{
    document.getElementById('invModalTitle').textContent = 'Add Medicine';
    ['invMedName','invMedCode','invMedStock','invMedThreshold','invMedPrice','invMedSupplier'].forEach(id=>document.getElementById(id).value='');
    document.getElementById('invMedExpiry').value='';
    document.getElementById('invMedCategory').value='Analgesic';
    delete document.getElementById('saveInvModal').dataset.editIdx;
    openModal('addInventoryModal');
  });
  document.getElementById('cancelInvModal').addEventListener('click',()=>closeModal('addInventoryModal'));
  document.getElementById('saveInvModal').addEventListener('click', saveInventoryItem);
  document.getElementById('invSearch').addEventListener('input', e=>renderInventory(e.target.value));
  document.getElementById('invStatusFilter').addEventListener('change', ()=>renderInventory(document.getElementById('invSearch').value));
}

async function renderInventory(filter='') {
  const statusF  = document.getElementById('invStatusFilter')?.value || '';
  const url      = statusF ? `${API.inventory}?status=${statusF}` : API.inventory;
  const res      = await GET(url);
  if (!res) return;

  cache.inventory = res.data || [];
  const today30   = new Date(); today30.setDate(today30.getDate()+30);

  const tbody = document.getElementById('invTableBody');
  let list    = cache.inventory.filter(m=>
    (m.item_name||'').toLowerCase().includes((filter||'').toLowerCase()) ||
    (m.item_code||'').toLowerCase().includes((filter||'').toLowerCase())
  );

  tbody.innerHTML = list.map((m,i)=>{
    const expDate  = m.expiry_date ? new Date(m.expiry_date) : null;
    const expiring = expDate && expDate <= today30 && expDate >= new Date();
    return `
    <tr>
      <td>${m.item_code}</td>
      <td class="fw-600">${m.item_name}</td>
      <td>${m.stock_qty} <span style="color:var(--text-muted);font-size:.78rem">pcs</span></td>
      <td style="${expiring?'color:var(--red);font-weight:600':''}">
        ${m.expiry_date?m.expiry_date.split('T')[0]:'—'}${expiring?'<span class="badge badge-critical" style="margin-left:.5rem;font-size:.7rem">!</span>':''}
      </td>
      <td>${m.supplier_name||'—'}</td>
      <td>${getStatusBadge(m.status)}</td>
      <td>
        <button class="action-link" data-inv-edit="${i}">Edit</button>
        <button class="delete-link" data-inv-del="${m.item_code}">Delete</button>
      </td>
    </tr>`; }).join('');

  const lowStock  = cache.inventory.filter(i=>i.status==='lowstock'||i.status==='critical');
  const expiringN = cache.inventory.filter(i=>{ const d=i.expiry_date?new Date(i.expiry_date):null; return d&&d<=today30&&d>=new Date(); }).length;
  document.getElementById('invTotalItems').textContent    = cache.inventory.length;
  document.getElementById('invLowStockSub').textContent   = `${lowStock.length} item${lowStock.length!==1?'s':''} need restock`;
  document.getElementById('invExpiringCount').textContent = expiringN;

  tbody.querySelectorAll('[data-inv-edit]').forEach(btn => btn.addEventListener('click',()=>editInventoryItem(+btn.dataset.invEdit)));
  tbody.querySelectorAll('[data-inv-del]').forEach(btn  => btn.addEventListener('click', async ()=>{
    if (!confirm('Delete this medicine?')) return;
    const res = await DELETE(`${API.inventory}?id=${btn.dataset.invDel}`);
    if (res) { renderInventory(); buildNotifications(); showToast('Medicine deleted.'); }
  }));
  buildNotifications();
  updateDashboard();
}

function editInventoryItem(idx) {
  const m = cache.inventory[idx]; if(!m) return;
  document.getElementById('invModalTitle').textContent  = 'Edit Medicine';
  document.getElementById('invMedName').value      = m.item_name;
  document.getElementById('invMedCode').value      = m.item_code;
  document.getElementById('invMedStock').value     = m.stock_qty;
  document.getElementById('invMedThreshold').value = m.threshold;
  document.getElementById('invMedPrice').value     = m.unit_price;
  document.getElementById('invMedExpiry').value    = m.expiry_date ? m.expiry_date.split('T')[0] : '';
  document.getElementById('invMedSupplier').value  = m.supplier_name||'';
  document.getElementById('invMedCategory').value  = m.category_name||'Analgesic';
  document.getElementById('saveInvModal').dataset.editIdx = idx;
  openModal('addInventoryModal');
}

async function saveInventoryItem() {
  const name      = document.getElementById('invMedName').value.trim();
  const code      = document.getElementById('invMedCode').value.trim();
  const stock     = parseInt(document.getElementById('invMedStock').value)||0;
  const threshold = parseInt(document.getElementById('invMedThreshold').value)||20;
  const price     = parseFloat(document.getElementById('invMedPrice').value)||0;
  const expiry    = document.getElementById('invMedExpiry').value;
  const category  = document.getElementById('invMedCategory').value;
  if (!name||!expiry) { showToast('Fill in required fields.','warn'); return; }

  const idx = document.getElementById('saveInvModal').dataset.editIdx;
  const isEdit = idx != null && idx !== '';

  // Map category name → category_id (must match DB)
  const catMap = { 'Analgesic':1,'Antibiotic':2,'Antihypertensive':3,'Antidiabetic':4,'Vitamin':5,'Antihistamine':6,'Antiseptic':7,'Antacid':8,'Service':9 };
  const body = {
    item_name:   name,
    category_id: catMap[category] || 1,
    supplier_id: 1,  // Default supplier; extend with a dropdown if needed
    stock_qty:   stock,
    threshold,
    unit_price:  price,
    expiry_date: expiry,
  };

  let res;
  if (isEdit) {
    const itemCode = cache.inventory[+idx].item_code;
    res = await PUT(`${API.inventory}?id=${itemCode}`, body);
    if (res) showToast('Medicine updated.','success');
  } else {
    if (!code) { showToast('Enter a medicine code.','warn'); return; }
    res = await POST(API.inventory, { item_code: code, ...body });
    if (res) showToast('Medicine added.','success');
  }
  if (res) { renderInventory(); closeModal('addInventoryModal'); }
}

/* =============================================
   STAFF
   ============================================= */
function wireStaff() {
  document.getElementById('addStaffBtn').addEventListener('click', ()=>{
    document.getElementById('staffModalTitle').textContent='Add Staff Member';
    ['staffName','staffSpec','staffContact','staffSchedule'].forEach(id=>document.getElementById(id).value='');
    document.getElementById('staffRole').value='';
    document.getElementById('staffStatus').value='active';
    document.getElementById('saveStaffModal').removeAttribute('data-edit');
    openModal('staffModal');
  });
  document.getElementById('cancelStaffModal').addEventListener('click',()=>closeModal('staffModal'));
  document.getElementById('saveStaffModal').addEventListener('click', saveStaff);
  document.getElementById('staffSearch').addEventListener('input', e=>renderStaffTable(e.target.value));
  document.getElementById('staffRoleFilter').addEventListener('change', ()=>renderStaffTable(document.getElementById('staffSearch').value));
}

async function renderStaffTable(filter='') {
  const roleF = document.getElementById('staffRoleFilter')?.value||'';
  const res   = await GET(API.staff);
  if (!res) return;

  cache.staff = res.data || [];
  const tbody = document.getElementById('staffTableBody');
  const list  = cache.staff.filter(s=>
    ((s.full_name||'').toLowerCase().includes((filter||'').toLowerCase()) ||
     (s.staff_id||'').toLowerCase().includes((filter||'').toLowerCase())) &&
    (roleF ? s.role===roleF : true)
  );

  tbody.innerHTML = list.map((s,i)=>`
    <tr>
      <td class="fw-600">${s.staff_id}</td>
      <td>${s.full_name}</td>
      <td>${s.role}</td>
      <td>${s.specialization||'—'}</td>
      <td>${s.schedule||'—'}</td>
      <td>${s.status==='active'?'<span class="badge badge-instock">On Duty</span>':s.status==='leave'?'<span class="badge badge-priority">On Leave</span>':'<span class="badge badge-regular">Off Duty</span>'}</td>
      <td>
        <button class="action-link" data-staff-edit="${i}">Edit</button>
        <button class="delete-link" data-staff-del="${s.staff_id}">Delete</button>
      </td>
    </tr>`).join('');

  document.getElementById('staffTotal').textContent   = cache.staff.length;
  document.getElementById('staffDoctors').textContent  = cache.staff.filter(s=>s.role==='Doctor').length;
  document.getElementById('staffOnDuty').textContent   = cache.staff.filter(s=>s.status==='active').length;

  tbody.querySelectorAll('[data-staff-edit]').forEach(btn => btn.addEventListener('click',()=>editStaff(+btn.dataset.staffEdit)));
  tbody.querySelectorAll('[data-staff-del]').forEach(btn  => btn.addEventListener('click', async ()=>{
    if (!confirm('Remove this staff member?')) return;
    const res = await DELETE(`${API.staff}?id=${btn.dataset.staffDel}`);
    if (res) { renderStaffTable(); showToast('Staff member removed.'); }
  }));
}

function editStaff(idx) {
  const s = cache.staff[idx]; if(!s) return;
  document.getElementById('staffModalTitle').textContent = 'Edit Staff Member';
  document.getElementById('staffName').value     = s.full_name;
  document.getElementById('staffRole').value     = s.role;
  document.getElementById('staffSpec').value     = s.specialization||'';
  document.getElementById('staffContact').value  = s.contact||'';
  document.getElementById('staffSchedule').value = s.schedule||'';
  document.getElementById('staffStatus').value   = s.status||'active';
  document.getElementById('saveStaffModal').dataset.edit = idx;
  openModal('staffModal');
}

async function saveStaff() {
  const name     = document.getElementById('staffName').value.trim();
  const role     = document.getElementById('staffRole').value;
  const spec     = document.getElementById('staffSpec').value.trim();
  const contact  = document.getElementById('staffContact').value.trim();
  const schedule = document.getElementById('staffSchedule').value.trim();
  const status   = document.getElementById('staffStatus').value;
  if (!name||!role) { showToast('Fill in required fields.','warn'); return; }

  const idx     = document.getElementById('saveStaffModal').dataset.edit;
  const isEdit  = idx != null && idx !== '';
  const body    = { full_name:name, role, specialization:spec, contact, schedule, status };

  let res;
  if (isEdit) {
    res = await PUT(`${API.staff}?id=${cache.staff[+idx].staff_id}`, body);
    if (res) showToast('Staff updated.','success');
  } else {
    res = await POST(API.staff, body);
    if (res) showToast('Staff added.','success');
  }
  if (res) { renderStaffTable(); closeModal('staffModal'); }
}

/* =============================================
   USER MANAGEMENT  (Admin only)
   ============================================= */
function wireUserMgmt() {
  document.getElementById('addUserBtn').addEventListener('click', ()=>{
    document.getElementById('userModalTitle').textContent='Add System User';
    ['newUserName','newUserUsername','newUserPass'].forEach(id=>document.getElementById(id).value='');
    document.getElementById('newUserRole').value='';
    openModal('userModal');
  });
  document.getElementById('cancelUserModal').addEventListener('click',()=>closeModal('userModal'));
  document.getElementById('saveUserModal').addEventListener('click', saveUser);
}

async function renderUserTable() {
  const res = await GET(API.users);
  if (!res) return;
  cache.users = res.data || [];
  const tbody = document.getElementById('userTableBody');
  tbody.innerHTML = cache.users.map((u,i)=>`
    <tr>
      <td class="fw-600">${u.username}</td>
      <td>${u.full_name}</td>
      <td><span class="badge badge-serving" style="text-transform:capitalize">${u.role_name}</span></td>
      <td>${fmtDate(u.last_login)}</td>
      <td><span class="badge badge-instock">${u.status}</span></td>
      <td>
        <button class="delete-link" data-user-del="${u.user_id}" ${u.username==='admin'?'disabled style="opacity:.4;cursor:not-allowed"':''}>Remove</button>
      </td>
    </tr>`).join('');
  tbody.querySelectorAll('[data-user-del]').forEach(btn=>{
    if (!btn.disabled) btn.addEventListener('click', async ()=>{
      if (!confirm('Remove user?')) return;
      const res = await DELETE(`${API.users}?id=${btn.dataset.userDel}`);
      if (res) { renderUserTable(); showToast('User removed.'); }
    });
  });
}

async function saveUser() {
  const name     = document.getElementById('newUserName').value.trim();
  const username = document.getElementById('newUserUsername').value.trim().toLowerCase();
  const pass     = document.getElementById('newUserPass').value;
  const role     = document.getElementById('newUserRole').value;
  if (!name||!username||!pass||!role) { showToast('Fill in all fields.','warn'); return; }

  const res = await POST(API.users, { full_name:name, username, password:pass, role_name:role });
  if (!res) return;
  renderUserTable();
  closeModal('userModal');
  showToast(`User "${username}" created.`,'success');
}

/* =============================================
   REPORTS & CHARTS  –  data from DB
   ============================================= */
let chartsDrawn = false;

function wireReports() {
  document.getElementById('exportReportBtn').addEventListener('click', ()=>showToast('PDF export coming soon.'));
  document.getElementById('reportRange').addEventListener('change', ()=>{ chartsDrawn=false; drawCharts(); });
}

async function drawCharts() {
  if (chartsDrawn) return;
  chartsDrawn = true;

  const [salesRes, topMedRes, visitsRes] = await Promise.all([
    GET(`${API.reports}?type=daily_sales&days=7`),
    GET(`${API.reports}?type=top_medicines`),
    GET(`${API.reports}?type=visits`),
  ]);

  const sales   = (salesRes?.data  || []).slice(0,7).reverse();
  const topMeds = (topMedRes?.data || []).slice(0,4);
  const visits  = (visitsRes?.data || []).slice(0,7);

  const visitData   = visits.map(v=>v.visit_count||0);
  const visitLabels = visits.map(v=>(v.month_name||'').slice(0,3));
  const revData     = sales.map(s=>parseFloat(s.net_revenue)||0);
  const revLabels   = sales.map(s=>fmtDate(s.sale_date).split(' ')[0]);

  drawLine(document.getElementById('visitsChart'),  visitData.length ? visitData : [0], visitLabels.length ? visitLabels : ['—'], '#2563EB');
  drawBar( document.getElementById('revenueChart'), revData.length   ? revData   : [0], revLabels.length   ? revLabels   : ['—'], '#10b981');

  // Top meds grid
  const colors = ['blue-soft','purple-soft','green-soft','pink-soft'];
  document.getElementById('topMedsGrid').innerHTML = topMeds.length
    ? topMeds.map((m,i)=>`
        <div class="top-med-card ${colors[i]||'blue-soft'}">
          <p class="med-name">${m.item_name}</p>
          <p class="med-units"><strong>${m.total_dispensed}</strong> units</p>
        </div>`).join('')
    : '<p style="color:var(--text-muted);font-size:.85rem">No sales data yet.</p>';

  // Sales summary
  const salesBody = document.getElementById('salesSummaryBody');
  salesBody.innerHTML = sales.slice(0,3).map(r=>`
    <tr>
      <td>${fmtDate(r.sale_date)}</td>
      <td>${r.transaction_count||0}</td>
      <td class="fw-600">${fmtMoney(r.net_revenue||0)}</td>
      <td>${fmtMoney(r.total_discounts||0)}</td>
    </tr>`).join('') || '<tr><td colspan="4" style="text-align:center;color:var(--text-muted)">No data yet</td></tr>';
}

/* Chart drawing functions – unchanged from original */
function drawLine(canvas, data, labels, color) {
  const ctx=canvas.getContext('2d');
  const W=canvas.offsetWidth||400, H=200;
  canvas.width=W; canvas.height=H;
  const pL=40,pB=30,pT=15,pR=20, w=W-pL-pR, h=H-pB-pT;
  const max=Math.max(...data)+10||10;
  ctx.clearRect(0,0,W,H);
  [0,.25,.5,.75,1].forEach(t=>{
    const y=pT+h*(1-t);
    ctx.strokeStyle='#e2e8f0'; ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(pL,y); ctx.lineTo(W-pR,y); ctx.stroke();
    ctx.fillStyle='#94a3b8'; ctx.font='11px DM Sans'; ctx.textAlign='right';
    ctx.fillText(Math.round(max*t), pL-6, y+4);
  });
  if (data.length < 2) return;
  const pts=data.map((v,i)=>[pL+i*w/(data.length-1), pT+h*(1-v/max)]);
  ctx.beginPath(); pts.forEach(([x,y],i)=>i===0?ctx.moveTo(x,y):ctx.lineTo(x,y));
  ctx.strokeStyle=color; ctx.lineWidth=2.5; ctx.stroke();
  pts.forEach(([x,y])=>{
    ctx.beginPath(); ctx.arc(x,y,4,0,Math.PI*2);
    ctx.fillStyle=color; ctx.fill();
    ctx.strokeStyle='#fff'; ctx.lineWidth=2; ctx.stroke();
  });
  ctx.fillStyle='#64748b'; ctx.font='11px DM Sans'; ctx.textAlign='center';
  labels.forEach((l,i)=>ctx.fillText(l, pL+i*w/(labels.length-1), H-8));
}

function drawBar(canvas, data, labels, color) {
  const ctx=canvas.getContext('2d');
  const W=canvas.offsetWidth||400, H=200;
  canvas.width=W; canvas.height=H;
  const pL=48,pB=30,pT=15,pR=10, w=W-pL-pR, h=H-pB-pT;
  const max=(Math.max(...data)*1.1)||100;
  ctx.clearRect(0,0,W,H);
  [0,.25,.5,.75,1].forEach(t=>{
    const y=pT+h*(1-t);
    ctx.strokeStyle='#e2e8f0'; ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(pL,y); ctx.lineTo(W-pR,y); ctx.stroke();
    ctx.fillStyle='#94a3b8'; ctx.font='10px DM Sans'; ctx.textAlign='right';
    ctx.fillText('₱'+Math.round(max*t), pL-4, y+4);
  });
  const barW=(w/data.length)*0.55, gap=w/data.length;
  data.forEach((v,i)=>{
    const x=pL+i*gap+(gap-barW)/2, bh=h*(v/max)||1, y=pT+h-bh;
    ctx.fillStyle=color;
    const r=Math.min(5,barW/2);
    ctx.beginPath();
    ctx.moveTo(x+r,y); ctx.lineTo(x+barW-r,y);
    ctx.quadraticCurveTo(x+barW,y,x+barW,y+r);
    ctx.lineTo(x+barW,y+bh); ctx.lineTo(x,y+bh);
    ctx.lineTo(x,y+r); ctx.quadraticCurveTo(x,y,x+r,y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle='#64748b'; ctx.font='11px DM Sans'; ctx.textAlign='center';
    ctx.fillText(labels[i]||'', x+barW/2, H-8);
  });
}

window.addEventListener('resize', ()=>{
  if (document.getElementById('page-reports')?.classList.contains('active')) {
    chartsDrawn=false; drawCharts();
  }
});

/* =============================================
   GLOBAL SEARCH  –  searches DB
   ============================================= */
function wireGlobalSearch() {
  document.getElementById('globalSearch').addEventListener('input', async e=>{
    const q = e.target.value.toLowerCase().trim();
    if (!q) return;
    // Search patients
    if (ROLE_PAGES[currentUser.role].includes('registration')) {
      navigate('registration');
      document.getElementById('regSearch').value = q;
      renderRegTable(q);
    }
    // Search inventory
    if (ROLE_PAGES[currentUser.role].includes('inventory')) {
      navigate('inventory');
      document.getElementById('invSearch').value = q;
      renderInventory(q);
    }
  });
}

/* =============================================
   INIT QUEUE DISPLAY ON LOAD
   ============================================= */
updateQueueDisplay();
updateQueueStats();