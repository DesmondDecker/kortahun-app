const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // Auth
  login:          (data) => ipcRenderer.invoke('auth:login', data),
  changePassword: (data) => ipcRenderer.invoke('auth:changePassword', data),

  // Settings
  getSettings:    ()     => ipcRenderer.invoke('settings:getAll'),
  setSetting:     (data) => ipcRenderer.invoke('settings:set', data),
  setSettingsBulk:(data) => ipcRenderer.invoke('settings:setBulk', data),

  // Dashboard
  getDashboardStats: () => ipcRenderer.invoke('dashboard:stats'),

  // Customers
  getCustomers:   (f) => ipcRenderer.invoke('customers:getAll', f),
  getCustomerById:(id)=> ipcRenderer.invoke('customers:getById', id),
  createCustomer: (d) => ipcRenderer.invoke('customers:create', d),
  updateCustomer: (d) => ipcRenderer.invoke('customers:update', d),
  deleteCustomer: (d) => ipcRenderer.invoke('customers:delete', d),

  // Vehicles
  getVehicles:   (f) => ipcRenderer.invoke('vehicles:getAll', f),
  createVehicle: (d) => ipcRenderer.invoke('vehicles:create', d),
  updateVehicle: (d) => ipcRenderer.invoke('vehicles:update', d),
  deleteVehicle: (id)=> ipcRenderer.invoke('vehicles:delete', id),

  // Drivers
  getDrivers:   (f) => ipcRenderer.invoke('drivers:getAll', f),
  createDriver: (d) => ipcRenderer.invoke('drivers:create', d),
  updateDriver: (d) => ipcRenderer.invoke('drivers:update', d),
  deleteDriver: (id)=> ipcRenderer.invoke('drivers:delete', id),

  // Deliveries
  getDeliveries:       (f)  => ipcRenderer.invoke('deliveries:getAll', f),
  getDeliveryById:     (id) => ipcRenderer.invoke('deliveries:getById', id),
  createDelivery:      (d)  => ipcRenderer.invoke('deliveries:create', d),
  updateDelivery:      (d)  => ipcRenderer.invoke('deliveries:update', d),
  deleteDelivery:      (id) => ipcRenderer.invoke('deliveries:delete', id),
  regenerateFiles:     (id) => ipcRenderer.invoke('deliveries:regenerateFiles', id),
  generateCompiledDocs:(d)  => ipcRenderer.invoke('deliveries:generateCompiled', d),

  // Payments
  getPayments:      (f) => ipcRenderer.invoke('payments:getAll', f),
  createPayment:    (d) => ipcRenderer.invoke('payments:create', d),
  updatePayment:    (d) => ipcRenderer.invoke('payments:update', d),
  deletePayment:    (d) => ipcRenderer.invoke('payments:delete', d),
  getDailySummary:  (d) => ipcRenderer.invoke('payments:dailySummary', d),

  // Reports
  getDailyReport:       (d)  => ipcRenderer.invoke('reports:daily', d),
  getVehicleReport:     (f)  => ipcRenderer.invoke('reports:vehicle', f),
  getOutstandingReport: ()   => ipcRenderer.invoke('reports:outstanding'),
  exportReportCSV:      (d)  => ipcRenderer.invoke('reports:exportCSV', d),
  getAuditLogs:         ()   => ipcRenderer.invoke('reports:auditLogs'),
  getDriverLog:         (f)  => ipcRenderer.invoke('reports:driverLog', f),

  // Users
  getUsers:    ()   => ipcRenderer.invoke('users:getAll'),
  createUser:  (d)  => ipcRenderer.invoke('users:create', d),
  updateUser:  (d)  => ipcRenderer.invoke('users:update', d),
  deleteUser:  (id) => ipcRenderer.invoke('users:delete', id),

  // File system
  openFolder:      (p)  => ipcRenderer.invoke('fs:openFolder', p),
  openFile:        (p)  => ipcRenderer.invoke('fs:openFile', p),
  showItem:        (p)  => ipcRenderer.invoke('fs:showItem', p),
  selectDirectory: ()   => ipcRenderer.invoke('fs:selectDirectory'),
  fileExists:      (p)  => ipcRenderer.invoke('fs:fileExists', p),

  // DB Backup / Restore
  backupDatabase:  () => ipcRenderer.invoke('db:backup'),
  restoreDatabase: () => ipcRenderer.invoke('db:restore'),
});
