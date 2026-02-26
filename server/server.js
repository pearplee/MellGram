const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt'); // Используем для шифрования паролей

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: { origin: "*" } // Разрешаем подключения для работы через туннели
});

// Константы сервера
const PORT = 3000;
const LATEST_VERSION = "1.0.0"; // Должно совпадать с CURRENT_VERSION в script.js

// Пути к файлам базы данных
const USERS_FILE = path.join(__dirname, 'users.json');
const MESSAGES_FILE = path.join(__dirname, 'messages.json');
const FRIENDS_FILE = path.join(__dirname, 'friends.json');

// Автоматическое создание файлов, если их нет
if (!fs.existsSync(USERS_FILE)) fs.writeFileSync(USERS_FILE, JSON.stringify([]));
if (!fs.existsSync(MESSAGES_FILE)) fs.writeFileSync(MESSAGES_FILE, JSON.stringify([]));
if (!fs.existsSync(FRIENDS_FILE)) fs.writeFileSync(FRIENDS_FILE, JSON.stringify([]));

// Функции для чтения и записи данных
const getData = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const saveData = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 2));

io.on('connection', (socket) => {
    console.log('Новое подключение:', socket.id);

    // 1. Проверка версии при подключении
    socket.on('check_version', (clientVersion) => {
        if (clientVersion !== LATEST_VERSION) {
            socket.emit('version_status', { status: 'outdated', latest: LATEST_VERSION });
        } else {
            socket.emit('version_status', { status: 'ok' });
        }
    });

    // 2. Авторизация и Регистрация
    socket.on('auth', async (data) => {
        const users = getData(USERS_FILE);

        if (data.type === 'register') {
            if (users.find(u => u.username === data.username)) {
                return socket.emit('auth_error', 'Пользователь уже существует');
            }

            // Хешируем пароль перед сохранением
            const hashedPassword = await bcrypt.hash(data.password, 10);
            const newUser = { 
                username: data.username, 
                password: hashedPassword, 
                avatar: '' 
            };
            
            users.push(newUser);
            saveData(USERS_FILE, users);
            socket.emit('auth_success', { username: data.username });

        } else if (data.type === 'login') {
            const user = users.find(u => u.username === data.username);
            
            // Сравниваем введенный пароль с хешем в базе
            if (user && await bcrypt.compare(data.password, user.password)) {
                socket.emit('auth_success', { username: user.username, avatar: user.avatar });
            } else {
                socket.emit('auth_error', 'Неверный логин или пароль');
            }
        }
    });

    // 3. Обработка сообщений
    socket.on('new_message', (msgData) => {
        const messages = getData(MESSAGES_FILE);
        const newMsg = {
            user: msgData.user,
            text: msgData.text, 
            roomId: msgData.roomId, // Важно для разделения чатов
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };

        messages.push(newMsg);
        saveData(MESSAGES_FILE, messages);

        // Рассылаем сообщение в конкретную комнату
        io.to(msgData.roomId).emit('show_message', newMsg);
    });

    // 4. Комнаты и друзья
    socket.on('join_room', (roomId) => {
        socket.join(roomId);
        // Загружаем историю только этой комнаты
        const allMsgs = getData(MESSAGES_FILE);
        const roomMsgs = allMsgs.filter(m => m.roomId === roomId);
        socket.emit('load_history', roomMsgs);
    });

    socket.on('disconnect', () => {
        console.log('Пользователь отключился');
    });
});

server.listen(PORT, () => {
    console.log(`--- MellGram Server v${LATEST_VERSION} ---`);
    console.log(`Слушает порт: ${PORT}`);
});