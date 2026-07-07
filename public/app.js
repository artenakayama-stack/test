const employeeSelect = document.getElementById('employeeSelect');
const monthInput = document.getElementById('monthInput');
const clockInBtn = document.getElementById('clockInBtn');
const clockOutBtn = document.getElementById('clockOutBtn');
const status = document.getElementById('status');
const recordsTableBody = document.querySelector('#recordsTable tbody');
const inCount = document.getElementById('inCount');
const outCount = document.getElementById('outCount');
const firstIn = document.getElementById('firstIn');
const lastOut = document.getElementById('lastOut');

const apiBase = '/api';

async function fetchEmployees() {
  const response = await fetch(`${apiBase}/employees`);
  return response.json();
}

async function fetchTodayRecords(employeeId) {
  const response = await fetch(`${apiBase}/attendance/today?employeeId=${employeeId}`);
  return response.json();
}

async function fetchSummary(employeeId, year, month) {
  const response = await fetch(`${apiBase}/attendance/summary?employeeId=${employeeId}&year=${year}&month=${month}`);
  return response.json();
}

async function postAttendance(endpoint, employeeId) {
  const response = await fetch(`${apiBase}/attendance/${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ employeeId }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || '打刻に失敗しました');
  }

  return response.json();
}

function formatDate(timestamp) {
  const date = new Date(timestamp);
  return date.toLocaleString('ja-JP', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function updateStatus(message) {
  status.textContent = message;
}

function renderRecords(records) {
  recordsTableBody.innerHTML = '';
  if (records.length === 0) {
    recordsTableBody.innerHTML = '<tr><td colspan="2">本日の打刻がまだありません</td></tr>';
    return;
  }

  records.forEach((record) => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${record.type === 'clock_in' ? '出勤' : '退勤'}</td>
      <td>${formatDate(record.timestamp)}</td>
    `;
    recordsTableBody.appendChild(row);
  });
}

function updateSummary(summary) {
  inCount.textContent = summary.clock_in || 0;
  outCount.textContent = summary.clock_out || 0;
  firstIn.textContent = summary.firstClockIn ? formatDate(summary.firstClockIn) : '-';
  lastOut.textContent = summary.lastClockOut ? formatDate(summary.lastClockOut) : '-';
}

function getSelectedMonth() {
  const value = monthInput.value;
  if (!value) {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  }
  const [year, month] = value.split('-').map(Number);
  return { year, month };
}

async function loadData(employeeId) {
  const { year, month } = getSelectedMonth();
  const [records, summary] = await Promise.all([
    fetchTodayRecords(employeeId),
    fetchSummary(employeeId, year, month),
  ]);
  renderRecords(records);
  updateSummary(summary);
  updateStatus(`従業員ID ${employeeId} の勤怠データを表示しています。`);
}

async function loadEmployees() {
  const employees = await fetchEmployees();
  employeeSelect.innerHTML = employees
    .map((employee) => `<option value="${employee.id}">${employee.name}</option>`)
    .join('');

  if (employees.length > 0) {
    employeeSelect.value = employees[0].id;
    const now = new Date();
    monthInput.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    await loadData(employees[0].id);
  }
}

employeeSelect.addEventListener('change', async () => {
  const employeeId = Number(employeeSelect.value);
  await loadData(employeeId);
});

monthInput.addEventListener('change', async () => {
  const employeeId = Number(employeeSelect.value);
  await loadData(employeeId);
});

clockInBtn.addEventListener('click', async () => {
  try {
    const employeeId = Number(employeeSelect.value);
    await postAttendance('clock-in', employeeId);
    updateStatus('出勤打刻しました。');
    await loadData(employeeId);
  } catch (error) {
    updateStatus(error.message);
  }
});

clockOutBtn.addEventListener('click', async () => {
  try {
    const employeeId = Number(employeeSelect.value);
    await postAttendance('clock-out', employeeId);
    updateStatus('退勤打刻しました。');
    await loadData(employeeId);
  } catch (error) {
    updateStatus(error.message);
  }
});

loadEmployees().catch((error) => {
  updateStatus('従業員情報の読み込みに失敗しました');
  console.error(error);
});
