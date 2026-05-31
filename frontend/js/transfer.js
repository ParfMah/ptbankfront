/**
 * AtlânticoPay — JavaScript de la page de virements
 * Fichier : js/transfer.js
 * Gère : virement immédiat, programmé, liste des programmés
 */

// Données en attente de confirmation (virement immédiat)
let pendingTransfer = null;

// ── Initialisation ─────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  // Initialiser les onglets
  initTransferTabs();

  // Initialiser les sélecteurs de fréquence
  initFrequencySelector();

  // Définir la date min pour le champ date de début (= aujourd'hui)
  const startDateInput = document.getElementById('schStartDate');
  if (startDateInput) {
    startDateInput.min = new Date().toISOString().split('T')[0];
    startDateInput.value = new Date().toISOString().split('T')[0];
  }

  // Charger le solde disponible et les transferts programmés
  await Promise.all([
    loadAvailableBalance(),
    loadScheduledTransfers(),
    loadRecentTransfers(),
  ]);

  // Formulaire de virement immédiat
  initInstantForm();

  // Formulaire de virement programmé
  initScheduledForm();

  // Bouton de confirmation finale
  document.getElementById('confirmTransferBtn')?.addEventListener('click', executeTransfer);
});

// ── Onglets de la page ─────────────────────────────────────────────────────────
function initTransferTabs() {
  const container = document.getElementById('transferTabs');
  if (!container) return;

  container.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const targetPanel = tab.dataset.tab;

      container.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));

      tab.classList.add('active');
      const panel = document.querySelector(`[data-panel="${targetPanel}"]`);
      if (panel) panel.classList.add('active');
    });
  });
}

// ── Sélecteur de fréquence ─────────────────────────────────────────────────────
function initFrequencySelector() {
  const btns = document.querySelectorAll('.freq-btn');
  const input = document.getElementById('schFrequency');

  btns.forEach(btn => {
    btn.addEventListener('click', () => {
      btns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      if (input) input.value = btn.dataset.freq;
    });
  });
}

// ── Chargement du solde disponible ────────────────────────────────────────────
async function loadAvailableBalance() {
  try {
    const result = await apiFetch('/account/balance');
    if (!result || !result.ok) return;

    const balanceEl = document.getElementById('availableBalance');
    if (balanceEl) {
      balanceEl.textContent = formatCurrency(result.data.balance ?? 0);
    }
  } catch { /* silencieux */ }
}

// ── Formulaire de virement immédiat ───────────────────────────────────────────
function initInstantForm() {
  const form      = document.getElementById('instantForm');
  const errorBox  = document.getElementById('instantError');
  const btnText   = document.getElementById('instantBtnText');
  const spinner   = document.getElementById('instantSpinner');
  const btn       = document.getElementById('instantBtn');

  if (!form) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (errorBox) errorBox.style.display = 'none';

    const recipient    = document.getElementById('recipientEmail').value.trim();
    const amountStr    = document.getElementById('instantAmount').value;
    const description  = document.getElementById('instantDescription').value.trim();
    const amount       = parseFloat(amountStr);

    // Validations
    if (!recipient) {
      showFieldError(errorBox, 'Introduza o email ou IBAN do destinatário.');
      return;
    }
    if (!amount || amount <= 0) {
      showFieldError(errorBox, 'Introduza um montante válido.');
      return;
    }
    if (amount < 0.01) {
      showFieldError(errorBox, 'O montante mínimo é €0,01.');
      return;
    }

    // Préparer les données de confirmation
    pendingTransfer = { recipient, amount, description, type: 'instant' };
    showConfirmModal(recipient, amount, description);
  });
}

// ── Formulaire de virement programmé ──────────────────────────────────────────
function initScheduledForm() {
  const form      = document.getElementById('scheduledForm');
  const errorBox  = document.getElementById('scheduledError');
  const successBox = document.getElementById('scheduledSuccess');
  const btnText   = document.getElementById('scheduledBtnText');
  const spinner   = document.getElementById('scheduledSpinner');
  const btn       = document.getElementById('scheduledBtn');

  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (errorBox)   errorBox.style.display   = 'none';
    if (successBox) successBox.style.display = 'none';

    const recipient   = document.getElementById('schRecipient').value.trim();
    const amountStr   = document.getElementById('schAmount').value;
    const frequency   = document.getElementById('schFrequency').value;
    const startDate   = document.getElementById('schStartDate').value;
    const endDate     = document.getElementById('schEndDate').value;
    const description = document.getElementById('schDescription').value.trim();
    const amount      = parseFloat(amountStr);

    // Validations
    if (!recipient) {
      showFieldError(errorBox, 'Introduza o email ou IBAN do destinatário.');
      return;
    }
    if (!amount || amount <= 0) {
      showFieldError(errorBox, 'Introduza um montante válido.');
      return;
    }
    if (!startDate) {
      showFieldError(errorBox, 'Selecione uma data de início.');
      return;
    }

    // Désactiver le bouton
    btn.disabled = true;
    if (btnText)  btnText.style.display  = 'none';
    if (spinner)  spinner.style.display  = 'inline-block';

    try {
      const body = { recipient, amount, frequency, startDate, description };
      if (endDate) body.endDate = endDate;

      const result = await apiFetch('/transfers/scheduled', {
        method: 'POST',
        body: JSON.stringify(body),
      });

      if (!result || !result.ok) {
        showFieldError(errorBox, result?.data?.message || 'Erro ao programar transferência.');
        return;
      }

      // Succès
      if (successBox) {
        successBox.textContent = `✓ Transferência programada com sucesso! ${formatFrequency(frequency)} de ${formatCurrency(amount)} para ${recipient}.`;
        successBox.style.display = 'flex';
      }

      // Réinitialiser le formulaire
      form.reset();
      document.getElementById('schStartDate').value = new Date().toISOString().split('T')[0];
      document.querySelectorAll('.freq-btn').forEach(b => b.classList.remove('active'));
      document.querySelector('.freq-btn[data-freq="daily"]')?.classList.add('active');
      document.getElementById('schFrequency').value = 'daily';

      // Recharger la liste des programmés
      await loadScheduledTransfers();

    } catch (err) {
      showFieldError(errorBox, 'Erro de ligação. Tente novamente.');
    } finally {
      btn.disabled = false;
      if (btnText) btnText.style.display = '';
      if (spinner) spinner.style.display = 'none';
    }
  });
}

// ── Modal de confirmation ──────────────────────────────────────────────────────
function showConfirmModal(recipient, amount, description) {
  const detailsEl = document.getElementById('confirmDetails');
  if (!detailsEl) return;

  detailsEl.innerHTML = `
    <div class="confirm-row">
      <span class="confirm-row__label">Para</span>
      <span class="confirm-row__value">${recipient}</span>
    </div>
    <div class="confirm-row">
      <span class="confirm-row__label">Descrição</span>
      <span class="confirm-row__value">${description || '—'}</span>
    </div>
    <div class="confirm-row confirm-row--total">
      <span class="confirm-row__label">Montante total</span>
      <span class="confirm-row__value">${formatCurrency(amount)}</span>
    </div>
  `;

  openModal('confirmModalOverlay');
}

// ── Exécution du virement après confirmation ───────────────────────────────────
async function executeTransfer() {
  if (!pendingTransfer) return;

  const btn     = document.getElementById('confirmTransferBtn');
  const btnText = document.getElementById('confirmBtnText');
  const spinner = document.getElementById('confirmSpinner');
  const errorBox = document.getElementById('instantError');
  const successBox = document.getElementById('instantSuccess');

  btn.disabled = true;
  if (btnText)  btnText.style.display  = 'none';
  if (spinner)  spinner.style.display  = 'inline-block';

  try {
    const result = await apiFetch('/transfers/instant', {
      method: 'POST',
      body: JSON.stringify({
        recipient:    pendingTransfer.recipient,
        amount:       pendingTransfer.amount,
        description:  pendingTransfer.description,
      }),
    });

    closeModal('confirmModalOverlay');

    if (!result || !result.ok) {
      if (errorBox) {
        errorBox.textContent = result?.data?.message || 'Erro ao efetuar transferência.';
        errorBox.style.display = 'flex';
      }
      return;
    }

    // Succès
    if (successBox) {
      successBox.textContent = `✓ Transferência de ${formatCurrency(pendingTransfer.amount)} enviada com sucesso para ${pendingTransfer.recipient}!`;
      successBox.style.display = 'flex';
    }

    // Réinitialiser le formulaire
    document.getElementById('instantForm')?.reset();
    pendingTransfer = null;

    // Rafraîchir le solde et la liste
    await Promise.all([
      loadAvailableBalance(),
      loadRecentTransfers(),
    ]);

    showToast('Transferência enviada com sucesso!', 'success');

  } catch (err) {
    closeModal('confirmModalOverlay');
    if (errorBox) {
      errorBox.textContent = 'Erro de ligação. Tente novamente.';
      errorBox.style.display = 'flex';
    }
  } finally {
    btn.disabled = false;
    if (btnText) btnText.style.display = '';
    if (spinner) spinner.style.display = 'none';
  }
}

// ── Chargement des virements programmés ───────────────────────────────────────
async function loadScheduledTransfers() {
  const container  = document.getElementById('scheduledList');
  const countBadge = document.getElementById('scheduledCount');
  if (!container) return;

  try {
    const result = await apiFetch('/transfers/scheduled');
    if (!result || !result.ok) return;

    const transfers = result.data.transfers || [];
    if (countBadge) countBadge.textContent = transfers.length;

    if (transfers.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state__icon">⏱</div>
          <div class="empty-state__title">Sem transferências programadas</div>
          <div class="empty-state__desc">Crie uma transferência automática recorrente</div>
        </div>
      `;
      return;
    }

    container.innerHTML = transfers.map(t => `
      <div class="scheduled-item" id="scheduled-${t._id}">
        <div class="scheduled-item__icon">⏰</div>
        <div class="scheduled-item__info">
          <div class="scheduled-item__recipient">${t.recipient}</div>
          <div class="scheduled-item__freq">${formatFrequency(t.frequency)}</div>
        </div>
        <div class="scheduled-item__right">
          <div class="scheduled-item__amount">${formatCurrency(t.amount)}</div>
          <div class="scheduled-item__next">Próx: ${formatDate(t.nextExecution)}</div>
        </div>
        <button class="scheduled-item__delete" onclick="cancelScheduled('${t._id}')" title="Cancelar">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>
      </div>
    `).join('');

  } catch { /* silencieux */ }
}

// ── Annulation d'un virement programmé ────────────────────────────────────────
async function cancelScheduled(id) {
  if (!confirm('Tem a certeza que deseja cancelar esta transferência programada?')) return;

  try {
    const result = await apiFetch(`/transfers/scheduled/${id}`, { method: 'DELETE' });
    if (!result || !result.ok) {
      showToast('Erro ao cancelar. Tente novamente.', 'error');
      return;
    }

    showToast('Transferência programada cancelada.', 'success');
    await loadScheduledTransfers();
  } catch {
    showToast('Erro de ligação.', 'error');
  }
}

// ── Chargement des virements récents ──────────────────────────────────────────
async function loadRecentTransfers() {
  const container = document.getElementById('recentTransfersList');
  if (!container) return;

  try {
    const result = await apiFetch('/transactions?type=transfer&limit=5');
    if (!result || !result.ok) return;

    const txs = result.data.transactions || [];

    if (txs.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="padding:24px;">
          <div class="empty-state__title">Sem transferências recentes</div>
        </div>
      `;
      return;
    }

    container.innerHTML = txs.map(tx => buildTxItem(tx)).join('');
  } catch { /* silencieux */ }
}

// ── Utilitaires ───────────────────────────────────────────────────────────────

/**
 * Traduit la fréquence en portugais
 */
function formatFrequency(freq) {
  const map = {
    daily:   'Diária',
    weekly:  'Semanal',
    monthly: 'Mensal',
  };
  return map[freq] || freq;
}

/**
 * Affiche une erreur dans un champ d'alerte
 */
function showFieldError(el, message) {
  if (!el) return;
  el.textContent = message;
  el.style.display = 'flex';
}
