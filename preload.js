const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('medbillDesktop', {
  isDesktop: true,
  version: '1.2.0',
  platform: process.platform,
  getPrinters: () => ipcRenderer.invoke('get-printers'),
  silentPrint: (payload) => ipcRenderer.invoke('silent-print', payload)
});
