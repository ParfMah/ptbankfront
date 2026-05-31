/**
 * AtlânticoPay — JavaScript de la page emprunts
 * Fichier : js/loans.js
 */

const LOAN_RATE = 0.075; // Taux annuel 7.5%

document.addEventListener('DOMContentLoaded', async () => {
  // Ouvrir la modale depuis les deux boutons
  document.getElementById('openLoanModal')?.addEventListener('click',  () => openModal('loanModalOverlay'));
  document.getElementById('openLoanModal2')?.addEventListener('click', () => openModal('loanModalOverlay'));
  document.getElementById('closeDepositModal')?.addEventListener('click', () => closeModal('loanModalOverlay'));

  // Mise à jour du simulateur au chargement
  updateLoanSimulator();

  // Soumission du formulaire
  document.getElementById('loanSubmitBtn')?.addEventListener('click', submitLoan);

  // Charger les données
  await Promise.all([loadActiveLoans(), loadLoanHistory()]);
});

// ── Simulateur de mensualité ───────────────────────────────────────────────────
function updateLoanSimulator() {
  const amount    = parseFloat(document.getElementById('loanAmount')?.value) || 0;
  const termMonths = parseInt(document.getElementById('loanTerm')?.value)    || 12;

  if (!amount || amount < 500) {
    setSimResult('—', '—', '7,5%'); return;
  }

  // Formule mensualité : P * [r(1+r)^n] / [(1+r)^n - 1]
  const r = LOAN_RATE / 12;
  const n = termMonths;
  const monthly = amount * (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
  const total   = monthly * n;

  setSimResult(
    formatCurrency(monthly),
    formatCurrency(total),
    '7,5% TAE'
  );
}

function setSimResult(monthly, total, rate) {
  const m = document.getElementById('simMonthly');
  const t = document.getElementById('simTotal');
  const r = document.getElementById('simRate');
  if (m) m.textContent = monthly;
  if (t) t.textContent = total;
  if (r) r.textContent = rate;
}

// ── Soumission du pedido ───────────────────────────────────────────────────────
async function submitLoan() {
  const btn      = document.getElementById('loanSubmitBtn');
  const btnText  = document.getElementById('loanBtnText');
  const spinner  = document.getElementById('loanSpinner');
  const errorBox = document.getElementById('loanError');
  const successBox = document.getElementById('loanSuccess');

  if (errorBox)   errorBox.style.display   = 'none';
  if (successBox) successBox.style.display = 'none';

  const amount  = parseFloat(document.getElementById('loanAmount')?.value);
  const term    = parseInt(document.getElementById('loanTerm')?.value);
  const purpose = document.getElementById('loanPurpose')?.value;
  const income  = parseFloat(document.getElementById('loanIncome')?.value);
  const message = document.getElementById('loanMessage')?.value?.trim();

  if (!amount || amount < 500 || amount > 50000) {
    if (errorBox) { errorBox.textContent = 'O montante deve estar entre €500 e €50.000.'; errorBox.style.display = 'flex'; }
    return;
  }
  if (!purpose) {
    if (errorBox) { errorBox.textContent = 'Selecione a finalidade do empréstimo.'; errorBox.style.display = 'flex'; }
    return;
  }
  if (!income || income < 500) {
    if (errorBox) { errorBox.textContent = 'Introduza o seu rendimento mensal líquido.'; errorBox.style.display = 'flex'; }
    return;
  }

  btn.disabled = true;
  if (btnText) btnText.style.display = 'none';
  if (spinner) spinner.style.display = 'inline-block';

  try {
    const result = await apiFetch('/loans/request', {
      method: 'POST',
      body: JSON.stringify({ amount, term, purpose, monthlyIncome: income, message }),
    });

    if (!result || !result.ok) {
      const msg = result?.data?.message || 'Erro ao submeter pedido.';
      if (errorBox) { errorBox.textContent = msg; errorBox.style.display = 'flex'; }
      return;
    }

    if (successBox) {
      successBox.textContent = '✓ Pedido submetido com sucesso! Será analisado em breve pela nossa equipa.';
      successBox.style.display = 'flex';
    }

    // Réinitialiser et recharger
    document.getElementById('loanAmount').value  = '';
    document.getElementById('loanIncome').value  = '';
    document.getElementById('loanPurpose').value = '';
    document.getElementById('loanMessage').value = '';
    updateLoanSimulator();
    await loadLoanHistory();

  } catch {
    if (errorBox) { errorBox.textContent = 'Erro de ligação. Tente novamente.'; errorBox.style.display = 'flex'; }
  } finally {
    btn.disabled = false;
    if (btnText) btnText.style.display = '';
    if (spinner) spinner.style.display = 'none';
  }
}

// ── Emprunts actifs ────────────────────────────────────────────────────────────
async function loadActiveLoans() {
  const container = document.getElementById('activeLoansList');
  const countEl   = document.getElementById('activeCount');
  if (!container) return;

  try {
    const result = await apiFetch('/loans?status=approved');
    if (!result || !result.ok) return;

    const loans = result.data.loans || [];
    if (countEl) countEl.textContent = loans.length;

    if (!loans.length) return; // Garder l'état vide

    container.innerHTML = loans.map(loan => {
      const paid = loan.amount - (loan.remainingAmount ?? loan.amount);
      const pct  = loan.amount > 0 ? Math.round((paid / loan.amount) * 100) : 0;
      return `
        <div class="loan-active-item">
          <div class="loan-active-item__header">
            <div>
              <div class="loan-active-item__title">${loan.purpose || 'Empréstimo pessoal'}</div>
              <div class="loan-active-item__date">Aprovado em ${formatDate(loan.approvedAt || loan.createdAt)}</div>
            </div>
            <div class="loan-active-item__amount">${formatCurrency(loan.remainingAmount ?? loan.amount)}</div>
          </div>
          <div class="loan-progress-bar">
            <div class="loan-progress-bar__fill" style="width:${pct}%"></div>
          </div>
          <div class="loan-active-item__stats">
            <span>${pct}% reembolsado</span>
            <span>Total: ${formatCurrency(loan.amount)}</span>
          </div>
        </div>
      `;
    }).join('');
  } catch { /* silencioso */ }
}

// ── Histórico de pedidos ───────────────────────────────────────────────────────
async function loadLoanHistory() {
  const container = document.getElementById('loanHistory');
  if (!container) return;

  try {
    const result = await apiFetch('/loans');
    if (!result || !result.ok) return;

    const loans = result.data.loans || [];

    if (!loans.length) {
      container.innerHTML = `<div class="empty-state"><div class="empty-state__icon">📋</div><div class="empty-state__title">Sem pedidos anteriores</div></div>`;
      return;
    }

    const statusConfig = {
      pending:  { label: 'Em análise', badge: 'badge-warning',  icon: '⏳', bg: 'rgba(255,201,71,.1)', color: 'var(--gold)' },
      approved: { label: 'Aprovado',   badge: 'badge-success',  icon: '✓',  bg: 'rgba(0,200,150,.1)', color: 'var(--mint)' },
      rejected: { label: 'Rejeitado',  badge: 'badge-error',    icon: '✕',  bg: 'rgba(239,68,68,.1)', color: '#EF4444' },
      active:   { label: 'Ativo',      badge: 'badge-coral',    icon: '💳', bg: 'rgba(255,92,56,.1)', color: 'var(--coral)' },
    };

    container.innerHTML = loans.map(loan => {
      const cfg = statusConfig[loan.status] || statusConfig.pending;
      return `
        <div class="loan-history-item">
          <div class="loan-history-icon" style="background:${cfg.bg};color:${cfg.color};">${cfg.icon}</div>
          <div class="loan-history-info">
            <div class="loan-history-purpose">${loan.purpose || 'Empréstimo pessoal'}</div>
            <div class="loan-history-date">${formatDate(loan.createdAt)}</div>
          </div>
          <div class="loan-history-right">
            <div class="loan-history-amount">${formatCurrency(loan.amount)}</div>
            <span class="badge ${cfg.badge}">${cfg.label}</span>
          </div>
        </div>
      `;
    }).join('');
  } catch { /* silencioso */ }
}
