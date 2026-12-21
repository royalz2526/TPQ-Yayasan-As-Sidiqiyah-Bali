// GANTI DENGAN URL WEB APP GOOGLE APPS SCRIPT ANDA
const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwPVfnuwzOOBTONYcNbLXIC8dHSAjx7D5B274zkYAIxFD6HU65OzIvPtJAhqTe7hVuZOA/exec';

let santriCache = [];

function getTodayStr() {
  const d = new Date();
  return d.toISOString().split('T')[0];
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 3000);
}

async function apiGet(params) {
  const url = new URL(SCRIPT_URL);
  Object.keys(params).forEach(k => url.searchParams.append(k, params[k]));
  const res = await fetch(url.toString());
  return await res.json();
}

async function apiPost(body) {
  const res = await fetch(SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body)
  });
  return await res.json();
}

// LOGIN
document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('loginBtn');
  const alertEl = document.getElementById('loginAlert');
  btn.textContent = 'Memeriksa...';
  btn.disabled = true;
  alertEl.classList.add('hidden');

  try {
    const res = await apiPost({
      action: 'login',
      username: document.getElementById('loginUser').value.trim(),
      password: document.getElementById('loginPass').value.trim()
    });
    if (res.ok) {
      localStorage.setItem('tpq_user', JSON.stringify(res.user));
      initApp(res.user);
    } else {
      alertEl.textContent = res.error || 'Login gagal.';
      alertEl.classList.remove('hidden');
    }
  } catch (err) {
    alertEl.textContent = 'Gagal terhubung ke server Apps Script.';
    alertEl.classList.remove('hidden');
  }
  btn.textContent = 'Masuk ke Aplikasi';
  btn.disabled = false;
});

function logout() {
  localStorage.removeItem('tpq_user');
  location.reload();
}

function initApp(user) {
  document.getElementById('loginPage').classList.add('hidden');
  document.getElementById('appShell').classList.remove('hidden');
  document.getElementById('profilNama').textContent = user.nama;
  document.getElementById('profilPeran').textContent = user.peran;
  document.getElementById('greetName').textContent = user.nama;

  const dateText = new Date().toLocaleDateString('id-ID', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });
  document.getElementById('topDate').textContent = dateText;
  document.getElementById('bannerDate').textContent = dateText;
  document.getElementById('absTanggal').value = getTodayStr();

  navigate('dashboard');
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('mobile-open');
  document.getElementById('sidebarOverlay').classList.toggle('show');
}

function navigate(page) {
  ['dashboard', 'santri', 'absensi'].forEach(p => {
    document.getElementById('page-' + p).classList.toggle('hidden', p !== page);
  });
  document.querySelectorAll('[data-page]').forEach(el => {
    el.classList.toggle('active', el.getAttribute('data-page') === page);
  });
  const titles = { dashboard: 'Dashboard', santri: 'Data Santri', absensi: 'Absensi Santri' };
  document.getElementById('pageTitle').textContent = titles[page] || 'Dashboard';

  document.getElementById('sidebar').classList.remove('mobile-open');
  document.getElementById('sidebarOverlay').classList.remove('show');

  if (page === 'dashboard') loadDashboard();
  if (page === 'santri') loadSantri();
  if (page === 'absensi') { loadSantri(true); loadAbsensi(); }
}

function badgeClass(status) {
  const s = String(status).toLowerCase();
  if (s === 'hadir') return 'status-hadir';
  if (s === 'izin') return 'status-izin';
  if (s === 'sakit') return 'status-sakit';
  return 'status-alpa';
}

async function loadDashboard() {
  const res = await apiGet({ action: 'dashboard' });
  if (!res.ok) return;
  document.getElementById('statSantri').textContent = res.totalSantri;
  document.getElementById('statHadir').textContent = res.hadir;
  document.getElementById('statIzin').textContent = res.izin + res.sakit;
  document.getElementById('statAlpa').textContent = res.alpa;

  const tbody = document.getElementById('recentAbsenBody');
  if (!res.recent.length) {
    tbody.innerHTML = '<tr><td colspan="3">Belum ada absensi hari ini.</td></tr>';
    return;
  }
  tbody.innerHTML = res.recent.map(r => `
    <tr>
      <td><strong>${r.nama}</strong></td>
      <td><span class="status-badge ${badgeClass(r.status)}">${r.status}</span></td>
      <td>${r.ket}</td>
    </tr>
  `).join('');
}

async function loadSantri(fillDropdownOnly = false) {
  const res = await apiGet({ action: 'getSantri' });
  if (!res.ok) return;
  santriCache = res.data;

  const sel = document.getElementById('absSantri');
  sel.innerHTML = santriCache.map(s => `<option value="${s.id}">${s.nama} (${s.kelas})</option>`).join('');

  if (fillDropdownOnly) return;
  const tbody = document.getElementById('santriBody');
  if (!santriCache.length) {
    tbody.innerHTML = '<tr><td colspan="7">Belum ada data santri.</td></tr>';
    return;
  }
  tbody.innerHTML = santriCache.map(s => `
    <tr>
      <td>${s.nis}</td>
      <td><strong>${s.nama}</strong></td>
      <td>${s.kelas}</td>
      <td>${s.wali}</td>
      <td>${s.hp}</td>
      <td><span class="status-badge ${s.status === 'Aktif' ? 'status-hadir' : 'status-alpa'}">${s.status}</span></td>
      <td>
        <button class="btn btn-sm btn-outline" onclick="editSantri('${s.id}')">Edit</button>
        <button class="btn btn-sm btn-danger" onclick="hapusSantri('${s.id}')">Hapus</button>
      </td>
    </tr>
  `).join('');
}

function openSantriModal() {
  document.getElementById('santriForm').reset();
  document.getElementById('sId').value = '';
  document.getElementById('modalSantriTitle').textContent = 'Tambah Santri';
  document.getElementById('santriModal').classList.add('show');
}
function closeSantriModal() {
  document.getElementById('santriModal').classList.remove('show');
}
function editSantri(id) {
  const s = santriCache.find(x => String(x.id) === String(id));
  if (!s) return;
  document.getElementById('sId').value = s.id;
  document.getElementById('sNis').value = s.nis;
  document.getElementById('sNama').value = s.nama;
  document.getElementById('sKelas').value = s.kelas;
  document.getElementById('sWali').value = s.wali;
  document.getElementById('sHp').value = s.hp;
  document.getElementById('sStatus').value = s.status;
  document.getElementById('modalSantriTitle').textContent = 'Edit Santri';
  document.getElementById('santriModal').classList.add('show');
}

document.getElementById('santriForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    action: 'saveSantri',
    id: document.getElementById('sId').value,
    nis: document.getElementById('sNis').value,
    nama: document.getElementById('sNama').value,
    kelas: document.getElementById('sKelas').value,
    wali: document.getElementById('sWali').value,
    hp: document.getElementById('sHp').value,
    status: document.getElementById('sStatus').value
  };
  const res = await apiPost(payload);
  if (res.ok) {
    closeSantriModal();
    showToast(res.message);
    loadSantri();
  }
});

async function hapusSantri(id) {
  if (!confirm('Hapus data santri ini?')) return;
  const res = await apiPost({ action: 'deleteSantri', id });
  if (res.ok) {
    showToast(res.message);
    loadSantri();
  }
}

async function loadAbsensi() {
  const res = await apiGet({ action: 'getAbsensi' });
  if (!res.ok) return;
  const tbody = document.getElementById('absensiBody');
  if (!res.data.length) {
    tbody.innerHTML = '<tr><td colspan="4">Belum ada riwayat absensi.</td></tr>';
    return;
  }
  tbody.innerHTML = res.data.slice(0, 50).map(a => `
    <tr>
      <td>${a.tanggal}</td>
      <td><strong>${a.nama}</strong></td>
      <td><span class="status-badge ${badgeClass(a.status)}">${a.status}</span></td>
      <td>${a.ket || '-'}</td>
    </tr>
  `).join('');
}

document.getElementById('absensiForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const sel = document.getElementById('absSantri');
  const santriId = sel.value;
  const santriObj = santriCache.find(s => String(s.id) === String(santriId));
  const res = await apiPost({
    action: 'saveAbsensi',
    tanggal: document.getElementById('absTanggal').value,
    santriId,
    nama: santriObj ? santriObj.nama : '',
    status: document.getElementById('absStatus').value,
    ket: document.getElementById('absKet').value
  });
  if (res.ok) {
    document.getElementById('absKet').value = '';
    showToast(res.message);
    loadAbsensi();
  }
});

// AUTO LOGIN JIKA SESSION MASIH ADA
const saved = localStorage.getItem('tpq_user');
if (saved) {
  initApp(JSON.parse(saved));
}