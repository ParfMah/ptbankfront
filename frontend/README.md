# AtlânticoPay — Frontend

Interface web da plataforma bancária digital AtlânticoPay.  
Desenvolvido em **HTML5 + CSS3 + JavaScript puro** (sem frameworks).

---

## 📁 Estrutura de Ficheiros

```
frontend/
├── index.html              # Landing page
├── login.html              # Página de login
├── register.html           # Registo (2 etapas)
├── forgot-password.html    # Recuperação de password
├── reset-password.html     # Redefinição de password
├── verify-email.html       # Verificação de email
├── dashboard.html          # Painel principal
├── transfer.html           # Transferências (imediatas + agendadas)
├── transactions.html       # Histórico de movimentos
├── loans.html              # Empréstimos
├── statements.html         # Extratos PDF
├── profile.html            # Perfil e segurança (inclui 2FA)
├── admin.html              # Painel de administração
├── css/
│   ├── main.css            # Sistema de design global
│   ├── landing.css         # Estilos da landing page
│   ├── auth.css            # Estilos das páginas de auth
│   ├── app.css             # Layout sidebar + componentes comuns
│   ├── dashboard.css       # Estilos do painel
│   ├── transfer.css        # Estilos de transferências
│   ├── transactions.css    # Estilos de movimentos
│   ├── loans.css           # Estilos de empréstimos
│   ├── statements.css      # Estilos de extratos
│   ├── profile.css         # Estilos do perfil
│   └── admin.css           # Estilos da administração
└── js/
    ├── config.js           # URL da API + utilitários globais
    ├── landing.js          # Interações da landing page
    ├── auth.js             # Lógica de autenticação
    ├── app.js              # Sidebar, topbar, utilitários da app
    ├── dashboard.js        # Painel principal
    ├── transfer.js         # Transferências
    ├── transactions.js     # Movimentos
    ├── loans.js            # Empréstimos + simulador
    ├── statements.js       # Extratos PDF
    ├── profile.js          # Perfil + 2FA
    └── admin.js            # Painel de administração
```

---

## ⚙️ Configuração

### 1. Atualizar a URL da API

Abra `js/config.js` e atualize a URL do backend:

```javascript
// Linha 8 — altere para o URL do seu backend no Render
const API_BASE = 'https://SEU-BACKEND.onrender.com/api/v1';

// Linha 11 — altere para a sua chave pública Stripe
const STRIPE_PUBLIC_KEY = 'pk_live_SUA_CHAVE_PUBLICA_STRIPE';
```

---

## 🚀 Deploy no Vercel (Recomendado)

### Opção A — Upload direto (sem GitHub)

1. Aceda a [vercel.com](https://vercel.com) e crie conta
2. Clique em **Add New → Project**
3. Arraste a pasta `frontend/` ou clique em **Browse**
4. Clique em **Deploy**
5. O site ficará disponível em `https://atlanticopay.vercel.app`

### Opção B — Via GitHub

1. Faça upload da pasta `frontend/` para um repositório GitHub
2. No Vercel, importe o repositório
3. Configure **Root Directory** como `.` (raiz)
4. Clique em **Deploy**

---

## 🌍 Deploy no Netlify (Alternativa gratuita)

1. Aceda a [netlify.com](https://netlify.com)
2. Arraste a pasta `frontend/` para a área de deploy
3. O site ficará disponível instantaneamente

---

## 🖥 Desenvolvimento Local

Pode abrir os ficheiros diretamente no browser, mas recomenda-se um servidor local para evitar problemas de CORS:

```bash
# Com Python (incluído em macOS/Linux)
cd frontend/
python3 -m http.server 5500

# Com Node.js
npx serve frontend/ -p 5500

# Com VS Code — instale a extensão "Live Server"
# Clique direito em index.html → "Open with Live Server"
```

Aceda em: `http://localhost:5500`

---

## 🎨 Sistema de Design

### Paleta de cores

| Nome | Hex | Uso |
|---|---|---|
| Navy profundo | `#070F1C` | Fundo principal |
| Navy escuro | `#0B1929` | Sidebar, fundo |
| Superfície | `#162840` | Cartões |
| Coral | `#FF5C38` | Cor principal, CTAs |
| Dourado | `#FFC947` | Destaques, avisos |
| Mint | `#00C896` | Valores positivos, sucesso |
| Azul suave | `#4A9EFF` | Info, links |

### Tipografia

- **Títulos:** [Fraunces](https://fonts.google.com/specimen/Fraunces) (serif elegante)
- **Corpo:** [DM Sans](https://fonts.google.com/specimen/DM+Sans) (sans-serif moderno)

### Componentes principais

- Botões: `.btn`, `.btn-primary`, `.btn-gold`, `.btn-mint`, `.btn-outline`
- Formulários: `.form-group`, `.form-input`, `.form-label`
- Cartões: `.card`, `.card-glass`, `.panel`
- Badges: `.badge-success`, `.badge-error`, `.badge-warning`, `.badge-info`
- Toasts: `showToast(message, type)` via `js/config.js`

---

## 📱 Compatibilidade

| Browser | Suporte |
|---|---|
| Chrome 90+ | ✅ Total |
| Firefox 88+ | ✅ Total |
| Safari 14+ | ✅ Total |
| Edge 90+ | ✅ Total |
| Mobile (iOS/Android) | ✅ Responsivo |

---

## 🔐 Fluxo de Autenticação

```
1. Registo → Email de verificação
2. Verificação do email → Conta ativa
3. Login → Token JWT (localStorage)
4. Todas as páginas da app verificam o token
5. Token expirado → Redirect automático para login
6. 2FA (opcional) → Código TOTP na autenticação
```

---

*© 2025 AtlânticoPay — Todos os direitos reservados*
