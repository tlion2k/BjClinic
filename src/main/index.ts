import { app, BrowserWindow, ipcMain } from 'electron';
import * as path from 'path';
import { initDb } from './db';
import { registerAllHandlers } from './ipc';

function createWindow() {
  const iconPath = path.resolve(__dirname, '../../assets/logo_clinic_ico.ico');

  const mainWindow = new BrowserWindow({
    show: false,
    frame: false,
    icon: iconPath,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  ipcMain.handle('window:minimize', () => mainWindow.minimize());
  ipcMain.handle('window:close',    () => mainWindow.close());

  const isDev = process.env.NODE_ENV !== 'production';
  const devUrl = 'http://localhost:5173';
  const prodUrl = `file://${path.join(__dirname, '../renderer/index.html')}`;

  mainWindow.loadURL(isDev ? devUrl : prodUrl);
  mainWindow.once('ready-to-show', () => {
    mainWindow.maximize();
    mainWindow.setResizable(false);
    mainWindow.show();
  });

  if (isDev) {
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  }
}

app.on('ready', () => {
  initDb();
  registerAllHandlers();
  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
