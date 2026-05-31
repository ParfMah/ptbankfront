/**
 * AtlânticoPay — JavaScript de la page profil & sécurité
 * Fichier : js/profile.js
 * Gère : affichage profil, édition, changement mdp, 2FA TOTP
 */

document.addEventListener('DOMContentLoaded', async () => {
  await loadProfile();
  initEditProfile();
  initChangePassword();
  init2FA();
});

// ── Chargement du profil ──────────────────────────────────────────────────────
async function loadProfile() {
  try {
    const result = await apiFetch('/account/profile');
    if (!result || !result.ok) return;

    const u = result.data.user;

    // Carte latérale
    document.getElementById('profileAvatar')?.setAttribute('data-initials', getInitials(u.firstName, u.lastName));
    const avatarEl = document.getElementById('profileAvatar');
    if (avatarEl) avatarEl.textContent = getInitials(u.firstName, u.lastName);

    const nameEl  = document.getElementById('profileName');
    const emailEl = document.getElementById('profileEmailDisplay');
    if (nameEl)  nameEl.textContent  = `${u.firstName} ${u.lastName}`;
    if (emailEl) emailEl.textContent = u.email;

    // Stats
    document.getElementById('pStatBalance')?.setAttribute('data-v', '');
    const statBalance = document.getElementById('pStatBalance');
    const statTx      = document.getElementById('pStatTx');
    const statSince   = document.getElementById('pStatSince');
    if (statBalance) statBalance.textContent = formatCurrency(result.data.balance ?? 0);
    if (statTx)      statTx.textContent      = result.data.transactionCount ?? '—';
    if (statSince)   statSince.textContent   = new Date(u.createdAt).toLocaleDateString('pt-PT', { month: 'short', year: 'numeric' });

    // Infos du panneau de droite
    document.getElementById('infoName')?.setAttribute('data', '');
    setVal('infoName',  `${u.firstName} ${u.lastName}`);
    setVal('infoEmail', u.email);
    setVal('infoPhone', u.phone || '—');
    setVal('infoSince', new Date(u.createdAt).toLocaleDateString('pt-PT', { day: '2-digit', month: 'long', year: 'numeric' }));

    // Pré-remplir les champs d'édition
    const editFirst = document.getElementById('editFirstName');
    const editLast  = document.getElementById('editLastName');
    const editPhone = document.getElementById('editPhone');
    if (editFirst) editFirst.value = u.firstName || '';
    if (editLast)  editLast.value  = u.lastName  || '';
    if (editPhone) editPhone.value = u.phone     || '';

    // État du 2FA
    update2FAState(u.twoFactorEnabled);

    // Badge admin
    if (u.role === 'admin' || u.role === 'superadmin') {
      const badges = document.getElementById('profileBadges');
      if (badges) badges.innerHTML += `<span class="badge badge-coral">Administrador</span>`;
    }

  } catch { showToast('Erro ao carregar perfil.', 'error'); }
}

function setVal(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

// ── Édition du profil ─────────────────────────────────────────────────────────
function initEditProfile() {
  const editBtn   = document.getElementById('editProfileBtn');
  const cancelBtn = document.getElementById('cancelEditBtn');
  const saveBtn   = document.getElementById('saveProfileBtn');
  const viewMode  = document.getElementById('profileViewMode');
  const editMode  = document.getElementById('profileEditMode');

  editBtn?.addEventListener('click', () => {
    viewMode.style.display = 'none';
    editMode.style.display = 'block';
    editBtn.style.display  = 'none';
  });

  cancelBtn?.addEventListener('click', () => {
    viewMode.style.display = 'block';
    editMode.style.display = 'none';
    editBtn.style.display  = '';
    document.getElementById('profileError')?.setAttribute('style', 'display:none;');
  });

  saveBtn?.addEventListener('click', async () => {
    const errBox     = document.getElementById('profileError');
    const successBox = document.getElementById('profileSuccess');
    const btnText    = document.getElementById('saveProfileText');
    const spinner    = document.getElementById('saveProfileSpinner');

    if (errBox)     errBox.style.display     = 'none';
    if (successBox) successBox.style.display = 'none';

    const firstName = document.getElementById('editFirstName')?.value.trim();
    const lastName  = document.getElementById('editLastName')?.value.trim();
    const phone     = document.getElementById('editPhone')?.value.trim();

    if (!firstName || !lastName) {
      if (errBox) { errBox.textContent = 'Nome e apelido são obrigatórios.'; errBox.style.display = 'flex'; }
      return;
    }

    saveBtn.disabled = true;
    if (btnText) btnText.style.display = 'none';
    if (spinner) spinner.style.display = 'inline-block';

    try {
      const result = await apiFetch('/account/profile', {
        method: 'PATCH',
        body: JSON.stringify({ firstName, lastName, phone }),
      });

      if (!result || !result.ok) {
        if (errBox) { errBox.textContent = result?.data?.message || 'Erro ao guardar.'; errBox.style.display = 'flex'; }
        return;
      }

      // Atualizar o localStorage
      const user = getUser();
      if (user) {
        user.firstName = firstName;
        user.lastName  = lastName;
        localStorage.setItem('ap_user', JSON.stringify(user));
      }

      // Atualizar a vista
      setVal('infoName',  `${firstName} ${lastName}`);
      setVal('infoPhone', phone || '—');
      const nameEl = document.getElementById('profileName');
      if (nameEl) nameEl.textContent = `${firstName} ${lastName}`;
      const avatarEl = document.getElementById('profileAvatar');
      if (avatarEl) avatarEl.textContent = getInitials(firstName, lastName);
      const sidebarAvatar = document.getElementById('sidebarAvatar');
      if (sidebarAvatar) sidebarAvatar.textContent = getInitials(firstName, lastName);
      const sidebarName = document.getElementById('sidebarName');
      if (sidebarName) sidebarName.textContent = `${firstName} ${lastName}`;

      if (successBox) { successBox.textContent = '✓ Perfil atualizado com sucesso!'; successBox.style.display = 'flex'; }

      setTimeout(() => {
        viewMode.style.display = 'block';
        editMode.style.display = 'none';
        editBtn.style.display  = '';
        if (successBox) successBox.style.display = 'none';
      }, 1500);

    } catch {
      if (errBox) { errBox.textContent = 'Erro de ligação.'; errBox.style.display = 'flex'; }
    } finally {
      saveBtn.disabled = false;
      if (btnText) btnText.style.display = '';
      if (spinner) spinner.style.display = 'none';
    }
  });
}

// ── Changement de mot de passe ────────────────────────────────────────────────
function initChangePassword() {
  document.getElementById('changePassBtn')?.addEventListener('click', async () => {
    const errBox     = document.getElementById('passError');
    const successBox = document.getElementById('passSuccess');
    const btnText    = document.getElementById('changePassText');
    const spinner    = document.getElementById('changePassSpinner');
    const btn        = document.getElementById('changePassBtn');

    if (errBox)     errBox.style.display     = 'none';
    if (successBox) successBox.style.display = 'none';

    const current  = document.getElementById('currentPassword')?.value;
    const newPass  = document.getElementById('newPasswordProf')?.value;
    const confirm  = document.getElementById('confirmPasswordProf')?.value;

    if (!current || !newPass || !confirm) {
      if (errBox) { errBox.textContent = 'Preencha todos os campos.'; errBox.style.display = 'flex'; }
      return;
    }
    if (newPass.length < 8) {
      if (errBox) { errBox.textContent = 'A nova palavra-passe deve ter pelo menos 8 caracteres.'; errBox.style.display = 'flex'; }
      return;
    }
    if (newPass !== confirm) {
      if (errBox) { errBox.textContent = 'As palavras-passe não coincidem.'; errBox.style.display = 'flex'; }
      return;
    }

    btn.disabled = true;
    if (btnText) btnText.style.display = 'none';
    if (spinner) spinner.style.display = 'inline-block';

    try {
      const result = await apiFetch('/account/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword: current, newPassword: newPass, confirmPassword: confirm }),
      });

      if (!result || !result.ok) {
        if (errBox) { errBox.textContent = result?.data?.message || 'Palavra-passe atual incorreta.'; errBox.style.display = 'flex'; }
        return;
      }

      if (successBox) { successBox.textContent = '✓ Palavra-passe atualizada com sucesso!'; successBox.style.display = 'flex'; }
      document.getElementById('currentPassword').value  = '';
      document.getElementById('newPasswordProf').value  = '';
      document.getElementById('confirmPasswordProf').value = '';

    } catch {
      if (errBox) { errBox.textContent = 'Erro de ligação.'; errBox.style.display = 'flex'; }
    } finally {
      btn.disabled = false;
      if (btnText) btnText.style.display = '';
      if (spinner) spinner.style.display = 'none';
    }
  });
}

// ── Gestion du 2FA ────────────────────────────────────────────────────────────
function init2FA() {
  // Bouton activer 2FA
  document.getElementById('enable2FABtn')?.addEventListener('click', start2FASetup);

  // Bouton annuler configuration
  document.getElementById('cancel2FABtn')?.addEventListener('click', () => {
    show2FAState('disabled');
  });

  // Bouton vérifier et activer
  document.getElementById('verify2FABtn')?.addEventListener('click', verify2FA);

  // Bouton désactiver
  document.getElementById('disable2FABtn')?.addEventListener('click', disable2FA);
}

/**
 * Met à jour l'affichage selon l'état du 2FA
 */
function update2FAState(enabled) {
  const badge = document.getElementById('twoFAStatusBadge');
  if (badge) {
    badge.className  = `badge ${enabled ? 'badge-success' : 'badge-error'}`;
    badge.textContent = enabled ? 'Ativo' : 'Inativo';
  }
  show2FAState(enabled ? 'enabled' : 'disabled');
}

function show2FAState(state) {
  document.getElementById('twoFADisabled').style.display = state === 'disabled' ? 'block' : 'none';
  document.getElementById('twoFASetup').style.display    = state === 'setup'    ? 'block' : 'none';
  document.getElementById('twoFAEnabled').style.display  = state === 'enabled'  ? 'block' : 'none';
}

/**
 * Démarre la configuration du 2FA : demande le QR Code au backend
 */
async function start2FASetup() {
  show2FAState('setup');

  try {
    const result = await apiFetch('/auth/2fa/setup', { method: 'POST' });
    if (!result || !result.ok) {
      showToast('Erro ao iniciar configuração 2FA.', 'error');
      show2FAState('disabled');
      return;
    }

    const { qrCodeUrl, secret } = result.data;

    // Afficher le QR code (image base64 retournée par le backend)
    const qrEl = document.getElementById('twoFAQrCode');
    if (qrEl && qrCodeUrl) {
      qrEl.innerHTML = `<img src="${qrCodeUrl}" alt="QR Code 2FA" style="width:100%;height:100%;border-radius:8px;" />`;
    }

    // Afficher la clé secrète
    const secretEl = document.getElementById('twoFASecret');
    if (secretEl && secret) {
      secretEl.textContent = secret.match(/.{1,4}/g)?.join(' ') || secret;
      secretEl.dataset.raw = secret;
    }

  } catch {
    showToast('Erro de ligação.', 'error');
    show2FAState('disabled');
  }
}

/**
 * Copie la clé secrète dans le presse-papiers
 */
async function copySecret() {
  const secretEl = document.getElementById('twoFASecret');
  const raw      = secretEl?.dataset.raw || secretEl?.textContent?.replace(/\s/g, '');
  if (!raw) return;
  try {
    await navigator.clipboard.writeText(raw);
    showToast('Chave copiada!', 'success');
  } catch { showToast('Não foi possível copiar.', 'error'); }
}

/**
 * Vérifie le code TOTP et active le 2FA
 */
async function verify2FA() {
  const code     = document.getElementById('twoFAVerifyCode')?.value.trim();
  const errBox   = document.getElementById('twoFASetupError');
  const btnText  = document.getElementById('verify2FAText');
  const spinner  = document.getElementById('verify2FASpinner');
  const btn      = document.getElementById('verify2FABtn');

  if (errBox) errBox.style.display = 'none';

  if (!code || code.length !== 6) {
    if (errBox) { errBox.textContent = 'Introduza o código de 6 dígitos.'; errBox.style.display = 'flex'; }
    return;
  }

  btn.disabled = true;
  if (btnText) btnText.style.display = 'none';
  if (spinner) spinner.style.display = 'inline-block';

  try {
    const result = await apiFetch('/auth/2fa/verify', {
      method: 'POST',
      body: JSON.stringify({ token: code }),
    });

    if (!result || !result.ok) {
      if (errBox) { errBox.textContent = 'Código inválido. Verifique a aplicação autenticadora.'; errBox.style.display = 'flex'; }
      return;
    }

    showToast('2FA ativado com sucesso!', 'success');
    update2FAState(true);
    // Atualizar dados locais
    const user = getUser();
    if (user) { user.twoFactorEnabled = true; localStorage.setItem('ap_user', JSON.stringify(user)); }

  } catch {
    if (errBox) { errBox.textContent = 'Erro de ligação.'; errBox.style.display = 'flex'; }
  } finally {
    btn.disabled = false;
    if (btnText) btnText.style.display = '';
    if (spinner) spinner.style.display = 'none';
  }
}

/**
 * Désactive le 2FA avec confirmation par code TOTP
 */
async function disable2FA() {
  const code     = document.getElementById('disable2FACode')?.value.trim();
  const errBox   = document.getElementById('disable2FAError');
  const btnText  = document.getElementById('disable2FAText');
  const spinner  = document.getElementById('disable2FASpinner');
  const btn      = document.getElementById('disable2FABtn');

  if (errBox) errBox.style.display = 'none';

  if (!code || code.length !== 6) {
    if (errBox) { errBox.textContent = 'Introduza o código 2FA para confirmar.'; errBox.style.display = 'flex'; }
    return;
  }

  btn.disabled = true;
  if (btnText) btnText.style.display = 'none';
  if (spinner) spinner.style.display = 'inline-block';

  try {
    const result = await apiFetch('/auth/2fa/disable', {
      method: 'POST',
      body: JSON.stringify({ token: code }),
    });

    if (!result || !result.ok) {
      if (errBox) { errBox.textContent = 'Código inválido ou sessão expirada.'; errBox.style.display = 'flex'; }
      return;
    }

    showToast('2FA desativado.', 'info');
    update2FAState(false);
    const user = getUser();
    if (user) { user.twoFactorEnabled = false; localStorage.setItem('ap_user', JSON.stringify(user)); }

  } catch {
    if (errBox) { errBox.textContent = 'Erro de ligação.'; errBox.style.display = 'flex'; }
  } finally {
    btn.disabled = false;
    if (btnText) btnText.style.display = '';
    if (spinner) spinner.style.display = 'none';
  }
}
