// ═══════════════════════════════════════════════
// 1. CONSTANTS & CONFIG
// ═══════════════════════════════════════════════
const STORAGE_KEY_USERS   = 'atm_users';
const STORAGE_KEY_HISTORY = 'atm_history_';
const SESSION_KEY         = 'atm_session';

const DEMO_USERS = {
  "admin": {
    fullName:      "Admin User",
    username:      "admin",
    password:      "admin123",
    accountNumber: "NB00000001",
    balance:       10000.00,
    createdAt:     new Date().toISOString()
  },
  "alice": {
    fullName:      "Alice Johnson",
    username:      "alice",
    password:      "alice123",
    accountNumber: "NB00000002",
    balance:       2500.00,
    createdAt:     new Date().toISOString()
  },
  "bob": {
    fullName:      "Bob Smith",
    username:      "bob",
    password:      "bob123",
    accountNumber: "NB00000003",
    balance:       750.00,
    createdAt:     new Date().toISOString()
  }
};

let pendingTransaction = null;
let currentHistoryFilter = 'ALL';
let isBalanceVisible = true;

// ═══════════════════════════════════════════════
// 2. UTILITY FUNCTIONS
// ═══════════════════════════════════════════════
function getAllUsers() {
  const users = localStorage.getItem(STORAGE_KEY_USERS);
  return users ? JSON.parse(users) : {};
}

function saveAllUsers(users) {
  localStorage.setItem(STORAGE_KEY_USERS, JSON.stringify(users));
}

function getUserHistory(username) {
  const h = localStorage.getItem(STORAGE_KEY_HISTORY + username);
  return h ? JSON.parse(h) : { [STORAGE_KEY_HISTORY + username]: [] };
}

function saveHistory(username, historyObj) {
  localStorage.setItem(STORAGE_KEY_HISTORY + username, JSON.stringify(historyObj));
}

function formatCurrency(n) {
  return "$" + parseFloat(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function generateAccountNum() {
  return "NB" + Math.floor(10000000 + Math.random() * 90000000);
}

function generateTxnId() {
  return "txn_" + Date.now();
}

function getCurrentSession() {
  const s = sessionStorage.getItem(SESSION_KEY);
  return s ? JSON.parse(s) : null;
}

function getCurrentUser() {
  const session = getCurrentSession();
  if (!session) return null;
  const users = getAllUsers();
  return users[session.username];
}

function refreshCurrentUser() {
  const session = getCurrentSession();
  if (!session) return null;
  const users = getAllUsers();
  return users[session.username];
}

function updateUserBalance(username, newBalance) {
  const users = getAllUsers();
  if (users[username]) {
    users[username].balance = parseFloat(newBalance);
    saveAllUsers(users);
  }
}

function addTransaction(username, type, amount, description, details = {}) {
  const user = getAllUsers()[username];
  if (!user) return;
  const hObj = getUserHistory(username);
  const key = STORAGE_KEY_HISTORY + username;
  
  const txn = {
    id: generateTxnId(),
    type: type,
    amount: parseFloat(amount),
    balanceAfter: parseFloat(user.balance),
    description: description,
    recipient: details.recipient || null,
    billType: details.billType || null,
    billRef: details.billRef || null,
    timestamp: new Date().toISOString()
  };
  
  hObj[key].unshift(txn);
  saveHistory(username, hObj);
}

function showToast(msg, type) {
  const t = document.getElementById('toast');
  const tIcon = document.getElementById('toast-icon');
  const tMsg = document.getElementById('toast-msg');
  
  t.className = 'toast ' + type;
  tIcon.textContent = type === 'success' ? '✅' : '❌';
  tMsg.textContent = msg;
  
  t.classList.add('show');
  setTimeout(() => {
    t.classList.remove('show');
  }, 3000);
}

function clearInputs() {
  document.querySelectorAll('input:not([readonly])').forEach(i => i.value = '');
  document.querySelectorAll('.error-msg').forEach(e => e.textContent = '');
  if(document.getElementById('reg-balance')) document.getElementById('reg-balance').value = '1000';
  if(document.getElementById('reg-accnum')) document.getElementById('reg-accnum').value = generateAccountNum();
}

// ═══════════════════════════════════════════════
// 3. SCREEN ROUTER
// ═══════════════════════════════════════════════
function showScreen(screenId) {
  // Access control
  const session = getCurrentSession();
  const publicScreens = ['welcome', 'register', 'login'];
  
  if (!session && !publicScreens.includes(screenId)) {
    screenId = 'login';
  } else if (session && publicScreens.includes(screenId)) {
    screenId = 'dashboard';
  }

  document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
  const el = document.getElementById('screen-' + screenId);
  if(el) el.classList.remove('hidden');

  clearInputs();

  // Screen specific hooks
  if (screenId === 'register') {
    document.getElementById('reg-accnum').value = generateAccountNum();
  }
  else if (screenId === 'dashboard') {
    loadDashboard();
  }
  else if (screenId === 'balance') {
    loadBalanceScreen();
  }
  else if (screenId === 'receive') {
    loadReceiveScreen();
  }
  else if (screenId === 'history') {
    loadHistoryScreen();
  }
  else if (screenId === 'withdraw' || screenId === 'send' || screenId === 'bill') {
    const user = refreshCurrentUser();
    if(document.getElementById(`${screenId}-avail`)) {
      document.getElementById(`${screenId}-avail`).textContent = formatCurrency(user.balance);
    }
  }
}

// ═══════════════════════════════════════════════
// 4. AUTH FUNCTIONS
// ═══════════════════════════════════════════════
function handleRegister() {
  const name = document.getElementById('reg-name').value.trim();
  const uname = document.getElementById('reg-username').value.trim();
  const pass = document.getElementById('reg-password').value;
  const conf = document.getElementById('reg-confirm').value;
  const accNum = document.getElementById('reg-accnum').value;
  const startBal = parseFloat(document.getElementById('reg-balance').value);
  
  let valid = true;
  document.querySelectorAll('.error-msg').forEach(e => e.textContent = '');

  if (name.length < 2 || !/^[a-zA-Z\s]+$/.test(name)) {
    document.getElementById('err-reg-name').textContent = "Please enter a valid full name";
    valid = false;
  }
  if (uname.length < 4 || uname.length > 20 || !/^[a-zA-Z0-9_]+$/.test(uname)) {
    document.getElementById('err-reg-username').textContent = "4-20 chars, alphanumeric or underscore";
    valid = false;
  }
  const users = getAllUsers();
  if (users[uname]) {
    document.getElementById('err-reg-username').textContent = "Username already taken";
    valid = false;
  }
  if (pass.length < 6) {
    document.getElementById('err-reg-password').textContent = "Password must be at least 6 characters";
    valid = false;
  }
  if (pass !== conf) {
    document.getElementById('err-reg-confirm').textContent = "Passwords do not match";
    valid = false;
  }
  if (isNaN(startBal) || startBal < 100 || startBal > 1000000) {
    document.getElementById('err-reg-balance').textContent = "Minimum starting balance is $100";
    valid = false;
  }

  if (!valid) return;

  users[uname] = {
    fullName: name,
    username: uname,
    password: pass,
    accountNumber: accNum,
    balance: startBal,
    createdAt: new Date().toISOString()
  };
  saveAllUsers(users);

  // Initialize history
  const hObj = { [STORAGE_KEY_HISTORY + uname]: [] };
  saveHistory(uname, hObj);
  
  // Add initial deposit
  updateUserBalance(uname, startBal); // just to be safe
  addTransaction(uname, 'DEPOSIT', startBal, "Initial starting balance");

  showToast("Account created successfully!", "success");
  showScreen('login');
}

let failedAttempts = 0;
const MAX_ATTEMPTS = 3;
const LOCKOUT_SECONDS = 30;
let lockoutTimer = null;

function handleLogin() {
  if(failedAttempts >= MAX_ATTEMPTS) return;

  const uname = document.getElementById('log-username').value.trim();
  const pass = document.getElementById('log-password').value;
  
  document.querySelectorAll('.error-msg').forEach(e => e.textContent = '');
  
  const users = getAllUsers();
  const user = users[uname];

  if (!user) {
    document.getElementById('err-log-username').textContent = "Account not found";
    processFailedLogin();
    return;
  }

  if (user.password !== pass) {
    document.getElementById('err-log-password').textContent = "Incorrect password";
    processFailedLogin();
    return;
  }

  // Success
  failedAttempts = 0;
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({
    username: uname,
    loginTime: new Date().toISOString()
  }));
  
  showScreen('dashboard');
}

function processFailedLogin() {
  failedAttempts++;
  if (failedAttempts >= MAX_ATTEMPTS) {
    const btn = document.getElementById('btn-login');
    const msg = document.getElementById('login-lockout-msg');
    btn.disabled = true;
    msg.style.display = 'block';
    
    let timeLeft = LOCKOUT_SECONDS;
    msg.textContent = `Too many attempts. Try again in ${timeLeft}s`;
    
    lockoutTimer = setInterval(() => {
      timeLeft--;
      msg.textContent = `Too many attempts. Try again in ${timeLeft}s`;
      if (timeLeft <= 0) {
        clearInterval(lockoutTimer);
        btn.disabled = false;
        msg.style.display = 'none';
        failedAttempts = 0;
      }
    }, 1000);
  }
}

function handleLogout() {
  sessionStorage.removeItem(SESSION_KEY);
  showScreen('welcome');
}

// ═══════════════════════════════════════════════
// 5. TRANSACTION FUNCTIONS
// ═══════════════════════════════════════════════
function prepareTransaction(type) {
  document.querySelectorAll('.error-msg').forEach(e => e.textContent = '');
  const user = refreshCurrentUser();
  if(!user) return;

  pendingTransaction = { type };

  if (type === 'deposit') {
    const amt = parseFloat(document.getElementById('inp-deposit').value);
    if(isNaN(amt) || amt <= 0 || amt > 50000) {
      document.getElementById('err-deposit').textContent = "Amount must be between $1 and $50,000";
      return;
    }
    pendingTransaction.amount = amt;
    showModal("Confirm Deposit", `Are you sure you want to deposit <strong>${formatCurrency(amt)}</strong>?`);
  }
  else if (type === 'withdraw') {
    const amt = parseFloat(document.getElementById('inp-withdraw').value);
    if(isNaN(amt) || amt <= 0) {
      document.getElementById('err-withdraw').textContent = "Please enter a valid amount";
      return;
    }
    if (amt > user.balance) {
      document.getElementById('err-withdraw').textContent = `Insufficient funds. Available: ${formatCurrency(user.balance)}`;
      return;
    }
    pendingTransaction.amount = amt;
    showModal("Confirm Withdrawal", `Are you sure you want to withdraw <strong>${formatCurrency(amt)}</strong>?`);
  }
  else if (type === 'send') {
    const to = document.getElementById('inp-send-to').value.trim();
    const amt = parseFloat(document.getElementById('inp-send-amount').value);
    const note = document.getElementById('inp-send-note').value.trim();
    
    if(!to) {
      document.getElementById('err-send-to').textContent = "Recipient is required";
      return;
    }
    const users = getAllUsers();
    if(!users[to]) {
      document.getElementById('err-send-to').textContent = "Recipient not found";
      return;
    }
    if(to === user.username) {
      document.getElementById('err-send-to').textContent = "Cannot send to yourself";
      return;
    }
    if(isNaN(amt) || amt <= 0) {
      document.getElementById('err-send-amount').textContent = "Please enter a valid amount";
      return;
    }
    if (amt > user.balance) {
      document.getElementById('err-send-amount').textContent = `Insufficient funds. Available: ${formatCurrency(user.balance)}`;
      return;
    }
    
    pendingTransaction.amount = amt;
    pendingTransaction.recipient = to;
    pendingTransaction.recipientName = users[to].fullName;
    pendingTransaction.note = note;
    
    showModal("Confirm Transfer", `Send <strong>${formatCurrency(amt)}</strong> to <strong>${users[to].fullName}</strong> (@${to})?`);
  }
  else if (type === 'bill') {
    const billType = document.getElementById('inp-bill-type').value;
    const ref = document.getElementById('inp-bill-ref').value.trim();
    const amt = parseFloat(document.getElementById('inp-bill-amount').value);
    
    if(!ref) {
      document.getElementById('err-bill-ref').textContent = "Reference number required";
      return;
    }
    if(isNaN(amt) || amt <= 0) {
      document.getElementById('err-bill-amount').textContent = "Please enter a valid amount";
      return;
    }
    if (amt > user.balance) {
      document.getElementById('err-bill-amount').textContent = `Insufficient funds. Available: ${formatCurrency(user.balance)}`;
      return;
    }

    pendingTransaction.amount = amt;
    pendingTransaction.billType = billType;
    pendingTransaction.billRef = ref;
    
    showModal("Confirm Bill Payment", `Pay <strong>${formatCurrency(amt)}</strong> for <strong>${billType}</strong> (Ref: ${ref})?`);
  }
  else if (type === 'clear_history') {
    showModal("Clear History", `Are you sure you want to permanently delete all your transaction history?`);
  }
}

function executeTransaction() {
  const user = refreshCurrentUser();
  if(!user || !pendingTransaction) return;

  const pwdInput = document.getElementById('modal-password').value;
  if (pwdInput !== user.password) {
    document.getElementById('err-modal-password').textContent = "Incorrect password";
    return;
  }

  const type = pendingTransaction.type;
  
  if (type === 'deposit') {
    const newBal = user.balance + pendingTransaction.amount;
    updateUserBalance(user.username, newBal);
    addTransaction(user.username, 'DEPOSIT', pendingTransaction.amount, "Cash deposit");
    showToast("Deposit successful", "success");
    showScreen('dashboard');
  }
  else if (type === 'withdraw') {
    const newBal = user.balance - pendingTransaction.amount;
    updateUserBalance(user.username, newBal);
    addTransaction(user.username, 'WITHDRAWAL', -pendingTransaction.amount, "Cash withdrawal");
    showToast("Withdrawal successful", "success");
    showScreen('dashboard');
  }
  else if (type === 'send') {
    // Deduct from sender
    const newBalSender = user.balance - pendingTransaction.amount;
    updateUserBalance(user.username, newBalSender);
    addTransaction(user.username, 'TRANSFER_OUT', -pendingTransaction.amount, pendingTransaction.note || `Transfer to ${pendingTransaction.recipientName}`, {recipient: pendingTransaction.recipient});
    
    // Add to receiver
    const users = getAllUsers();
    const receiver = users[pendingTransaction.recipient];
    const newBalReceiver = receiver.balance + pendingTransaction.amount;
    updateUserBalance(receiver.username, newBalReceiver);
    addTransaction(receiver.username, 'TRANSFER_IN', pendingTransaction.amount, `Transfer from ${user.fullName}`, {recipient: user.username});
    
    showToast("Transfer successful", "success");
    showScreen('dashboard');
  }
  else if (type === 'bill') {
    const newBal = user.balance - pendingTransaction.amount;
    updateUserBalance(user.username, newBal);
    addTransaction(user.username, 'BILL', -pendingTransaction.amount, `Bill Payment - ${pendingTransaction.billType}`, {billType: pendingTransaction.billType, billRef: pendingTransaction.billRef});
    showToast("Bill payment successful", "success");
    showScreen('dashboard');
  }
  else if (type === 'clear_history') {
    const key = STORAGE_KEY_HISTORY + user.username;
    saveHistory(user.username, { [key]: [] });
    showToast("History cleared", "success");
    loadHistoryScreen();
  }

  closeModal();
}

function confirmClearHistory() {
  prepareTransaction('clear_history');
}

// ═══════════════════════════════════════════════
// 6. UI FUNCTIONS
// ═══════════════════════════════════════════════
function showModal(title, bodyHtml) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = bodyHtml;
  document.getElementById('modal-password').value = '';
  document.getElementById('err-modal-password').textContent = '';
  document.getElementById('modal').classList.add('active');
  document.getElementById('modal-confirm-btn').onclick = executeTransaction;
}

function closeModal() {
  document.getElementById('modal').classList.remove('active');
  pendingTransaction = null;
}

function animateBalance(el, finalVal) {
  const duration = 1000;
  const start = Date.now();
  
  function update() {
    const now = Date.now();
    const p = Math.min((now - start) / duration, 1);
    const easeOutQuart = 1 - Math.pow(1 - p, 4);
    const current = finalVal * easeOutQuart;
    
    el.textContent = formatCurrency(current);
    
    if (p < 1) {
      requestAnimationFrame(update);
    } else {
      el.textContent = formatCurrency(finalVal);
    }
  }
  requestAnimationFrame(update);
}

function getTxnIcon(type) {
  if(type === 'DEPOSIT') return '💰';
  if(type === 'WITHDRAWAL') return '🏧';
  if(type === 'TRANSFER_OUT') return '📤';
  if(type === 'TRANSFER_IN') return '📥';
  if(type === 'BILL') return '📋';
  return '💸';
}

function renderHistory(list, containerId, limit = 0) {
  const container = document.getElementById(containerId);
  container.innerHTML = '';
  
  if (list.length === 0) {
    container.innerHTML = '<div class="text-center text-muted" style="padding:20px;">No transactions yet</div>';
    return;
  }

  const displayList = limit > 0 ? list.slice(0, limit) : list;
  
  displayList.forEach(txn => {
    const isCredit = txn.amount > 0;
    const amountCls = isCredit ? 'credit' : 'debit';
    const amountStr = (isCredit ? '+' : '') + formatCurrency(txn.amount);
    const dateStr = new Date(txn.timestamp).toLocaleString();
    
    let title = txn.description || txn.type;
    if(txn.type === 'TRANSFER_OUT') title = `To: @${txn.recipient}`;
    if(txn.type === 'TRANSFER_IN') title = `From: @${txn.recipient}`;
    if(txn.type === 'BILL') title = `${txn.billType} Bill`;

    const html = `
      <div class="history-item">
        <div class="icon">${getTxnIcon(txn.type)}</div>
        <div class="details">
          <div class="title">${title}</div>
          <div class="date">${dateStr}</div>
        </div>
        <div class="amount-box">
          <div class="amount mono ${amountCls}">${amountStr}</div>
          <div class="bal">Bal: ${formatCurrency(txn.balanceAfter)}</div>
        </div>
      </div>
    `;
    container.insertAdjacentHTML('beforeend', html);
  });
}

function toggleBalanceVisibility() {
  isBalanceVisible = !isBalanceVisible;
  const user = refreshCurrentUser();
  if(!user) return;
  const btn = document.getElementById('toggle-balance-btn');
  const balEl = document.getElementById('dash-balance');
  if (isBalanceVisible) {
    btn.textContent = '👁️';
    balEl.textContent = formatCurrency(user.balance);
  } else {
    btn.textContent = '🙈';
    balEl.textContent = '****';
  }
}

function loadDashboard() {
  const user = refreshCurrentUser();
  if(!user) return;

  document.getElementById('dash-name').textContent = user.fullName.split(' ')[0];
  
  const accLast4 = user.accountNumber.slice(-4);
  document.getElementById('dash-accnum').textContent = `NB****${accLast4}`;
  
  const balEl = document.getElementById('dash-balance');
  const toggleBtn = document.getElementById('toggle-balance-btn');
  if (isBalanceVisible) {
    if (toggleBtn) toggleBtn.textContent = '👁️';
    animateBalance(balEl, user.balance);
  } else {
    if (toggleBtn) toggleBtn.textContent = '🙈';
    balEl.textContent = '****';
  }

  const hObj = getUserHistory(user.username);
  const hList = hObj[STORAGE_KEY_HISTORY + user.username] || [];
  renderHistory(hList, 'dash-history', 3);
}

function loadBalanceScreen() {
  const user = refreshCurrentUser();
  if(!user) return;

  document.getElementById('bal-balance').textContent = formatCurrency(user.balance);
  document.getElementById('bal-name').textContent = user.fullName;
  document.getElementById('bal-username').textContent = '@' + user.username;
  document.getElementById('bal-accnum').textContent = user.accountNumber;

  const hObj = getUserHistory(user.username);
  const hList = hObj[STORAGE_KEY_HISTORY + user.username] || [];
  
  let totalIn = 0;
  let totalOut = 0;
  
  hList.forEach(t => {
    if(t.amount > 0) totalIn += t.amount;
    else totalOut += Math.abs(t.amount);
  });
  
  document.getElementById('bal-total-in').textContent = formatCurrency(totalIn);
  document.getElementById('bal-total-out').textContent = formatCurrency(totalOut);
}

function loadReceiveScreen() {
  const user = refreshCurrentUser();
  if(!user) return;
  document.getElementById('recv-name').textContent = user.fullName;
  document.getElementById('recv-username').textContent = user.username;
  document.getElementById('recv-accnum').textContent = user.accountNumber;
}

function loadHistoryScreen() {
  const user = refreshCurrentUser();
  if(!user) return;
  
  const hObj = getUserHistory(user.username);
  const hList = hObj[STORAGE_KEY_HISTORY + user.username] || [];
  
  let filtered = hList;
  if(currentHistoryFilter !== 'ALL') {
    filtered = hList.filter(t => {
      if(currentHistoryFilter === 'TRANSFER') return t.type.startsWith('TRANSFER');
      return t.type === currentHistoryFilter;
    });
  }
  
  renderHistory(filtered, 'full-history-list');
}

function filterHistory(type, btnEl) {
  currentHistoryFilter = type;
  document.querySelectorAll('.filter-tab').forEach(b => b.classList.remove('active'));
  btnEl.classList.add('active');
  loadHistoryScreen();
}

// ═══════════════════════════════════════════════
// 7. INIT
// ═══════════════════════════════════════════════
document.addEventListener('DOMContentLoaded', function() {
  // Seed demo data if empty
  if (!localStorage.getItem(STORAGE_KEY_USERS)) {
    saveAllUsers(DEMO_USERS);
    // Initialize history for demo users
    Object.keys(DEMO_USERS).forEach(uname => {
      const hObj = { [STORAGE_KEY_HISTORY + uname]: [] };
      saveHistory(uname, hObj);
      updateUserBalance(uname, DEMO_USERS[uname].balance); // ensures float
      addTransaction(uname, 'DEPOSIT', DEMO_USERS[uname].balance, "Initial Demo Balance");
    });
  }

  showScreen(getCurrentSession() ? 'dashboard' : 'welcome');
});