const API_URL = 'api/santri.php';

if (window.location.port === '5500') {
  console.warn('Live Server tidak mengeksekusi PHP. Buka aplikasi melalui XAMPP: http://localhost/Alkautsar/index.html');
}

const form = document.getElementById('itemForm');
const nisInput = document.getElementById('nis');
const nameInput = document.getElementById('name');
const genderInput = document.getElementById('gender');
const classNameInput = document.getElementById('className');
const phoneInput = document.getElementById('phone');
const statusInput = document.getElementById('status');
const submitButton = document.getElementById('submitButton');
const tableBody = document.getElementById('tableBody');
const recordCount = document.getElementById('recordCount');
const searchInput = document.getElementById('searchInput');
const csvInput = document.getElementById('csvInput');

let items = [];
let editingId = null;
let currentPage = 1;
let pageSize = 25;

function escapeHtml(value) {
  const element = document.createElement('div');
  element.textContent = value;
  return element.innerHTML;
}

async function apiRequest(url, options = {}) {
  const response = await fetch(url, options);
  const contentType = response.headers.get('content-type') || '';
  const text = await response.text();

  if (!contentType.includes('application/json')) {
    if (window.location.port === '5500') {
      throw new Error('Halaman berjalan lewat Live Server. Jalankan lewat XAMPP: http://localhost/Alkautsar/index.html');
    }
    throw new Error('API PHP tidak mengembalikan JSON. Pastikan halaman dibuka melalui Apache/XAMPP.');
  }

  const result = JSON.parse(text);
  if (!response.ok || result.ok === false) {
    throw new Error(result.message || 'Terjadi kesalahan pada database');
  }
  return result;
}

async function loadItems() {
  try {
    const result = await apiRequest(API_URL);
    items = result.items.map(item => ({ ...item, id: Number(item.id) }));
    renderTable();

    const oldItems = JSON.parse(localStorage.getItem('crudItems') || '[]');
    if (items.length === 0 && oldItems.length > 0) {
      if (confirm(`Ditemukan ${oldItems.length} data lama di browser. Pindahkan ke database?`)) {
        await apiRequest(API_URL + '?action=bulk', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: oldItems })
        });
        localStorage.removeItem('crudItems');
        await loadItems();
      }
    }
  } catch (error) {
    alert(error.message);
  }
}

function renderTable() {
  const searchTerm = searchInput.value.trim().toLowerCase();
  const filteredItems = items.filter(item =>
    [item.nis, item.name, item.gender, item.className, item.phone, item.status]
      .some(value => String(value || '').toLowerCase().includes(searchTerm))
  );

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  if (currentPage > totalPages) currentPage = totalPages;

  const startIndex = (currentPage - 1) * pageSize;
  const paginatedItems = filteredItems.slice(startIndex, startIndex + pageSize);

  recordCount.textContent = `${filteredItems.length} data santri`;

  if (paginatedItems.length === 0) {
    tableBody.innerHTML = '<tr class="empty-row"><td class="row-number">-</td><td colspan="7">Tidak ada data yang cocok</td></tr>';
  } else {
    tableBody.innerHTML = paginatedItems.map((item, index) => `
      <tr>
        <td class="row-number">${startIndex + index + 1}</td>
        <td>${escapeHtml(item.nis || '')}</td>
        <td>${escapeHtml(item.name || '')}</td>
        <td>${escapeHtml(item.gender || '')}</td>
        <td>${escapeHtml(item.className || '')}</td>
        <td>${escapeHtml(item.phone || '')}</td>
        <td class="${item.status === 'Aktif' ? 'status-active' : 'status-inactive'}">${escapeHtml(item.status || '')}</td>
        <td class="action-cell">
          <button onclick="editItem(${item.id})">Edit</button>
          <button class="danger" onclick="deleteItem(${item.id})">Hapus</button>
        </td>
      </tr>
    `).join('');
  }

  document.getElementById('pageInfo').textContent = `Halaman ${currentPage} dari ${totalPages}`;
  document.getElementById('prevButton').disabled = currentPage === 1;
  document.getElementById('nextButton').disabled = currentPage === totalPages;
}

form.addEventListener('submit', async event => {
  event.preventDefault();

  const payload = {
    nis: nisInput.value.trim(),
    name: nameInput.value.trim(),
    gender: genderInput.value,
    className: classNameInput.value.trim(),
    phone: phoneInput.value.trim(),
    status: statusInput.value
  };

  submitButton.disabled = true;

  try {
    if (editingId !== null) {
      await apiRequest(API_URL, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: editingId, ...payload })
      });
      editingId = null;
    } else {
      await apiRequest(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    }

    form.reset();
    submitButton.textContent = 'Tambah';
    document.getElementById('modal').classList.remove('open');
    await loadItems();
  } catch (error) {
    alert(error.message);
  } finally {
    submitButton.disabled = false;
  }
});

function editItem(id) {
  const item = items.find(entry => entry.id === id);
  if (!item) return;

  nisInput.value = item.nis || '';
  nameInput.value = item.name || '';
  genderInput.value = item.gender || 'Laki-laki';
  classNameInput.value = item.className || '';
  phoneInput.value = item.phone || '';
  statusInput.value = item.status || 'Aktif';
  editingId = id;
  submitButton.textContent = 'Perbarui';
  document.getElementById('modalTitle').textContent = 'Edit Santri';
  document.getElementById('modal').classList.add('open');
  nameInput.focus();
}

async function deleteItem(id) {
  if (!confirm('Hapus santri ini dari database?')) return;

  try {
    await apiRequest(API_URL, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    });
    await loadItems();
  } catch (error) {
    alert(error.message);
  }
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let value = '';
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (quoted && text[i + 1] === '"') {
        value += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (char === ',' && !quoted) {
      row.push(value.trim());
      value = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[i + 1] === '\n') i++;
      row.push(value.trim());
      if (row.some(cell => cell !== '')) rows.push(row);
      row = [];
      value = '';
    } else {
      value += char;
    }
  }

  row.push(value.trim());
  if (row.some(cell => cell !== '')) rows.push(row);
  return rows;
}

document.getElementById('nextButton').addEventListener('click', () => {
  currentPage++;
  renderTable();
});

document.getElementById('prevButton').addEventListener('click', () => {
  currentPage--;
  renderTable();
});

document.getElementById('pageSize').addEventListener('change', event => {
  pageSize = parseInt(event.target.value, 10);
  currentPage = 1;
  renderTable();
});

searchInput.addEventListener('input', () => {
  currentPage = 1;
  renderTable();
});

document.getElementById('addButton').addEventListener('click', () => {
  editingId = null;
  form.reset();
  submitButton.textContent = 'Tambah';
  document.getElementById('modalTitle').textContent = 'Tambah Santri';
  document.getElementById('modal').classList.add('open');
  nisInput.focus();
});

document.getElementById('closeModal').addEventListener('click', () => {
  document.getElementById('modal').classList.remove('open');
});

document.getElementById('cancelButton').addEventListener('click', () => {
  document.getElementById('modal').classList.remove('open');
});

document.getElementById('importButton').addEventListener('click', () => {
  csvInput.click();
});

csvInput.addEventListener('change', async event => {
  const file = event.target.files[0];
  if (!file) return;

  const text = await file.text();
  const rows = parseCsv(text);
  const hasHeader = rows[0]?.some(cell => /nis/i.test(cell)) &&
    rows[0]?.some(cell => /nama/i.test(cell));
  const startRow = hasHeader ? 1 : 0;

  const imported = rows.slice(startRow).map(cols => {
    const offset = cols.length >= 7 && /^\d+$/.test(cols[0] || '') ? 1 : 0;
    return {
      nis: cols[offset] || '',
      name: cols[offset + 1] || '',
      gender: cols[offset + 2] || 'Laki-laki',
      className: cols[offset + 3] || '',
      phone: cols[offset + 4] || '',
      status: cols[offset + 5] || 'Aktif'
    };
  }).filter(item => item.nis || item.name);

  try {
    await apiRequest(API_URL + '?action=bulk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: imported })
    });
    await loadItems();
  } catch (error) {
    alert(error.message);
  } finally {
    csvInput.value = '';
  }
});

document.getElementById('exportButton').addEventListener('click', () => {
  const quote = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const rows = [
    ['NIS', 'Nama Santri', 'Jenis Kelamin', 'Kelas', 'No. Telepon', 'Status'],
    ...items.map(item => [item.nis, item.name, item.gender, item.className, item.phone, item.status])
  ];

  const csv = rows.map(row => row.map(quote).join(',')).join('\r\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'data_santri.csv';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(link.href);
});

loadItems();
