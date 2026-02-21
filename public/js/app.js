const API = '/api';
let token = localStorage.getItem('token');
let currentPage = 'dashboard';

function headers() {
  const h = { 'Content-Type': 'application/json' };
  if (token) h['Authorization'] = 'Bearer ' + token;
  return h;
}

function showMessage(text, type = 'success') {
  const el = document.getElementById('message');
  el.textContent = text;
  el.className = 'message ' + type;
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 3000);
}

function showAuth(show) {
  document.getElementById('auth-screen').classList.toggle('hidden', !show);
  document.getElementById('nav').classList.toggle('hidden', show);
  document.querySelectorAll('.page').forEach(p => p.classList.add('hidden'));
  if (!show) {
    document.querySelector('.user').textContent = 'Logged in';
    goTo(currentPage);
  }
}

function goTo(page) {
  currentPage = page;
  document.querySelectorAll('.page').forEach(p => p.classList.add('hidden'));
  const el = document.getElementById(page + '-page');
  if (el) el.classList.remove('hidden');
  if (page === 'dashboard') loadDashboard();
  else if (page === 'transactions') loadTransactions();
  else if (page === 'categories') loadCategories();
  else if (page === 'reports') document.getElementById('reportMonth').value = new Date().toISOString().slice(0, 7);
  else if (page === 'budgets') {
    document.getElementById('budgetMonth').value = new Date().toISOString().slice(0, 7);
    loadBudgets();
  } else if (page === 'import') document.getElementById('importResult').classList.add('hidden');
  else if (page === 'anomalies') document.getElementById('anomaliesResult').innerHTML = '';
}

async function api(path, options = {}) {
  const res = await fetch(API + path, { ...options, headers: headers() });
  const data = res.ok ? (options.method === 'DELETE' ? {} : await res.json().catch(() => ({}))) : null;
  if (res.status === 401) {
    token = null;
    localStorage.removeItem('token');
    showAuth(true);
    return null;
  }
  if (!res.ok) throw new Error(data && data.error ? data.error : 'Request failed');
  return data;
}

// Auth
document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const [email, password] = e.target.querySelectorAll('input');
  try {
    const data = await api('/auth/login', { method: 'POST', body: JSON.stringify({ email: email.value, password: password.value }) });
    if (data) { token = data.token; localStorage.setItem('token', token); showAuth(false); showMessage('Logged in'); }
  } catch (err) { showMessage(err.message, 'error'); }
});

document.getElementById('showRegister').addEventListener('click', (e) => {
  e.preventDefault();
  document.querySelector('.auth-box').classList.add('hidden');
  document.getElementById('registerBox').classList.remove('hidden');
});
document.getElementById('showLogin').addEventListener('click', (e) => {
  e.preventDefault();
  document.getElementById('registerBox').classList.add('hidden');
  document.querySelector('.auth-box').classList.remove('hidden');
});

document.getElementById('registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const [name, email, password] = e.target.querySelectorAll('input');
  try {
    const data = await api('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name: name.value.trim(), email: email.value, password: password.value }),
    });
    if (data) { token = data.token; localStorage.setItem('token', token); showAuth(false); showMessage('Registered'); }
  } catch (err) { showMessage(err.message, 'error'); }
});

document.getElementById('logoutBtn').addEventListener('click', () => {
  token = null;
  localStorage.removeItem('token');
  showAuth(true);
});

document.querySelectorAll('[data-page]').forEach((a) => {
  a.addEventListener('click', (e) => { e.preventDefault(); goTo(a.dataset.page); });
});

// Dashboard
async function loadDashboard() {
  const data = await api('/dashboard');
  if (!data) return;
  const { currentMonth, byMonth } = data;
  document.getElementById('d-income').textContent = (currentMonth.income ?? 0).toFixed(2);
  document.getElementById('d-expenses').textContent = (currentMonth.expenses ?? 0).toFixed(2);
  document.getElementById('d-savings').textContent = (currentMonth.savings ?? 0).toFixed(2);
  drawChart(byMonth || []);
  const tipsBox = document.getElementById('aiTipsBox');
  if (tipsBox) tipsBox.classList.remove('hidden');
}

document.getElementById('aiTipsBtn').addEventListener('click', async () => {
  try {
    const data = await api('/openai/financial-tips');
    const el = document.getElementById('aiTipsText');
    if (data && data.tips) el.textContent = data.tips;
    else el.textContent = 'AI tips not available (OpenAI not configured or error).';
  } catch (e) {
    document.getElementById('aiTipsText').textContent = e.message || 'Failed to load tips.';
  }
});

function drawChart(months) {
  const canvas = document.getElementById('chartCanvas');
  const ctx = canvas.getContext('2d');
  
  // Increase canvas size for wider chart
  canvas.width = 800;
  canvas.height = 320;
  
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  
  if (!months.length) return;
  
  const max = Math.max(...months.map((m) => Math.max(m.income || 0, m.expenses || 0)), 1);
  
  // Calculate bar width based on number of months
  const barW = Math.max(30, (w - 150) / months.length - 15);
  const totalBarsWidth = months.length * (barW + 15);
  
  // Center the chart by calculating left padding
  const pad = Math.max(60, (w - totalBarsWidth) / 2);
  
  // Store bar coordinates for hover detection
  const bars = [];
  
  months.forEach((m, i) => {
    const x = pad + i * (barW + 15);
    const ih = ((m.income || 0) / max) * (h - 80);
    const eh = ((m.expenses || 0) / max) * (h - 80);
    
    // Draw income bar (green)
    ctx.fillStyle = '#27ae60';
    ctx.fillRect(x, h - 50 - ih, barW / 2, ih);
    
    // Draw expense bar (red)
    ctx.fillStyle = '#e74c3c';
    ctx.fillRect(x + barW / 2, h - 50 - eh, barW / 2, eh);
    
    // Store bar info for hover detection
    bars.push({
      month: m.label,
      income: m.income || 0,
      expenses: m.expenses || 0,
      incomeX: x,
      expenseX: x + barW / 2,
      y: h - 50,
      width: barW / 2,
      height: h - 80
    });
    
    // Draw month label
    ctx.fillStyle = '#333';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(m.label, x + barW / 2, h - 25);
    
    // Add value labels on top of bars for better visibility
    if (m.income > 0) {
      ctx.fillStyle = '#27ae60';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`₹${m.income.toFixed(0)}`, x + barW / 4, h - 55 - ih);
    }
    if (m.expenses > 0) {
      ctx.fillStyle = '#e74c3c';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`₹${m.expenses.toFixed(0)}`, x + (barW * 3/4), h - 55 - eh);
    }
  });
  
  // Add y-axis labels
  ctx.fillStyle = '#666';
  ctx.font = '10px sans-serif';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
    const value = (max / 4) * i;
    const y = h - 50 - (value / max) * (h - 80);
    if (y > 40 && y < h - 50) {
      ctx.fillText(`₹${value.toFixed(0)}`, pad - 10, y + 3);
    }
  }
  
  // Add hover effect
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    
    const mouseX = (e.clientX - rect.left) * scaleX;
    const mouseY = (e.clientY - rect.top) * scaleY;
    
    // Clear previous tooltip area
    ctx.clearRect(0, 0, w, h);
    
    // Redraw chart elements
    months.forEach((m, i) => {
      const x = pad + i * (barW + 15);
      const ih = ((m.income || 0) / max) * (h - 80);
      const eh = ((m.expenses || 0) / max) * (h - 80);
      
      ctx.fillStyle = '#27ae60';
      ctx.fillRect(x, h - 50 - ih, barW / 2, ih);
      
      ctx.fillStyle = '#e74c3c';
      ctx.fillRect(x + barW / 2, h - 50 - eh, barW / 2, eh);
      
      ctx.fillStyle = '#333';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(m.label, x + barW / 2, h - 25);
      
      if (m.income > 0) {
        ctx.fillStyle = '#27ae60';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`₹${m.income.toFixed(0)}`, x + barW / 4, h - 55 - ih);
      }
      if (m.expenses > 0) {
        ctx.fillStyle = '#e74c3c';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`₹${m.expenses.toFixed(0)}`, x + (barW * 3/4), h - 55 - eh);
      }
    });
    
    // Redraw y-axis labels
    ctx.fillStyle = '#666';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
      const value = (max / 4) * i;
      const y = h - 50 - (value / max) * (h - 80);
      if (y > 40 && y < h - 50) {
        ctx.fillText(`₹${value.toFixed(0)}`, pad - 10, y + 3);
      }
    }
    
    // Check if mouse is over any bar
    let hoveredBar = null;
    let hoveredType = null;
    
    bars.forEach(bar => {
      // Check income bar
      if (mouseX >= bar.incomeX && mouseX <= bar.incomeX + bar.width &&
          mouseY >= bar.y - bar.height && mouseY <= bar.y) {
        hoveredBar = bar;
        hoveredType = 'income';
      }
      // Check expense bar
      else if (mouseX >= bar.expenseX && mouseX <= bar.expenseX + bar.width &&
               mouseY >= bar.y - bar.height && mouseY <= bar.y) {
        hoveredBar = bar;
        hoveredType = 'expense';
      }
    });
    
    // Draw tooltip if hovering over a bar
    if (hoveredBar && hoveredType) {
      const value = hoveredType === 'income' ? hoveredBar.income : hoveredBar.expenses;
      
      // Tooltip text
      ctx.font = 'bold 12px sans-serif';
      const text = `${hoveredType === 'income' ? 'Income' : 'Expense'}: ₹${value.toFixed(2)}`;
      const textWidth = ctx.measureText(text).width;
      const tooltipPadding = 10;
      const tooltipWidth = textWidth + tooltipPadding * 2;
      const tooltipHeight = 25;
      
      // Calculate tooltip position - start near mouse but constrain to canvas
      let tooltipX = mouseX + 15;
      let tooltipY = mouseY - 30;
      
      // Constrain X position
      if (tooltipX + tooltipWidth > w - 10) {
        tooltipX = mouseX - tooltipWidth - 15;
      }
      if (tooltipX < 10) {
        tooltipX = 10;
      }
      
      // Constrain Y position
      if (tooltipY - tooltipHeight < 10) {
        tooltipY = mouseY + 30;
      }
      if (tooltipY > h - 20) {
        tooltipY = h - 30;
      }
      
      // Draw tooltip background with border (ensuring it stays within canvas)
      ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
      ctx.fillRect(tooltipX, tooltipY - tooltipHeight, tooltipWidth, tooltipHeight);
      
      // Draw tooltip border
      ctx.strokeStyle = hoveredType === 'income' ? '#27ae60' : '#e74c3c';
      ctx.lineWidth = 2;
      ctx.strokeRect(tooltipX, tooltipY - tooltipHeight, tooltipWidth, tooltipHeight);
      
      // Tooltip text
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(text, tooltipX + tooltipPadding, tooltipY - 8);
      
      // Highlight the hovered bar
      const x = pad + months.findIndex(m => m.label === hoveredBar.month) * (barW + 15);
      const barHeight = hoveredType === 'income' 
        ? ((hoveredBar.income || 0) / max) * (h - 80)
        : ((hoveredBar.expenses || 0) / max) * (h - 80);
      
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      ctx.strokeRect(
        hoveredType === 'income' ? x : x + barW / 2,
        h - 50 - barHeight,
        barW / 2,
        barHeight
      );
    }
  });
  
  // Clear tooltip when mouse leaves canvas
  canvas.addEventListener('mouseleave', () => {
    ctx.clearRect(0, 0, w, h);
    
    // Redraw chart without tooltip
    months.forEach((m, i) => {
      const x = pad + i * (barW + 15);
      const ih = ((m.income || 0) / max) * (h - 80);
      const eh = ((m.expenses || 0) / max) * (h - 80);
      
      ctx.fillStyle = '#27ae60';
      ctx.fillRect(x, h - 50 - ih, barW / 2, ih);
      
      ctx.fillStyle = '#e74c3c';
      ctx.fillRect(x + barW / 2, h - 50 - eh, barW / 2, eh);
      
      ctx.fillStyle = '#333';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(m.label, x + barW / 2, h - 25);
      
      if (m.income > 0) {
        ctx.fillStyle = '#27ae60';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`₹${m.income.toFixed(0)}`, x + barW / 4, h - 55 - ih);
      }
      if (m.expenses > 0) {
        ctx.fillStyle = '#e74c3c';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`₹${m.expenses.toFixed(0)}`, x + (barW * 3/4), h - 55 - eh);
      }
    });
    
    // Redraw y-axis labels
    ctx.fillStyle = '#666';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
      const value = (max / 4) * i;
      const y = h - 50 - (value / max) * (h - 80);
      if (y > 40 && y < h - 50) {
        ctx.fillText(`₹${value.toFixed(0)}`, pad - 10, y + 3);
      }
    }
  });
}

// Add this helper function for rounded rectangles
CanvasRenderingContext2D.prototype.roundRect = function(x, y, w, h, r) {
  if (w < 2 * r) r = w / 2;
  if (h < 2 * r) r = h / 2;
  this.moveTo(x + r, y);
  this.lineTo(x + w - r, y);
  this.quadraticCurveTo(x + w, y, x + w, y + r);
  this.lineTo(x + w, y + h - r);
  this.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  this.lineTo(x + r, y + h);
  this.quadraticCurveTo(x, y + h, x, y + h - r);
  this.lineTo(x, y + r);
  this.quadraticCurveTo(x, y, x + r, y);
  return this;
};

// Transactions
let incomeSources = [];
let expenseCategories = [];

async function loadOptions() {
  const [sources, cats] = await Promise.all([api('/income-sources'), api('/expense-categories')]);
  incomeSources = sources || [];
  expenseCategories = cats || [];
}

async function loadTransactions() {
  await loadOptions();
  const list = await api('/transactions');
  if (!list) return;
  const tbody = document.getElementById('transactionsList');
  tbody.innerHTML = list.map((t) => {
    const src = t.type === 'income' ? (t.IncomeSource && t.IncomeSource.name) || '-' : (t.ExpenseCategory && t.ExpenseCategory.name) || '-';
    const curr = t.currency || 'INR';
    const receipt = t.receipt_path
      ? `<a href="/uploads/receipts/${t.receipt_path}" target="_blank">View</a> <button class="upload-receipt" data-id="${t.id}">Replace</button>`
      : `<button class="upload-receipt" data-id="${t.id}">Upload</button>`;
    return `<tr>
      <td>${t.transaction_date}</td>
      <td>${t.type}</td>
      <td>${t.type === 'expense' ? '-' : ''}${Number(t.amount).toFixed(2)}</td>
      <td>${curr}</td>
      <td>${t.description || '-'}</td>
      <td>${src}</td>
      <td>${receipt}</td>
      <td><button class="edit" data-id="${t.id}">Edit</button><button data-id="${t.id}">Delete</button></td>
    </tr>`;
  }).join('');
  tbody.querySelectorAll('button.edit').forEach((b) => b.addEventListener('click', () => editTransaction(b.dataset.id)));
  tbody.querySelectorAll('button:not(.edit)').forEach((b) => {
    if (b.classList.contains('upload-receipt')) b.addEventListener('click', () => uploadReceipt(b.dataset.id));
    else b.addEventListener('click', () => deleteTransaction(b.dataset.id));
  });
}

function showTransactionForm(tx = null) {
  const form = document.getElementById('transactionForm');
  const typeSel = document.getElementById('txType');
  form.classList.remove('hidden');
  document.getElementById('txId').value = tx ? tx.id : '';
  document.getElementById('txAmount').value = tx ? tx.amount : '';
  document.getElementById('txDate').value = tx ? tx.transaction_date : new Date().toISOString().slice(0, 10);
  document.getElementById('txDesc').value = tx ? (tx.description || '') : '';
  const currSel = document.getElementById('txCurrency');
  if (currSel) currSel.value = (tx && tx.currency) ? tx.currency : 'INR';
  typeSel.value = tx ? tx.type : 'income';
  toggleTxLabels();
  const srcSel = document.getElementById('txIncomeSource');
  const catSel = document.getElementById('txExpenseCategory');
  srcSel.innerHTML = incomeSources.map((s) => `<option value="${s.id}" ${tx && tx.income_source_id === s.id ? 'selected' : ''}>${s.name}</option>`).join('');
  catSel.innerHTML = expenseCategories.map((c) => `<option value="${c.id}" ${tx && tx.expense_category_id === c.id ? 'selected' : ''}>${c.name}</option>`).join('');
}

function toggleTxLabels() {
  const isIncome = document.getElementById('txType').value === 'income';
  document.getElementById('txSourceLabel').classList.toggle('hidden', !isIncome);
  document.getElementById('txCatLabel').classList.toggle('hidden', isIncome);
}
document.getElementById('txType').addEventListener('change', toggleTxLabels);

document.getElementById('txSuggestCat').addEventListener('click', async () => {
  const desc = document.getElementById('txDesc').value.trim();
  if (!desc) { showMessage('Enter a description first', 'error'); return; }
  try {
    const data = await api('/openai/suggest-category?description=' + encodeURIComponent(desc));
    if (data && data.suggested) {
      const match = expenseCategories.find((c) => c.name.toLowerCase() === data.suggested.toLowerCase());
      if (match) document.getElementById('txExpenseCategory').value = match.id;
      else showMessage('Suggested: ' + data.suggested + ' (add as category if needed)');
    } else showMessage('Suggestion not available', 'error');
  } catch (e) { showMessage(e.message, 'error'); }
});

document.getElementById('addTransactionBtn').addEventListener('click', () => showTransactionForm());
document.getElementById('txCancel').addEventListener('click', () => document.getElementById('transactionForm').classList.add('hidden'));

async function editTransaction(id) {
  const tx = await api('/transactions/' + id);
  if (tx) showTransactionForm(tx);
}

async function deleteTransaction(id) {
  if (!confirm('Delete this transaction?')) return;
  await api('/transactions/' + id, { method: 'DELETE' });
  showMessage('Deleted');
  loadTransactions();
}

function uploadReceipt(id) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*,.pdf';
  input.onchange = async () => {
    if (!input.files || !input.files[0]) return;
    const fd = new FormData();
    fd.append('receipt', input.files[0]);
    try {
      const res = await fetch(API + '/transactions/' + id + '/receipt', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token },
        body: fd,
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Upload failed');
      showMessage('Receipt uploaded');
      loadTransactions();
    } catch (e) { showMessage(e.message, 'error'); }
  };
  input.click();
}

document.getElementById('transactionFormEl').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('txId').value;
  const payload = {
    type: document.getElementById('txType').value,
    amount: parseFloat(document.getElementById('txAmount').value),
    transaction_date: document.getElementById('txDate').value,
    description: document.getElementById('txDesc').value.trim() || null,
    currency: document.getElementById('txCurrency').value || 'INR',
  };
  if (payload.type === 'income') payload.income_source_id = document.getElementById('txIncomeSource').value || null;
  else payload.expense_category_id = document.getElementById('txExpenseCategory').value || null;
  try {
    if (id) await api('/transactions/' + id, { method: 'PUT', body: JSON.stringify(payload) });
    else await api('/transactions', { method: 'POST', body: JSON.stringify(payload) });
    document.getElementById('transactionForm').classList.add('hidden');
    showMessage('Saved');
    loadTransactions();
  } catch (err) { showMessage(err.message, 'error'); }
});

// Categories
async function loadCategories() {
  await loadOptions();
  document.getElementById('incomeSourcesList').innerHTML = incomeSources.map((s) =>
    `<li>${s.name} <button data-id="${s.id}" data-type="income">Delete</button></li>`
  ).join('');
  document.getElementById('expenseCategoriesList').innerHTML = expenseCategories.map((c) =>
    `<li>${c.name} <button data-id="${c.id}" data-type="expense">Delete</button></li>`
  ).join('');
  document.getElementById('incomeSourcesList').querySelectorAll('button').forEach((b) => {
    b.addEventListener('click', () => deleteCategory(b.dataset.id, 'income'));
  });
  document.getElementById('expenseCategoriesList').querySelectorAll('button').forEach((b) => {
    b.addEventListener('click', () => deleteCategory(b.dataset.id, 'expense'));
  });
}

document.getElementById('incomeSourceForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = e.target.querySelector('input').value.trim();
  if (!name) return;
  try {
    await api('/income-sources', { method: 'POST', body: JSON.stringify({ name }) });
    e.target.querySelector('input').value = '';
    showMessage('Added');
    loadCategories();
  } catch (err) { showMessage(err.message, 'error'); }
});

document.getElementById('expenseCategoryForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = e.target.querySelector('input').value.trim();
  if (!name) return;
  try {
    await api('/expense-categories', { method: 'POST', body: JSON.stringify({ name }) });
    e.target.querySelector('input').value = '';
    showMessage('Added');
    loadCategories();
  } catch (err) { showMessage(err.message, 'error'); }
});

async function deleteCategory(id, type) {
  if (!confirm('Delete? Existing transactions will be unlinked.')) return;
  const path = type === 'income' ? '/income-sources/' : '/expense-categories/';
  await api(path + id, { method: 'DELETE' });
  showMessage('Deleted');
  loadCategories();
}

// Reports
document.getElementById('reportLoad').addEventListener('click', async () => {
  const month = document.getElementById('reportMonth').value;
  if (!month) return;
  const [y, m] = month.split('-').map(Number);
  const data = await api('/reports/monthly?year=' + y + '&month=' + m);
  if (!data) return;
  const s = data.summary;
  document.getElementById('reportSummary').innerHTML = `
    <p><strong>Income:</strong> ${s.income.toFixed(2)} | <strong>Expenses:</strong> ${s.expenses.toFixed(2)} | <strong>Net:</strong> ${s.net.toFixed(2)}</p>
    <p>Income by source: ${(data.incomeBySource || []).map((x) => x.name + ': ' + x.total.toFixed(2)).join(', ')}</p>
    <p>Expenses by category: ${(data.expenseByCategory || []).map((x) => x.name + ': ' + x.total.toFixed(2)).join(', ')}</p>
  `;
  document.getElementById('reportDetails').innerHTML = (data.transactions || []).length
    ? '<table class="data-table"><thead><tr><th>Date</th><th>Type</th><th>Amount</th><th>Currency</th><th>Description</th></tr></thead><tbody>' +
      data.transactions.map((t) => `<tr><td>${t.date}</td><td>${t.type}</td><td>${t.type === 'expense' ? '-' : ''}${t.amount.toFixed(2)}</td><td>${t.currency || 'INR'}</td><td>${t.description || '-'}</td></tr>`).join('') +
      '</tbody></table>'
    : '<p>No transactions in this period.</p>';
});

// Budgets
async function loadBudgets() {
  const month = document.getElementById('budgetMonth').value;
  if (!month) return;
  const [y, m] = month.split('-').map(Number);
  const data = await api('/budgets?year=' + y + '&month=' + m);
  if (!data) return;
  const list = data.budgets || [];
  document.getElementById('budgetsList').innerHTML = list.length
    ? list.map((b) => `
        <div class="budget-item ${b.overBudget > 0 ? 'over' : ''}">
          <strong>${b.category}</strong>: ${b.spent.toFixed(2)} / ${b.budgetAmount.toFixed(2)}
          ${b.overBudget > 0 ? ` (Over by ${b.overBudget.toFixed(2)})` : ''}
          <div class="progress-bar"><span class="${b.overBudget > 0 ? 'over' : ''}" style="width:${Math.min(b.percentUsed, 100)}%"></span></div>
          <button data-id="${b.id}">Remove</button>
        </div>`).join('')
    : '<p>No budgets set. Add one below.</p>';
  document.getElementById('budgetsList').querySelectorAll('button').forEach((b) => {
    b.addEventListener('click', () => removeBudget(b.dataset.id));
  });
  await loadOptions();
  const catSel = document.getElementById('budgetCategory');
  catSel.innerHTML = expenseCategories.map((c) => `<option value="${c.id}">${c.name}</option>`).join('');
}

document.getElementById('budgetLoad').addEventListener('click', loadBudgets);

document.getElementById('budgetFormEl').addEventListener('submit', async (e) => {
  e.preventDefault();
  const month = document.getElementById('budgetMonth').value;
  if (!month) return;
  const [y, m] = month.split('-').map(Number);
  try {
    await api('/budgets', {
      method: 'POST',
      body: JSON.stringify({
        expense_category_id: parseInt(document.getElementById('budgetCategory').value, 10),
        amount: parseFloat(document.getElementById('budgetAmount').value),
        month: m,
        year: y,
      }),
    });
    showMessage('Budget set');
    loadBudgets();
  } catch (err) { showMessage(err.message, 'error'); }
});

async function removeBudget(id) {
  await api('/budgets/' + id, { method: 'DELETE' });
  showMessage('Budget removed');
  loadBudgets();
}

// Import
document.getElementById('importForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const fileInput = document.getElementById('importFile');
  if (!fileInput.files || !fileInput.files[0]) return;
  const fd = new FormData();
  fd.append('file', fileInput.files[0]);
  const resultEl = document.getElementById('importResult');
  resultEl.classList.remove('hidden');
  resultEl.textContent = 'Importing...';
  try {
    const res = await fetch(API + '/import/statement', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token },
      body: fd,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Import failed');
    resultEl.innerHTML = `Imported <strong>${data.imported}</strong> transactions. Skipped <strong>${data.duplicates}</strong> duplicates. Total rows: ${data.totalRows}.`;
    fileInput.value = '';
  } catch (err) {
    resultEl.textContent = err.message || 'Import failed';
  }
});

// Anomalies
document.getElementById('anomaliesLoad').addEventListener('click', async () => {
  const resultEl = document.getElementById('anomaliesResult');
  resultEl.innerHTML = 'Loading...';
  try {
    const data = await api('/anomalies');
    let html = '';
    if ((data.spendingAnomalies || []).length) {
      html += '<h3>Spending anomalies</h3><ul>';
      data.spendingAnomalies.forEach((a) => {
        html += `<li class="budget-item over">${a.message}</li>`;
      });
      html += '</ul>';
    } else html += '<p>No spending anomalies detected.</p>';
    if ((data.largeTransactions || []).length) {
      html += '<h3>Unusually large transactions</h3><ul>';
      data.largeTransactions.forEach((t) => {
        html += `<li>${t.date}: ${t.amount.toFixed(2)} - ${t.description || t.category || 'N/A'}</li>`;
      });
      html += '</ul>';
    }
    resultEl.innerHTML = html || '<p>No anomalies.</p>';
  } catch (err) {
    resultEl.textContent = err.message || 'Failed to load';
  }
});

// Init: check for token in URL (Google OAuth callback)
const urlParams = new URLSearchParams(window.location.search);
const urlToken = urlParams.get('token');
if (urlToken) {
  token = urlToken;
  localStorage.setItem('token', token);
  window.history.replaceState({}, document.title, window.location.pathname);
}

if (token) {
  api('/auth/profile').then((user) => {
    if (user) showAuth(false);
    else showAuth(true);
  }).catch(() => showAuth(true));
} else {
  showAuth(true);
}
