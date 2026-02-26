const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" }, maxHttpBufferSize: 1e7 });

const USERS_FILE = path.join(__dirname, 'users.json');
const FRIENDS_FILE = path.join(__dirname, 'friends.json');
const MESSAGES_FILE = path.join(__dirname, 'messages.json');

[USERS_FILE, FRIENDS_FILE, MESSAGES_FILE].forEach(f => {
    if (!fs.existsSync(f)) fs.writeFileSync(f, f === FRIENDS_FILE ? '{}' : '[]');
});

const getData = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const saveData = (f, d) => fs.writeFileSync(f, JSON.stringify(d, null, 2));

function broadcastUpdateUI(username) {
    const users = getData(USERS_FILE);
    const messages = getData(MESSAGES_FILE);
    const friendsData = getData(FRIENDS_FILE);
    
    // Находим данные самого пользователя
    const me = users.find(u => u.username === username);
    
    let chatPartners = new Set();
    if (friendsData[username]) {
        friendsData[username].forEach(f => chatPartners.add(f.name));
    }

    messages.forEach(m => {
        if (m.user === username && m.targetPeer) chatPartners.add(m.targetPeer);
        if (m.targetPeer === username) chatPartners.add(m.user);
    });

    const chatList = Array.from(chatPartners).map(partnerName => {
        const u = users.find(user => user.username === partnerName);
        const roomId = [username, partnerName].sort().join('_');
        const roomMessages = messages.filter(m => m.roomId === roomId);
        const lastMsg = roomMessages[roomMessages.length - 1];

        return {
            username: partnerName,
            avatar: u ? u.avatar : '',
            lastText: lastMsg ? lastMsg.text : 'Нет сообщений',
            lastTime: lastMsg ? lastMsg.time : '',
            timestamp: lastMsg ? (lastMsg.timestamp || 0) : 0
        };
    });

    chatList.sort((a, b) => b.timestamp - a.timestamp);

    io.sockets.sockets.forEach(socket => {
        if (socket.username === username) {
            socket.emit('update_ui', { 
                friends: chatList,
                myAvatar: me ? me.avatar : '' // Передаем аватар текущего юзера
            });
        }
    });
}

io.on('connection', (socket) => {
    socket.on('auth', async (data) => {
        let users = getData(USERS_FILE);
        if (data.type === 'register') {
            if (users.find(u => u.username === data.username)) return socket.emit('auth_error', 'Ник занят');
            const hash = await bcrypt.hash(data.password, 10);
            users.push({ username: data.username, password: hash, avatar: '' });
            saveData(USERS_FILE, users);
            socket.username = data.username;
            socket.emit('auth_success', data.username);
        } else {
            const user = users.find(u => u.username === data.username);
            if (user && await bcrypt.compare(data.password, user.password)) {
                socket.username = data.username;
                socket.emit('auth_success', data.username);
            } else {
                socket.emit('auth_error', 'Неверный логин или пароль');
            }
        }
    });

    socket.on('get_ui', (username) => {
        socket.username = username;
        broadcastUpdateUI(username);
    });

    socket.on('join_room', (roomId) => {
        socket.join(roomId);
        const history = getData(MESSAGES_FILE).filter(m => m.roomId === roomId);
        socket.emit('load_history', history);
    });

    socket.on('new_message', (m) => {
        const now = new Date();
        m.timestamp = Date.now();
        m.time = now.getHours() + ":" + now.getMinutes().toString().padStart(2, '0');

        let msgs = getData(MESSAGES_FILE);
        msgs.push(m);
        saveData(MESSAGES_FILE, msgs);

        io.to(m.roomId).emit('show_message', m);
        broadcastUpdateUI(m.user);
        if (m.targetPeer) broadcastUpdateUI(m.targetPeer);
    });

    socket.on('search_user', (name) => {
        const u = getData(USERS_FILE).find(user => user.username === name);
        if (u) socket.emit('search_result', { username: u.username, avatar: u.avatar });
        else socket.emit('search_result', null);
    });

    socket.on('update_avatar', (data) => {
        let users = getData(USERS_FILE);
        const idx = users.findIndex(u => u.username === data.username);
        if (idx !== -1) {
            users[idx].avatar = data.avatar;
            saveData(USERS_FILE, users);
            broadcastUpdateUI(data.username);
        }
    });
});

server.listen(3000, () => console.log('Сервер запущен и слушает порт 3000'));