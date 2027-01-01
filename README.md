# ☕ Garba Ano Cafe — Luxury Digital Menu & QR Ordering Platform

A luxury, mobile-first digital menu and live QR table ordering web application built for **Garba Ano Cafe (Gerba ano Coffee)**. Designed with a warm Ethiopian specialty coffee aesthetic, offline-ready PWA support, and seamless multi-language & multi-currency experiences.

## 🌐 Live Demo

- **Production App:** [https://garba-cafe.bulehora.workers.dev/](https://garba-cafe.bulehora.workers.dev/)
- **Production API:** `https://garba-cafe.bulehora.workers.dev/api`

---

## ✨ Key Highlights

- **Mobile-First App Shell:** Smooth, responsive native-like layout tailored for smartphone QR scanning at cafe tables.
- **QR Table Ordering:** Instant table detection, interactive cart drawer, add-on customization, and live order status tracking.
- **3-Language Switching (EN / OM / AM):** Full localization in **English**, **Afaan Oromoo**, and **Amharic** (`Noto Sans Ethiopic` typography support).
- **ETB / USD Currency Converter:** Real-time toggle between Ethiopian Birr (`ETB`) and US Dollars (`USD`).
- **Dark / Light Mode:** Luxury dark roast & gold theme by default with a crisp light mode toggle.
- **PWA Offline Support:** Installable Progressive Web App with service worker caching and offline menu resilience.

---

## 🛠️ Tech Stack

- **Frontend:** [React 18](https://react.dev/) + [Vite](https://vitejs.dev/)
- **Styling:** [Tailwind CSS](https://tailwindcss.com/)
- **Animations:** [Framer Motion](https://www.framer.com/motion/)
- **Data Fetching:** [TanStack React Query](https://tanstack.com/query) + [Axios](https://axios-http.com/)
- **Icons & Utilities:** Lucide React, `qrcode.react`, `jspdf`
- **Hosting / Edge:** [Cloudflare Workers](https://workers.cloudflare.com/)

---

## 🚀 Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment
Copy `.env.example` to `.env.local` (for local development) or use `.env.production` (pre-configured for the live Cloudflare Workers API):
```env
VITE_API_URL=https://garba-cafe.bulehora.workers.dev
```

### 3. Run Development Server
```bash
npm run dev
```

### 4. Build for Production
```bash
npm run build
```
