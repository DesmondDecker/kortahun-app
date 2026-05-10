# Kortahun Water Logistics — Complete Setup Guide
## Every Command You Need to Run, Test & Build the App

---

## SECTION 1 — INSTALL PREREQUISITES (Do this once on your Windows PC)

### Step 1: Install Node.js
Download and install Node.js 18 LTS from:
https://nodejs.org/en/download

During install, check the box:
✅ "Automatically install the necessary tools (includes Visual C++ Build Tools)"

After install, verify in terminal:
```
node --version
```
Expected output: v18.x.x or higher

```
npm --version
```
Expected output: 9.x.x or higher

---

### Step 2: Install Windows Build Tools (required for better-sqlite3)
Open PowerShell or Command Prompt as Administrator and run:

```
npm install --global windows-build-tools
```

If that fails, install manually:
- Download Visual Studio Build Tools from:
  https://visualstudio.microsoft.com/downloads/#build-tools-for-visual-studio-2022
- During install select: "Desktop development with C++"

---

### Step 3: Install Git (optional but recommended)
Download from: https://git-scm.com/download/win

---

## SECTION 2 — PROJECT SETUP

### Step 4: Extract the project
Extract the ZIP file to a folder, for example:
```
C:\Projects\kortahun-app\
```

### Step 5: Open terminal in the project folder
Open Command Prompt or PowerShell, then:
```
cd C:\Projects\kortahun-app
```

Or right-click the folder in Windows Explorer → "Open in Terminal"

---

### Step 6: Install all dependencies
```
npm install
```

This will take 3–5 minutes the first time. It downloads:
- React, Chakra UI, Electron, better-sqlite3, pdfkit, docx, recharts, etc.

If you see a "gyp" or "node-pre-gyp" error:
```
npm install --ignore-scripts
npm rebuild better-sqlite3
```

If better-sqlite3 still fails:
```
npm install --global node-gyp
npm rebuild better-sqlite3 --runtime=electron --target=29.1.0 --dist-url=https://electronjs.org/headers --abi=116
```

---

## SECTION 3 — RUN IN DEVELOPMENT MODE

### Step 7: Start the app (dev mode)
```
npm run dev
```

This does two things simultaneously:
1. Starts React on http://localhost:3000
2. Waits for React, then opens the Electron desktop window

Wait about 20–30 seconds for both to start.

You will see the Kortahun Water Logistics window open.

**Default Login:**
- Email:    admin@system.com
- Password: admin123

---

### Step 8: Test all features

**Test Checklist:**
- [ ] Login works
- [ ] Dashboard loads with charts and stats
- [ ] Customers → Add a new customer
- [ ] Customers → Edit a customer
- [ ] Vehicles → Add a vehicle
- [ ] Drivers → Add a driver
- [ ] Deliveries → New Delivery → fill form → Create
- [ ] After creating delivery, check that the export folder opens
- [ ] Check DOCX file opens in Word
- [ ] Check PDF opens in browser/Acrobat
- [ ] Check CSV opens in Excel
- [ ] Payments → Record a payment
- [ ] Reports → Daily Report → Generate
- [ ] Reports → Outstanding → Load Report
- [ ] Settings → Change company name → Save

---

### Step 9: Find your database and exports (dev mode)

Database file location (development):
```
C:\Projects\kortahun-app\electron\kortahun.sqlite
```

Export folder location (development):
```
C:\Projects\kortahun-app\Exports\
```

---

## SECTION 4 — BUILD WINDOWS INSTALLER (.exe)

### Step 10: Build the React frontend first
```
npm run react-build
```

This creates a `build/` folder. Takes 60–90 seconds.

---

### Step 11: Build the Windows installer
```
npm run electron-build
```

This creates the installer in the `dist/` folder. Takes 2–5 minutes.

Output files:
```
dist/
  Kortahun Water Logistics Setup 1.0.0.exe    ← Windows installer (share this)
  Kortahun Water Logistics 1.0.0.exe          ← Portable (no install needed)
```

---

### Step 12: Full build (steps 10 + 11 combined)
```
npm run build
```

---

### Step 13: Install on Windows
Double-click:
```
dist\Kortahun Water Logistics Setup 1.0.0.exe
```

Follow the installer. It creates:
- Desktop shortcut: "Kortahun Water Logistics"
- Start Menu shortcut

Database and exports in production are stored at:
```
C:\Users\YourName\AppData\Roaming\kortahun-water-logistics\
  kortahun.sqlite          ← database
  Exports\                 ← all generated documents
```

---

## SECTION 5 — ALL COMMANDS QUICK REFERENCE

```
# Install dependencies (run once)
npm install

# Run in development mode
npm run dev

# Build React only
npm run react-build

# Build Windows installer only (requires react-build first)
npm run electron-build

# Full build (React + Windows installer)
npm run build

# Run Electron only (if React is already running separately)
npm run electron-dev

# Rebuild native modules (if better-sqlite3 breaks)
npm rebuild better-sqlite3

# Rebuild for Electron specifically
npm rebuild better-sqlite3 --runtime=electron --target=29.1.0 --dist-url=https://electronjs.org/headers
```

---

## SECTION 6 — TROUBLESHOOTING

### "better-sqlite3" build error
```
npm install --global windows-build-tools
npm rebuild better-sqlite3
```

### "Cannot find module 'better-sqlite3'"
```
npm install
npm rebuild better-sqlite3 --runtime=electron --target=29.1.0 --dist-url=https://electronjs.org/headers --abi=116
```

### "Port 3000 is already in use"
```
set PORT=3001 && npm run dev
```
Or kill whatever is using port 3000:
```
netstat -ano | findstr :3000
taskkill /PID <pid_number> /F
```

### React window opens but Electron doesn't
Wait 30 seconds. If still nothing:
```
npm run electron-dev
```
(in a second terminal while React is running)

### App opens but shows white screen
Check the terminal for errors. Usually means React hasn't compiled yet. Wait and refresh.

### "ENOENT" file not found errors
Make sure you're running the command inside the project folder:
```
cd C:\Projects\kortahun-app
npm run dev
```

### Installer build fails with "cannot find icon"
The icon files (assets/icon.ico) are optional. Edit package.json and
remove the "icon" lines from the "win" build section.

### PDFs or DOCX not generating
- Check that the Exports folder exists (it's auto-created)
- Check the export folder path in Settings
- Click "Regenerate Files" on any delivery to retry

---

## SECTION 7 — DEVELOPER NOTES

### Project structure
```
kortahun-app/
├── electron/
│   ├── main.js          ← Backend: all IPC, SQLite, PDF/DOCX/CSV
│   └── preload.js       ← Secure bridge: window.api.*
├── src/
│   ├── App.js           ← Routes + auth guard
│   ├── index.js         ← React entry point
│   ├── context/         ← AuthContext, SettingsContext
│   ├── theme/           ← Chakra UI theme
│   └── components/      ← All UI pages
├── public/index.html
├── .env                 ← BROWSER=none (stops browser opening)
└── package.json
```

### To reset the database (start fresh)
Delete the SQLite file and restart:
```
del electron\kortahun.sqlite
npm run dev
```
The database will be recreated with fresh seed data on next startup.

### To change default unit prices
Edit Settings → Company → Water Price / Sewage Price
Or edit the seed values in electron/main.js lines ~60–70.

### To add a new module/page
1. Create component in src/components/YourModule/
2. Add route in src/App.js
3. Add nav link in src/components/Layout/AppLayout.js
4. Add IPC handler in electron/main.js
5. Add preload bridge method in electron/preload.js

---

© 2026 Kortahun United — Water Logistics System v1.0
