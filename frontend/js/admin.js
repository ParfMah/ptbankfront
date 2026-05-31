/**
 * AtlânticoPay — JavaScript du panneau d'administration
 * Fichier : js/admin.js
 * Gère : dashboard KPI, gestion utilisateurs, emprunts, mouvements
 */

// Utilisateur en cours de gestion dans la modale
let currentUserId  = null;
let currentLoanId  = null;
let usersPage      = 1;
let usersTotalPages = 1;

// ── Initialisation ─────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  // Vérifier que c'est un admin
  if (!requireAdmin()) return;

  // Navigation entre sections
  initAdminNav();

  // Initialiser les onglets de la section emprunts
  initTabs('loanAdminTabs');

  // Charger le dashboard par défaut
  loadAdminDashboard();

  // Filtres utilisateurs
  document.getElementById('userSearch')?.addEventListener('input', debounce(() => { usersPage = 1; loadUsers(); }, 350));
  document.getElementById('userStatusFilter')?.addEventListener('change', () => { usersPage = 1; loadUsers(); });

  // Pagination utilisateurs
  document.getElementById('usersPrevBtn')?.addEventListener('click', () => { if (usersPage > 1) { usersPage--; loadUsers(); } });
  document.getElementById('usersNextBtn')?.addEventListener('click', () => { if (usersPage < usersTotalPages) { usersPage++; loadUsers(); } });

  // Onglets modal utilisateur
  initTabs('userModalTabs');

  // Opérations de solde (crédit/débit)
  initBalanceOps();

  // Bouton appliquer ajustement
  document.getElementById('applyBalanceBtn')?.addEventListener('click', applyBalanceAdjustment);

  // Boutons suspendre / réactiver
  document.getElementById('suspendUserBtn')?.addEventListener('click', () => toggleUserStatus('suspend'));
  document.getElementById('reactivateUserBtn')?.addEventListener('click', () => toggleUserStatus('reactivate'));

  // Boutons décision emprunt
  document.getElementById('approveLoanBtn')?.addEventListener('click', () => loanDecision('approved'));
  document.getElementById('rejectLoanBtn')?.addEventListener('click',  () => loanDecision('rejected'));
});

// ── Navigation entre sections ─────────────────────────────────────────────────
function initAdminNav() {
  document.querySelectorAll('.nav-item[data-section]').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      switchSection(link.dataset.section);
    });
  });
}

function switchSection(section) {
  // Mettre à jour la navigation
  document.querySelectorAll('.nav-item[data-section]').forEach(l => l.classList.remove('active'));
  document.querySelector(`.nav-item[data-section="${section}"]`)?.classList.add('active');

  // Cacher toutes les sections
  document.querySelectorAll('.admin-section').forEach(s => s.style.display = 'none');

  // Titres de sections
  const titles = {
    dashboard:    'Dashboard de Administração',
    users:        'Gestão de Utilizadores',
    loans:        'Gestão de Empréstimos',
    transactions: 'Todos os Movimentos',
  };
  const titleEl = document.getElementById('adminSectionTitle');
  if (titleEl) titleEl.textContent = titles[section] || 'Administração';

  // Afficher la section demandée et charger ses données
  const sectionMap = {
    dashboard:    'sectionDashboard',
    users:        'sectionUsers',
    loans:        'sectionLoans',
    transactions: 'sectionTransactions',
  };

  const el = document.getElementById(sectionMap[section]);
  if (el) el.style.display = 'block';

  // Charger les données selon la section
  switch (section) {
    case 'dashboard':    loadAdminDashboard(); break;
    case 'users':        loadUsers();          break;
    case 'loans':        loadAllLoans();       break;
    case 'transactions': loadAllTransactions(); break;
  }
}

// ── Dashboard admin ───────────────────────────────────────────────────────────
async function loadAdminDashboard() {
  try {
    const result = await apiFetch('/admin/stats');
    if (!result || !result.ok) return;

    const s = result.data;

    // KPIs
    setKpi('kpiUsers',       s.totalUsers        ?? '—');
    setKpi('kpiVolume',      formatCurrency(s.totalVolume ?? 0));
    setKpi('kpiLoansPending', s.pendingLoans     ?? '—');
    setKpi('kpiNewToday',    s.newUsersToday      ?? '—');

    // Badges de la sidebar
    const userCount = document.getElementById('adminUserCount');
    const loanCount = document.getElementById('adminLoanCount');
    if (userCount) userCount.textContent = s.totalUsers    ?? '—';
    if (loanCount) loanCount.textContent = s.pendingLoans  ?? '—';

    // Derniers utilisateurs
    renderRecentUsers(s.recentUsers || []);

    // Emprunts en attente
    renderPendingLoansMini(s.pendingLoansList || []);

  } catch { showToast('Erro ao carregar estatísticas.', 'error'); }
}

function setKpi(id, val) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = `<span>${val}</span>`;
}

function renderRecentUsers(users) {
  const c = document.getElementById('recentUsersAdmin');
  if (!c) return;

  if (!users.length) {
    c.innerHTML = `<div class="empty-state"><div class="empty-state__icon">👥</div><div class="empty-state__title">Sem utilizadores recentes</div></div>`;
    return;
  }

  c.innerHTML = users.map(u => `
    <div class="admin-user-mini" onclick="openUserModal('${u._id}')">
      <div class="user-avatar" style="width:32px;height:32px;font-size:.7rem;">${getInitials(u.firstName, u.lastName)}</div>
      <div class="admin-user-mini__info">
        <div class="admin-user-mini__name">${u.firstName} ${u.lastName}</div>
        <div class="admin-user-mini__email">${u.email}</div>
      </div>
      <span class="badge ${u.isSuspended ? 'badge-error' : 'badge-success'}">${u.isSuspended ? 'Suspenso' : 'Ativo'}</span>
    </div>
  `).join('');
}

function renderPendingLoansMini(loans) {
  const c = document.getElementById('pendingLoansAdmin');
  if (!c) return;

  if (!loans.length) {
    c.innerHTML = `<div class="empty-state"><div class="empty-state__icon">✅</div><div class="empty-state__title">Sem pedidos pendentes</div></div>`;
    return;
  }

  c.innerHTML = loans.map(l => `
    <div class="admin-loan-item">
      <div class="user-avatar" style="width:36px;height:36px;font-size:.7rem;background:rgba(255,201,71,.15);color:var(--gold);">🏦</div>
      <div class="admin-loan-item__info">
        <div class="admin-loan-item__user">${l.user?.firstName || '—'} ${l.user?.lastName || ''}</div>
        <div class="admin-loan-item__purpose">${l.purpose || 'Empréstimo pessoal'}</div>
        <div class="admin-loan-item__date">${formatDate(l.createdAt)}</div>
      </div>
      <div>
        <div class="admin-loan-item__amount">${formatCurrency(l.amount)}</div>
        <button class="admin-action-btn admin-action-btn--view" onclick="openLoanDecision('${l._id}')">Decidir</button>
      </div>
    </div>
  `).join('');
}

// ── Gestion des utilisateurs ──────────────────────────────────────────────────
async function loadUsers() {
  const tbody  = document.getElementById('usersTableBody');
  const search = document.getElementById('userSearch')?.value || '';
  const status = document.getElementById('userStatusFilter')?.value || '';

  if (!tbody) return;
  tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:24px;color:var(--text-muted);">A carregar...</td></tr>`;

  try {
    let url = `/admin/users?page=${usersPage}&limit=15`;
    if (search) url += `&search=${encodeURIComponent(search)}`;
    if (status) url += `&status=${status}`;

    const result = await apiFetch(url);
    if (!result || !result.ok) return;

    const users       = result.data.users       || [];
    usersTotalPages   = result.data.totalPages   || 1;
    usersPage         = result.data.currentPage  || 1;

    if (!users.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:32px;color:var(--text-muted);">Nenhum utilizador encontrado</td></tr>`;
      renderUsersPagination();
      return;
    }

    tbody.innerHTML = users.map(u => `
      <tr>
        <td>
          <div class="td-user">
            <div class="user-avatar" style="width:32px;height:32px;font-size:.7rem;">${getInitials(u.firstName, u.lastName)}</div>
            <div>
              <div class="td-user__name">${u.firstName} ${u.lastName}</div>
              <div class="td-user__id">#${u._id?.slice(-6)}</div>
            </div>
          </div>
        </td>
        <td>${u.email}</td>
        <td style="font-weight:600;color:var(--mint);">${formatCurrency(u.balance ?? 0)}</td>
        <td><span class="badge ${u.isSuspended ? 'badge-error' : 'badge-success'}">${u.isSuspended ? 'Suspenso' : 'Ativo'}</span></td>
        <td>${new Date(u.createdAt).toLocaleDateString('pt-PT')}</td>
        <td>
          <div class="flex gap-8">
            <button class="admin-action-btn admin-action-btn--view" onclick="openUserModal('${u._id}')">Gerir</button>
            ${u.isSuspended
              ? `<button class="admin-action-btn admin-action-btn--activate" onclick="quickToggle('${u._id}','reactivate')">Reativar</button>`
              : `<button class="admin-action-btn admin-action-btn--suspend"  onclick="quickToggle('${u._id}','suspend')">Suspender</button>`
            }
          </div>
        </td>
      </tr>
    `).join('');

    renderUsersPagination();

  } catch { showToast('Erro ao carregar utilizadores.', 'error'); }
}

function renderUsersPagination() {
  const pag  = document.getElementById('usersPagination');
  const prev = document.getElementById('usersPrevBtn');
  const next = document.getElementById('usersNextBtn');
  const info = document.getElementById('usersPageInfo');
  if (!pag) return;
  pag.style.display = usersTotalPages > 1 ? 'flex' : 'none';
  if (prev) prev.disabled = usersPage <= 1;
  if (next) next.disabled = usersPage >= usersTotalPages;
  if (info) info.textContent = `Página ${usersPage} de ${usersTotalPages}`;
}

// ── Modale gestion utilisateur ────────────────────────────────────────────────
async function openUserModal(userId) {
  currentUserId = userId;

  // Réinitialiser les alertes
  document.getElementById('userModalError')?.setAttribute('style', 'display:none;');
  document.getElementById('userModalSuccess')?.setAttribute('style', 'display:none;');

  openModal('userModalOverlay');

  try {
    const result = await apiFetch(`/admin/users/${userId}`);
    if (!result || !result.ok) { showToast('Erro ao carregar utilizador.', 'error'); return; }

    const u = result.data.user;

    // Titre et profil
    const titleEl = document.getElementById('userModalTitle');
    if (titleEl) titleEl.textContent = `Gerir: ${u.firstName} ${u.lastName}`;

    const profileEl = document.getElementById('userModalProfile');
    if (profileEl) profileEl.innerHTML = `
      <div class="user-avatar user-avatar--lg">${getInitials(u.firstName, u.lastName)}</div>
      <div class="admin-user-profile__info">
        <div class="admin-user-profile__name">${u.firstName} ${u.lastName}</div>
        <div class="admin-user-profile__email">${u.email} · #${u._id?.slice(-6)}</div>
        <div style="margin-top:6px;display:flex;gap:6px;">
          <span class="badge ${u.isSuspended ? 'badge-error' : 'badge-success'}">${u.isSuspended ? 'Suspenso' : 'Ativo'}</span>
          ${u.twoFactorEnabled ? '<span class="badge badge-info">2FA Ativo</span>' : ''}
        </div>
      </div>
      <div class="admin-user-profile__balance">${formatCurrency(u.balance ?? 0)}</div>
    `;

    // Estado da conta no painel de estado
    const statusInfo = document.getElementById('userStatusInfo');
    if (statusInfo) statusInfo.innerHTML = u.isSuspended
      ? `<span style="color:#EF4444;font-weight:600;">⚠️ Esta conta está suspensa.</span> ${u.suspendReason ? `<br><small>Motivo: ${u.suspendReason}</small>` : ''}`
      : `<span style="color:var(--mint);font-weight:600;">✓ Conta ativa e em bom estado.</span>`;

    // Atualizar visibilidade dos botões suspend/reactivate
    const suspendBtn    = document.getElementById('suspendUserBtn');
    const reactivateBtn = document.getElementById('reactivateUserBtn');
    if (suspendBtn)    suspendBtn.style.display    = u.isSuspended ? 'none' : '';
    if (reactivateBtn) reactivateBtn.style.display = u.isSuspended ? '' : 'none';

    // Histórico de movimentos do utilizador
    loadUserHistory(userId);

  } catch { showToast('Erro ao carregar dados.', 'error'); }
}

async function loadUserHistory(userId) {
  const c = document.getElementById('userHistoryList');
  if (!c) return;

  try {
    const result = await apiFetch(`/admin/users/${userId}/transactions?limit=10`);
    if (!result || !result.ok) return;

    const txs = result.data.transactions || [];

    if (!txs.length) {
      c.innerHTML = `<div class="empty-state"><div class="empty-state__title">Sem movimentos</div></div>`;
      return;
    }

    c.innerHTML = txs.map(tx => buildTxItem(tx)).join('');
  } catch { /* silencioso */ }
}

// ── Ajustement du solde ───────────────────────────────────────────────────────
function initBalanceOps() {
  document.querySelectorAll('.admin-op-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.admin-op-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const opInput = document.getElementById('balanceOperation');
      if (opInput) opInput.value = btn.dataset.op;
    });
  });
}

async function applyBalanceAdjustment() {
  const errBox    = document.getElementById('userModalError');
  const successBox = document.getElementById('userModalSuccess');
  const btn       = document.getElementById('applyBalanceBtn');
  const btnText   = document.getElementById('applyBalanceText');
  const spinner   = document.getElementById('applyBalanceSpinner');

  if (errBox)     errBox.style.display     = 'none';
  if (successBox) successBox.style.display = 'none';

  const operation = document.getElementById('balanceOperation')?.value;
  const amount    = parseFloat(document.getElementById('balanceAmount')?.value);
  const reason    = document.getElementById('balanceReason')?.value?.trim();

  if (!amount || amount <= 0) {
    if (errBox) { errBox.textContent = 'Introduza um montante válido.'; errBox.style.display = 'flex'; } return;
  }
  if (!reason) {
    if (errBox) { errBox.textContent = 'Introduza um motivo para o ajuste.'; errBox.style.display = 'flex'; } return;
  }

  btn.disabled = true;
  if (btnText) btnText.style.display = 'none';
  if (spinner) spinner.style.display = 'inline-block';

  try {
    const result = await apiFetch(`/admin/users/${currentUserId}/balance`, {
      method: 'POST',
      body: JSON.stringify({ operation, amount, reason }),
    });

    if (!result || !result.ok) {
      if (errBox) { errBox.textContent = result?.data?.message || 'Erro ao ajustar saldo.'; errBox.style.display = 'flex'; } return;
    }

    if (successBox) {
      successBox.textContent = `✓ Saldo ${operation === 'credit' ? 'creditado' : 'debitado'} com sucesso: ${formatCurrency(amount)}`;
      successBox.style.display = 'flex';
    }
    document.getElementById('balanceAmount').value = '';
    document.getElementById('balanceReason').value = '';

    showToast('Ajuste de saldo aplicado!', 'success');
    loadUsers(); // Atualizar tabela

  } catch {
    if (errBox) { errBox.textContent = 'Erro de ligação.'; errBox.style.display = 'flex'; }
  } finally {
    btn.disabled = false;
    if (btnText) btnText.style.display = '';
    if (spinner) spinner.style.display = 'none';
  }
}

// ── Suspensão / reativação de conta ──────────────────────────────────────────
async function toggleUserStatus(action) {
  const reason  = document.getElementById('statusReason')?.value?.trim();
  const btnId   = action === 'suspend' ? 'suspendUserBtn'    : 'reactivateUserBtn';
  const textId  = action === 'suspend' ? 'suspendText'       : 'reactivateText';
  const spinId  = action === 'suspend' ? 'suspendSpinner'    : 'reactivateSpinner';
  const errBox  = document.getElementById('userModalError');
  const sucBox  = document.getElementById('userModalSuccess');

  if (!reason) {
    if (errBox) { errBox.textContent = 'Introduza o motivo da ação.'; errBox.style.display = 'flex'; } return;
  }

  const btn    = document.getElementById(btnId);
  const text   = document.getElementById(textId);
  const spin   = document.getElementById(spinId);

  btn.disabled = true;
  if (text) text.style.display = 'none';
  if (spin) spin.style.display = 'inline-block';
  if (errBox) errBox.style.display = 'none';
  if (sucBox) sucBox.style.display = 'none';

  try {
    const result = await apiFetch(`/admin/users/${currentUserId}/${action}`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });

    if (!result || !result.ok) {
      if (errBox) { errBox.textContent = result?.data?.message || 'Erro.'; errBox.style.display = 'flex'; } return;
    }

    if (sucBox) {
      sucBox.textContent = action === 'suspend' ? '✓ Conta suspensa.' : '✓ Conta reativada.';
      sucBox.style.display = 'flex';
    }

    showToast(action === 'suspend' ? 'Conta suspensa.' : 'Conta reativada.', 'success');
    loadUsers();
    openUserModal(currentUserId); // Recarregar modal

  } catch {
    if (errBox) { errBox.textContent = 'Erro de ligação.'; errBox.style.display = 'flex'; }
  } finally {
    btn.disabled = false;
    if (text) text.style.display = '';
    if (spin) spin.style.display = 'none';
  }
}

// Ação rápida na tabela (sem abrir modal)
async function quickToggle(userId, action) {
  if (!confirm(`Tem a certeza que pretende ${action === 'suspend' ? 'suspender' : 'reativar'} esta conta?`)) return;
  currentUserId = userId;
  document.getElementById('statusReason').value = action === 'suspend' ? 'Ação administrativa' : 'Conta reativada';
  await toggleUserStatus(action);
}

// ── Gestão de empréstimos ─────────────────────────────────────────────────────
async function loadAllLoans() {
  await Promise.all([
    loadLoansByStatus('pending',  'pendingLoansList'),
    loadLoansByStatus('approved', 'approvedLoansList'),
    loadLoansByStatus('rejected', 'rejectedLoansList'),
  ]);
}

async function loadLoansByStatus(status, containerId) {
  const c = document.getElementById(containerId);
  if (!c) return;

  try {
    const result = await apiFetch(`/admin/loans?status=${status}`);
    if (!result || !result.ok) return;

    const loans = result.data.loans || [];

    if (!loans.length) {
      const labels = { pending: 'Sem pedidos em análise', approved: 'Sem empréstimos aprovados', rejected: 'Sem pedidos rejeitados' };
      c.innerHTML = `<div class="empty-state"><div class="empty-state__icon">${status === 'pending' ? '⏳' : status === 'approved' ? '✅' : '❌'}</div><div class="empty-state__title">${labels[status]}</div></div>`;
      return;
    }

    c.innerHTML = loans.map(l => `
      <div class="admin-loan-item">
        <div class="user-avatar" style="width:38px;height:38px;font-size:.75rem;">${getInitials(l.user?.firstName, l.user?.lastName)}</div>
        <div class="admin-loan-item__info">
          <div class="admin-loan-item__user">${l.user?.firstName || '—'} ${l.user?.lastName || ''}</div>
          <div class="admin-loan-item__purpose">${l.purpose || 'Empréstimo pessoal'} · ${l.term || 12} meses</div>
          <div class="admin-loan-item__date">${formatDate(l.createdAt)}</div>
        </div>
        <div style="text-align:right;">
          <div class="admin-loan-item__amount">${formatCurrency(l.amount)}</div>
          ${status === 'pending'
            ? `<button class="admin-action-btn admin-action-btn--view" onclick="openLoanDecision('${l._id}')">Decidir</button>`
            : `<span class="badge ${status === 'approved' ? 'badge-success' : 'badge-error'}">${status === 'approved' ? 'Aprovado' : 'Rejeitado'}</span>`
          }
        </div>
      </div>
    `).join('');

  } catch { /* silencioso */ }
}

async function openLoanDecision(loanId) {
  currentLoanId = loanId;

  document.getElementById('loanDecisionError')?.setAttribute('style', 'display:none;');
  document.getElementById('loanDecisionSuccess')?.setAttribute('style', 'display:none;');
  document.getElementById('loanDecisionComment').value = '';

  openModal('loanDecisionModalOverlay');

  try {
    const result = await apiFetch(`/admin/loans/${loanId}`);
    if (!result || !result.ok) return;

    const l = result.data.loan;
    const titleEl  = document.getElementById('loanDecisionTitle');
    const detailEl = document.getElementById('loanDecisionDetail');

    if (titleEl) titleEl.textContent = `Pedido de empréstimo — ${l.user?.firstName || ''} ${l.user?.lastName || ''}`;

    if (detailEl) detailEl.innerHTML = `
      <div class="admin-loan-row"><span class="admin-loan-row__label">Titular</span><span class="admin-loan-row__value">${l.user?.firstName} ${l.user?.lastName} (${l.user?.email})</span></div>
      <div class="admin-loan-row"><span class="admin-loan-row__label">Montante</span><span class="admin-loan-row__value" style="color:var(--gold);font-family:var(--font-display);font-size:1.1rem;">${formatCurrency(l.amount)}</span></div>
      <div class="admin-loan-row"><span class="admin-loan-row__label">Prazo</span><span class="admin-loan-row__value">${l.term || 12} meses</span></div>
      <div class="admin-loan-row"><span class="admin-loan-row__label">Finalidade</span><span class="admin-loan-row__value">${l.purpose || '—'}</span></div>
      <div class="admin-loan-row"><span class="admin-loan-row__label">Rendimento mensal</span><span class="admin-loan-row__value">${l.monthlyIncome ? formatCurrency(l.monthlyIncome) : '—'}</span></div>
      ${l.message ? `<div class="admin-loan-row"><span class="admin-loan-row__label">Observações</span><span class="admin-loan-row__value">${l.message}</span></div>` : ''}
      <div class="admin-loan-row"><span class="admin-loan-row__label">Submetido em</span><span class="admin-loan-row__value">${formatDate(l.createdAt)}</span></div>
    `;

  } catch { showToast('Erro ao carregar empréstimo.', 'error'); }
}

async function loanDecision(decision) {
  const comment  = document.getElementById('loanDecisionComment')?.value?.trim();
  const errBox   = document.getElementById('loanDecisionError');
  const sucBox   = document.getElementById('loanDecisionSuccess');
  const btnId    = decision === 'approved' ? 'approveLoanBtn'   : 'rejectLoanBtn';
  const textId   = decision === 'approved' ? 'approveLoanText'  : 'rejectLoanText';
  const spinId   = decision === 'approved' ? 'approveLoanSpinner' : 'rejectLoanSpinner';

  if (errBox) errBox.style.display = 'none';
  if (sucBox) sucBox.style.display = 'none';

  const btn  = document.getElementById(btnId);
  const text = document.getElementById(textId);
  const spin = document.getElementById(spinId);

  btn.disabled = true;
  if (text) text.style.display = 'none';
  if (spin) spin.style.display = 'inline-block';

  try {
    const result = await apiFetch(`/admin/loans/${currentLoanId}/decision`, {
      method: 'POST',
      body: JSON.stringify({ decision, comment }),
    });

    if (!result || !result.ok) {
      if (errBox) { errBox.textContent = result?.data?.message || 'Erro ao processar decisão.'; errBox.style.display = 'flex'; } return;
    }

    if (sucBox) {
      sucBox.textContent = decision === 'approved' ? '✓ Empréstimo aprovado com sucesso!' : '✓ Pedido rejeitado.';
      sucBox.style.display = 'flex';
    }

    showToast(decision === 'approved' ? 'Empréstimo aprovado!' : 'Pedido rejeitado.', decision === 'approved' ? 'success' : 'info');

    setTimeout(() => {
      closeModal('loanDecisionModalOverlay');
      loadAllLoans();
      loadAdminDashboard();
    }, 1500);

  } catch {
    if (errBox) { errBox.textContent = 'Erro de ligação.'; errBox.style.display = 'flex'; }
  } finally {
    btn.disabled = false;
    if (text) text.style.display = '';
    if (spin) spin.style.display = 'none';
  }
}

// ── Tous les mouvements ───────────────────────────────────────────────────────
async function loadAllTransactions() {
  const tbody = document.getElementById('adminTxBody');
  if (!tbody) return;

  tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:24px;color:var(--text-muted);">A carregar...</td></tr>`;

  try {
    const result = await apiFetch('/admin/transactions?limit=50');
    if (!result || !result.ok) return;

    const txs = result.data.transactions || [];

    if (!txs.length) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:32px;color:var(--text-muted);">Sem movimentos</td></tr>`;
      return;
    }

    const typeLabels = {
      deposit: 'Depósito', transfer_out: 'Transf. enviada',
      transfer_in: 'Transf. recebida', loan_credit: 'Empréstimo',
      admin_credit: 'Crédito admin', admin_debit: 'Débito admin',
    };

    tbody.innerHTML = txs.map(tx => `
      <tr>
        <td>${new Date(tx.createdAt).toLocaleDateString('pt-PT')}</td>
        <td>${tx.userName || tx.user?.firstName || '—'}</td>
        <td><span class="badge ${tx.amount > 0 ? 'badge-success' : 'badge-coral'}">${typeLabels[tx.type] || tx.type}</span></td>
        <td style="font-weight:700;color:${tx.amount > 0 ? 'var(--mint)' : 'var(--coral)'};">${tx.amount > 0 ? '+' : ''}${formatCurrency(tx.amount)}</td>
        <td style="color:var(--text-muted);">${tx.description || '—'}</td>
      </tr>
    `).join('');

  } catch { showToast('Erro ao carregar movimentos.', 'error'); }
}

// ── Utilitaire debounce ───────────────────────────────────────────────────────
function debounce(fn, delay) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), delay); };
}
