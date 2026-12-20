'use strict';

const { app, BrowserWindow, Menu, dialog, ipcMain, safeStorage, shell } = require('electron');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { spawn } = require('node:child_process');

const PORT = Number(process.env.ANTEENA_DESKTOP_PORT || 8000);
const BASE_URL = `http://127.0.0.1:${PORT}`;
const APP_ID = 'com.anteena.workstation';
let bridgeProcess = null;
let ownsBridge = false;
let aiApiKey = '';
let apiKeySavedSecurely = false;
let mainWindow = null;
let quitting = false;
let startPromise = null;

if (process.platform === 'win32') app.setAppUserModelId(APP_ID);
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();

function runtimePaths() {
  const runtimeRoot = app.isPackaged
    ? path.join(process.resourcesPath, 'anteena-runtime')
    : path.resolve(__dirname, '..');
  const dashboard = path.join(runtimeRoot, 'dashboard');
  const pythonSource = path.join(runtimeRoot, 'python');
  const bridgeExe = app.isPackaged
    ? path.join(process.resourcesPath, 'runtime', 'AnteenaBridge.exe')
    : null;
  const userData = app.getPath('userData');
  return {
    runtimeRoot, dashboard, pythonSource, bridgeExe, userData,
    dataDir: path.join(userData, 'data'),
    logFile: path.join(userData, 'logs', 'bridge.log'),
    keyFile: path.join(userData, 'credentials', 'openai-key.bin')
  };
}

function requestJson(pathname, timeoutMs = 1200) {
  return new Promise((resolve, reject) => {
    const request = http.get(`${BASE_URL}${pathname}`, response => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', chunk => { body += chunk; });
      response.on('end', () => {
        try { resolve({ status: response.statusCode, body: JSON.parse(body) }); }
        catch (error) { reject(error); }
      });
    });
    request.setTimeout(timeoutMs, () => request.destroy(new Error('Bridge health check timed out.')));
    request.on('error', reject);
  });
}

async function existingBridge() {
  try {
    const response = await requestJson('/api/status');
    if (response.status === 200 && response.body && Number.isInteger(response.body.api)) {
      return response.body;
    }
    throw new Error(`Port ${PORT} is already used by a different web service.`);
  } catch (error) {
    if (error.message && error.message.startsWith('Port ')) throw error;
    return null;
  }
}

function loadSavedApiKey(paths) {
  if (safeStorage.isEncryptionAvailable() && fs.existsSync(paths.keyFile)) {
    try { aiApiKey = safeStorage.decryptString(fs.readFileSync(paths.keyFile)); apiKeySavedSecurely = Boolean(aiApiKey); }
    catch (_) { aiApiKey = ''; apiKeySavedSecurely = false; }
  }
  if (!aiApiKey) aiApiKey = process.env.ANTENNA_OPENAI_API_KEY || process.env.OPENAI_API_KEY || '';
}

function startBridgeProcess(paths) {
  fs.mkdirSync(paths.dataDir, { recursive: true });
  fs.mkdirSync(path.dirname(paths.logFile), { recursive: true });
  const env = { ...process.env };
  env.ANTEENA_USER_DATA_DIR = paths.userData;
  env.BRIDGE_DATA_FILE = path.join(paths.dataDir, 'user_input.json');
  env.BRIDGE_LOG_FILE = paths.logFile;
  env.BRIDGE_HOST = '127.0.0.1';
  env.BRIDGE_PORT = String(PORT);
  env.PYTHONPATH = [paths.pythonSource, env.PYTHONPATH].filter(Boolean).join(path.delimiter);
  delete env.OPENAI_API_KEY;
  delete env.ANTENNA_OPENAI_API_KEY;
  if (aiApiKey) env.ANTENNA_OPENAI_API_KEY = aiApiKey;

  let command;
  let args;
  if (app.isPackaged) {
    command = paths.bridgeExe;
    args = ['--host', '127.0.0.1', '--port', String(PORT), '--data-file', env.BRIDGE_DATA_FILE, '--log-file', paths.logFile];
  } else {
    command = process.platform === 'win32' ? 'py' : 'python3';
    args = [...(process.platform === 'win32' ? ['-3'] : []), path.join(paths.dashboard, 'bridge_server.py'),
      '--host', '127.0.0.1', '--port', String(PORT), '--data-file', env.BRIDGE_DATA_FILE, '--log-file', paths.logFile];
  }
  bridgeProcess = spawn(command, args, { cwd: paths.userData, env, windowsHide: true, stdio: 'ignore' });
  ownsBridge = true;
  bridgeProcess.on('error', error => { console.error('[Anteena] Bridge process error:', error.message); });
  bridgeProcess.on('exit', (code, signal) => {
    if (!quitting) console.error(`[Anteena] Bridge exited (${code ?? signal ?? 'unknown'}). See ${paths.logFile}`);
    bridgeProcess = null;
    ownsBridge = false;
  });
}

async function waitForBridge(timeoutMs = 25000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (bridgeProcess && bridgeProcess.exitCode !== null) throw new Error(`Antenna local service exited. Check its log: ${runtimePaths().logFile}`);
    try {
      const response = await requestJson('/api/status', 1200);
      if (response.status === 200 && Number.isInteger(response.body.api)) return response.body;
    } catch (_) { /* bridge is still starting */ }
    await new Promise(resolve => setTimeout(resolve, 300));
  }
  throw new Error(`Timed out waiting for the local Antenna service on port ${PORT}. Another app may already be using that port.`);
}

function stopOwnedBridge() {
  if (!ownsBridge || !bridgeProcess) return Promise.resolve();
  const child = bridgeProcess;
  return new Promise(resolve => {
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch (_) { /* already stopped */ }
      resolve();
    }, 3000);
    child.once('exit', () => { clearTimeout(timer); resolve(); });
    try { child.kill(); } catch (_) { clearTimeout(timer); resolve(); }
  });
}

async function ensureBridge({ allowRestart = false } = {}) {
  if (startPromise) return startPromise;
  startPromise = (async () => {
    const current = await existingBridge();
    if (current) {
      if (current.api < 5) throw new Error('An older Anteena bridge is running on port 8000. Close it and restart Anteena Desktop.');
      if (ownsBridge && allowRestart) {
        await stopOwnedBridge();
        startBridgeProcess(runtimePaths());
        return waitForBridge();
      }
      return current;
    }
    if (!bridgeProcess) startBridgeProcess(runtimePaths());
    return waitForBridge();
  })();
  try { return await startPromise; }
  finally { startPromise = null; }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1500,
    height: 960,
    minWidth: 1000,
    minHeight: 700,
    show: false,
    title: 'Anteena Antenna Workstation',
    backgroundColor: '#08090d',
    autoHideMenuBar: false,
    icon: path.join(__dirname, 'assets', 'anteena.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  mainWindow.once('ready-to-show', () => mainWindow?.show());
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(BASE_URL)) {
      event.preventDefault();
      if (url.startsWith('https://')) shell.openExternal(url);
    }
  });
  mainWindow.on('closed', () => { mainWindow = null; });
  mainWindow.loadURL(`${BASE_URL}/`);
}

function buildAppMenu() {
  const template = [
    { label: 'Anteena', submenu: [
      { label: 'About Anteena Antenna Workstation', click: () => dialog.showMessageBox(mainWindow, {
        type: 'info', title: 'About Anteena', message: 'Anteena Antenna Workstation',
        detail: `Version ${app.getVersion()}\nLocal dashboard, image review, and MATLAB bridge run on this PC.`
      }) },
      { type: 'separator' }, { role: 'quit', label: 'Exit Anteena' }
    ] },
    { label: 'Workstation', submenu: [
      { label: 'Antenna Review Desk', accelerator: 'Ctrl+1', click: () => mainWindow?.webContents.executeJavaScript("document.getElementById('btn-open-review')?.click()") },
      { label: 'MATLAB Co-Simulation', accelerator: 'Ctrl+2', click: () => mainWindow?.webContents.executeJavaScript("document.getElementById('btn-open-matlab')?.click()") },
      { label: 'Account / Sign In', accelerator: 'Ctrl+3', click: () => mainWindow?.webContents.executeJavaScript("document.getElementById('btn-open-account')?.click()") },
      { label: 'Engineering AI Copilot', accelerator: 'Ctrl+4', click: () => mainWindow?.webContents.executeJavaScript("document.getElementById('btn-open-ai-copilot')?.click()") }
    ] },
    { label: 'View', submenu: [{ role: 'reload' }, { role: 'togglefullscreen' }, { type: 'separator' }, { role: 'toggleDevTools' }] },
    { label: 'Window', submenu: [{ role: 'minimize' }, { role: 'close' }] }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

ipcMain.handle('anteena:desktop-status', () => ({
  isDesktop: true,
  safeKeyStorageAvailable: safeStorage.isEncryptionAvailable(),
  configured: Boolean(aiApiKey),
  savedSecurely: apiKeySavedSecurely,
  bridgeOwned: ownsBridge,
  version: app.getVersion()
}));

ipcMain.handle('anteena:save-openai-key', async (_event, rawValue) => {
  if (!safeStorage.isEncryptionAvailable()) throw new Error('Windows secure credential storage is unavailable on this device.');
  if (typeof rawValue !== 'string' || rawValue.trim().length < 10 || rawValue.length > 512) {
    throw new Error('Enter a valid API key (10–512 characters).');
  }
  const paths = runtimePaths();
  fs.mkdirSync(path.dirname(paths.keyFile), { recursive: true });
  const encrypted = safeStorage.encryptString(rawValue.trim());
  fs.writeFileSync(paths.keyFile, encrypted, { mode: 0o600 });
  aiApiKey = rawValue.trim();
  apiKeySavedSecurely = true;
  if (!ownsBridge) return { configured: true, restarted: false, message: 'Key saved in Windows secure storage. Close any other bridge on port 8000, then restart Anteena Desktop to apply it.' };
  await ensureBridge({ allowRestart: true });
  return { configured: true, restarted: true, message: 'Key encrypted in Windows secure storage and local AI service restarted.' };
});

ipcMain.handle('anteena:clear-openai-key', async () => {
  const paths = runtimePaths();
  try { fs.unlinkSync(paths.keyFile); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  aiApiKey = '';
  apiKeySavedSecurely = false;
  if (!ownsBridge) return { configured: false, restarted: false, message: 'Saved key removed. Restart Anteena Desktop to apply.' };
  await ensureBridge({ allowRestart: true });
  return { configured: false, restarted: true, message: 'Saved key removed from secure storage; local AI service restarted.' };
});

app.on('second-instance', () => {
  if (mainWindow) { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.focus(); }
});

app.whenReady().then(async () => {
  app.setName('Anteena');
  const paths = runtimePaths();
  loadSavedApiKey(paths);
  buildAppMenu();
  try {
    await ensureBridge();
    createWindow();
  } catch (error) {
    await dialog.showMessageBox({
      type: 'error', title: 'Anteena could not start', message: 'The local antenna service did not start.',
      detail: `${error.message}\n\nThe Windows installer includes the service runtime. Check that another Anteena bridge is not already using port ${PORT}. Diagnostics: ${paths.logFile}`
    });
    app.quit();
  }
});

app.on('before-quit', () => { quitting = true; if (ownsBridge && bridgeProcess) bridgeProcess.kill(); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
