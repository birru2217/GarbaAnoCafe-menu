<div align="center">

# ☕ Garba Ano Cafe (Gerba Ano Coffee)

*Luxury Mobile-First QR Digital Menu & Table Ordering Platform — Ade Building, Bule Hora, Ethiopia*

<p>
  <a href="https://garba-cafe.bulehora.workers.dev/"><img src="https://img.shields.io/badge/Live%20Demo-Online-10b981?style=for-the-badge&logo=cloudflareworkers&logoColor=white" alt="Live Demo" /></a>
  <img src="https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=000" alt="React" />
  <img src="https://img.shields.io/badge/Vite-5-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Tailwind%20CSS-3.4-38B2AC?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Framer%20Motion-11-0055FF?style=for-the-badge&logo=framer&logoColor=white" alt="Framer Motion" />
  <img src="https://img.shields.io/badge/Cloudflare%20Workers-Edge-F38020?style=for-the-badge&logo=cloudflare&logoColor=white" alt="Cloudflare Workers" />
  <img src="https://img.shields.io/badge/PWA-Ready-D4AF37?style=for-the-badge&logo=pwa&logoColor=000" alt="PWA Ready" />
  <img src="https://img.shields.io/badge/i18n-EN%20%7C%20OM%20%7C%20%E1%8A%A0%E1%88%9B-12100E?style=for-the-badge" alt="Languages EN OM AM" />
</p>

<h3>
  <a href="https://garba-cafe.bulehora.workers.dev/">🌐 Open Live Menu</a>
</h3>

</div>

---

## 📸 Visual Showcase

<div align="center">
  <img src="./docs/garba-cafe-banner.webp" alt="Garba Ano Cafe — Luxury QR Digital Menu Showcase" width="100%" />
  <p><sub>Dark Espresso (<code>#12100E</code>) &amp; Metallic Gold (<code>#D4AF37</code>) mobile-first QR menu experience crafted for Gerba Ano Coffee.</sub></p>
</div>

---

## ✨ About the Project & Key Features

**Garba Ano Cafe (Gerba Ano Coffee)** replaces static paper menus with an instant, tactile, mobile-first digital menu and QR table-ordering experience tailored for specialty Ethiopian coffee culture in **Ade Building, Bule Hora**.

| Feature | Experience |
| :--- | :--- |
| 🪑 **QR Table Ordering** | Scan at the table for instant table context, interactive cart drawer, and real-time order tracking. |
| 🎨 **Luxury Espresso UI** | Signature Dark Espresso (`#12100E`) & Metallic Gold (`#D4AF37`) aesthetic with an isometric hexagon theme and smooth Light Mode toggle. |
| 🌍 **3-Language Switching** | Seamless localization across **English (`EN`)**, **Afaan Oromoo (`OM`)**, and **Amharic (`አማርኛ`)** with crisp `Noto Sans Ethiopic` typography. |
| 💱 **Dual Currency (`ETB / USD`)** | Instant real-time price switching between Ethiopian Birr (`ETB`) and US Dollars (`USD`). |
| 🥐 **Rich Item Details & Add-Ons** | Detailed tasting notes, dietary tags, size/milk/sugar add-on customization, and dynamic pricing. |
| ❤️ **Favorites & Quick Reorder** | Save favorite drinks and pastries locally for one-tap repeat ordering. |
| ⭐ **Live 5-Star Feedback** | Built-in customer rating and review flow to capture instant table feedback. |
| 📲 **Offline-Ready PWA** | Installable Progressive Web App with service-worker asset caching and resilient offline menu browsing. |
| ⚡ **Cloudflare Workers Edge** | Ultra-low-latency global edge delivery for instant QR scan loads even on mobile data. |

---

## 🛠️ Tech Stack & Local Development

- **Frontend:** React 18, Vite, Tailwind CSS, Framer Motion
- **Data & Utilities:** TanStack React Query, Axios, Lucide React, `qrcode.react`, `jspdf`
- **Deployment:** Cloudflare Workers

### Run Locally

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment:**
   Copy `.env.example` to `.env.local` and set `VITE_API_URL` (no secrets are stored or exposed in this repository):
   ```env
   VITE_API_URL=https://garba-cafe.bulehora.workers.dev
   ```

3. **Start the development server:**
   ```bash
   npm run dev
   ```

4. **Build for production:**
   ```bash
   npm run build
   ```

---

## 👨‍💻 Built By

**Biruk Tadesse Eticha (`Biruk.dev`)** — Full-Stack & Android Software Engineer based in Ethiopia (Bule Hora University).

Focused on building fast, secure, real-world web platforms, mobile apps, and digital business solutions tailored for Ethiopia — including **Riyad Fast Food**, **Info+**, and **Garba Ano Cafe**.

<p>
  <a href="https://birru2217.github.io/portfolio/"><img src="https://img.shields.io/badge/Portfolio-birru2217.github.io-D4AF37?style=for-the-badge&logo=googlechrome&logoColor=000" alt="Portfolio" /></a>
  <a href="https://github.com/birru2217"><img src="https://img.shields.io/badge/GitHub-@birru2217-181717?style=for-the-badge&logo=github&logoColor=white" alt="GitHub" /></a>
  <a href="https://garba-cafe.bulehora.workers.dev/"><img src="https://img.shields.io/badge/Live%20App-Garba%20Ano%20Cafe-10b981?style=for-the-badge&logo=cloudflareworkers&logoColor=white" alt="Live App" /></a>
</p>

---

> **Security & Scope Note:** This public repository contains the customer-facing frontend menu (`client/`). The Admin portal, backend services, and credentials are kept private for security.
