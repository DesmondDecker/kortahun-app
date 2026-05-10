# Kortahun United — Water Delivery & Sewage Logistics Management System

## Overview
A fully offline Windows desktop application built with Electron + React + Chakra UI + SQLite.
Manages customers, deliveries, vehicles, drivers, payments, and auto-generates DOCX/PDF/CSV documents.

---

## Default Login
| Email                | Password   | Role     |
|----------------------|------------|----------|
| admin@system.com     | admin123   | Admin    |
| manager@kortahun.com | manager123 | Manager  |
| operator@kortahun.com| operator123| Operator |

---

## Quick Start (Development)

### 1. Prerequisites
- Node.js 18+ (https://nodejs.org)
- npm 9+
- Windows 10/11 (for native SQLite builds)

### 2. Install Dependencies
```bash
cd kortahun-app
npm install
```

### 3. Run in Development Mode
```bash
npm run dev
```
This starts React on port 3000 and opens Electron automatically.

---

## Production Build (Windows Installer)

```bash
npm run build
```

This generates:
- `dist/Kortahun Water Logistics Setup 1.0.0.exe` — Windows NSIS installer
- `dist/Kortahun Water Logistics 1.0.0.exe` — Portable EXE

---

## Project Structure

```
kortahun-app/
├── electron/
│   ├── main.js          ← Electron main process + all IPC handlers
│   ├── preload.js       ← Secure IPC bridge (contextBridge)
│   └── kortahun.sqlite  ← SQLite database (auto-created on first run)
├── src/
│   ├── App.js           ← Router + auth guard
│   ├── index.js         ← React entry point
│   ├── context/
│   │   ├── AuthContext.js
│   │   └── SettingsContext.js
│   ├── theme/
│   │   └── theme.js     ← Chakra UI custom theme
│   └── components/
│       ├── Layout/
│       │   ├── AppLayout.js        ← Sidebar + topbar
│       │   └── SharedComponents.js ← Reusable UI components
│       ├── Auth/LoginPage.js
│       ├── Dashboard/Dashboard.js
│       ├── Customers/
│       │   ├── CustomersPage.js
│       │   └── CustomerDetail.js
│       ├── Vehicles/VehiclesPage.js
│       ├── Drivers/DriversPage.js
│       ├── Deliveries/
│       │   ├── DeliveriesPage.js
│       │   ├── NewDelivery.js
│       │   └── DeliveryDetail.js
│       ├── Payments/PaymentsPage.js
│       ├── Reports/ReportsPage.js
│       └── Settings/SettingsPage.js
├── public/index.html
└── package.json
```

---

## Auto Export Folder Structure

Every delivery automatically creates:
```
Exports/
  CustomerName_ACC-2026-XXXX_YYYY-MM-DD/
    DeliveryNotes/
      DN-XXXX.docx        ← Word delivery note
    Bills/
      BILL-DN-XXXX.pdf    ← PDF invoice
    CSV/
      delivery-data-DN-XXXX.csv
```

---

## Features
- ✅ Full offline operation — no internet required
- ✅ SQLite local database (auto-initialized with seed data)
- ✅ Auto account number generation (ACC-2026-0001)
- ✅ Auto delivery number generation (DN-1001)
- ✅ Auto DOCX delivery notes on every delivery
- ✅ Auto PDF bills/invoices on every delivery
- ✅ Auto CSV exports on every delivery
- ✅ Auto export folder creation per customer
- ✅ Cash payment management with daily summaries
- ✅ Driver and vehicle tracking
- ✅ Daily, vehicle, and outstanding payment reports
- ✅ Database backup and restore
- ✅ User management (Admin / Manager / Operator)
- ✅ Windows Setup.exe installer

---

## Troubleshooting

### "better-sqlite3" build error on Windows
```bash
npm install --global windows-build-tools
npm rebuild better-sqlite3
```

### Port 3000 already in use
```bash
set PORT=3001 && npm run dev
```

### Database location (production)
```
C:\Users\<YourName>\AppData\Roaming\kortahun-water-logistics\kortahun.sqlite
```

### Export folder location (production)
```
C:\Users\<YourName>\AppData\Roaming\kortahun-water-logistics\Exports\
```
