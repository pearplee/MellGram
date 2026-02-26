const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { autoUpdater } = require('electron-updater');

function createWindow() {
  const win = new BrowserWindow({
    width: 1000, 
    height: 750,
    title: "MellGram",
    autoHideMenuBar: true,
    webPreferences: { 
      nodeIntegration: true, 
      contextIsolation: false 
    }
  });

  win.loadFile('index.html');

  // Проверка обновлений при запуске
  win.once('ready-to-show', () => {
    autoUpdater.checkForUpdatesAndNotify();
  });
}

// Логика обновлений
autoUpdater.on('update-available', () => {
  console.log('Доступно обновление...');
});

autoUpdater.on('update-downloaded', () => {
  // Когда скачалось — устанавливаем и перезапускаем
  autoUpdater.quitAndInstall();
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => { 
  if (process.platform !== 'darwin') app.quit(); 
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});