/**
 * AtlânticoPay — JavaScript de la page d'accueil
 * Fichier : js/landing.js
 * Gère les animations, le scroll et les interactions
 */

// ── Navigation au scroll ──────────────────────────────────────────────────────
(function initNav() {
  const nav = document.getElementById('mainNav');
  if (!nav) return;

  // Ajouter la classe "scrolled" au défilement
  window.addEventListener('scroll', () => {
    if (window.scrollY > 40) {
      nav.classList.add('scrolled');
    } else {
      nav.classList.remove('scrolled');
    }
  }, { passive: true });

  // Menu burger mobile
  const burger = document.getElementById('navBurger');
  if (burger) {
    burger.addEventListener('click', () => {
      nav.classList.toggle('mobile-open');
    });
  }

  // Fermer le menu mobile au clic sur un lien
  document.querySelectorAll('.nav-mobile-link').forEach(link => {
    link.addEventListener('click', () => {
      nav.classList.remove('mobile-open');
    });
  });
})();

// ── Smooth scroll pour les ancres ─────────────────────────────────────────────
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
  anchor.addEventListener('click', function (e) {
    const targetId = this.getAttribute('href');
    if (targetId === '#') return;

    const target = document.querySelector(targetId);
    if (!target) return;

    e.preventDefault();
    const offset = 80; // Hauteur de la navigation fixe
    const top = target.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top, behavior: 'smooth' });
  });
});

// ── Animation des éléments au scroll (Intersection Observer) ──────────────────
(function initScrollAnimations() {
  const elements = document.querySelectorAll(
    '.feature-card, .step-card, .pricing-card, .security-item'
  );

  if (!elements.length) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.style.opacity = '1';
          entry.target.style.transform = 'translateY(0)';
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
  );

  // Initialiser l'état de départ pour l'animation
  elements.forEach((el, i) => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(28px)';
    el.style.transition = `opacity 0.6s ease ${i * 0.05}s, transform 0.6s ease ${i * 0.05}s`;
    observer.observe(el);
  });
})();

// ── Compteur animé pour les statistiques du hero ──────────────────────────────
(function initCounters() {
  const stats = document.querySelectorAll('.hero-stat__value');
  if (!stats.length) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          animateCounter(entry.target);
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.5 }
  );

  stats.forEach(stat => observer.observe(stat));

  /**
   * Anime un compteur numérique
   * @param {HTMLElement} el - Élément à animer
   */
  function animateCounter(el) {
    const finalText = el.textContent.trim();
    const match = finalText.match(/[\d,\.]+/);
    if (!match) return;

    const numStr = match[0].replace(',', '.');
    const num = parseFloat(numStr);
    const prefix = finalText.slice(0, finalText.indexOf(match[0]));
    const suffix = finalText.slice(finalText.indexOf(match[0]) + match[0].length);

    if (isNaN(num)) return;

    const duration = 1500;
    const start = performance.now();

    function update(now) {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      // Fonction d'easing ease-out
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = num * eased;

      // Formater selon le type de valeur
      let display;
      if (suffix.includes('K')) {
        display = Math.floor(current) + 'K';
      } else if (suffix.includes('min')) {
        display = current.toFixed(0) + ' min';
      } else {
        display = current.toFixed(0);
      }

      el.textContent = prefix + display + (suffix.includes('K') || suffix.includes('min') ? '' : suffix);

      if (progress < 1) {
        requestAnimationFrame(update);
      } else {
        el.textContent = finalText; // Valeur finale exacte
      }
    }

    requestAnimationFrame(update);
  }
})();

// ── Animation de la carte bancaire — inclinaison au survol ────────────────────
(function initCardTilt() {
  const card = document.getElementById('heroCard');
  if (!card) return;

  card.addEventListener('mousemove', (e) => {
    const rect = card.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;

    const rotateX = y * -12;
    const rotateY = x * 16;

    card.style.transform = `perspective(800px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(0)`;
    card.style.transition = 'transform 0.1s ease';
  });

  card.addEventListener('mouseleave', () => {
    card.style.transform = '';
    card.style.transition = 'transform 0.6s ease';
    // Réactiver l'animation flottante après le délai
    setTimeout(() => {
      card.style.transition = '';
    }, 600);
  });
})();

// ── Simulation des notifications flottantes ───────────────────────────────────
(function initFloatingNotifs() {
  const notifs = [
    { id: 'floatNotif1', delay: 3000 },
    { id: 'floatNotif2', delay: 6000 },
  ];

  notifs.forEach(({ id, delay }) => {
    const el = document.getElementById(id);
    if (!el) return;

    // Petite animation de pulsation périodique
    setInterval(() => {
      el.style.transform = 'translateY(-10px) scale(1.02)';
      setTimeout(() => {
        el.style.transform = '';
      }, 400);
    }, delay);
  });
})();

// ── Vérification de l'état de connexion ──────────────────────────────────────
// Si l'utilisateur est déjà connecté, afficher un lien vers le dashboard
(function checkAuthState() {
  const token = localStorage.getItem('ap_token');
  if (token) {
    // Remplacer le bouton "Abrir Conta" par "Ir para o painel"
    const ctaBtns = document.querySelectorAll('a[href="register.html"]');
    ctaBtns.forEach(btn => {
      if (btn.classList.contains('btn-primary')) {
        btn.href = 'dashboard.html';
        btn.innerHTML = btn.innerHTML.replace(/Abrir conta.*|Abrir conta grátis|Criar conta grátis|Começar.*/, 'Ir para o painel →');
      }
    });
  }
})();
