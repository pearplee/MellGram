const { app, BrowserWindow } = require('electron');
const path = require('path'); // Добавляем модуль path для работы с путями

function createWindow() {
  const win = new BrowserWindow({
    width: 1000, 
    height: 750,
    title: "MellGram", // Указываем название вашего мессенджера
    icon: path.join(__dirname, 'icon.ico'), // Путь к иконке для окна приложения
    autoHideMenuBar: true, // Скрывает верхнее меню (Файл, Правка и т.д.)
    webPreferences: { 
      nodeIntegration: true, 
      contextIsolation: false 
    }
  });

  win.loadFile('index.html'); // Загружаем главный интерфейс

  // Если хочешь, чтобы заголовок окна всегда был MellGram и не менялся из index.html
  win.on('page-title-updated', (e) => e.preventDefault());
}

// Запуск приложения
app.whenReady().then(createWindow);

// Закрытие приложения на Windows и Linux
app.on('window-all-closed', () => { 
  if (process.platform !== 'darwin') app.quit(); 
});

// Активация окна на macOS
app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});