const { app, BrowserWindow, Menu, dialog, ipcMain } = require('electron');
const path = require('path');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 820,
    minWidth: 1024,
    minHeight: 650,
    title: 'MedBill Pro — 3-in-1 POS Billing Software',
    backgroundColor: '#f1f5f9',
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
          label: 'New Bill (F4)',
          accelerator: 'CmdOrCtrl+N',
          click: () => mainWindow.webContents.executeJavaScript('window.switchTab && window.switchTab("billing"); window.clearCart && window.clearCart();')
        },
        {
          label: 'Save & Instant Print (F2)',
          accelerator: 'F2',
          click: () => mainWindow.webContents.executeJavaScript('window.saveAndPrintBill && window.saveAndPrintBill();')
        },
        {
          label: 'Sync Offline Queue Now',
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
              message: 'MedBill Pro v1.2.0 — Native POS Desktop Software',
              detail: 'Zero-Lag Offline-First 3-in-1 Healthcare Billing Software\n• Instant Silent Thermal (58mm/80mm) & A5/A4 Printing\n• Separate Pharmacy, Clinic & Agency Dashboards\n• Built-in Customers & Leads Directory\n• Auto Google Sheets Multi-Tab Sync\n\nBuilt by NGI (Nithin Group of Industries)'
            });
          }
        }
      ]
    }
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(menuTemplate));
}

// Get installed Windows printers asynchronously
ipcMain.handle('get-printers', async () => {
  if (!mainWindow) return [];
  try {
    const list = await mainWindow.webContents.getPrintersAsync();
    return list.map(p => ({ name: p.name, displayName: p.displayName || p.name, isDefault: !!p.isDefault }));
  } catch (e) {
    return [];
  }
});

// Zero-lag direct silent print via offscreen hidden window (no print dialog, no tab redirect!)
ipcMain.handle('silent-print', async (_event, payload) => {
  const { html, deviceName, silent = true } = payload || {};
  return new Promise((resolve) => {
    const printWin = new BrowserWindow({
      show: false,
      width: 800,
      height: 600,
      webPreferences: { offscreen: false, sandbox: false }
    });

    printWin.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));

    printWin.webContents.once('did-finish-load', () => {
      setTimeout(() => {
        const opts = {
          silent: !!silent,
          printBackground: true,
          margins: { marginType: 'none' }
        };
        if (deviceName && deviceName !== '__DEFAULT__') {
          opts.deviceName = deviceName;
        }
        printWin.webContents.print(opts, (success, failureReason) => {
          if (!printWin.isDestroyed()) printWin.close();
          resolve({ ok: !!success, error: failureReason || '' });
        });
      }, 80);
    });

    printWin.webContents.once('did-fail-load', (_e, _code, desc) => {
      if (!printWin.isDestroyed()) printWin.close();
      resolve({ ok: false, error: desc || 'Failed to render print job' });
    });
  });
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
