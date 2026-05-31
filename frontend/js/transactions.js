/**
 * AtlânticoPay — JavaScript de la page des mouvements
 * Fichier : js/transactions.js
 */

let currentPage = 1;
let totalPages  = 1;
let allTx       = [];   // Cache local pour la recherche/filtrage

document.addEventListener('DOMContentLoaded', () => {
  // Écouter les filtres
  document.getElementById('txSearch')?.addEventListener('input',       debounce(applyFilters, 350));
  document.getElementById('txTypeFilter')?.addEventListener('change',  applyFilters);
  document.getElementById('txPeriodFilter')?.addEventListener('change', () => { currentPage = 1; loadTransactions(); });

  // Pagination
  document.getElementById('txPrevBtn')?.addEventListener('click', () => { if (currentPage > 1) { currentPage--; loadTransactions(); } });
  document.getElementById('txNextBtn')?.addEventListener('click', () => { if (currentPage < totalPages) { currentPage++; loadTransactions(); } });

  loadTransactions();
});

// ── Chargement des transactions ───────────────────────────────────────────────
async function loadTransactions() {
  const period = document.getElementById('txPeriodFilter')?.value || '30';
  const type   = document.getElementById('txTypeFilter')?.value  || '';

  try {
    let url = `/transactions?page=${currentPage}&limit=20`;
    if (period !== 'all') url += `&days=${period}`;
    if (type)             url += `&type=${type}`;

    const result = await apiFetch(url);
    if (!result || !result.ok) return;

    allTx        = result.data.transactions || [];
    totalPages   = result.data.totalPages   || 1;
    currentPage  = result.data.currentPage  || 1;

    renderSummary(result.data.summary);
    renderTransactions(allTx);
    renderPagination();

  } catch { showToast('Erro ao carregar movimentos.', 'error'); }
}

// ── Filtrage local (recherche) ────────────────────────────────────────────────
function applyFilters() {
  const search = (document.getElementById('txSearch')?.value || '').toLowerCase();
  const type   =  document.getElementById('txTypeFilter')?.value || '';

  let filtered = allTx;
  if (search) {
    filtered = filtered.filter(tx => {
      const label = (tx.description || tx.recipientName || tx.senderName || tx.type || '').toLowerCase();
      return label.includes(search);
    });
  }
  if (type) filtered = filtered.filter(tx => tx.type === type);

  renderTransactions(filtered);
}

// ── Rendu du résumé ───────────────────────────────────────────────────────────
function renderSummary(summary) {
  if (!summary) return;
  const inEl    = document.getElementById('summaryIn');
  const outEl   = document.getElementById('summaryOut');
  const countEl = document.getElementById('summaryCount');
  if (inEl)    inEl.textContent    = formatCurrency(summary.totalIn    || 0);
  if (outEl)   outEl.textContent   = formatCurrency(summary.totalOut   || 0);
  if (countEl) countEl.textContent = summary.count ?? allTx.length;
}

// ── Rendu de la liste groupée par date ────────────────────────────────────────
function renderTransactions(transactions) {
  const container = document.getElementById('txList');
  if (!container) return;

  if (!transactions.length) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state__icon">📭</div>
        <div class="empty-state__title">Sem movimentos encontrados</div>
        <div class="empty-state__desc">Tente alterar os filtros ou o período selecionado</div>
      </div>`;
    return;
  }

  // Grouper par date (jour)
  const groups = {};
  transactions.forEach(tx => {
    const d = new Date(tx.createdAt || tx.date);
    const key = d.toLocaleDateString('pt-PT', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
    if (!groups[key]) groups[key] = [];
    groups[key].push(tx);
  });

  container.innerHTML = Object.entries(groups).map(([date, txs]) => `
    <div class="tx-group">
      <div class="tx-group__date">${date}</div>
      ${txs.map(tx => buildTxItem(tx)).join('')}
    </div>
  `).join('');
}

// ── Rendu de la pagination ────────────────────────────────────────────────────
function renderPagination() {
  const paginationEl = document.getElementById('txPagination');
  const prevBtn      = document.getElementById('txPrevBtn');
  const nextBtn      = document.getElementById('txNextBtn');
  const infoEl       = document.getElementById('txPageInfo');

  if (!paginationEl) return;

  if (totalPages <= 1) { paginationEl.style.display = 'none'; return; }

  paginationEl.style.display = 'flex';
  if (prevBtn) prevBtn.disabled = currentPage <= 1;
  if (nextBtn) nextBtn.disabled = currentPage >= totalPages;
  if (infoEl)  infoEl.textContent = `Página ${currentPage} de ${totalPages}`;
}

// ── Utilitaire debounce ───────────────────────────────────────────────────────
function debounce(fn, delay) {
  let timer;
  return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), delay); };
}
