/**
 * AtlânticoPay — Configuration globale
 * Fichier : js/config.js
 * Contient l'URL de l'API et les utilitaires partagés
 */

// ── URL de l'API Backend (à modifier selon votre déploiement Render) ──────────
const API_BASE = 'https://atlanticopay-backend.onrender.com/api/v1';

// ── Clé publique Stripe (à remplacer par la vôtre) ────────────────────────────
const STRIPE_PUBLIC_KEY = 'pk_live_VOTRE_CLE_PUBLIQUE_STRIPE';

// ── Utilitaires d'authentification ────────────────────────────────────────────

/**
 * Récupère le token d'accès stocké localement
 */
function getToken() {
  return localStorage.getItem('ap_token');
}

/**
 * Récupère les données utilisateur stockées localement
 */
function getUser() {
  const u = localStorage.getItem('ap_user');
  return u ? JSON.parse(u) : null;
}

/**
 * Vérifie si l'utilisateur est connecté
 * Redirige vers login si non authentifié
 */
function requireAuth() {
  const token = getToken();
  if (!token) {
    window.location.href = '/login.html';
    return false;
  }
  return true;
}

/**
 * Vérifie si l'utilisateur est admin
 * Redirige si non admin
 */
function requireAdmin() {
  const user = getUser();
  if (!user || (user.role !== 'admin' && user.role !== 'superadmin')) {
    window.location.href = '/dashboard.html';
    return false;
  }
  return true;
}

/**
 * Déconnecte l'utilisateur et redirige vers login
 */
function logout() {
  localStorage.removeItem('ap_token');
  localStorage.removeItem('ap_user');
  window.location.href = '/login.html';
}

/**
 * Effectue une requête authentifiée vers l'API
 * @param {string} endpoint - Chemin de l'API
 * @param {object} options - Options fetch (method, body, etc.)
 */
async function apiFetch(endpoint, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json();

  // Si token expiré → déconnexion automatique
  if (response.status === 401) {
    logout();
    return;
  }

  return { ok: response.ok, status: response.status, data };
}

/**
 * Formate un montant en euros avec le format portugais
 * @param {number} amount - Montant à formater
 */
function formatCurrency(amount) {
  return new Intl.NumberFormat('pt-PT', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
  }).format(amount);
}

/**
 * Formate une date en format portugais
 * @param {string|Date} date - Date à formater
 */
function formatDate(date) {
  return new Intl.DateTimeFormat('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date));
}

/**
 * Affiche une notification toast
 * @param {string} message - Message à afficher
 * @param {string} type - 'success' | 'error' | 'info'
 */
function showToast(message, type = 'info') {
  // Supprimer les toasts existants
  document.querySelectorAll('.ap-toast').forEach(t => t.remove());

  const toast = document.createElement('div');
  toast.className = `ap-toast ap-toast--${type}`;
  toast.innerHTML = `
    <span class="ap-toast__icon">${type === 'success' ? '✓' : type === 'error' ? '✕' : 'ℹ'}</span>
    <span>${message}</span>
  `;
  document.body.appendChild(toast);

  // Animation d'entrée
  requestAnimationFrame(() => toast.classList.add('ap-toast--visible'));

  // Suppression automatique après 4 secondes
  setTimeout(() => {
    toast.classList.remove('ap-toast--visible');
    setTimeout(() => toast.remove(), 400);
  }, 4000);
}

/**
 * Obtient les initiales d'un nom complet
 * @param {string} firstName - Prénom
 * @param {string} lastName - Nom
 */
function getInitials(firstName, lastName) {
  return `${(firstName || '')[0] || ''}${(lastName || '')[0] || ''}`.toUpperCase();
}
