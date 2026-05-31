/**
 * AtlânticoPay — JavaScript partagé de toutes les pages de l'application
 * Fichier : js/app.js
 * Gère : sidebar mobile, topbar, garde d'authentification, chargement du profil
 */

// ── Garde d'authentification ──────────────────────────────────────────────────
// Toutes les pages de l'application nécessitent une connexion
document.addEventListener('DOMContentLoaded', () => {
  if (!requireAuth()) return;

  initSidebar();
  initTopbar();
  loadUserInSidebar();
  showAdminLinkIfNeeded();
});

// ── Initialisation de la sidebar ──────────────────────────────────────────────
function initSidebar() {
  const sidebar  = document.getElementById('sidebar');
  const overlay  = document.getElementById('sidebarOverlay');
  const burger   = document.getElementById('topbarBurger');

  if (!sidebar) return;

  // Ouvrir/fermer la sidebar mobile
  burger?.addEventListener('click', () => {
    sidebar.classList.toggle('open');
    overlay.classList.toggle('active');
  });

  overlay?.addEventListener('click', () => {
    sidebar.classList.remove('open');
    overlay.classList.remove('active');
  });

  // Fermer au clic sur un lien (mobile)
  sidebar.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
      if (window.innerWidth < 1024) {
        sidebar.classList.remove('open');
        overlay.classList.remove('active');
      }
    });
  });
}

// ── Initialisation de la topbar ───────────────────────────────────────────────
function initTopbar() {
  const greetingEl = document.getElementById('topbarGreeting');
  if (!greetingEl) return;

  const user = getUser();
  const hour = new Date().getHours();
  let greeting = 'Olá';
  if (hour >= 5  && hour < 12) greeting = 'Bom dia';
  else if (hour >= 12 && hour < 18) greeting = 'Boa tarde';
  else greeting = 'Boa noite';

  const name = user?.firstName || 'Utilizador';
  greetingEl.textContent = `${greeting}, ${name} 👋`;

  // Bouton dépôt rapide dans la topbar
  const quickDepositBtn = document.getElementById('quickDepositBtn');
  if (quickDepositBtn) {
    quickDepositBtn.addEventListener('click', () => {
      openModal('depositModalOverlay');
    });
  }
}

// ── Chargement des infos utilisateur dans la sidebar ─────────────────────────
function loadUserInSidebar() {
  const user = getUser();
  if (!user) return;

  const avatarEl = document.getElementById('sidebarAvatar');
  const nameEl   = document.getElementById('sidebarName');
  const emailEl  = document.getElementById('sidebarEmail');

  if (avatarEl) avatarEl.textContent = getInitials(user.firstName, user.lastName);
  if (nameEl)   nameEl.textContent   = `${user.firstName || ''} ${user.lastName || ''}`.trim();
  if (emailEl)  emailEl.textContent  = user.email || '';
}

// ── Afficher le lien admin si l'utilisateur est admin ────────────────────────
function showAdminLinkIfNeeded() {
  const user = getUser();
  if (!user) return;
  if (user.role === 'admin' || user.role === 'superadmin') {
    document.querySelectorAll('.nav-item--admin').forEach(el => {
      el.style.display = 'flex';
    });
  }
}

// ── Utilitaires modales ───────────────────────────────────────────────────────

/**
 * Ouvre une modale par son ID d'overlay
 * @param {string} overlayId
 */
function openModal(overlayId) {
  const overlay = document.getElementById(overlayId);
  if (overlay) {
    overlay.classList.add('active');
    document.body.style.overflow = 'hidden';
  }
}

/**
 * Ferme une modale par son ID d'overlay
 * @param {string} overlayId
 */
function closeModal(overlayId) {
  const overlay = document.getElementById(overlayId);
  if (overlay) {
    overlay.classList.remove('active');
    document.body.style.overflow = '';
  }
}

// Fermer les modales au clic sur l'overlay
document.addEventListener('click', (e) => {
  if (e.target.classList.contains('modal-overlay')) {
    closeModal(e.target.id);
  }
});

// Fermer les modales avec la touche Escape
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-overlay.active').forEach(overlay => {
      closeModal(overlay.id);
    });
  }
});

// Boutons de fermeture des modales
document.addEventListener('click', (e) => {
  const closeBtn = e.target.closest('.modal-close');
  if (closeBtn) {
    const modal = closeBtn.closest('.modal-overlay');
    if (modal) closeModal(modal.id);
  }
});

// ── Gestion des onglets (tabs) ────────────────────────────────────────────────

/**
 * Initialise les onglets dans un conteneur
 * @param {string} containerId - ID du conteneur parent
 */
function initTabs(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const targetPanel = tab.dataset.tab;

      // Désactiver tous les onglets et panneaux
      container.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      container.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));

      // Activer l'onglet et le panneau cliqués
      tab.classList.add('active');
      const panel = container.querySelector(`[data-panel="${targetPanel}"]`);
      if (panel) panel.classList.add('active');
    });
  });
}

// ── Formater les types de transaction pour l'affichage ───────────────────────

/**
 * Retourne l'icône et la couleur selon le type de transaction
 * @param {string} type - Type de transaction
 * @param {number} amount - Montant (positif = crédit)
 */
function getTxDisplay(type, amount) {
  const isCredit = amount > 0;

  const icons = {
    deposit:       { icon: '💳', bg: 'rgba(0,200,150,0.1)',  color: 'var(--mint)' },
    transfer_out:  { icon: '↑',  bg: 'rgba(255,92,56,0.1)',  color: 'var(--coral)' },
    transfer_in:   { icon: '↓',  bg: 'rgba(0,200,150,0.1)',  color: 'var(--mint)' },
    loan_credit:   { icon: '🏦', bg: 'rgba(255,201,71,0.1)', color: 'var(--gold)' },
    loan_repay:    { icon: '💸', bg: 'rgba(255,92,56,0.1)',  color: 'var(--coral)' },
    admin_credit:  { icon: '+',  bg: 'rgba(0,200,150,0.1)',  color: 'var(--mint)' },
    admin_debit:   { icon: '-',  bg: 'rgba(255,92,56,0.1)',  color: 'var(--coral)' },
  };

  return icons[type] || (isCredit
    ? { icon: '↓', bg: 'rgba(0,200,150,0.1)',  color: 'var(--mint)' }
    : { icon: '↑', bg: 'rgba(255,92,56,0.1)',  color: 'var(--coral)' }
  );
}

/**
 * Construit un élément HTML pour une transaction
 * @param {object} tx - Objet transaction de l'API
 */
function buildTxItem(tx) {
  const isCredit  = tx.amount > 0;
  const display   = getTxDisplay(tx.type, tx.amount);
  const amountStr = formatCurrency(Math.abs(tx.amount));
  const dateStr   = formatDate(tx.createdAt || tx.date);

  // Libellé selon le type
  const labels = {
    deposit:      'Depósito',
    transfer_out: `Transferência para ${tx.recipientName || tx.recipient || '—'}`,
    transfer_in:  `Transferência de ${tx.senderName || tx.sender || '—'}`,
    loan_credit:  'Empréstimo creditado',
    loan_repay:   'Reembolso de empréstimo',
    admin_credit: 'Crédito administrativo',
    admin_debit:  'Débito administrativo',
  };
  const label = labels[tx.type] || tx.description || 'Movimento';

  return `
    <div class="tx-item">
      <div class="tx-icon" style="background:${display.bg};color:${display.color};">
        ${display.icon}
      </div>
      <div class="tx-info">
        <div class="tx-name">${label}</div>
        <div class="tx-date">${dateStr}</div>
      </div>
      <div class="tx-amount ${isCredit ? 'tx-amount--credit' : 'tx-amount--debit'}">
        ${isCredit ? '+' : '-'}${amountStr}
      </div>
    </div>
  `;
}
