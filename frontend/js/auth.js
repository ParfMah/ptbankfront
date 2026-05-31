/**
 * AtlânticoPay — Logique JavaScript de toutes les pages d'authentification
 * Fichier : js/auth.js
 * Gère : login, register, forgot password, reset password, verify email
 */

// ══════════════════════════════════════════════════════════════════
// PAGE DE LOGIN
// ══════════════════════════════════════════════════════════════════

function initLoginPage() {
  // Si déjà connecté → rediriger vers le dashboard
  if (getToken()) {
    window.location.href = 'dashboard.html';
    return;
  }

  const form        = document.getElementById('loginForm');
  const errorBox    = document.getElementById('loginError');
  const successBox  = document.getElementById('loginSuccess');
  const btnText     = document.getElementById('loginBtnText');
  const btnSpinner  = document.getElementById('loginSpinner');
  const btn         = document.getElementById('loginBtn');
  const twoFAGroup  = document.getElementById('twoFAGroup');

  if (!form) return;

  // Bascule visibilité du mot de passe
  initPasswordToggle('loginPassword', 'togglePassword');

  // Soumission du formulaire
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert(errorBox);
    hideAlert(successBox);

    const email    = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    const twoFA    = document.getElementById('twoFACode')?.value.trim();

    // Validation basique côté client
    if (!email || !password) {
      showAlert(errorBox, 'Por favor preencha todos os campos.');
      return;
    }

    setLoading(btn, btnText, btnSpinner, true);

    try {
      const body = { email, password };
      if (twoFA) body.twoFactorCode = twoFA;

      const result = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify(body),
      });

      if (!result) return;
      const { ok, data } = result;

      if (!ok) {
        // Si 2FA requis → afficher le champ
        if (data.requiresTwoFactor) {
          if (twoFAGroup) twoFAGroup.style.display = 'block';
          showAlert(errorBox, 'Introduza o código 2FA da sua aplicação autenticadora.');
          return;
        }
        showAlert(errorBox, data.message || 'Credenciais inválidas. Tente novamente.');
        return;
      }

      // Stocker le token et les infos utilisateur
      localStorage.setItem('ap_token', data.token);
      localStorage.setItem('ap_user', JSON.stringify(data.user));

      showAlert(successBox, 'Sessão iniciada com sucesso. A redirecionar...', 'success');

      // Rediriger selon le rôle
      setTimeout(() => {
        if (data.user?.role === 'admin' || data.user?.role === 'superadmin') {
          window.location.href = 'admin.html';
        } else {
          window.location.href = 'dashboard.html';
        }
      }, 800);

    } catch (err) {
      showAlert(errorBox, 'Erro de ligação. Verifique a sua internet e tente novamente.');
    } finally {
      setLoading(btn, btnText, btnSpinner, false);
    }
  });
}

// ══════════════════════════════════════════════════════════════════
// PAGE D'INSCRIPTION
// ══════════════════════════════════════════════════════════════════

function initRegisterPage() {
  if (getToken()) {
    window.location.href = 'dashboard.html';
    return;
  }

  const form         = document.getElementById('registerForm');
  const errorBox     = document.getElementById('registerError');
  const successBox   = document.getElementById('registerSuccess');
  const btnText      = document.getElementById('registerBtnText');
  const btnSpinner   = document.getElementById('registerSpinner');
  const btn          = document.getElementById('registerBtn');
  const step1        = document.getElementById('step1');
  const step2        = document.getElementById('step2');
  const nextBtn      = document.getElementById('nextStepBtn');
  const backBtn      = document.getElementById('backStepBtn');
  const progressFill = document.getElementById('progressFill');
  const stepLabel    = document.getElementById('stepLabel');

  if (!form) return;

  // Passage au passo 2
  nextBtn?.addEventListener('click', () => {
    const firstName = document.getElementById('firstName').value.trim();
    const lastName  = document.getElementById('lastName').value.trim();
    const email     = document.getElementById('regEmail').value.trim();
    const phone     = document.getElementById('phone').value.trim();

    hideAlert(errorBox);

    if (!firstName || !lastName) {
      showAlert(errorBox, 'Introduza o seu nome e apelido.');
      return;
    }
    if (!isValidEmail(email)) {
      showAlert(errorBox, 'Introduza um email válido.');
      return;
    }
    if (!phone) {
      showAlert(errorBox, 'Introduza o seu número de telemóvel.');
      return;
    }

    // Afficher passo 2
    step1.style.display = 'none';
    step2.style.display = 'block';
    if (progressFill) progressFill.style.width = '100%';
    if (stepLabel) stepLabel.textContent = 'Passo 2 de 2 — Segurança';
  });

  // Retour au passo 1
  backBtn?.addEventListener('click', () => {
    step2.style.display = 'none';
    step1.style.display = 'block';
    if (progressFill) progressFill.style.width = '50%';
    if (stepLabel) stepLabel.textContent = 'Passo 1 de 2 — Dados pessoais';
    hideAlert(errorBox);
  });

  // Indicateur de force du mot de passe
  const passInput = document.getElementById('regPassword');
  if (passInput) {
    passInput.addEventListener('input', () => {
      const strength = document.getElementById('passwordStrength');
      if (strength) strength.style.display = 'flex';
      updatePasswordStrength(passInput.value);
    });
  }

  // Visibilité du mot de passe
  initPasswordToggle('regPassword', 'toggleRegPass');

  // Soumission du formulaire d'inscription
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert(errorBox);
    hideAlert(successBox);

    const firstName       = document.getElementById('firstName').value.trim();
    const lastName        = document.getElementById('lastName').value.trim();
    const email           = document.getElementById('regEmail').value.trim();
    const phone           = document.getElementById('phone').value.trim();
    const password        = document.getElementById('regPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    const acceptTerms     = document.getElementById('acceptTerms').checked;

    // Validations
    if (password !== confirmPassword) {
      showAlert(errorBox, 'As palavras-passe não coincidem.');
      return;
    }
    if (password.length < 8) {
      showAlert(errorBox, 'A palavra-passe deve ter pelo menos 8 caracteres.');
      return;
    }
    if (!acceptTerms) {
      showAlert(errorBox, 'Deve aceitar os Termos de Serviço para criar uma conta.');
      return;
    }

    setLoading(btn, btnText, btnSpinner, true);

    try {
      const result = await apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ firstName, lastName, email, phone, password }),
      });

      if (!result) return;
      const { ok, data } = result;

      if (!ok) {
        showAlert(errorBox, data.message || 'Erro ao criar conta. Tente novamente.');
        return;
      }

      // Succès → afficher message et rediriger
      showAlert(successBox,
        '🎉 Conta criada com sucesso! Verifique o seu email para ativar a conta.',
        'success'
      );

      setTimeout(() => {
        window.location.href = 'login.html';
      }, 3000);

    } catch (err) {
      showAlert(errorBox, 'Erro de ligação. Verifique a sua internet.');
    } finally {
      setLoading(btn, btnText, btnSpinner, false);
    }
  });
}

// ══════════════════════════════════════════════════════════════════
// PAGE MOT DE PASSE OUBLIÉ
// ══════════════════════════════════════════════════════════════════

function initForgotPage() {
  const form      = document.getElementById('forgotForm');
  const errorBox  = document.getElementById('forgotError');
  const successBox = document.getElementById('forgotSuccess');
  const btnText   = document.getElementById('forgotBtnText');
  const btnSpinner = document.getElementById('forgotSpinner');
  const btn       = document.getElementById('forgotBtn');
  const stateForm = document.getElementById('stateForm');
  const stateSent = document.getElementById('stateSent');

  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert(errorBox);

    const email = document.getElementById('forgotEmail').value.trim();
    if (!isValidEmail(email)) {
      showAlert(errorBox, 'Introduza um email válido.');
      return;
    }

    setLoading(btn, btnText, btnSpinner, true);

    try {
      const result = await apiFetch('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });

      // Toujours afficher le message de succès (sécurité : ne pas révéler si email existe)
      if (stateForm) stateForm.style.display = 'none';
      if (stateSent) stateSent.style.display = 'block';

    } catch (err) {
      showAlert(errorBox, 'Erro de ligação. Tente novamente.');
    } finally {
      setLoading(btn, btnText, btnSpinner, false);
    }
  });
}

// ══════════════════════════════════════════════════════════════════
// PAGE RÉINITIALISATION MOT DE PASSE
// ══════════════════════════════════════════════════════════════════

function initResetPage() {
  const stateForm    = document.getElementById('stateForm');
  const stateInvalid = document.getElementById('stateInvalid');
  const stateSuccess = document.getElementById('stateSuccess');
  const form         = document.getElementById('resetForm');
  const errorBox     = document.getElementById('resetError');
  const btnText      = document.getElementById('resetBtnText');
  const btnSpinner   = document.getElementById('resetSpinner');
  const btn          = document.getElementById('resetBtn');

  // Récupérer le token de l'URL
  const params = new URLSearchParams(window.location.search);
  const token  = params.get('token');

  if (!token) {
    if (stateForm)    stateForm.style.display = 'none';
    if (stateInvalid) stateInvalid.style.display = 'block';
    return;
  }

  // Indicateur de force du mot de passe
  const passInput = document.getElementById('newPassword');
  if (passInput) {
    passInput.addEventListener('input', () => {
      const strength = document.getElementById('passwordStrength');
      if (strength) strength.style.display = 'flex';
      updatePasswordStrength(passInput.value);
    });
  }

  initPasswordToggle('newPassword', 'toggleNewPass');

  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert(errorBox);

    const password        = document.getElementById('newPassword').value;
    const confirmPassword = document.getElementById('confirmNewPassword').value;

    if (password.length < 8) {
      showAlert(errorBox, 'A palavra-passe deve ter pelo menos 8 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      showAlert(errorBox, 'As palavras-passe não coincidem.');
      return;
    }

    setLoading(btn, btnText, btnSpinner, true);

    try {
      const result = await apiFetch('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, password, confirmPassword }),
      });

      if (!result) return;
      const { ok, data } = result;

      if (!ok) {
        if (data.message?.includes('inválido') || data.message?.includes('expirado')) {
          if (stateForm)    stateForm.style.display = 'none';
          if (stateInvalid) stateInvalid.style.display = 'block';
        } else {
          showAlert(errorBox, data.message || 'Erro ao redefinir palavra-passe.');
        }
        return;
      }

      // Afficher l'état de succès
      if (stateForm)    stateForm.style.display = 'none';
      if (stateSuccess) stateSuccess.style.display = 'block';

    } catch (err) {
      showAlert(errorBox, 'Erro de ligação. Tente novamente.');
    } finally {
      setLoading(btn, btnText, btnSpinner, false);
    }
  });
}

// ══════════════════════════════════════════════════════════════════
// PAGE DE VÉRIFICATION EMAIL
// ══════════════════════════════════════════════════════════════════

async function initVerifyEmailPage() {
  const stateVerifying = document.getElementById('stateVerifying');
  const stateSuccess   = document.getElementById('stateSuccess');
  const stateError     = document.getElementById('stateError');

  const params = new URLSearchParams(window.location.search);
  const token  = params.get('token');
  const email  = params.get('email');

  if (!token || !email) {
    if (stateVerifying) stateVerifying.style.display = 'none';
    if (stateError)     stateError.style.display = 'block';
    return;
  }

  try {
    const result = await apiFetch('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token, email }),
    });

    if (stateVerifying) stateVerifying.style.display = 'none';

    if (!result || !result.ok) {
      if (stateError) stateError.style.display = 'block';
      return;
    }

    if (stateSuccess) stateSuccess.style.display = 'block';

    // Rediriger vers le login après 3 secondes
    setTimeout(() => {
      window.location.href = 'login.html';
    }, 3000);

  } catch (err) {
    if (stateVerifying) stateVerifying.style.display = 'none';
    if (stateError)     stateError.style.display = 'block';
  }
}

// ══════════════════════════════════════════════════════════════════
// UTILITAIRES COMMUNS À TOUTES LES PAGES AUTH
// ══════════════════════════════════════════════════════════════════

/**
 * Active/désactive le mode chargement d'un bouton
 */
function setLoading(btn, textEl, spinnerEl, isLoading) {
  btn.disabled = isLoading;
  if (textEl)    textEl.style.display = isLoading ? 'none' : '';
  if (spinnerEl) spinnerEl.style.display = isLoading ? 'inline-block' : 'none';
}

/**
 * Affiche une alerte
 */
function showAlert(el, message, type = 'error') {
  if (!el) return;
  el.textContent = message;
  el.style.display = 'flex';
}

/**
 * Cache une alerte
 */
function hideAlert(el) {
  if (!el) return;
  el.style.display = 'none';
  el.textContent = '';
}

/**
 * Valide un email
 */
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * Active/désactive la visibilité d'un champ mot de passe
 */
function initPasswordToggle(inputId, toggleId) {
  const input  = document.getElementById(inputId);
  const toggle = document.getElementById(toggleId);
  if (!input || !toggle) return;

  toggle.addEventListener('click', () => {
    const isPassword = input.type === 'password';
    input.type = isPassword ? 'text' : 'password';
    // Mettre à jour l'icône
    const svg = toggle.querySelector('svg');
    if (svg) {
      if (isPassword) {
        // Icône "œil barré"
        svg.innerHTML = `
          <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94"/>
          <path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19"/>
          <line x1="1" y1="1" x2="23" y2="23"/>
        `;
      } else {
        // Icône "œil"
        svg.innerHTML = `
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
          <circle cx="12" cy="12" r="3"/>
        `;
      }
    }
  });
}

/**
 * Met à jour l'indicateur de force du mot de passe
 * @param {string} password - Mot de passe à évaluer
 */
function updatePasswordStrength(password) {
  const bars  = [
    document.getElementById('psBar1'),
    document.getElementById('psBar2'),
    document.getElementById('psBar3'),
    document.getElementById('psBar4'),
  ];
  const label = document.getElementById('psLabel');

  if (!bars[0] || !label) return;

  // Calcul du score de force (0-4)
  let score = 0;
  if (password.length >= 8)  score++;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  score = Math.min(4, score);

  // Labels et couleurs selon le score
  const levels = [
    { label: 'Muito fraca',  cls: 'active-1' },
    { label: 'Fraca',        cls: 'active-1' },
    { label: 'Razoável',     cls: 'active-2' },
    { label: 'Boa',          cls: 'active-3' },
    { label: 'Excelente',    cls: 'active-4' },
  ];

  const level = levels[score] || levels[0];
  label.textContent = level.label;

  // Réinitialiser les barres
  bars.forEach(bar => {
    bar.className = 'ps-bar';
  });

  // Colorier les barres actives
  for (let i = 0; i < score; i++) {
    if (bars[i]) bars[i].classList.add(level.cls);
  }
}
