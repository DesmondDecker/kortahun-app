'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, session } = require('electron');
const path = require('path'); //
const fs   = require('fs'); //

const isDev = !!process.env.ELECTRON_START_URL;

// ── Paths are resolved INSIDE app.whenReady (after app is ready) ─────────────
// Do NOT call app.getPath() at module level - it crashes before app is ready
let dbPath      = null;
let exportsBase = null;
let mainWindow  = null;
let db          = null;

function resolvePaths() {
  const userDataPath = app.getPath('userData');
  dbPath      = isDev
    ? path.join(__dirname, 'kortahun.sqlite')
    : path.join(userDataPath, 'kortahun.sqlite');
  exportsBase = isDev
    ? path.join(__dirname, '..', 'Exports')
    : path.join(userDataPath, 'Exports');
}

// ── Database ──────────────────────────────────────────────────────────────────
function initDB() {
  const Database = require('better-sqlite3');
  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  createSchema();
  seedDefaults();
  
  // Migration: Ensure number_of_trips exists for users with older databases
  try {
    db.prepare("ALTER TABLE deliveries ADD COLUMN number_of_trips INTEGER DEFAULT 1").run();
    console.log('[DB] Migration: Added number_of_trips to deliveries');
  } catch (e) {
    // Column already exists, safe to ignore
  }

  // Migration: Recalculate historical totals for New Leone (Price * Trips)
  const migrationKey = 'delivery_calc_migrated_v2';
  const isMigrated = db.prepare(`SELECT value FROM settings WHERE key=?`).get(migrationKey);

  if (!isMigrated) {
    console.log('[DB] Running migration: Updating historical totals to Price * Trips...');
    const allDeliveries = db.prepare(`SELECT id, customer_id, unit_price, number_of_trips, cash_received, outstanding_balance FROM deliveries`).all();

    db.transaction(() => {
      for (const d of allDeliveries) {
        const oldOutstanding = d.outstanding_balance;
        const newTotal = Math.round((d.unit_price * d.number_of_trips) * 100) / 100;
        const newOutstanding = Math.max(0, newTotal - d.cash_received);
        const status = newOutstanding <= 0 ? 'Paid' : d.cash_received > 0 ? 'Partial' : 'Unpaid';

        db.prepare(`UPDATE deliveries SET total_amount=?, outstanding_balance=?, payment_status=? WHERE id=?`)
          .run(newTotal, newOutstanding, status, d.id);

        const diff = newOutstanding - oldOutstanding;
        if (diff !== 0) {
          db.prepare(`UPDATE customers SET outstanding_balance = outstanding_balance + ? WHERE id=?`)
            .run(diff, d.customer_id);
        }
      }
      db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)`).run(migrationKey, 'true');
      console.log('[DB] Migration: Historical data recalculated.');
    })();
  }

  console.log('[DB] Initialized at:', dbPath);
}

function createSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      name       TEXT NOT NULL,
      email      TEXT UNIQUE NOT NULL,
      password   TEXT NOT NULL,
      role       TEXT NOT NULL DEFAULT 'operator',
      status     TEXT NOT NULL DEFAULT 'active',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key   TEXT PRIMARY KEY,
      value TEXT
    );

    CREATE TABLE IF NOT EXISTS customers (
      id                  INTEGER PRIMARY KEY AUTOINCREMENT,
      account_number      TEXT UNIQUE NOT NULL,
      full_name           TEXT NOT NULL,
      phone               TEXT,
      address             TEXT,
      area                TEXT,
      customer_type       TEXT DEFAULT 'Residential',
      service_type        TEXT DEFAULT 'Water Supply',
      outstanding_balance REAL DEFAULT 0,
      payment_preference  TEXT DEFAULT 'Cash',
      notes               TEXT,
      status              TEXT DEFAULT 'Active',
      created_at          TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS vehicles (
      id                 INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle_number     TEXT UNIQUE NOT NULL,
      vehicle_type       TEXT DEFAULT 'Water Tanker',
      capacity_litres    INTEGER DEFAULT 5000,
      fuel_type          TEXT DEFAULT 'Diesel',
      assigned_driver_id INTEGER,
      status             TEXT DEFAULT 'Active',
      notes              TEXT,
      created_at         TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (assigned_driver_id) REFERENCES drivers(id)
    );

    CREATE TABLE IF NOT EXISTS drivers (
      id                  INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name           TEXT NOT NULL,
      phone               TEXT,
      license_number      TEXT,
      assigned_vehicle_id INTEGER,
      status              TEXT DEFAULT 'Available',
      notes               TEXT,
      created_at          TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (assigned_vehicle_id) REFERENCES vehicles(id)
    );

    CREATE TABLE IF NOT EXISTS deliveries (
      id                  INTEGER PRIMARY KEY AUTOINCREMENT,
      delivery_number     TEXT UNIQUE NOT NULL,
      customer_id         INTEGER NOT NULL,
      vehicle_id          INTEGER,
      driver_id           INTEGER,
      service_type        TEXT NOT NULL DEFAULT 'Water Supply',
      quantity_litres     INTEGER DEFAULT 0,
      number_of_trips     INTEGER DEFAULT 1,
      unit_price          REAL DEFAULT 0,
      total_amount        REAL DEFAULT 0,
      cash_received       REAL DEFAULT 0,
      outstanding_balance REAL DEFAULT 0,
      delivery_location   TEXT,
      payment_status      TEXT DEFAULT 'Unpaid',
      notes               TEXT,
      delivery_date       TEXT DEFAULT (date('now')),
      export_folder       TEXT,
      created_at          TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (customer_id) REFERENCES customers(id),
      FOREIGN KEY (vehicle_id)  REFERENCES vehicles(id),
      FOREIGN KEY (driver_id)   REFERENCES drivers(id)
    );

    CREATE TABLE IF NOT EXISTS payments (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      payment_ref    TEXT UNIQUE NOT NULL,
      customer_id    INTEGER NOT NULL,
      delivery_id    INTEGER,
      amount_paid    REAL NOT NULL,
      payment_method TEXT DEFAULT 'Cash',
      received_by    TEXT,
      notes          TEXT,
      payment_date   TEXT DEFAULT (date('now')),
      created_at     TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (customer_id) REFERENCES customers(id),
      FOREIGN KEY (delivery_id) REFERENCES deliveries(id)
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      user_name   TEXT,
      action      TEXT,
      table_name  TEXT,
      record_id   INTEGER,
      details     TEXT,
      timestamp   TEXT DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_deliveries_date     ON deliveries(delivery_date);
    CREATE INDEX IF NOT EXISTS idx_deliveries_customer ON deliveries(customer_id);
    CREATE INDEX IF NOT EXISTS idx_payments_date       ON payments(payment_date);
    CREATE INDEX IF NOT EXISTS idx_customers_account   ON customers(account_number);
  `);
}

function seedDefaults() {
  const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  if (userCount > 0) return;

  // Users
  db.prepare(`INSERT INTO users (name,email,password,role) VALUES (?,?,?,?)`).run('Administrator',   'admin@system.com',       'admin123',    'admin');
  db.prepare(`INSERT INTO users (name,email,password,role) VALUES (?,?,?,?)`).run('Manager',         'manager@kortahun.com',   'manager123',  'manager');
  db.prepare(`INSERT INTO users (name,email,password,role) VALUES (?,?,?,?)`).run('Operator',        'operator@kortahun.com',  'operator123', 'operator');

  // Settings
  const ins = db.prepare(`INSERT OR IGNORE INTO settings (key,value) VALUES (?,?)`);
  [
    ['company_name',      'Kortahun United'],
    ['company_address',   'Freetown, Sierra Leone'],
    ['company_phone',     '+232 76 000 000'],
    ['company_email',     'info@kortahun.com'],
    ['currency',          'SLE'],
    ['water_unit_price',  '1700.00'],
    ['sewage_unit_price', '2000.00'],
    ['export_directory',  exportsBase],
  ].forEach(([k, v]) => ins.run(k, v));

  console.log('[DB] Seed data inserted');
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function logAction(userName, action, tableName, recordId, details) {
  try {
    // Ensure details is never undefined, which causes "Too few parameter values"
    db.prepare(`INSERT INTO audit_logs (user_name, action, table_name, record_id, details) VALUES (?,?,?,?,?)`)
      .run(userName || 'System', action || 'Unknown', tableName || 'N/A', recordId || 0, JSON.stringify(details || {}));
  } catch (e) {
    console.error('[LOG ERROR]', e);
  }
}

function getSettings() {
  const rows = db.prepare(`SELECT key,value FROM settings`).all();
  const s = {};
  rows.forEach(r => { s[r.key] = r.value; });
  return s;
}

function nextDeliveryNumber() {
  const last = db.prepare(`SELECT delivery_number FROM deliveries ORDER BY id DESC LIMIT 1`).get();
  if (!last) return 'DN-1001';
  const num = parseInt(last.delivery_number.replace('DN-', '')) + 1;
  return `DN-${num}`;
}

function nextPaymentRef() {
  const count = db.prepare(`SELECT COUNT(*) as c FROM payments`).get().c;
  return `PAY-${String(count + 1).padStart(4, '0')}`;
}

function createExportFolder(customerName, accountNumber) {
  const s    = getSettings();
  const base = s.export_directory || exportsBase;
  const safeName = customerName.replace(/[^a-zA-Z0-9]/g, '_');
  
  const clientFolder = path.join(base, `${safeName}_${accountNumber}`);

  ['DeliveryNotes', 'Bills', 'CSV', 'Compiled'].forEach(sub => {
    const p = path.join(clientFolder, sub);
    if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
  });
  return clientFolder;
}

// ── DOCX Delivery Note ────────────────────────────────────────────────────────
async function generateDeliveryNote(delivery, folderPath) {
  const {
    Document, Packer, Paragraph, Table, TableRow, TableCell, TextRun,
    AlignmentType, WidthType, BorderStyle,
  } = require('docx');

  const s        = getSettings();
  const company  = s.company_name    || 'Kortahun United';
  const addr     = s.company_address || 'Freetown, Sierra Leone';
  const phone    = s.company_phone   || '';
  const currency = s.currency        || 'SLE';

  const customer = db.prepare(`SELECT * FROM customers WHERE id=?`).get(delivery.customer_id);
  const driver   = delivery.driver_id  ? db.prepare(`SELECT * FROM drivers  WHERE id=?`).get(delivery.driver_id)  : null;
  const vehicle  = delivery.vehicle_id ? db.prepare(`SELECT * FROM vehicles WHERE id=?`).get(delivery.vehicle_id) : null;

  const bStyle = { style: BorderStyle.SINGLE, size: 1, color: 'CCCCCC' };
  const borders = { top: bStyle, bottom: bStyle, left: bStyle, right: bStyle };
  const margins = { top: 80, bottom: 80, left: 120, right: 120 };

  const mkCell = (text, bold = false) => new TableCell({
    children: [new Paragraph({ children: [new TextRun({ text: String(text ?? ''), bold, size: 22 })] })],
    borders, margins,
  });

  const mkRow = (...cells) => new TableRow({ children: cells.map(([t, b]) => mkCell(t, b)) });

  const doc = new Document({
    sections: [{
      children: [
        new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: company, bold: true, size: 36, color: '1A56DB' })] }),
        new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: addr, size: 22 })] }),
        new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: `Tel: ${phone}`, size: 22 })] }),
        new Paragraph({ text: '' }),
        new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'DELIVERY NOTE', bold: true, size: 30 })] }),
        new Paragraph({ text: '' }),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            mkRow(['Delivery No:', true], [delivery.delivery_number, false], ['Date:', true], [delivery.delivery_date, false]),
            mkRow(['Customer:', true], [customer?.full_name || '', false], ['Account:', true], [customer?.account_number || '', false]),
            mkRow(['Address:', true], [customer?.address || '', false], ['Phone:', true], [customer?.phone || '', false]),
            mkRow(['Vehicle:', true], [vehicle?.vehicle_number || 'N/A', false], ['Driver:', true], [driver?.full_name || 'N/A', false]),
          ],
        }),
        new Paragraph({ text: '' }),
        new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'SERVICE DETAILS', bold: true, size: 24 })] }),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            mkRow(['Service Type', true], ['Quantity (Litres)', true], ['Unit Price', true], ['Total Amount', true]),
            mkRow(
              [delivery.service_type, false],
              [String(Number(delivery.quantity_litres || 0).toLocaleString()), false],
              [`${currency} ${Number(delivery.unit_price || 0).toLocaleString()}`, false],
              [`${currency} ${Number(delivery.total_amount || 0).toLocaleString()}`, false],
            ),
          ],
        }),
        new Paragraph({ text: '' }),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            mkRow(['Total Amount:', true], [`${currency} ${Number(delivery.total_amount || 0).toLocaleString()}`, false], ['Cash Received:', true], [`${currency} ${Number(delivery.cash_received || 0).toLocaleString()}`, false]),
            mkRow(['Outstanding:', true], [`${currency} ${Number(delivery.outstanding_balance || 0).toLocaleString()}`, false], ['Payment Status:', true], [delivery.payment_status, false]),
          ],
        }),
        new Paragraph({ text: '' }),
        ...(delivery.notes ? [new Paragraph({ children: [new TextRun({ text: `Notes: ${delivery.notes}`, size: 22 })] })] : []),
        new Paragraph({ text: '' }),
        new Paragraph({ text: '' }),
        new Paragraph({ children: [new TextRun({ text: 'Customer Signature: _______________________          Driver Signature: _______________________', size: 22 })] }),
        new Paragraph({ text: '' }),
        new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: `Generated by ${company} — ${new Date().toLocaleDateString()}`, size: 18, color: '888888' })] }),
      ],
    }],
  });

  const buffer  = await Packer.toBuffer(doc);
  const outPath = path.join(folderPath, 'DeliveryNotes', `${delivery.delivery_number}.docx`);
  fs.writeFileSync(outPath, buffer);
  return outPath;
}

// ── PDF Bill ──────────────────────────────────────────────────────────────────
function generatePDFBill(delivery, folderPath) {
  return new Promise((resolve, reject) => {
    try {
      const PDFDocument = require('pdfkit');
      const s        = getSettings();
      const company  = s.company_name    || 'Kortahun United';
      const addr     = s.company_address || 'Freetown, Sierra Leone';
      const phone    = s.company_phone   || '';
      const currency = s.currency        || 'SLE';

      const customer = db.prepare(`SELECT * FROM customers WHERE id=?`).get(delivery.customer_id);
      const driver   = delivery.driver_id  ? db.prepare(`SELECT * FROM drivers  WHERE id=?`).get(delivery.driver_id)  : null;
      const vehicle  = delivery.vehicle_id ? db.prepare(`SELECT * FROM vehicles WHERE id=?`).get(delivery.vehicle_id) : null;

      const fmt = (n) => `${currency} ${Number(n || 0).toLocaleString()}`;
      const outPath = path.join(folderPath, 'Bills', `BILL-${delivery.delivery_number}.pdf`);

      const doc    = new PDFDocument({ margin: 50, size: 'A4' });
      const stream = fs.createWriteStream(outPath);

      stream.on('error', reject);
      stream.on('finish', () => resolve(outPath));
      doc.on('error', reject);
      doc.pipe(stream);

      // Header
      doc.rect(0, 0, doc.page.width, 100).fill('#1A56DB');
      doc.fillColor('white').fontSize(22).font('Helvetica-Bold').text(company, 50, 22);
      doc.fontSize(10).font('Helvetica').text(addr, 50, 52).text('Tel: ' + phone, 50, 67);
      doc.fillColor('#93C5FD').fontSize(16).font('Helvetica-Bold')
        .text('INVOICE / BILL', 50, 35, { align: 'right', width: doc.page.width - 100 });
      doc.fillColor('white').fontSize(10).font('Helvetica')
        .text(`Bill No: BILL-${delivery.delivery_number}`, 50, 58, { align: 'right', width: doc.page.width - 100 })
        .text(`Date: ${delivery.delivery_date}`, 50, 73, { align: 'right', width: doc.page.width - 100 });

      // Customer / Delivery info boxes
      const y1 = 118;
      doc.rect(50, y1, 240, 100).stroke('#DBEAFE');
      doc.rect(305, y1, 240, 100).stroke('#DBEAFE');
      doc.fillColor('#1A56DB').fontSize(9).font('Helvetica-Bold').text('BILL TO', 60, y1 + 7).text('DELIVERY INFO', 315, y1 + 7);
      doc.fillColor('#333').fontSize(10).font('Helvetica')
        .text(customer?.full_name || '', 60, y1 + 22)
        .text(customer?.account_number || '', 60, y1 + 37)
        .text(customer?.phone || '', 60, y1 + 52)
        .text((customer?.address || '').substring(0, 38), 60, y1 + 67)
        .text(`Vehicle: ${vehicle?.vehicle_number || 'N/A'}`, 315, y1 + 22)
        .text(`Driver: ${driver?.full_name || 'N/A'}`, 315, y1 + 37)
        .text(`Location: ${(delivery.delivery_location || '').substring(0, 32)}`, 315, y1 + 52);

      // Table header
      const tTop = y1 + 112;
      doc.rect(50, tTop, 500, 24).fill('#1A56DB');
      doc.fillColor('white').fontSize(10).font('Helvetica-Bold')
        .text('SERVICE',       60,  tTop + 7)
        .text('QUANTITY (L)', 200,  tTop + 7)
        .text('UNIT PRICE',   320,  tTop + 7)
        .text('TOTAL',        440,  tTop + 7);

      // Table row
      const rowY = tTop + 24;
      doc.rect(50, rowY, 500, 24).fill('#EFF6FF').stroke('#DBEAFE');
      doc.fillColor('#333').fontSize(10).font('Helvetica')
        .text(delivery.service_type, 60, rowY + 7)
        .text(Number(delivery.quantity_litres || 0).toLocaleString(), 200, rowY + 7)
        .text(fmt(delivery.unit_price), 320, rowY + 7)
        .text(fmt(delivery.total_amount), 440, rowY + 7);

      // Summary
      const sumY = rowY + 38;
      doc.rect(305, sumY, 245, 98).stroke('#DBEAFE');
      doc.fillColor('#333').fontSize(10).font('Helvetica')
        .text('Total Amount:',   315, sumY + 10)
        .text(fmt(delivery.total_amount),        430, sumY + 10)
        .text('Cash Received:',  315, sumY + 30)
        .text(fmt(delivery.cash_received),       430, sumY + 30)
        .text('Outstanding:',    315, sumY + 50)
        .text(fmt(delivery.outstanding_balance), 430, sumY + 50);

      const sColor = delivery.payment_status === 'Paid' ? '#16A34A' : delivery.payment_status === 'Partial' ? '#D97706' : '#DC2626';
      doc.fillColor(sColor).font('Helvetica-Bold').fontSize(13)
        .text(delivery.payment_status.toUpperCase(), 315, sumY + 74);

      // Notes
      if (delivery.notes) {
        doc.fillColor('#555').fontSize(9).font('Helvetica').text(`Notes: ${delivery.notes}`, 50, sumY + 115, { width: 500 });
      }

      // Signature lines
      const sigY = sumY + 145;
      doc.fillColor('#333').fontSize(10).font('Helvetica')
        .text('Customer Signature: ______________________', 50,  sigY)
        .text('Driver Signature: ______________________',  320, sigY)
        .text('Date: _______________', 50,  sigY + 20)
        .text('Date: _______________', 320, sigY + 20);

      // Footer
      const fY = doc.page.height - 65;
      doc.rect(0, fY, doc.page.width, 65).fill('#F1F5F9');
      doc.fillColor('#888').fontSize(9).font('Helvetica')
        .text(`Thank you for choosing ${company}`, 50, fY + 14, { align: 'center', width: doc.page.width - 100 })
        .text('This is a computer-generated document.', 50, fY + 30, { align: 'center', width: doc.page.width - 100 });

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

// ── CSV ───────────────────────────────────────────────────────────────────────
function generateCSV(delivery, folderPath) {
  const s        = getSettings();
  const currency = s.currency || 'SLE';
  const customer = db.prepare(`SELECT * FROM customers WHERE id=?`).get(delivery.customer_id);
  const driver   = delivery.driver_id  ? db.prepare(`SELECT * FROM drivers  WHERE id=?`).get(delivery.driver_id)  : null;
  const vehicle  = delivery.vehicle_id ? db.prepare(`SELECT * FROM vehicles WHERE id=?`).get(delivery.vehicle_id) : null;
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [
    ['Delivery Number','Date','Customer','Account Number','Phone','Address','Vehicle','Driver',
     'Service Type',`Quantity (L)`,`Unit Price (${currency})`,`Total Amount (${currency})`,
     `Cash Received (${currency})`,`Outstanding (${currency})`,'Payment Status','Location','Notes'],
    [
      delivery.delivery_number, delivery.delivery_date,
      customer?.full_name, customer?.account_number, customer?.phone, customer?.address,
      vehicle?.vehicle_number, driver?.full_name,
      delivery.service_type, delivery.quantity_litres, delivery.unit_price,
      delivery.total_amount, delivery.cash_received, delivery.outstanding_balance,
      delivery.payment_status, delivery.delivery_location, delivery.notes || '',
    ],
  ];
  const csv = rows.map(r => r.map(q).join(',')).join('\r\n');
  const outPath = path.join(folderPath, 'CSV', `delivery-data-${delivery.delivery_number}.csv`);
  fs.writeFileSync(outPath, '\ufeff' + csv, 'utf8');
  return outPath;
}

// ── Generate all 3 files ──────────────────────────────────────────────────────
async function generateAllFiles(deliveryId) {
  const delivery = db.prepare(`SELECT * FROM deliveries WHERE id=?`).get(deliveryId);
  if (!delivery) return { success: false, error: 'Delivery not found' };
  const customer   = db.prepare(`SELECT * FROM customers WHERE id=?`).get(delivery.customer_id);
  const folderPath = delivery.export_folder ||
    createExportFolder(customer.full_name, customer.account_number);
  let docxPath = null, pdfPath = null, csvPath = null;
  try { docxPath = await generateDeliveryNote(delivery, folderPath); } catch (e) { console.error('[DOCX]', e.message); }
  try { pdfPath  = await generatePDFBill(delivery, folderPath);      } catch (e) { console.error('[PDF]',  e.message); }
  try { csvPath  = generateCSV(delivery, folderPath);                } catch (e) { console.error('[CSV]',  e.message); }
  return { folderPath, docxPath, pdfPath, csvPath };
}

// ── Compiled Documents ────────────────────────────────────────────────────────
async function generateCompiledFiles(ids, userName) {
  const placeholders = ids.map(() => '?').join(',');
  const deliveries = db.prepare(`SELECT d.*, c.full_name, c.account_number, c.phone, c.address FROM deliveries d JOIN customers c ON d.customer_id=c.id WHERE d.id IN (${placeholders}) ORDER BY d.delivery_date ASC`).all(...ids);
  
  if (!deliveries.length) return { success: false, error: 'No deliveries found' };
  
  const customer = deliveries[0];
  const s = getSettings();
  const base = s.export_directory || exportsBase;
  const folder = createExportFolder(customer.full_name, customer.account_number);
  const currency = s.currency || 'SLE';
  const fmt = (n) => `${currency} ${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

  // DOCX Generation
  const { Document, Packer, Paragraph, Table, TableRow, TableCell, TextRun, AlignmentType, WidthType, BorderStyle } = require('docx');
  const bStyle = { style: BorderStyle.SINGLE, size: 1, color: 'CCCCCC' };
  const mkCell = (text, bold = false) => new TableCell({
    children: [new Paragraph({ children: [new TextRun({ text: String(text ?? ''), bold, size: 20 })] })],
    borders: { top: bStyle, bottom: bStyle, left: bStyle, right: bStyle },
    margins: { top: 40, bottom: 40, left: 80, right: 80 }
  });

  const doc = new Document({
    sections: [{
      children: [
        new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: s.company_name || 'Kortahun United', bold: true, size: 32 })] }),
        new Paragraph({ alignment: AlignmentType.CENTER, text: 'COMPILED DELIVERY SUMMARY' }),
        new Paragraph({ text: '' }),
        new Paragraph({ children: [new TextRun({ text: `Customer: ${customer.full_name} (${customer.account_number})`, bold: true })] }),
        new Paragraph({ text: '' }),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({ children: [mkCell('Date', true), mkCell('DN #', true), mkCell('Litres', true), mkCell('Trips', true), mkCell('Total', true), mkCell('Status', true)] }),
            ...deliveries.map(d => new TableRow({
              children: [mkCell(d.delivery_date), mkCell(d.delivery_number), mkCell((d.quantity_litres || 0).toLocaleString()), mkCell(d.number_of_trips || 1), mkCell(fmt(d.total_amount)), mkCell(d.payment_status)]
            }))
          ]
        }),
        new Paragraph({ text: '' }),
        new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: `Combined Total: ${fmt(deliveries.reduce((s,d)=>s+d.total_amount,0))}`, bold: true, size: 24 })] })
      ]
    }]
  });
  const docxPath = path.join(folder, 'Compiled', `Compiled_Note_${customer.account_number}_${Date.now()}.docx`);
  fs.writeFileSync(docxPath, await Packer.toBuffer(doc));

  // PDF Generation
  const PDFDocument = require('pdfkit');
  const pdfPath = path.join(folder, 'Compiled', `Compiled_Bill_${customer.account_number}_${Date.now()}.pdf`);
  const pdfDoc = new PDFDocument({ margin: 50, size: 'A4' });
  const stream = fs.createWriteStream(pdfPath);
  pdfDoc.pipe(stream);

  pdfDoc.rect(0, 0, pdfDoc.page.width, 80).fill('#1A56DB');
  pdfDoc.fillColor('white').fontSize(20).font('Helvetica-Bold').text(s.company_name || 'Kortahun United', 50, 30);
  pdfDoc.fontSize(10).font('Helvetica').text('COMPILED INVOICE', 50, 55, { align: 'right', width: pdfDoc.page.width - 100 });

  pdfDoc.fillColor('#333').fontSize(12).text(`Bill To: ${customer.full_name}`, 50, 110);
  pdfDoc.fontSize(10).text(`Account: ${customer.account_number}`, 50, 125);

  let y = 160;
  pdfDoc.rect(50, y, 500, 20).fill('#1A56DB');
  pdfDoc.fillColor('white').text('DATE', 60, y+5).text('DN NUMBER', 140, y+5).text('LITRES', 230, y+5).text('TRIPS', 320, y+5).text('AMOUNT', 450, y+5);
  
  y += 20;
  deliveries.forEach((d, i) => {
    if (i % 2 === 0) pdfDoc.rect(50, y, 500, 20).fill('#F8FAFC');
    pdfDoc.fillColor('#333').text(d.delivery_date, 60, y+5).text(d.delivery_number, 140, y+5).text((d.quantity_litres || 0).toLocaleString(), 230, y+5).text(String(d.number_of_trips), 320, y+5).text(fmt(d.total_amount), 450, y+5);
    y += 20;
  });

  const totalAmt = deliveries.reduce((s, d) => s + d.total_amount, 0);
  const totalPaid = deliveries.reduce((s, d) => s + d.cash_received, 0);
  const totalDue = totalAmt - totalPaid;

  y += 10;
  pdfDoc.moveTo(350, y).lineTo(550, y).stroke('#EEE');
  y += 15;
  pdfDoc.font('Helvetica').text('Combined Total:', 350, y).text(fmt(totalAmt), 450, y);
  y += 15; //
  pdfDoc.text('Total Received:', 350, y).text(fmt(totalPaid), 450, y);
  y += 15;
  pdfDoc.fillColor('red').font('Helvetica-Bold').text('Total Outstanding:', 350, y).text(fmt(totalDue), 450, y);

  pdfDoc.end();
  await new Promise(r => stream.on('finish', r)); //
  logAction(userName, 'GENERATE_COMPILED', 'deliveries', null, { count: ids.length, total: totalAmt });
  
  return { success: true, folderPath: folder, docxPath, pdfPath };
}

// ═══════════════════════════════════════════════════════════════════════════
// IPC HANDLERS
// ═══════════════════════════════════════════════════════════════════════════

// AUTH
ipcMain.handle('auth:login', (_, { email, password }) => { //
  try { //
    const user = db.prepare(`SELECT id,name,email,role,status FROM users WHERE email=? AND password=? AND status='active'`).get(email, password); //
    if (!user) return { success: false, error: 'Invalid email or password' }; //
    return { success: true, user }; //
  } catch (e) { //
    console.error('[auth:login]', e); //
    return { success: false, error: e.message }; //
  } //
}); //

ipcMain.handle('auth:changePassword', (_, { userId, oldPw, newPw }) => { //
  try { //
    if (!userId || !oldPw || !newPw) return { success: false, error: 'Missing required fields' }; //
    const u = db.prepare(`SELECT id FROM users WHERE id=? AND password=?`).get(userId, oldPw); //
    if (!u) return { success: false, error: 'Current password is incorrect' }; //
    db.prepare(`UPDATE users SET password=? WHERE id=?`).run(newPw, userId); //
    return { success: true }; //
  } catch (e) { //
    console.error('[auth:changePassword]', e); //
    return { success: false, error: e.message }; //
  } //
});

// SETTINGS
ipcMain.handle('settings:getAll', () => { //
  try { return getSettings(); } //
  catch (e) { console.error('[settings:getAll]', e); return { success: false, error: e.message }; } //
}); //

ipcMain.handle('settings:set', (_, { key, value }) => { //
  try { //
    if (!key || value === undefined) return { success: false, error: 'Missing key or value' }; //
    db.prepare(`INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)`).run(key, value); //
    return { success: true }; //
  } catch (e) { //
    console.error('[settings:set]', e); //
    return { success: false, error: e.message }; //
  } //
});

ipcMain.handle('settings:setBulk', (_, data) => {
  try {
    const upsert = db.prepare(`INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)`);
    const tx = db.transaction((d) => { Object.entries(d).forEach(([k, v]) => upsert.run(k, v)); });
    tx(data);
    return { success: true };
  } catch (e) {
    console.error('[settings:setBulk]', e);
    return { success: false, error: e.message };
  }
});

// DASHBOARD
ipcMain.handle('dashboard:stats', () => { //
  try { //
    const today = new Date().toISOString().split('T')[0]; //
    return { //
      totalCustomers:      db.prepare(`SELECT COUNT(*) c FROM customers WHERE status='Active'`).get().c, //
      deliveriesToday:     db.prepare(`SELECT COUNT(*) c FROM deliveries WHERE delivery_date=?`).get(today).c, //
      cashCollectedToday:  db.prepare(`SELECT COALESCE(SUM(amount_paid),0) s FROM payments WHERE payment_date=?`).get(today).s, //
      outstandingPayments: db.prepare(`SELECT COALESCE(SUM(outstanding_balance),0) s FROM deliveries`).get().s, //
      activeVehicles:      db.prepare(`SELECT COUNT(*) c FROM vehicles WHERE status='Active'`).get().c, //
      activeDrivers:       db.prepare(`SELECT COUNT(*) c FROM drivers WHERE status='Available' OR status='On Delivery'`).get().c, //
      recentDeliveries:    db.prepare(`SELECT d.*, c.full_name, c.account_number, v.vehicle_number, dr.full_name as driver_name FROM deliveries d LEFT JOIN customers c ON d.customer_id=c.id LEFT JOIN vehicles v ON d.vehicle_id=v.id LEFT JOIN drivers dr ON d.driver_id=dr.id ORDER BY d.created_at DESC LIMIT 8`).all(), //
      recentPayments:      db.prepare(`SELECT p.*, c.full_name, c.account_number FROM payments p LEFT JOIN customers c ON p.customer_id=c.id ORDER BY p.created_at DESC LIMIT 8`).all(), //
      deliveryChart:       db.prepare(`SELECT delivery_date, COUNT(*) as count, SUM(total_amount) as revenue FROM deliveries WHERE delivery_date >= date('now','-7 days') GROUP BY delivery_date ORDER BY delivery_date`).all(), //
      deliveryByService:   db.prepare(`SELECT service_type, COUNT(*) as count, SUM(total_amount) as total FROM deliveries GROUP BY service_type`).all(), //
      paymentByMethod:     db.prepare(`SELECT payment_method, COUNT(*) as count, SUM(amount_paid) as total FROM payments GROUP BY payment_method`).all(), //
    }; //
  } catch (e) { //
    console.error('[dashboard:stats]', e); //
    return { success: false, error: e.message }; //
  } //
});

// CUSTOMERS
ipcMain.handle('customers:getAll', (_, filters = {}) => {
  let q = `SELECT * FROM customers WHERE 1=1`;
  const p = [];
  if (filters.search) {
    q += ` AND (full_name LIKE ? OR account_number LIKE ? OR phone LIKE ? OR area LIKE ?)`;
    const like = `%${filters.search}%`;
    p.push(like, like, like, like);
  }
  if (filters.status) {
    q += ` AND status=?`;
    p.push(filters.status);
  } else {
    q += ` AND status != 'Deleted'`;
  }
  if (filters.service_type)  { q += ` AND service_type=?`;  p.push(filters.service_type); }
  if (filters.customer_type) { q += ` AND customer_type=?`; p.push(filters.customer_type); } //
  try { //
    return db.prepare(q + ` ORDER BY created_at DESC`).all(...p); //
  } catch (e) { //
    console.error('[customers:getAll]', e); //
    return { success: false, error: e.message }; //
  } //
});

//
ipcMain.handle('customers:getById', (_, id) => {
  try {
    if (!id) return null;
    const c = db.prepare(`SELECT * FROM customers WHERE id=?`).get(id);
    if (!c) return null;
    const deliveries = db.prepare(`SELECT d.*, v.vehicle_number, dr.full_name as driver_name FROM deliveries d LEFT JOIN vehicles v ON d.vehicle_id=v.id LEFT JOIN drivers dr ON d.driver_id=dr.id WHERE d.customer_id=? ORDER BY d.delivery_date DESC`).all(id);
    const payments   = db.prepare(`SELECT * FROM payments WHERE customer_id=? ORDER BY payment_date DESC`).all(id);
    return { ...c, deliveries, payments };
  } catch (e) {
    console.error('[customers:getById]', e);
    return { success: false, error: e.message };
  }
});

ipcMain.handle('customers:create', (_, data) => {
  try {
    const year    = new Date().getFullYear();
    const lastAcc = db.prepare(`SELECT account_number FROM customers WHERE account_number LIKE ? ORDER BY id DESC LIMIT 1`).get(`ACC-${year}-%`);
    let nextNum   = 1;
    if (lastAcc) {
      const n = parseInt(lastAcc.account_number.split('-')[2]);
      if (!isNaN(n)) nextNum = n + 1;
    }
    const account_number = `ACC-${year}-${String(nextNum).padStart(4, '0')}`;
    const r = db.prepare(`INSERT INTO customers (account_number,full_name,phone,address,area,customer_type,service_type,outstanding_balance,payment_preference,notes,status) VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(
      account_number, data.full_name, data.phone || '', data.address || '', data.area || '',
      data.customer_type || 'Residential', data.service_type || 'Water Supply',
      Number(data.outstanding_balance) || 0, data.payment_preference || 'Cash',
      data.notes || '', data.status || 'Active',
    );
    return { success: true, id: r.lastInsertRowid, account_number };
  } catch (e) { return { success: false, error: e.message }; }
});

ipcMain.handle('customers:update', (_, { id, ...data }) => {
  try { //
    if (!id) return { success: false, error: 'Customer ID is required' }; //
    const allowed = ['full_name','phone','address','area','customer_type','service_type','outstanding_balance','payment_preference','notes','status']; //
    const f = {}; allowed.forEach(k => { if (data[k] !== undefined) f[k] = data[k]; }); //
    if (!Object.keys(f).length) return { success: false, error: 'Nothing to update' }; //
    db.prepare(`UPDATE customers SET ${Object.keys(f).map(k=>`${k}=?`).join(',')} WHERE id=?`).run(...Object.values(f), id); //
    return { success: true }; //
  } catch (e) { //
    console.error('[customers:update]', e); //
    return { success: false, error: e.message }; //
  } //
});

ipcMain.handle('customers:delete', (_, data) => {
  // Hard extract ID and ensure it's a valid number/input
  const id = data && typeof data === 'object' ? data.id : data;
  const userName = data.user_name || 'System';
  
  try {
    if (!id) return { success: false, error: 'Customer ID is required' };
    
    const customer = db.prepare(`SELECT * FROM customers WHERE id=?`).get(Number(id));
    if (!customer) return { success: false, error: 'Customer not found' };

    if (customer.status === 'Deleted') {
      // Hard delete: permanently remove if already in bin
      const hardDeleteTx = db.transaction((cid) => {
        db.prepare(`DELETE FROM payments WHERE customer_id=?`).run(cid);
        db.prepare(`DELETE FROM deliveries WHERE customer_id=?`).run(cid);
        db.prepare(`DELETE FROM customers WHERE id=?`).run(cid);
      });
      hardDeleteTx(id);
      logAction(userName, 'HARD_DELETE', 'customers', id, customer);
    } else {
      // Soft delete: move to bin
      const softDeleteTx = db.transaction((cid) => {
        db.prepare(`UPDATE customers SET status='Deleted' WHERE id=?`).run(cid);
      });
      softDeleteTx(Number(id));
      logAction(userName, 'ARCHIVE', 'customers', id, customer);
    }

    return { success: true };
  } catch (e) {
    console.error('[customers:delete]', e);
    return { success: false, error: e.message };
  }
});

// VEHICLES
ipcMain.handle('vehicles:getAll', (_, filters = {}) => {
  let q = `SELECT v.*, d.full_name as driver_name FROM vehicles v LEFT JOIN drivers d ON v.assigned_driver_id=d.id WHERE 1=1`;
  const p = [];
  if (filters.search) { q += ` AND (v.vehicle_number LIKE ? OR v.vehicle_type LIKE ?)`; const l=`%${filters.search}%`; p.push(l,l); }
  if (filters.status) { q += ` AND v.status=?`; p.push(filters.status); }
  try { //
    return db.prepare(q + ` ORDER BY v.created_at DESC`).all(...p); //
  } catch (e) { //
    console.error('[vehicles:getAll]', e); return { success: false, error: e.message }; //
  } //
});

ipcMain.handle('vehicles:create', (_, data) => {
  try {
    const r = db.prepare(`INSERT INTO vehicles (vehicle_number,vehicle_type,capacity_litres,fuel_type,assigned_driver_id,status,notes) VALUES (?,?,?,?,?,?,?)`).run(
      data.vehicle_number, data.vehicle_type || 'Water Tanker', Number(data.capacity_litres) || 5000,
      data.fuel_type || 'Diesel', data.assigned_driver_id ? Number(data.assigned_driver_id) : null,
      data.status || 'Active', data.notes || '',
    );
    return { success: true, id: r.lastInsertRowid };
  } catch (e) { return { success: false, error: e.message }; }
});

ipcMain.handle('vehicles:update', (_, { id, ...data }) => {
  try { //
    if (!id) return { success: false, error: 'Vehicle ID is required' }; //
    const allowed = ['vehicle_number','vehicle_type','capacity_litres','fuel_type','assigned_driver_id','status','notes']; //
    const f = {}; allowed.forEach(k => { if (data[k] !== undefined) f[k] = data[k]; }); //
    if (!Object.keys(f).length) return { success: false, error: 'Nothing to update' }; //
    db.prepare(`UPDATE vehicles SET ${Object.keys(f).map(k=>`${k}=?`).join(',')} WHERE id=?`).run(...Object.values(f), id); //
    return { success: true }; //
  } catch (e) { //
    console.error('[vehicles:update]', e); //
    return { success: false, error: e.message }; //
  } //
});

ipcMain.handle('vehicles:delete', (_, id) => { //
  try { //
    if (!id) return { success: false, error: 'Vehicle ID is required' }; //
    db.prepare(`UPDATE drivers SET assigned_vehicle_id=NULL WHERE assigned_vehicle_id=?`).run(id); // Clear assigned vehicle from drivers //
    db.prepare(`DELETE FROM vehicles WHERE id=?`).run(id); //
    return { success: true }; //
  } catch (e) { //
    console.error('[vehicles:delete]', e); //
    return { success: false, error: e.message }; //
  } //
}); //

// DRIVERS
ipcMain.handle('drivers:getAll', (_, filters = {}) => {
  let q = `SELECT d.*, v.vehicle_number FROM drivers d LEFT JOIN vehicles v ON d.assigned_vehicle_id=v.id WHERE 1=1`;
  const p = [];
  if (filters.search) { q += ` AND (d.full_name LIKE ? OR d.phone LIKE ? OR d.license_number LIKE ?)`; const l=`%${filters.search}%`; p.push(l,l,l); }
  if (filters.status) { q += ` AND d.status=?`; p.push(filters.status); }
  try { //
    return db.prepare(q + ` ORDER BY d.created_at DESC`).all(...p); //
  } catch (e) { //
    console.error('[drivers:getAll]', e); return { success: false, error: e.message }; //
  } //
});

ipcMain.handle('drivers:create', (_, data) => {
  try {
    const r = db.prepare(`INSERT INTO drivers (full_name,phone,license_number,assigned_vehicle_id,status,notes) VALUES (?,?,?,?,?,?)`).run(
      data.full_name, data.phone || '', data.license_number || null,
      data.assigned_vehicle_id ? Number(data.assigned_vehicle_id) : null,
      data.status || 'Available', data.notes || '',
    );
    return { success: true, id: r.lastInsertRowid };
  } catch (e) { return { success: false, error: e.message }; }
});

ipcMain.handle('drivers:update', (_, { id, ...data }) => {
  try { //
    if (!id) return { success: false, error: 'Driver ID is required' }; //
    const allowed = ['full_name','phone','license_number','assigned_vehicle_id','status','notes']; //
    const f = {}; allowed.forEach(k => { if (data[k] !== undefined) f[k] = data[k]; }); //
    if (!Object.keys(f).length) return { success: false, error: 'Nothing to update' }; //
    db.prepare(`UPDATE drivers SET ${Object.keys(f).map(k=>`${k}=?`).join(',')} WHERE id=?`).run(...Object.values(f), id); //
    return { success: true }; //
  } catch (e) { //
    console.error('[drivers:update]', e); //
    return { success: false, error: e.message }; //
  } //
}); //

//
ipcMain.handle('drivers:delete', (_, id) => { //
  try { //
    if (!id) return { success: false, error: 'Driver ID is required' }; //
    db.prepare(`UPDATE vehicles SET assigned_driver_id=NULL WHERE assigned_driver_id=?`).run(id); //
    db.prepare(`DELETE FROM drivers WHERE id=?`).run(id); //
    return { success: true }; //
  } catch (e) { //
    console.error('[drivers:delete]', e); //
    return { success: false, error: e.message }; //
  } //
}); //

// DELIVERIES
ipcMain.handle('deliveries:getAll', (_, filters = {}) => {
  let q = `SELECT d.*, c.full_name, c.account_number, c.phone as customer_phone, v.vehicle_number, dr.full_name as driver_name FROM deliveries d LEFT JOIN customers c ON d.customer_id=c.id LEFT JOIN vehicles v ON d.vehicle_id=v.id LEFT JOIN drivers dr ON d.driver_id=dr.id WHERE 1=1`;
  const p = [];
  if (filters.search)         { q += ` AND (d.delivery_number LIKE ? OR c.full_name LIKE ? OR c.account_number LIKE ?)`; const l=`%${filters.search}%`; p.push(l,l,l); }
  if (filters.payment_status) { q += ` AND d.payment_status=?`;   p.push(filters.payment_status); }
  if (filters.service_type)   { q += ` AND d.service_type=?`;     p.push(filters.service_type); }
  if (filters.date_from)      { q += ` AND d.delivery_date>=?`;   p.push(filters.date_from); }
  if (filters.date_to)        { q += ` AND d.delivery_date<=?`;   p.push(filters.date_to); } //
  if (filters.customer_id)    { q += ` AND d.customer_id=?`;      p.push(filters.customer_id); } //
  try { //
    return db.prepare(q + ` ORDER BY d.created_at DESC`).all(...p); //
  } catch (e) { //
    console.error('[deliveries:getAll]', e); //
    return { success: false, error: e.message }; //
  } //
});

//
ipcMain.handle('deliveries:getById', (_, id) => {
  try {
    if (!id) return null;
    const delivery = db.prepare(`SELECT d.*, c.full_name, c.account_number, c.phone as customer_phone, c.address as customer_address, v.vehicle_number, dr.full_name as driver_name, dr.phone as driver_phone FROM deliveries d LEFT JOIN customers c ON d.customer_id=c.id LEFT JOIN vehicles v ON d.vehicle_id=v.id LEFT JOIN drivers dr ON d.driver_id=dr.id WHERE d.id=?`).get(id);
    if (!delivery) return null;
    const payments = db.prepare(`SELECT * FROM payments WHERE delivery_id=? ORDER BY created_at DESC`).all(id);
    return { ...delivery, payments };
  } catch (e) { console.error('[deliveries:getById]', e); return { success: false, error: e.message }; }
});

ipcMain.handle('deliveries:create', async (_, data) => {
  try {
    const delivery_number     = nextDeliveryNumber();
    const qty                 = Number(data.quantity_litres) || 0;
    const trips               = Number(data.number_of_trips) || 1;
    const price               = Number(data.unit_price)      || 0;
    const total_amount        = Math.round((price * trips) * 100) / 100; // SLE: Price * Trips
    const cash_received       = Number(data.cash_received)   || 0;
    const outstanding_balance = Math.max(0, total_amount - cash_received);
    const payment_status      = outstanding_balance <= 0 ? 'Paid' : cash_received > 0 ? 'Partial' : 'Unpaid';
    const delivery_date       = data.delivery_date || new Date().toISOString().split('T')[0];

    const r = db.prepare(`INSERT INTO deliveries (delivery_number,customer_id,vehicle_id,driver_id,service_type,quantity_litres,number_of_trips,unit_price,total_amount,cash_received,outstanding_balance,delivery_location,payment_status,notes,delivery_date) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      delivery_number, Number(data.customer_id),
      data.vehicle_id ? Number(data.vehicle_id) : null,
      data.driver_id  ? Number(data.driver_id)  : null,
      data.service_type || 'Water Supply',
      qty, Number(data.number_of_trips) || 1, price, total_amount, cash_received, outstanding_balance,
      data.delivery_location || '', payment_status, data.notes || '', delivery_date,
    );
    const deliveryId = r.lastInsertRowid;

    // Update customer balance
    db.prepare(`UPDATE customers SET outstanding_balance = outstanding_balance + ? WHERE id=?`).run(outstanding_balance, Number(data.customer_id));

    // Auto-record payment if cash received
    const userName = data.received_by || 'System';
    if (cash_received > 0) {
      db.prepare(`INSERT INTO payments (payment_ref,customer_id,delivery_id,amount_paid,payment_method,received_by,payment_date) VALUES (?,?,?,?,?,?,?)`).run(
        nextPaymentRef(), Number(data.customer_id), deliveryId, cash_received,
        data.payment_method || 'Cash', userName, delivery_date,
      );
      logAction(userName, 'CREATE', 'payments', deliveryId, { amount: cash_received, auto: true });
    }

    // Generate export folder + documents
    const customer   = db.prepare(`SELECT * FROM customers WHERE id=?`).get(Number(data.customer_id));
    const folderPath = createExportFolder(customer.full_name, customer.account_number);
    db.prepare(`UPDATE deliveries SET export_folder=? WHERE id=?`).run(folderPath, deliveryId);

    const delivery = db.prepare(`SELECT * FROM deliveries WHERE id=?`).get(deliveryId);
    let docxPath = null, pdfPath = null, csvPath = null;
    try { docxPath = await generateDeliveryNote(delivery, folderPath); } catch (e) { console.error('[DOCX]', e.message); }
    try { pdfPath  = await generatePDFBill(delivery, folderPath);      } catch (e) { console.error('[PDF]',  e.message); }
    try { csvPath  = generateCSV(delivery, folderPath);                } catch (e) { console.error('[CSV]',  e.message); }

    logAction(userName, 'CREATE', 'deliveries', deliveryId, { delivery_number, total_amount });
    return { success: true, id: deliveryId, delivery_number, folderPath, docxPath, pdfPath, csvPath };
  } catch (e) {
    console.error('[deliveries:create]', e);
    return { success: false, error: e.message };
  }
});

ipcMain.handle('deliveries:update', async (_, { id, ...data }) => {
  try { //
    if (!id) return { success: false, error: 'Delivery ID is required' }; //
    const existing = db.prepare(`SELECT * FROM deliveries WHERE id=?`).get(id); //
    if (!existing) return { success: false, error: 'Delivery not found' }; //
    const qty       = Number(data.quantity_litres ?? existing.quantity_litres); //
    const price     = Number(data.unit_price      ?? existing.unit_price); //
    const trips     = Number(data.number_of_trips ?? existing.number_of_trips);
    const totalAmt  = Math.round((price * trips) * 100) / 100; // Correct: Price * Trips
    const cashRec   = Number(data.cash_received   ?? existing.cash_received); //
    const outstanding = Math.max(0, totalAmt - cashRec); //
    const payStatus = outstanding <= 0 ? 'Paid' : cashRec > 0 ? 'Partial' : 'Unpaid'; //
    db.prepare(`UPDATE deliveries SET customer_id=?,vehicle_id=?,driver_id=?,service_type=?,quantity_litres=?,number_of_trips=?,unit_price=?,total_amount=?,cash_received=?,outstanding_balance=?,delivery_location=?,payment_status=?,notes=?,delivery_date=? WHERE id=?`).run( //
      data.customer_id ?? existing.customer_id, //
      data.vehicle_id  != null ? Number(data.vehicle_id) : existing.vehicle_id, //
      data.driver_id   != null ? Number(data.driver_id)  : existing.driver_id, //
      data.service_type       || existing.service_type, //
      qty, Number(data.number_of_trips ?? existing.number_of_trips), price, totalAmt, cashRec, outstanding, //
      data.delivery_location  ?? existing.delivery_location, //
      payStatus, data.notes   ?? existing.notes, //
      data.delivery_date      || existing.delivery_date, id, //
    ); //
    const diff = outstanding - existing.outstanding_balance; //
    if (diff !== 0) db.prepare(`UPDATE customers SET outstanding_balance = outstanding_balance + ? WHERE id=?`).run(diff, data.customer_id ?? existing.customer_id); //
    logAction(data.user_name, 'UPDATE', 'deliveries', id, { old: existing, new: data });
    return { success: true }; //
  } catch (e) { //
    console.error('[deliveries:update]', e); //
    return { success: false, error: e.message }; //
  } //
});

ipcMain.handle('deliveries:generateCompiled', async (_, { ids, user_name }) => {
  try { return await generateCompiledFiles(ids, user_name); }
  catch (e) { return { success: false, error: e.message }; }
});

ipcMain.handle('deliveries:delete', (_, { id, user_name }) => { //
  try { //
    if (!id) return { success: false, error: 'Delivery ID is required' }; //
    const d = db.prepare(`SELECT * FROM deliveries WHERE id=?`).get(id); //
    if (d && d.outstanding_balance > 0) { //
      db.prepare(`UPDATE customers SET outstanding_balance = MAX(0, outstanding_balance - ?) WHERE id=?`).run(d.outstanding_balance, d.customer_id); //
    } //
    logAction(user_name, 'DELETE', 'deliveries', id, d);
    db.prepare(`DELETE FROM payments  WHERE delivery_id=?`).run(id); //
    db.prepare(`DELETE FROM deliveries WHERE id=?`).run(id); //
    return { success: true }; //
  } catch (e) { //
    console.error('[deliveries:delete]', e); //
    return { success: false, error: e.message }; //
  } //
});

// PAYMENTS
ipcMain.handle('payments:getAll', (_, filters = {}) => {
  let q = `SELECT p.*, c.full_name, c.account_number, d.delivery_number FROM payments p LEFT JOIN customers c ON p.customer_id=c.id LEFT JOIN deliveries d ON p.delivery_id=d.id WHERE 1=1`;
  const params = [];
  if (filters.search)    { q += ` AND (c.full_name LIKE ? OR c.account_number LIKE ? OR p.payment_ref LIKE ?)`; const l=`%${filters.search}%`; params.push(l,l,l); }
  if (filters.date_from) { q += ` AND p.payment_date>=?`; params.push(filters.date_from); }
  if (filters.date_to)   { q += ` AND p.payment_date<=?`; params.push(filters.date_to); }
  if (filters.method)    { q += ` AND p.payment_method=?`; params.push(filters.method); }
  try { //
    return db.prepare(q + ` ORDER BY p.created_at DESC`).all(...params); //
  } catch (e) { //
    console.error('[payments:getAll]', e); return { success: false, error: e.message }; //
  } //
});

ipcMain.handle('payments:create', (_, data) => {
  try {
    const amtPaid = Number(data.amount_paid);
    const payDate = data.payment_date || new Date().toISOString().split('T')[0];
    db.prepare(`INSERT INTO payments (payment_ref,customer_id,delivery_id,amount_paid,payment_method,received_by,notes,payment_date) VALUES (?,?,?,?,?,?,?,?)`).run(
      nextPaymentRef(), Number(data.customer_id),
      data.delivery_id ? Number(data.delivery_id) : null,
      amtPaid, data.payment_method || 'Cash', data.received_by || '', data.notes || '', payDate,
    );
    if (data.delivery_id) {
      const del = db.prepare(`SELECT * FROM deliveries WHERE id=?`).get(Number(data.delivery_id));
      if (del) {
        const newCash  = del.cash_received + amtPaid;
        const newOut   = Math.max(0, del.total_amount - newCash);
        const newStat  = newOut <= 0 ? 'Paid' : newCash > 0 ? 'Partial' : 'Unpaid';
        db.prepare(`UPDATE deliveries SET cash_received=?,outstanding_balance=?,payment_status=? WHERE id=?`).run(newCash, newOut, newStat, Number(data.delivery_id));
      }
    }
    db.prepare(`UPDATE customers SET outstanding_balance = MAX(0, outstanding_balance - ?) WHERE id=?`).run(amtPaid, Number(data.customer_id));
    logAction(data.received_by, 'CREATE', 'payments', null, data);
    return { success: true };
  } catch (e) { return { success: false, error: e.message }; }
});

ipcMain.handle('payments:update', (_, { id, user_name, ...data }) => {
  try {
    const existing = db.prepare(`SELECT * FROM payments WHERE id=?`).get(id);
    if (!existing) return { success: false, error: 'Payment not found' };
    
    const diff = Number(data.amount_paid) - existing.amount_paid;
    
    // Update Delivery Balance
    if (existing.delivery_id) {
      const del = db.prepare(`SELECT * FROM deliveries WHERE id=?`).get(existing.delivery_id);
      if (del) {
        const newCash = del.cash_received + diff;
        const newOut  = Math.max(0, del.total_amount - newCash);
        const newStat = newOut <= 0 ? 'Paid' : newCash > 0 ? 'Partial' : 'Unpaid';
        db.prepare(`UPDATE deliveries SET cash_received=?, outstanding_balance=?, payment_status=? WHERE id=?`)
          .run(newCash, newOut, newStat, existing.delivery_id);
      }
    }
    
    // Update Customer Balance
    db.prepare(`UPDATE customers SET outstanding_balance = MAX(0, outstanding_balance - ?) WHERE id=?`)
      .run(diff, existing.customer_id);
      
    db.prepare(`UPDATE payments SET amount_paid=?, payment_method=?, notes=?, payment_date=? WHERE id=?`)
      .run(Number(data.amount_paid), data.payment_method, data.notes, data.payment_date, id);
    
    logAction(user_name, 'UPDATE', 'payments', id, { old: existing, new: data });
    return { success: true };
  } catch (e) {
    console.error('[payments:update]', e);
    return { success: false, error: e.message };
  }
});

ipcMain.handle('payments:delete', (_, { id, user_name }) => {
  try {
    const p = db.prepare(`SELECT * FROM payments WHERE id=?`).get(id);
    if (!p) return { success: false, error: 'Payment record not found' };

    // Reverse Delivery Balance
    if (p.delivery_id) {
      const del = db.prepare(`SELECT * FROM deliveries WHERE id=?`).get(p.delivery_id);
      if (del) {
        const newCash = del.cash_received - p.amount_paid;
        const newOut  = del.total_amount - newCash;
        const newStat = newOut <= 0 ? 'Paid' : newCash > 0 ? 'Partial' : 'Unpaid';
        db.prepare(`UPDATE deliveries SET cash_received=?, outstanding_balance=?, payment_status=? WHERE id=?`)
          .run(newCash, newOut, newStat, p.delivery_id);
      }
    }

    // Reverse Customer Balance
    db.prepare(`UPDATE customers SET outstanding_balance = outstanding_balance + ? WHERE id=?`)
      .run(p.amount_paid, p.customer_id);

    db.prepare(`DELETE FROM payments WHERE id=?`).run(id);
    logAction(user_name, 'DELETE', 'payments', id, p);
    return { success: true };
  } catch (e) {
    console.error('[payments:delete]', e);
    return { success: false, error: e.message };
  }
});

ipcMain.handle('payments:dailySummary', (_, date) => {
  try { //
    const d = date || new Date().toISOString().split('T')[0]; //
    return { //
      total:    db.prepare(`SELECT COALESCE(SUM(amount_paid),0) s FROM payments WHERE payment_date=?`).get(d).s, //
      byMethod: db.prepare(`SELECT payment_method, COUNT(*) count, SUM(amount_paid) total FROM payments WHERE payment_date=? GROUP BY payment_method`).all(d), //
      byDriver: db.prepare(`SELECT dr.full_name as driver_name, COUNT(del.id) deliveries, SUM(del.cash_received) collected FROM deliveries del LEFT JOIN drivers dr ON del.driver_id=dr.id WHERE del.delivery_date=? GROUP BY del.driver_id`).all(d), //
      list:     db.prepare(`SELECT p.*, c.full_name, c.account_number FROM payments p LEFT JOIN customers c ON p.customer_id=c.id WHERE p.payment_date=? ORDER BY p.created_at DESC`).all(d), //
    }; //
  } catch (e) { //
    console.error('[payments:dailySummary]', e); //
    return { success: false, error: e.message }; //
  } //
});

// REPORTS
ipcMain.handle('reports:daily', (_, date) => {
  try { //
    const d = date || new Date().toISOString().split('T')[0]; //
    const deliveries = db.prepare(`SELECT del.*, c.full_name, c.account_number, v.vehicle_number, dr.full_name as driver_name FROM deliveries del LEFT JOIN customers c ON del.customer_id=c.id LEFT JOIN vehicles v ON del.vehicle_id=v.id LEFT JOIN drivers dr ON del.driver_id=dr.id WHERE del.delivery_date=? ORDER BY del.created_at DESC`).all(d); //
    const summary    = db.prepare(`SELECT COUNT(*) count, COALESCE(SUM(total_amount),0) revenue, COALESCE(SUM(cash_received),0) collected, COALESCE(SUM(outstanding_balance),0) outstanding FROM deliveries WHERE delivery_date=?`).get(d); //
    return { date: d, deliveries, summary }; //
  } catch (e) { //
    console.error('[reports:daily]', e); //
    return { success: false, error: e.message }; //
  } //
});

ipcMain.handle('reports:vehicle', (_, { vehicleId, dateFrom, dateTo } = {}) => {
  try { //
    let q = `SELECT del.*, c.full_name, c.account_number, dr.full_name as driver_name FROM deliveries del LEFT JOIN customers c ON del.customer_id=c.id LEFT JOIN drivers dr ON del.driver_id=dr.id WHERE 1=1`; //
    const p = []; //
    if (vehicleId) { q += ` AND del.vehicle_id=?`; p.push(vehicleId); } //
    if (dateFrom)  { q += ` AND del.delivery_date>=?`; p.push(dateFrom); } //
    if (dateTo)    { q += ` AND del.delivery_date<=?`; p.push(dateTo); } //
    return db.prepare(q + ` ORDER BY del.delivery_date DESC`).all(...p); //
  } catch (e) { //
    console.error('[reports:vehicle]', e); //
    return { success: false, error: e.message }; //
  } //
});

ipcMain.handle('reports:outstanding', () => {
  try {
    return db.prepare(`SELECT c.id, c.full_name, c.account_number, c.phone, c.area, c.service_type, COALESCE(SUM(d.outstanding_balance),0) as total_outstanding, COUNT(d.id) as delivery_count FROM customers c JOIN deliveries d ON c.id=d.customer_id WHERE d.payment_status != 'Paid' AND d.outstanding_balance > 0 GROUP BY c.id HAVING total_outstanding > 0 ORDER BY total_outstanding DESC`).all();
  } catch (e) {
    console.error('[reports:outstanding]', e);
    return { success: false, error: e.message };
  }
});

ipcMain.handle('reports:exportCSV', (_, { data, filename }) => {
  try {
    const s   = getSettings();
    const dir = path.join(s.export_directory || exportsBase, 'Reports');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const filePath = path.join(dir, filename);
    fs.writeFileSync(filePath, '\ufeff' + data, 'utf8');
    return { success: true, path: filePath };
  } catch (e) { return { success: false, error: e.message }; }
});

ipcMain.handle('reports:auditLogs', () => {
  try { return db.prepare(`SELECT * FROM audit_logs ORDER BY timestamp DESC LIMIT 500`).all(); }
  catch (e) { return { success: false, error: e.message }; }
});

ipcMain.handle('reports:driverLog', (_, { dateFrom, dateTo } = {}) => {
  try {
    let q = `
      SELECT d.delivery_date, dr.full_name as driver_name, v.vehicle_number,
             d.number_of_trips, d.delivery_location, c.full_name as customer_name
      FROM deliveries d
      LEFT JOIN drivers dr ON d.driver_id = dr.id
      LEFT JOIN vehicles v ON d.vehicle_id = v.id
      LEFT JOIN customers c ON d.customer_id = c.id
      WHERE 1=1
    `;
    const p = [];
    if (dateFrom) { q += ` AND d.delivery_date >= ?`; p.push(dateFrom); }
    if (dateTo)   { q += ` AND d.delivery_date <= ?`; p.push(dateTo); }
    q += ` ORDER BY d.delivery_date DESC`;
    return db.prepare(q).all(...p);
  } catch (e) {
    console.error('[reports:driverLog]', e);
    return { success: false, error: e.message };
  }
});

// USERS
ipcMain.handle('users:getAll', () => { //
  try { return db.prepare(`SELECT id,name,email,role,status,created_at FROM users ORDER BY created_at DESC`).all(); } //
  catch (e) { console.error('[users:getAll]', e); return { success: false, error: e.message }; } //
}); //


ipcMain.handle('users:create', (_, data) => {
  try {
    const r = db.prepare(`INSERT INTO users (name,email,password,role,status) VALUES (?,?,?,?,?)`).run(data.name, data.email, data.password, data.role || 'operator', data.status || 'active');
    return { success: true, id: r.lastInsertRowid };
  } catch (e) { return { success: false, error: e.message }; }
});

ipcMain.handle('users:update', (_, { id, ...data }) => {
  try { //
    if (!id) return { success: false, error: 'User ID is required' }; //
    const allowed = ['name','email','password','role','status']; //
    const f = {}; allowed.forEach(k => { if (data[k] !== undefined && data[k] !== '') f[k] = data[k]; }); //
    if (!Object.keys(f).length) return { success: false, error: 'Nothing to update' }; //
    db.prepare(`UPDATE users SET ${Object.keys(f).map(k=>`${k}=?`).join(',')} WHERE id=?`).run(...Object.values(f), id); //
    return { success: true }; //
  } catch (e) { //
    console.error('[users:update]', e); //
    return { success: false, error: e.message }; //
  } //
});

ipcMain.handle('users:delete', (_, id) => { //
  try { //
    if (!id) return { success: false, error: 'User ID is required' }; //
    db.prepare(`DELETE FROM users WHERE id=?`).run(id); //
    return { success: true }; //
  } catch (e) { //
    console.error('[users:delete]', e); //
    return { success: false, error: e.message }; //
  } //
}); //

// FILE SYSTEM
ipcMain.handle('fs:openFolder', (_, folderPath) => {
  try {
    if (folderPath && fs.existsSync(folderPath)) { shell.openPath(folderPath); return { success: true }; }
    return { success: false, error: 'Folder not found' };
  } catch (e) {
    console.error('[fs:openFolder]', e);
    return { success: false, error: e.message };
  }
});

ipcMain.handle('fs:openFile', (_, filePath) => {
  try {
    if (filePath && fs.existsSync(filePath)) { shell.openPath(filePath); return { success: true }; }
    return { success: false, error: 'File not found' };
  } catch (e) {
    console.error('[fs:openFile]', e);
    return { success: false, error: e.message };
  }
});

ipcMain.handle('fs:selectDirectory', async () => {
  try {
    const result = await dialog.showOpenDialog(mainWindow, { properties: ['openDirectory'] });
    if (!result.canceled && result.filePaths.length > 0) return { success: true, path: result.filePaths[0] };
    return { success: false };
  } catch (e) {
    return { success: false, error: e.message };
  }
});

ipcMain.handle('fs:fileExists', (_, filePath) => fs.existsSync(filePath));

// DB BACKUP / RESTORE
ipcMain.handle('db:backup', async () => {
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: `kortahun-backup-${Date.now()}.sqlite`,
    filters: [{ name: 'SQLite Database', extensions: ['sqlite'] }],
  });
  if (result.canceled) return { success: false };
  try {
    await db.backup(result.filePath);
    return { success: true, path: result.filePath };
  } catch (e) { return { success: false, error: e.message }; }
});

ipcMain.handle('db:restore', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [{ name: 'SQLite Database', extensions: ['sqlite'] }],
  });
  if (result.canceled || !result.filePaths.length) return { success: false };
  try {
    db.close();
    fs.copyFileSync(result.filePaths[0], dbPath);
    const Database = require('better-sqlite3');
    db = new Database(dbPath);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    return { success: true };
  } catch (e) { return { success: false, error: e.message }; }
});

// ── WINDOW ────────────────────────────────────────────────────────────────────
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440, height: 900,
    minWidth: 1200, minHeight: 700,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
    title: 'Kortahun Water Logistics',
    show: false,
    backgroundColor: '#EBF8FF',
  });
  
  if (isDev) { //
    // Clear cache and storage data in development to ensure fresh loads //
    mainWindow.webContents.session.clearCache(); //
    mainWindow.webContents.session.clearStorageData(); //
    mainWindow.webContents.openDevTools(); //
  } //

  if (process.env.ELECTRON_START_URL) {
    mainWindow.loadURL(process.env.ELECTRON_START_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'build', 'index.html')).catch(err => {
      console.error('Failed to load file:', err);
      dialog.showErrorBox('Loading Error', `Failed to load the application: ${err.message}. Please restart the app.`);
    });
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.maximize();
  });
  mainWindow.on('closed', () => { mainWindow = null; });
}

// ── APP STARTUP — paths resolved here, AFTER app is ready ────────────────────
app.whenReady().then(() => {
  try {
    resolvePaths();                                                         // safe: app is ready
    if (!fs.existsSync(exportsBase)) fs.mkdirSync(exportsBase, { recursive: true });
    initDB();
    createWindow();
  } catch (err) {
    console.error('[STARTUP ERROR]', err);
    dialog.showErrorBox('Startup Error', err.message);
  }
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
