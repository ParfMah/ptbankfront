/**
 * AtlânticoPay — JavaScript de la page des relevés PDF
 * Fichier : js/statements.js
 */

let selectedPreset = 'month'; // Période par défaut

document.addEventListener('DOMContentLoaded', () => {
  initPresets();
  document.getElementById('generateStmtBtn')?.addEventListener('click', generateStatement);
  loadStatementHistory();
});

// ── Gestion des périodes pré-définies ────────────────────────────────────────
function initPresets() {
  document.querySelectorAll('.stmt-preset').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.stmt-preset').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedPreset = btn.dataset.preset;

      const customDates = document.getElementById('customDates');
      if (customDates) {
        customDates.style.display = selectedPreset === 'custom' ? 'flex' : 'none';
      }

      // Pré-remplir les dates selon la période choisie
      if (selectedPreset !== 'custom') prefillDates(selectedPreset);
    });
  });

  // Initialiser avec le mois en cours
  prefillDates('month');
}

/**
 * Pré-remplit les champs de date selon le preset
 */
function prefillDates(preset) {
  const now   = new Date();
  let start   = new Date();

  switch (preset) {
    case 'month':
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    case '3months':
      start = new Date(now); start.setMonth(start.getMonth() - 3);
      break;
    case '6months':
      start = new Date(now); start.setMonth(start.getMonth() - 6);
      break;
    case 'year':
      start = new Date(now.getFullYear(), 0, 1);
      break;
  }

  const fmt = d => d.toISOString().split('T')[0];
  const startInput = document.getElementById('stmtStartDate');
  const endInput   = document.getElementById('stmtEndDate');
  if (startInput) startInput.value = fmt(start);
  if (endInput)   endInput.value   = fmt(now);
}

// ── Génération du relevé PDF ──────────────────────────────────────────────────
async function generateStatement() {
  const btn      = document.getElementById('generateStmtBtn');
  const btnText  = document.getElementById('stmtBtnText');
  const spinner  = document.getElementById('stmtSpinner');
  const errorBox = document.getElementById('stmtError');

  if (errorBox) errorBox.style.display = 'none';

  const startDate = document.getElementById('stmtStartDate')?.value;
  const endDate   = document.getElementById('stmtEndDate')?.value;

  if (!startDate || !endDate) {
    if (errorBox) { errorBox.textContent = 'Selecione um período válido.'; errorBox.style.display = 'flex'; }
    return;
  }

  if (new Date(startDate) > new Date(endDate)) {
    if (errorBox) { errorBox.textContent = 'A data de início deve ser anterior à data de fim.'; errorBox.style.display = 'flex'; }
    return;
  }

  btn.disabled = true;
  if (btnText) btnText.style.display = 'none';
  if (spinner) spinner.style.display = 'inline-block';

  try {
    // Demande au backend de générer le PDF — retourne un blob
    const token = getToken();
    const response = await fetch(`${API_BASE}/statements/generate?startDate=${startDate}&endDate=${endDate}`, {
      headers: { 'Authorization': `Bearer ${token}` },
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.message || 'Erro ao gerar extrato');
    }

    // Déclencher le téléchargement du PDF
    const blob     = await response.blob();
    const url      = window.URL.createObjectURL(blob);
    const a        = document.createElement('a');
    a.href         = url;
    a.download     = `extrato-atlanticopay-${startDate}-${endDate}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);

    showToast('Extrato gerado e descarregado com sucesso!', 'success');
    loadStatementHistory(); // Actualiser l'historique

  } catch (err) {
    if (errorBox) { errorBox.textContent = err.message || 'Erro ao gerar extrato.'; errorBox.style.display = 'flex'; }
  } finally {
    btn.disabled = false;
    if (btnText) btnText.style.display = '';
    if (spinner) spinner.style.display = 'none';
  }
}

// ── Historique des relevés générés ───────────────────────────────────────────
async function loadStatementHistory() {
  const container = document.getElementById('stmtHistory');
  if (!container) return;

  try {
    const result = await apiFetch('/statements/history');
    if (!result || !result.ok) return;

    const statements = result.data.statements || [];

    if (!statements.length) return; // Garder état vide

    container.innerHTML = statements.map(stmt => `
      <div class="stmt-history-item">
        <div class="stmt-history-icon">📄</div>
        <div class="stmt-history-info">
          <div class="stmt-history-period">
            ${new Date(stmt.startDate).toLocaleDateString('pt-PT')} – ${new Date(stmt.endDate).toLocaleDateString('pt-PT')}
          </div>
          <div class="stmt-history-date">Gerado em ${formatDate(stmt.createdAt)}</div>
        </div>
        <a href="${API_BASE}/statements/download/${stmt._id}"
           class="stmt-history-download"
           target="_blank"
           onclick="addAuthHeader(event, this)">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/>
            <polyline points="7 10 12 15 17 10"/>
            <line x1="12" y1="15" x2="12" y2="3"/>
          </svg>
          Descarregar
        </a>
      </div>
    `).join('');

  } catch { /* silencioso */ }
}

/**
 * Ajoute l'en-tête d'autorisation aux liens de téléchargement
 * Redirige vers une URL signée avec le token
 */
function addAuthHeader(e, link) {
  e.preventDefault();
  const token = getToken();
  const url   = link.href + (link.href.includes('?') ? '&' : '?') + `token=${token}`;
  window.open(url, '_blank');
}
