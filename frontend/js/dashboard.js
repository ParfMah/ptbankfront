/**
 * AtlânticoPay — JavaScript du tableau de bord
 * Fichier : js/dashboard.js
 * Gère : solde, transactions récentes, empréstiments actifs, dépôt Stripe
 */

// ── Initialisation au chargement de la page ───────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  // Charger les données en parallèle
  await Promise.all([
    loadDashboardData(),
    initDepositModal(),
  ]);

  // Bouton copier IBAN
  document.getElementById('copyIbanBtn')?.addEventListener('click', copyIban);

  // Bouton ouvrir modal dépôt (action rapide)
  document.getElementById('openDepositModal')?.addEventListener('click', () => {
    openModal('depositModalOverlay');
  });
  document.getElementById('closeDepositModal')?.addEventListener('click', () => {
    closeModal('depositModalOverlay');
  });
});

// ── Chargement des données du dashboard ───────────────────────────────────────
async function loadDashboardData() {
  try {
    const result = await apiFetch('/account/dashboard');
    if (!result || !result.ok) {
      showToast('Erro ao carregar dados. Tente novamente.', 'error');
      return;
    }

    const { data } = result;

    // Afficher le solde
    renderBalance(data.balance, data.iban, data.firstName, data.lastName);

    // Afficher les statistiques du mois
    renderMonthStats(data.monthStats);

    // Afficher les transactions récentes
    renderRecentTransactions(data.recentTransactions);

    // Afficher les empréstiments actifs
    renderActiveLoans(data.activeLoans);

  } catch (err) {
    showToast('Erro de ligação ao servidor.', 'error');
  }
}

// ── Affichage du solde ─────────────────────────────────────────────────────────
function renderBalance(balance, iban, firstName, lastName) {
  const amountEl  = document.getElementById('balanceAmount');
  const ibanEl    = document.getElementById('ibanValue');
  const ownerEl   = document.getElementById('cardOwnerName');

  if (amountEl) amountEl.innerHTML = `<span>${formatCurrency(balance ?? 0)}</span>`;
  if (ibanEl && iban) ibanEl.textContent = formatIban(iban);
  if (ownerEl) ownerEl.textContent = `${(firstName || '').toUpperCase()} ${(lastName || '').toUpperCase()}`;
}

/**
 * Formate un IBAN en groupes de 4 caractères
 */
function formatIban(iban) {
  return iban.replace(/(.{4})/g, '$1 ').trim();
}

/**
 * Copie l'IBAN dans le presse-papiers
 */
async function copyIban() {
  const ibanEl = document.getElementById('ibanValue');
  if (!ibanEl) return;

  const iban = ibanEl.textContent.replace(/\s/g, '');
  try {
    await navigator.clipboard.writeText(iban);
    showToast('IBAN copiado para a área de transferência!', 'success');
    const btn = document.getElementById('copyIbanBtn');
    if (btn) {
      btn.innerHTML = '✓';
      btn.style.color = 'var(--mint)';
      setTimeout(() => {
        btn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
          <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>
        </svg>`;
        btn.style.color = '';
      }, 2000);
    }
  } catch {
    showToast('Não foi possível copiar o IBAN.', 'error');
  }
}

// ── Statistiques du mois ──────────────────────────────────────────────────────
function renderMonthStats(stats) {
  if (!stats) return;
  const incomeEl  = document.getElementById('monthIncome');
  const expEl     = document.getElementById('monthExpenses');
  const txCountEl = document.getElementById('monthTransactions');

  if (incomeEl)  incomeEl.textContent  = formatCurrency(stats.income  ?? 0);
  if (expEl)     expEl.textContent     = formatCurrency(stats.expenses ?? 0);
  if (txCountEl) txCountEl.textContent = stats.count ?? 0;
}

// ── Transactions récentes ─────────────────────────────────────────────────────
function renderRecentTransactions(transactions) {
  const container = document.getElementById('recentTransactions');
  if (!container) return;

  if (!transactions || transactions.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state__icon">📭</div>
        <div class="empty-state__title">Sem movimentos</div>
        <div class="empty-state__desc">Faça a primeira transferência ou deposite fundos para começar</div>
      </div>
    `;
    return;
  }

  container.innerHTML = transactions
    .slice(0, 6)
    .map(tx => buildTxItem(tx))
    .join('');
}

// ── Empréstims actifs ─────────────────────────────────────────────────────────
function renderActiveLoans(loans) {
  const container = document.getElementById('activeLoans');
  if (!container) return;

  if (!loans || loans.length === 0) return; // Garder l'état vide par défaut

  const html = loans.map(loan => {
    const paid    = loan.amount - loan.remainingAmount;
    const pct     = Math.round((paid / loan.amount) * 100);
    return `
      <div class="loan-item">
        <div class="loan-item__header">
          <span class="loan-item__title">${loan.purpose || 'Empréstimo pessoal'}</span>
          <span class="loan-item__amount">${formatCurrency(loan.remainingAmount)}</span>
        </div>
        <div class="loan-progress">
          <div class="loan-progress__fill" style="width:${pct}%"></div>
        </div>
        <div class="loan-item__details">
          <span>${pct}% reembolsado</span>
          <span>de ${formatCurrency(loan.amount)}</span>
        </div>
      </div>
    `;
  }).join('');

  container.innerHTML = html;
}

// ── Modal de dépôt (Stripe) ───────────────────────────────────────────────────
async function initDepositModal() {
  const presets       = document.querySelectorAll('.amount-preset');
  const amountInput   = document.getElementById('depositAmount');
  const submitBtn     = document.getElementById('depositSubmitBtn');
  const btnText       = document.getElementById('depositBtnText');
  const spinner       = document.getElementById('depositSpinner');
  const errorBox      = document.getElementById('depositError');
  const successBox    = document.getElementById('depositSuccess');

  if (!submitBtn) return;

  // Sélecteur de montant preset
  presets.forEach(btn => {
    btn.addEventListener('click', () => {
      presets.forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      if (amountInput) amountInput.value = btn.dataset.amount;
    });
  });

  // Soumission du formulaire de dépôt
  submitBtn.addEventListener('click', async () => {
    const amount = parseFloat(amountInput?.value);

    if (!amount || amount < 1) {
      if (errorBox) {
        errorBox.textContent = 'Introduza um montante válido (mínimo €1).';
        errorBox.style.display = 'flex';
      }
      return;
    }

    if (amount > 10000) {
      if (errorBox) {
        errorBox.textContent = 'O montante máximo por depósito é €10.000.';
        errorBox.style.display = 'flex';
      }
      return;
    }

    // Cacher les erreurs
    if (errorBox)   errorBox.style.display   = 'none';
    if (successBox) successBox.style.display = 'none';

    // État de chargement
    submitBtn.disabled = true;
    if (btnText)  btnText.style.display  = 'none';
    if (spinner)  spinner.style.display  = 'inline-block';

    try {
      // Créer une session de paiement Stripe via l'API
      const result = await apiFetch('/payments/create-checkout-session', {
        method: 'POST',
        body: JSON.stringify({ amount: Math.round(amount * 100) }), // En centimes
      });

      if (!result || !result.ok) {
        throw new Error(result?.data?.message || 'Erro ao iniciar depósito');
      }

      // Rediriger vers la page Stripe Checkout
      if (result.data.url) {
        window.location.href = result.data.url;
      } else {
        throw new Error('URL de pagamento não recebida');
      }

    } catch (err) {
      if (errorBox) {
        errorBox.textContent = err.message || 'Erro ao processar depósito. Tente novamente.';
        errorBox.style.display = 'flex';
      }
    } finally {
      submitBtn.disabled = false;
      if (btnText) btnText.style.display = '';
      if (spinner) spinner.style.display = 'none';
    }
  });
}
