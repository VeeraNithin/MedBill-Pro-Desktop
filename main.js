const { app, BrowserWindow, Menu, dialog } = require('electron');
const path = require('path');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    title: 'MedBill Pro — 3-in-1 Billing Software',
    backgroundColor: '#f4f7fa',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'app', 'index.html'));

  const menuTemplate = [
    {
      label: 'File',
      submenu: [
        {
          label: 'New Bill',
          accelerator: 'CmdOrCtrl+N',
          click: () => mainWindow.webContents.executeJavaScript('window.switchTab && window.switchTab("billing"); window.clearCart && window.clearCart();')
        },
        {
          label: 'Print Receipt',
          accelerator: 'CmdOrCtrl+P',
          click: () => mainWindow.webContents.executeJavaScript('window.printReceiptNow && window.printReceiptNow();')
        },
        {
          label: 'Sync Offline Bills Now',
          accelerator: 'CmdOrCtrl+S',
          click: () => mainWindow.webContents.executeJavaScript('window.syncPendingQueue && window.syncPendingQueue(true);')
        },
        { type: 'separator' },
        { role: 'quit', label: 'Exit MedBill Pro' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'About MedBill Pro',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'About MedBill Pro',
              message: 'MedBill Pro v1.0.0',
              detail: 'Offline-First 3-in-1 Healthcare Billing Software (Pharmacy • Clinic • Agency GST)\n\nFeatures:\n• 100% Offline Local Storage + Auto Google Sheets Sync\n• Code-128 Barcode Sticker Generator & Scanner Support\n• Dynamic 58mm / 80mm Thermal, A5 & A4 Printing\n\nBuilt by NGI (Nithin Group of Industries) — https://ngiai.me'
            });
          }
        }
      ]
    }
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(menuTemplate));
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
