/* ═══════════════════════════════════════════════════════════
   LibraX — app.js
   Full in-memory data store + all page logic
   ═══════════════════════════════════════════════════════════ */
// ── DATA STORE ──────────────────────────────────────────────
// ── UTILS ───────────────────────────────────────────────────
function today() {
  return new Date().toISOString().split('T')[0];
}

function addDays(dateStr, n) {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + n);
  return d.toISOString().split('T')[0];
}

function daysBetween(a, b) {
  return Math.floor((new Date(b) - new Date(a)) / 86400000);
}

function fmtDate(d) {
  if (!d) return '—';
  const dt = new Date(d + 'T00:00:00');
  return dt.toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' });
}

function calcFineAmount(issue) {
  if (issue.status === 'returned') return issue.fine;
  const overdue = daysBetween(issue.dueDate, today());
  return overdue > 0 ? overdue * 2 : 0;
}

function getBook(id)   { return books.find(b => b.id === id); }
function getMember(id) { return members.find(m => m.id === id); }

function showToast(msg, type = 'success') {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.className = `toast ${type} show`;
  setTimeout(() => t.classList.remove('show'), 3200);
}

function openModal(id)  { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

// Close modal on overlay click
document.addEventListener('click', e => {
  if (e.target.classList.contains('modal-overlay')) {
    e.target.classList.remove('open');
  }
});

let books = [];
let members = [];
let issues = [];

async function loadData() {
  const b = await fetch('/api/books').then(r => r.json());
  const m = await fetch('/api/members').then(r => r.json());
  const i = await fetch('/api/issues').then(r => r.json());

  books = b;
  members = m;
  issues = i;
}

// ══════════════════════════════════════════════════════════
//  DASHBOARD (index.html)
// ══════════════════════════════════════════════════════════
function initDashboard() {
  const el = document.getElementById('currentDate');
  if (el) {
    el.textContent = new Date().toLocaleDateString('en-IN', {
      weekday:'short', day:'numeric', month:'long', year:'numeric'
    });
  }
  let updated = false;

  issues.forEach(i => {
    if (i.status !== 'returned' && i.dueDate < today()) {
      if (i.status !== 'overdue') {
        i.status = 'overdue';
        updated = true;
      }
    }
  });

  const totalBooks = books.reduce((s,b)=>s+b.total,0);
  const totalMembers = members.length;
  const issued = issues.filter(i=>i.status==='issued').length;
  const overdue = issues.filter(i=>i.status==='overdue').length;

  const vals = document.querySelectorAll('.stat-value');
  if (vals.length>=4) {
    vals[0].textContent = totalBooks;
    vals[1].textContent = totalMembers;
    vals[2].textContent = issued;
    vals[3].textContent = overdue;
    updateFineSummary();
  }
}
function updateFineSummary() {
  const overdue = issues.filter(i => i.status !== 'returned' && i.dueDate < today());
  const totalFine = overdue.reduce((sum, i) => sum + calcFineAmount(i), 0);

  const amt = document.getElementById('fineAmount');
  const sub = document.getElementById('fineSub');

  if (amt) amt.textContent = `₹ ${totalFine.toFixed(2)}`;
  if (sub) sub.textContent = `Across ${overdue.length} overdue members`;
}

// ══════════════════════════════════════════════════════════
//  BOOKS PAGE
// ══════════════════════════════════════════════════════════
let currentCategory = 'all';

function renderBooks(list) {
  const tbody = document.getElementById('booksBody');
  if (!tbody) return;

  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="9"><div class="empty-state"><div class="empty-icon"></div><p>No books found.</p></div></td></tr>`;
    return;
  }

  tbody.innerHTML = list.map((b, i) => {
    const statusClass = b.available === 0 ? 'status-out' : b.available <= 1 ? 'status-low' : 'status-available';
    const statusText  = b.available === 0 ? 'Out of Stock' : b.available <= 1 ? 'Low Stock' : 'Available';
    return `<tr>
      <td style="color:var(--text-light);font-family:'DM Mono',monospace;font-size:0.78rem">${String(i+1).padStart(2,'0')}</td>
      <td><span class="isbn-code">${b.isbn}</span></td>
      <td><strong style="color:var(--navy)">${b.title}</strong></td>
      <td style="color:var(--text-muted)">${b.author}</td>
      <td><span class="status-pill" style="background:#f0f4ff;color:var(--navy-mid)">${b.category}</span></td>
      <td style="text-align:center;font-weight:600">${b.total}</td>
      <td style="text-align:center;font-weight:700;color:${b.available===0?'var(--danger)':b.available<=1?'var(--gold)':'var(--green)'}">${b.available}</td>
      <td><span class="status-pill ${statusClass}">${statusText}</span></td>
      <td><div class="action-cell">
        <button class="btn-edit" onclick="editBook(${b.id})">Edit</button>
        <button class="btn-danger" onclick="deleteBook(${b.id})">Delete</button>
      </div></td>
    </tr>`;
  }).join('');
}

function filterBooks(cat, btn) {
  currentCategory = cat;
  document.querySelectorAll('.filter-tab').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  liveSearch();
}

function liveSearch() {
  const q = (document.getElementById('bookSearch')?.value || '').toLowerCase();
  let list = books;
  if (currentCategory !== 'all') list = list.filter(b => b.category === currentCategory);
  if (q) list = list.filter(b => b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q));
  renderBooks(list);
}

async function addBook(e) {
  e.preventDefault();
  const isbnRegex = /^(97(8|9))?\d{9}(\d|X)$/;
  const isbn    = document.getElementById('b_isbn').value.trim();
  const title   = document.getElementById('b_title').value.trim();
  const author  = document.getElementById('b_author').value.trim();
  const cat     = document.getElementById('b_category').value;
  const pub     = document.getElementById('b_publisher').value.trim();
  const year    = parseInt(document.getElementById('b_year').value);
  const copies  = parseInt(document.getElementById('b_copies').value);
  if (!isbnRegex.test(isbn)) {
    showToast('Invalid ISBN', 'error');
    return;
  }
  if (books.find(b => b.isbn === isbn)) {
    showToast('A book with this ISBN already exists.', 'error'); return;
  }

  await fetch('/api/books', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ 
      isbn, 
      title, 
      author, 
      category: cat, 
      publisher: pub, 
      year, 
      total: copies 
    })
  });

  await loadData();
  initDashboard();

  closeModal('addBookModal');
  e.target.reset();

  liveSearch();
  showToast(`"${title}" added successfully!`, 'success');
}

function editBook(id) {
  const b = getBook(id);
  if (!b) return;
  document.getElementById('edit_id').value     = b.id;
  document.getElementById('edit_title').value  = b.title;
  document.getElementById('edit_author').value = b.author;
  document.getElementById('edit_category').value = b.category;
  document.getElementById('edit_copies').value = b.total;
  openModal('editBookModal');
}

async function saveBook(e) {
  e.preventDefault();

  const id  = parseInt(document.getElementById('edit_id').value);

  const updatedBook = {
    title: document.getElementById('edit_title').value.trim(),
    author: document.getElementById('edit_author').value.trim(),
    category: document.getElementById('edit_category').value,
    total: parseInt(document.getElementById('edit_copies').value)
  };

  await fetch(`/api/books/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updatedBook)
  });

  await loadData();
  initDashboard();

  closeModal('editBookModal');
  liveSearch();

  showToast('Book updated successfully!', 'success');
}

async function deleteBook(id) {
  if (!confirm('Are you sure you want to delete this book?')) return;

  await fetch(`/api/books/${id}`, { method: 'DELETE' });

  await loadData();
  initDashboard();
  liveSearch();

  showToast('Book deleted.', 'info');
}

// ══════════════════════════════════════════════════════════
//  MEMBERS PAGE
// ══════════════════════════════════════════════════════════
function updateMemberStats() {
  const total = members.length;
  const active = members.filter(m => m.status === 'active').length;
  const suspended = members.filter(m => m.status === 'suspended').length;
  const expired = members.filter(m => m.status === 'expired').length;

  const vals = document.querySelectorAll('.ms-val');

  if (vals.length >= 4) {
    vals[0].textContent = total;
    vals[1].textContent = active;
    vals[2].textContent = suspended;
    vals[3].textContent = expired;
  }
}
let currentMemberFilter = 'all';

function renderMembers(list) {
  const tbody = document.getElementById('membersBody');
  if (!tbody) return;

  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><div class="empty-icon"></div><p>No members found.</p></div></td></tr>`;
    return;
  }

  tbody.innerHTML = list.map((m, i) => `<tr>
    <td style="color:var(--text-light);font-family:'DM Mono',monospace;font-size:0.78rem">${String(i+1).padStart(2,'0')}</td>
    <td><strong style="color:var(--navy)">${m.name}</strong></td>
    <td style="color:var(--text-muted);font-size:0.83rem">${m.email}</td>
    <td style="font-family:'DM Mono',monospace;font-size:0.82rem">${m.phone}</td>
    <td style="color:var(--text-muted);font-size:0.82rem">${m.address}</td>
    <td style="font-family:'DM Mono',monospace;font-size:0.78rem;color:var(--text-light)">${fmtDate(m.joined)}</td>
    <td><span class="status-pill status-${m.status}">${m.status.charAt(0).toUpperCase()+m.status.slice(1)}</span></td>
    <td><div class="action-cell">
      <button class="btn-edit" onclick="editMember(${m.id})">Edit</button>
      <button class="btn-danger" onclick="deleteMember(${m.id})">Remove</button>
    </div></td>
  </tr>`).join('');
}

function filterMembers(status, btn) {
  currentMemberFilter = status;
  document.querySelectorAll('.filter-tabs .filter-tab').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  searchMembers();
}

function searchMembers() {
  const q = (document.getElementById('memberSearch')?.value || '').toLowerCase();
  let list = members;
  if (currentMemberFilter !== 'all') list = list.filter(m => m.status === currentMemberFilter);
  if (q) list = list.filter(m => m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q));
  renderMembers(list);
}

async function addMember(e) {
  e.preventDefault();
  const name    = document.getElementById('m_name').value.trim();
  const email   = document.getElementById('m_email').value.trim();
  const phone   = document.getElementById('m_phone').value.trim();
  const address = document.getElementById('m_address').value.trim();
  const phoneRegex = /^[6-9]\d{9}$/;
  if (!phoneRegex.test(phone)) {
    showToast('Invalid phone number', 'error');
    return;
  }
  if (members.find(m => m.email === email)) {
    showToast('A member with this email already exists.', 'error'); return;
  }

  await fetch('/api/members', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, phone, address })
  });

  await loadData();
  initDashboard();

  closeModal('addMemberModal');
  e.target.reset();

  searchMembers();
  updateMemberStats();

  showToast(`${name} registered successfully!`, 'success');
}

function editMember(id) {
  const m = getMember(id);
  if (!m) return;
  document.getElementById('edit_m_id').value     = m.id;
  document.getElementById('edit_m_name').value   = m.name;
  document.getElementById('edit_m_phone').value  = m.phone;
  document.getElementById('edit_m_address').value= m.address;
  document.getElementById('edit_m_status').value = m.status;
  openModal('editMemberModal');
}

async function saveMember(e) {
  e.preventDefault();

  const id = parseInt(document.getElementById('edit_m_id').value);

  const updatedMember = {
    name: document.getElementById('edit_m_name').value.trim(),
    phone: document.getElementById('edit_m_phone').value.trim(),
    address: document.getElementById('edit_m_address').value.trim(),
    status: document.getElementById('edit_m_status').value
  };

  await fetch(`/api/members/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updatedMember)
  });

  await loadData();
  initDashboard();

  closeModal('editMemberModal');
  searchMembers();
  updateMemberStats();

  showToast('Member updated!', 'success');
}

async function deleteMember(id) {
  const hasActive = issues.find(i => i.memberId === id && i.status !== 'returned');
  if (hasActive) {
    showToast('Cannot remove — member has active issues.', 'error');
    return;
  }

  if (!confirm('Remove this member?')) return;

  await fetch(`/api/members/${id}`, { method: 'DELETE' });

  await loadData();
  initDashboard();
  searchMembers();
  updateMemberStats();

  showToast('Member removed.', 'info');
}

// ══════════════════════════════════════════════════════════
//  ISSUE / RETURN PAGE
// ══════════════════════════════════════════════════════════
function populateIssueDropdowns() {
  const bSel = document.getElementById('issue_book');
  const mSel = document.getElementById('issue_member');
  if (!bSel || !mSel) return;

  bSel.innerHTML = '<option value="">— Choose a book —</option>' +
    books.filter(b => b.available > 0).map(b =>
      `<option value="${b.id}">${b.title} (${b.available} available)</option>`).join('');

  mSel.innerHTML = '<option value="">— Choose a member —</option>' +
    members.filter(m => m.status === 'active').map(m =>
      `<option value="${m.id}">${m.name}</option>`).join('');
}

function showIssuePreview() {
  const preview = document.getElementById('issuePreview');
  if (!preview) return;
  const issDate = today();
  const dueDate = addDays(issDate, 14);
  document.getElementById('prev_issue_date').textContent = fmtDate(issDate);
  document.getElementById('prev_due_date').textContent = fmtDate(dueDate);
  preview.style.display = 'block';
}

async function issueBook(e) {
  e.preventDefault();
  const bookId   = parseInt(document.getElementById('issue_book').value);
  const memberId = parseInt(document.getElementById('issue_member').value);

  if (!bookId || !memberId) { showToast('Please select a book and a member.', 'error'); return; }

  const book   = getBook(bookId);
  const member = getMember(memberId);

  if (!book)   { showToast('Book not found.', 'error'); return; }
  if (!member) { showToast('Member not found.', 'error'); return; }
  if (book.available < 1) { showToast('No copies available!', 'error'); return; }
  if (member.status !== 'active') { showToast(`Member is ${member.status}. Cannot issue.`, 'error'); return; }

  const issDate = today();
  const dueDate = addDays(issDate, 14);

  await fetch('/api/issues/issue', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bookId, memberId, issueDate: issDate, dueDate })
  });

  await loadData();
  initDashboard();

  document.getElementById('issuePreview').style.display = 'none';
  populateIssueDropdowns();
  renderIssues('all');
  showToast(`"${book.title}" issued to ${member.name}. Due: ${fmtDate(dueDate)}`, 'success');
}

function previewReturn() {
  const issId = parseInt(document.getElementById('return_issue_id').value);
  const issue = issues.find(i => i.id === issId);
  if (!issue) { showToast('Issue ID not found.', 'error'); return; }
  if (issue.status === 'returned') { showToast('This book has already been returned.', 'info'); return; }

  const book   = getBook(issue.bookId);
  const member = getMember(issue.memberId);
  const fine   = calcFineAmount(issue);

  document.getElementById('ret_book').textContent   = book?.title || '—';
  document.getElementById('ret_member').textContent = member?.name || '—';
  document.getElementById('ret_due').textContent    = fmtDate(issue.dueDate);
  document.getElementById('ret_fine').textContent   = fine > 0 ? `₹${fine.toFixed(2)} (${daysBetween(issue.dueDate, today())} days late)` : '₹0.00 (On time)';
  document.getElementById('ret_fine').style.color   = fine > 0 ? 'var(--danger)' : 'var(--green)';
  document.getElementById('returnPreview').style.display = 'block';
}

async function returnBook(e) {
  e.preventDefault();
  const issId = parseInt(document.getElementById('return_issue_id').value);
  const issue = issues.find(i => i.id === issId);
  if (!issue) { showToast('Issue ID not found.', 'error'); return; }
  if (issue.status === 'returned') { showToast('Already returned.', 'info'); return; }

  const fine = calcFineAmount(issue);

  document.getElementById('returnPreview').style.display = 'none';
  document.getElementById('return_issue_id').value = '';
  await fetch(`/api/issues/return/${issId}`, {
    method: 'PUT'
  });

  await loadData();
  renderIssues('all');
  initDashboard();

  const msg = fine > 0
    ? `Book returned. Fine collected: ₹${fine.toFixed(2)}`
    : `Book returned on time. No fine.`;
  showToast(msg, fine > 0 ? 'info' : 'success');
}

let currentIssueFilter = 'all';

function filterIssues(status, btn) {
  currentIssueFilter = status;
  document.querySelectorAll('.filter-tabs .filter-tab').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  renderIssues(status);
}

function renderIssues(filter) {
  const tbody = document.getElementById('issuesBody');
  if (!tbody) return;

  let list = issues;
  // Refresh overdue status
  list.forEach(i => {
    if (i.status !== 'returned' && i.dueDate < today()) i.status = 'overdue';
  });

  if (filter !== 'all') list = list.filter(i => i.status === filter);

  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><div class="empty-icon"></div><p>No records found.</p></div></td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(i => {
    const book   = getBook(i.bookId);
    const member = getMember(i.memberId);
    const fine   = calcFineAmount(i);
    return `<tr>
      <td style="font-family:'DM Mono',monospace;font-size:0.82rem;color:var(--text-light)">#${i.id}</td>
      <td><strong style="color:var(--navy);font-size:0.86rem">${book?.title || '—'}</strong></td>
      <td style="color:var(--text-muted)">${member?.name || '—'}</td>
      <td style="font-size:0.8rem;color:var(--text-muted)">${fmtDate(i.issueDate)}</td>
      <td style="font-size:0.8rem;color:${i.dueDate < today() && i.status!=='returned'?'var(--danger)':'var(--text-muted)'};font-weight:${i.dueDate < today() && i.status!=='returned'?700:400}">${fmtDate(i.dueDate)}</td>
      <td><span class="status-pill status-${i.status}">${i.status.charAt(0).toUpperCase()+i.status.slice(1)}</span></td>
      <td style="font-weight:700;color:${fine>0?'var(--danger)':'var(--green)'}">${fine > 0 ? '₹'+fine.toFixed(2) : '—'}</td>
      <td>${i.status !== 'returned'
        ? `<button class="btn-secondary" style="font-size:0.78rem;padding:5px 12px" onclick="quickReturn(${i.id})">Return</button>`
        : `<span style="color:var(--text-light);font-size:0.78rem">Returned ${fmtDate(i.returnDate)}</span>`
      }</td>
    </tr>`;
  }).join('');
}

async function quickReturn(id) {
  await fetch(`/api/issues/return/${id}`, {
    method: 'PUT'
  });

  await loadData();
  renderIssues(currentIssueFilter);
  initDashboard();

  showToast('Book returned successfully', 'success');
}

// ══════════════════════════════════════════════════════════
//  FINES PAGE
// ══════════════════════════════════════════════════════════
function renderFines() {
  const tbody = document.getElementById('finesBody');
  if (!tbody) return;

  const overdue = issues.filter(i => i.status !== 'returned' && i.dueDate < today());

  if (!overdue.length) {
    tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><div class="empty-icon"></div><p>No overdue books!</p></div></td></tr>`;
    return;
  }

  tbody.innerHTML = overdue.map(i => {
    const book   = getBook(i.bookId);
    const member = getMember(i.memberId);
    const days   = daysBetween(i.dueDate, today());
    const fine = days * 2;
    return `<tr>
      <td style="font-family:'DM Mono',monospace;font-size:0.82rem">#${i.id}</td>
      <td><strong style="color:var(--navy)">${book?.title || '—'}</strong></td>
      <td style="color:var(--text-muted)">${member?.name || '—'}</td>
      <td style="color:var(--danger);font-weight:600">${fmtDate(i.dueDate)}</td>
      <td style="text-align:center"><span class="status-pill status-overdue">${days} day${days!==1?'s':''}</span></td>
      <td style="font-weight:700;color:var(--danger);font-size:1rem">₹${fine.toFixed(2)}</td>
      <td><button class="btn-primary" style="font-size:0.78rem;padding:6px 14px" onclick="quickReturn(${i.id})">Return & Collect</button></td>
    </tr>`;
  }).join('');
  updateFinesStats();
}

function updateFinesStats() {
  const overdue = issues.filter(i => i.status !== 'returned' && i.dueDate < today());
  const total = overdue.reduce((s,i)=>s+calcFineAmount(i),0);
  const collected = issues
    .filter(i => i.status === 'returned')
    .reduce((s,i)=>s+i.fine,0);

  document.getElementById('fineOverdue').textContent = overdue.length;
  document.getElementById('fineTotal').textContent = `₹${total}`;
  document.getElementById('fineCollected').textContent = `₹${collected}`;
}

function calcFine() {
  const issId = parseInt(document.getElementById('calc_issue_id').value);
  const issue = issues.find(i => i.id === issId);

  if (!issue) { showToast('Issue ID not found.', 'error'); return; }

  const book   = getBook(issue.bookId);
  const member = getMember(issue.memberId);
  const days   = issue.status === 'returned' ? daysBetween(issue.dueDate, issue.returnDate) : daysBetween(issue.dueDate, today());
  const overdue = Math.max(0, days);
  const fine   = calcFineAmount(issue);

  document.getElementById('cr_id').textContent     = `#${issue.id}`;
  document.getElementById('cr_book').textContent   = book?.title || '—';
  document.getElementById('cr_member').textContent = member?.name || '—';
  document.getElementById('cr_due').textContent    = fmtDate(issue.dueDate);
  document.getElementById('cr_days').textContent   = overdue > 0 ? `${overdue} day${overdue!==1?'s':''} overdue` : 'Not overdue';
  document.getElementById('cr_fine').textContent   = `₹${fine.toFixed(2)}`;
  document.getElementById('cr_fine').style.color   = fine > 0 ? 'var(--danger)' : 'var(--green)';
  document.getElementById('calcResult').style.display = 'block';
}

// ══════════════════════════════════════════════════════════
//  SEARCH & REPORTS PAGE
// ══════════════════════════════════════════════════════════
function globalSearchBooks() {
  const q   = (document.getElementById('globalSearch')?.value || '').toLowerCase().trim();
  const box = document.getElementById('searchResults');
  if (!box) return;

  if (!q) { box.style.display = 'none'; return; }

  const results = books.filter(b =>
    b.title.toLowerCase().includes(q) ||
    b.author.toLowerCase().includes(q) ||
    b.category.toLowerCase().includes(q)
  );

  box.style.display = 'block';

  if (!results.length) {
    box.innerHTML = `<div style="text-align:center;padding:24px;color:var(--text-muted)">No books found for "<strong>${q}</strong>"</div>`;
    return;
  }

  box.innerHTML = `<div style="margin-bottom:10px;font-size:0.8rem;color:var(--text-muted)">${results.length} result${results.length!==1?'s':''} for "<strong>${q}</strong>"</div>` +
    results.map(b => {
      const avColor = b.available === 0 ? 'var(--danger)' : b.available <= 1 ? 'var(--gold)' : 'var(--green)';
      return `<div class="search-result-item">
        <div class="sr-icon"></div>
        <div style="flex:1">
          <div class="sr-title">${b.title}</div>
          <div class="sr-meta">${b.author} · ${b.category} · ${b.year} · ${b.publisher}</div>
        </div>
        <div class="sr-avail" style="color:${avColor}">${b.available}/${b.total} available</div>
      </div>`;
    }).join('');
}

function populateHistoryDropdown() {
  const sel = document.getElementById('hist_member');
  if (!sel) return;
  sel.innerHTML = '<option value="">— Select a member —</option>' +
    members.map(m => `<option value="${m.id}">${m.name}</option>`).join('');
}

function loadHistory() {
  const id = parseInt(document.getElementById('hist_member')?.value);
  const tbody = document.getElementById('historyBody');
  const results = document.getElementById('historyResults');
  const empty   = document.getElementById('historyEmpty');
  if (!tbody || !id) return;

  const history = issues.filter(i => i.memberId === id);

  if (!history.length) {
    results.style.display = 'none';
    empty.style.display = 'block';
    return;
  }

  empty.style.display = 'none';
  results.style.display = 'block';

  tbody.innerHTML = history.map(i => {
    const book = getBook(i.bookId);
    const fine = calcFineAmount(i);
    return `<tr>
      <td style="font-family:'DM Mono',monospace;font-size:0.82rem">#${i.id}</td>
      <td><strong style="font-size:0.86rem">${book?.title || '—'}</strong></td>
      <td style="font-size:0.8rem;color:var(--text-muted)">${fmtDate(i.issueDate)}</td>
      <td style="font-size:0.8rem">${fmtDate(i.dueDate)}</td>
      <td style="font-size:0.8rem;color:var(--text-muted)">${fmtDate(i.returnDate)}</td>
      <td style="font-weight:600;color:${fine>0?'var(--danger)':'var(--text-light)'}">${fine > 0 ? '₹'+fine.toFixed(2) : '—'}</td>
      <td><span class="status-pill status-${i.status}">${i.status.charAt(0).toUpperCase()+i.status.slice(1)}</span></td>
    </tr>`;
  }).join('');
}

function generateReport() {
  const totalBooks  = books.length;
  const totalAvail  = books.reduce((s, b) => s + b.available, 0);
  const totalMem    = members.length;
  const activeIssues= issues.filter(i => i.status !== 'returned').length;
  const overdue     = issues.filter(i => i.status !== 'returned' && i.dueDate < today()).length;
  const totalFines  = issues.reduce((s, i) => s + calcFineAmount(i), 0);

  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  set('rep_books',   totalBooks);
  set('rep_members', totalMem);
  set('rep_active',  activeIssues);
  set('rep_overdue', overdue);
  set('rep_fines',   `₹${totalFines.toFixed(2)}`);
  set('rep_avail',   totalAvail);

  showToast('Report refreshed!', 'info');
}

// ══════════════════════════════════════════════════════════
//  PAGE INIT ROUTER
// ══════════════════════════════════════════════════════════
document.addEventListener('DOMContentLoaded', async () => {
  await loadData();
  initDashboard();

  const page = window.location.pathname.split('/').pop();

  if (page === '' || page === 'index.html') {
    initDashboard();
  }

  if (page === 'books.html') {
    liveSearch();
  }

  if (page === 'members.html') {
    searchMembers();
    updateMemberStats();
  }

  if (page === 'issue-return.html') {
    populateIssueDropdowns();
    renderIssues('all');
  }

  if (page === 'fines.html') {
    renderFines();
  }

  if (page === 'search.html') {
    populateHistoryDropdown();
    generateReport();
  }
});