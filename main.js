const { app, BrowserWindow, Menu, ipcMain, shell } = require('electron');
const path = require('path');
const http = require('http');
const os = require('os');
const { execFile } = require('child_process');
const QRCode = require('qrcode');

let mainWindow = null;
let mobileServer = null;
let mobileServerPort = 4789;
let mobileServerUrl = '';
let mobileServerIp = '127.0.0.1';
let mobileQrDataUrl = '';
let cachedInventory = [];
const connectedMobiles = new Map(); // id -> { id, name, ip, lastSeen }

function getLocalIPv4() {
  const nets = os.networkInterfaces();
  const candidates = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        const score = /wi-fi|wifi|wlan|ethernet/i.test(name) ? 2 : 1;
        candidates.push({ address: net.address, score });
      }
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates.length ? candidates[0].address : '127.0.0.1';
}

function getActiveMobiles() {
  const now = Date.now();
  const list = [];
  for (const [id, info] of connectedMobiles.entries()) {
    if (now - info.lastSeen < 25000) {
      list.push(info);
    } else {
      connectedMobiles.delete(id);
    }
  }
  return list;
}

function broadcastMobiles() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('mobile-devices-changed', getActiveMobiles());
  }
}

function parseDeviceLabel(ua = '') {
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/iPad/i.test(ua)) return 'iPad';
  if (/Android/i.test(ua)) {
    const m = ua.match(/Android [^;]+;\s*([^)]+)\)/i);
    if (m && m[1]) return `Android (${m[1].replace(/Build\/.*/i, '').trim().slice(0, 22)})`;
    return 'Android Phone';
  }
  return 'Mobile Browser';
}

function buildMobileScannerHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<title>MedBill Pro — Mobile Scanner</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif}
  body{background:#0b1220;color:#f1f5f9;min-height:100vh;padding:14px;display:flex;flex-direction:column;gap:12px}
  .top{display:flex;align-items:center;justify-content:space-between;background:#111c33;border:1px solid #1e3a5f;border-radius:14px;padding:12px 14px}
  .brand{font-weight:800;font-size:16px;color:#2dd4bf;display:flex;align-items:center;gap:8px}
  .pill{font-size:11px;font-weight:700;padding:4px 10px;border-radius:999px;background:#064e3b;color:#6ee7b7;border:1px solid #059669}
  .card{background:#111c33;border:1px solid #1e293b;border-radius:14px;padding:14px;display:flex;flex-direction:column;gap:10px}
  .title{font-size:13px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:.04em}
  .row{display:flex;gap:8px}
  input[type=text]{flex:1;background:#0f172a;border:1px solid #334155;color:#fff;padding:12px;border-radius:10px;font-size:16px;outline:none}
  input[type=text]:focus{border-color:#14b8a6}
  .btn{background:#0d9488;color:#fff;border:none;border-radius:10px;padding:12px 16px;font-size:15px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px}
  .btn:active{transform:scale(.98)}
  .btn-blue{background:#2563eb}
  .btn-dark{background:#1e293b;border:1px solid #334155}
  .cam-box{position:relative;border-radius:12px;overflow:hidden;background:#020617;border:1px solid #1e293b;display:none}
  video{width:100%;max-height:220px;object-fit:cover;display:block}
  .scan-line{position:absolute;left:10%;right:10%;top:50%;height:2px;background:#2dd4bf;box-shadow:0 0 12px #2dd4bf}
  .status{font-size:13px;padding:10px 12px;border-radius:10px;background:#0f172a;border:1px solid #1e293b;color:#cbd5e1;min-height:40px;display:flex;align-items:center}
  .status.ok{background:#064e3b;border-color:#059669;color:#d1fae5}
  .status.err{background:#450a0a;border-color:#dc2626;color:#fecaca}
  .inv-list{display:flex;flex-direction:column;gap:6px;max-height:260px;overflow-y:auto}
  .inv-item{background:#0f172a;border:1px solid #1e293b;border-radius:10px;padding:10px 12px;display:flex;justify-content:space-between;align-items:center;gap:8px}
  .inv-item:active{background:#134e4a;border-color:#14b8a6}
  .inv-name{font-size:14px;font-weight:700;color:#f8fafc}
  .inv-sub{font-size:11px;color:#94a3b8;margin-top:2px}
  .inv-price{font-size:14px;font-weight:800;color:#2dd4bf;white-space:nowrap}
  .note{font-size:11px;color:#64748b;line-height:1.4}
</style>
</head>
<body>
  <div class="top">
    <div class="brand">📱 MedBill Scanner</div>
    <div class="pill" id="connPill">● Connected to PC</div>
  </div>

  <div class="status" id="statusBox">Ready! Scan a barcode or tap any item below to send directly to PC Billing Counter.</div>

  <div class="card">
    <div class="title">1. Camera Barcode Scan</div>
    <div class="row">
      <button class="btn" style="flex:1" onclick="startLiveCamera()">📷 Live Camera</button>
      <label class="btn btn-blue" style="flex:1;cursor:pointer">
        📸 Snap Barcode
        <input type="file" accept="image/*" capture="environment" style="display:none" onchange="scanPhotoFile(this)">
      </label>
    </div>
    <div class="cam-box" id="camBox">
      <video id="camVideo" playsinline muted></video>
      <div class="scan-line"></div>
      <button class="btn btn-dark" style="width:100%;border-radius:0" onclick="stopLiveCamera()">Stop Camera</button>
    </div>
    <div class="note">Tip: Use "Snap Barcode" if your phone browser blocks live camera on local Wi-Fi, or type/search below.</div>
  </div>

  <div class="card">
    <div class="title">2. Type Barcode / Code</div>
    <div class="row">
      <input type="text" id="codeInput" placeholder="e.g. MED1001" autocomplete="off" onkeydown="if(event.key==='Enter')sendManualCode()">
      <button class="btn" onclick="sendManualCode()">Send</button>
    </div>
  </div>

  <div class="card">
    <div class="title">3. Tap Item from PC Inventory</div>
    <input type="text" id="invSearch" placeholder="Search medicine, test, or code..." oninput="renderInv()">
    <div class="inv-list" id="invList"><div class="note">Loading items from PC...</div></div>
  </div>

<script>
const clientId = 'mob-' + Math.random().toString(36).slice(2, 9);
let inventory = [];
let stream = null;
let scanTimer = null;
let lastCode = '';
let lastCodeAt = 0;

function setStatus(msg, cls='') {
  const el = document.getElementById('statusBox');
  el.className = 'status ' + cls;
  el.textContent = msg;
}

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = 1040; g.gain.value = 0.12;
    o.connect(g); g.connect(ctx.destination);
    o.start(); setTimeout(() => { o.stop(); ctx.close(); }, 110);
  } catch (e) {}
}

async function ping() {
  try {
    const r = await fetch('/api/ping', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: clientId })
    });
    if (r.ok) {
      document.getElementById('connPill').textContent = '● Connected to PC';
      document.getElementById('connPill').style.background = '#064e3b';
    }
  } catch (e) {
    document.getElementById('connPill').textContent = '● Reconnecting...';
    document.getElementById('connPill').style.background = '#7f1d1d';
  }
}

async function loadInventory() {
  try {
    const r = await fetch('/api/inventory');
    inventory = await r.json();
    renderInv();
  } catch (e) {}
}

function renderInv() {
  const q = (document.getElementById('invSearch').value || '').trim().toLowerCase();
  const list = document.getElementById('invList');
  const filtered = inventory.filter(i => !q || (i.name||'').toLowerCase().includes(q) || (i.code||'').toLowerCase().includes(q)).slice(0, 40);
  if (!filtered.length) {
    list.innerHTML = '<div class="note">No matching items found.</div>';
    return;
  }
  list.innerHTML = filtered.map(i => \`
    <div class="inv-item" onclick="sendBarcode('\${String(i.code).replace(/'/g,"\\\\'")}', '\${String(i.name).replace(/'/g,"\\\\'")}')">
      <div>
        <div class="inv-name">\${i.name}</div>
        <div class="inv-sub">\${i.code} • \${i.dept || 'pharmacy'} • Stock: \${i.stock ?? '-'}</div>
      </div>
      <div class="inv-price">₹\${i.rate}</div>
    </div>
  \`).join('');
}

async function sendBarcode(code, label='') {
  const clean = String(code || '').trim();
  if (!clean) return;
  const now = Date.now();
  if (clean === lastCode && now - lastCodeAt < 1400) return;
  lastCode = clean; lastCodeAt = now;
  try {
    const r = await fetch('/api/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: clientId, code: clean })
    });
    if (r.ok) {
      beep();
      setStatus('✅ Sent to PC: ' + (label ? label + ' (' + clean + ')' : clean), 'ok');
    } else {
      setStatus('Failed to reach PC.', 'err');
    }
  } catch (e) {
    setStatus('Connection lost. Check same Wi-Fi.', 'err');
  }
}

function sendManualCode() {
  const inp = document.getElementById('codeInput');
  if (!inp.value.trim()) return;
  sendBarcode(inp.value.trim());
  inp.value = '';
}

async function startLiveCamera() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    setStatus('Live camera requires HTTPS on this browser. Use "Snap Barcode" or Tap Item below!', 'err');
    return;
  }
  if (!('BarcodeDetector' in window)) {
    setStatus('BarcodeDetector not supported on this browser. Use "Snap Barcode" or Tap Item below.', 'err');
    return;
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    const v = document.getElementById('camVideo');
    v.srcObject = stream;
    await v.play();
    document.getElementById('camBox').style.display = 'block';
    setStatus('Point camera at barcode...', '');
    const detector = new BarcodeDetector({ formats: ['code_128','ean_13','ean_8','qr_code','code_39','upc_a'] });
    scanTimer = setInterval(async () => {
      try {
        const codes = await detector.detect(v);
        if (codes && codes.length) {
          sendBarcode(codes[0].rawValue);
        }
      } catch (e) {}
    }, 350);
  } catch (e) {
    setStatus('Camera blocked on HTTP Wi-Fi. Use "Snap Barcode" or Tap Item below!', 'err');
  }
}

function stopLiveCamera() {
  if (scanTimer) clearInterval(scanTimer);
  if (stream) stream.getTracks().forEach(t => t.stop());
  stream = null;
  document.getElementById('camBox').style.display = 'none';
}

async function scanPhotoFile(input) {
  const file = input.files && input.files[0];
  input.value = '';
  if (!file) return;
  if (!('BarcodeDetector' in window)) {
    setStatus('This mobile browser lacks built-in barcode decoding. Type the code or tap item below.', 'err');
    return;
  }
  try {
    setStatus('Reading barcode from photo...', '');
    const bmp = await createImageBitmap(file);
    const detector = new BarcodeDetector({ formats: ['code_128','ean_13','ean_8','qr_code','code_39','upc_a'] });
    const codes = await detector.detect(bmp);
    if (codes && codes.length) {
      sendBarcode(codes[0].rawValue);
    } else {
      setStatus('No barcode detected in photo. Try closer focus or type the code below.', 'err');
    }
  } catch (e) {
    setStatus('Could not decode image: ' + e.message, 'err');
  }
}

ping();
loadInventory();
setInterval(ping, 5000);
setInterval(loadInventory, 12000);
</script>
</body>
</html>`;
}

function startMobileScannerServer() {
  mobileServerIp = getLocalIPv4();
  const server = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const remoteIp = (req.socket.remoteAddress || '').replace(/^::ffff:/, '');
    const ua = req.headers['user-agent'] || '';

    if (req.method === 'GET' && (req.url === '/' || req.url.startsWith('/?'))) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(buildMobileScannerHtml());
      return;
    }

    if (req.method === 'GET' && req.url === '/api/inventory') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(cachedInventory || []));
      return;
    }

    if (req.method === 'POST' && (req.url === '/api/ping' || req.url === '/api/scan')) {
      let body = '';
      req.on('data', chunk => {
        body += chunk;
        if (body.length > 65536) req.destroy();
      });
      req.on('end', () => {
        let data = {};
        try { data = JSON.parse(body || '{}'); } catch (e) {}
        const id = data.id || remoteIp || 'mobile';
        const deviceName = parseDeviceLabel(ua);
        connectedMobiles.set(id, { id, name: deviceName, ip: remoteIp, lastSeen: Date.now() });
        broadcastMobiles();

        if (req.url === '/api/scan' && data.code) {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('mobile-scan', {
              code: String(data.code).trim(),
              deviceName,
              ip: remoteIp
            });
          }
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
      });
      return;
    }

    res.writeHead(404);
    res.end('Not Found');
  });

  server.on('error', () => {
    mobileServerPort += 1;
    if (mobileServerPort < 4810) {
      server.listen(mobileServerPort, '0.0.0.0');
    }
  });

  server.listen(mobileServerPort, '0.0.0.0', async () => {
    mobileServer = server;
    mobileServerUrl = `http://${mobileServerIp}:${mobileServerPort}`;
    try {
      mobileQrDataUrl = await QRCode.toDataURL(mobileServerUrl, { width: 220, margin: 1 });
    } catch (e) {
      mobileQrDataUrl = '';
    }
  });

  setInterval(broadcastMobiles, 10000);
}

function listWindowsHardwareScanners() {
  return new Promise(resolve => {
    if (process.platform !== 'win32') {
      resolve([]);
      return;
    }
    const psCmd =
      "Get-PnpDevice -Class HIDClass,Keyboard,Ports -Status OK | " +
      "Where-Object { $_.FriendlyName -match 'Barcode|Scanner|Honeywell|Zebra|Symbol|Datalogic|POS|HID Keyboard|USB Serial|COM' } | " +
      "Select-Object -First 12 FriendlyName,Class | ConvertTo-Json -Compress";
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', psCmd],
      { timeout: 2500 },
      (err, stdout) => {
        if (err || !stdout || !stdout.trim()) {
          resolve([]);
          return;
        }
        try {
          const parsed = JSON.parse(stdout.trim());
          const arr = Array.isArray(parsed) ? parsed : [parsed];
          resolve(
            arr
              .filter(d => d && d.FriendlyName)
              .map(d => ({ name: d.FriendlyName, type: d.Class || 'HID' }))
          );
        } catch (e) {
          resolve([]);
        }
      }
    );
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 820,
    minWidth: 1120,
    minHeight: 680,
    title: 'MedBill Pro — 3-in-1 Offline POS Billing Software',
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
        { label: 'Reload App', accelerator: 'CmdOrCtrl+R', click: () => mainWindow.reload() },
        { type: 'separator' },
        { role: 'quit', label: 'Exit MedBill Pro' }
      ]
    },
    {
      label: 'View',
      submenu: [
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
        { label: 'NGI Portfolio', click: () => shell.openExternal('https://nithin-portfolio.ngiai.me') },
        { label: 'Toggle DevTools', accelerator: 'F12', click: () => mainWindow.webContents.toggleDevTools() }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(menuTemplate));
}

ipcMain.handle('get-printers', async () => {
  if (!mainWindow) return [];
  try {
    return await mainWindow.webContents.getPrintersAsync();
  } catch (e) {
    return [];
  }
});

ipcMain.handle('get-devices', async () => {
  const printers = mainWindow ? await mainWindow.webContents.getPrintersAsync().catch(() => []) : [];
  const scanners = await listWindowsHardwareScanners();
  return {
    printers: printers.map(p => ({
      name: p.name,
      displayName: p.displayName || p.name,
      isDefault: !!p.isDefault,
      status: p.status
    })),
    scanners,
    mobiles: getActiveMobiles(),
    mobileUrl: mobileServerUrl,
    mobileIp: mobileServerIp,
    mobilePort: mobileServerPort
  };
});

ipcMain.handle('get-mobile-scanner-info', async () => {
  const ip = getLocalIPv4();
  if (ip !== mobileServerIp) {
    mobileServerIp = ip;
    mobileServerUrl = `http://${mobileServerIp}:${mobileServerPort}`;
    try {
      mobileQrDataUrl = await QRCode.toDataURL(mobileServerUrl, { width: 220, margin: 1 });
    } catch (e) {}
  }
  return {
    url: mobileServerUrl,
    ip: mobileServerIp,
    port: mobileServerPort,
    qrDataUrl: mobileQrDataUrl,
    mobiles: getActiveMobiles()
  };
});

ipcMain.on('sync-inventory-to-mobile', (_event, items) => {
  if (Array.isArray(items)) {
    cachedInventory = items.map(i => ({
      code: i.code,
      name: i.name,
      rate: i.rate,
      dept: i.dept,
      stock: i.stock
    }));
  }
});

ipcMain.handle('silent-print', async (_event, payload = {}) => {
  const { html, deviceName = '', silent = true } = payload;
  if (!html) return { ok: false, error: 'Empty print HTML' };

  return new Promise(resolve => {
    const printWin = new BrowserWindow({
      show: false,
      width: 800,
      height: 1000,
      webPreferences: {
        sandbox: true,
        contextIsolation: true
      }
    });

    let settled = false;
    const finish = result => {
      if (settled) return;
      settled = true;
      try { printWin.close(); } catch (e) {}
      resolve(result);
    };

    printWin.webContents.once('did-finish-load', () => {
      setTimeout(() => {
        const opts = {
          silent: !!silent,
          printBackground: true,
          margins: { marginType: 'none' }
        };
        if (deviceName) opts.deviceName = deviceName;
        printWin.webContents.print(opts, (success, failureReason) => {
          finish({ ok: !!success, error: failureReason || '' });
        });
      }, 120);
    });

    printWin.webContents.once('did-fail-load', (_e, _code, desc) => {
      finish({ ok: false, error: desc || 'Failed to load print template' });
    });

    printWin.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
    setTimeout(() => finish({ ok: false, error: 'Print timeout' }), 15000);
  });
});

app.whenReady().then(() => {
  startMobileScannerServer();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (mobileServer) {
    try { mobileServer.close(); } catch (e) {}
  }
  if (process.platform !== 'darwin') app.quit();
});
