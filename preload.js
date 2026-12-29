const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('medbillDesktop', {
  isDesktop: true,
  version: '1.3.0',
  platform: process.platform,
  getPrinters: () => ipcRenderer.invoke('get-printers'),
  getDevices: () => ipcRenderer.invoke('get-devices'),
  getMobileScannerInfo: () => ipcRenderer.invoke('get-mobile-scanner-info'),
  silentPrint: (payload) => ipcRenderer.invoke('silent-print', payload),
  syncInventoryToMobile: (items) => ipcRenderer.send('sync-inventory-to-mobile', items),
  onMobileScan: (cb) => {
    ipcRenderer.removeAllListeners('mobile-scan');
    ipcRenderer.on('mobile-scan', (_event, data) => cb(data));
  },
  onMobileDevicesChanged: (cb) => {
    ipcRenderer.removeAllListeners('mobile-devices-changed');
    ipcRenderer.on('mobile-devices-changed', (_event, list) => cb(list));
  }
});
