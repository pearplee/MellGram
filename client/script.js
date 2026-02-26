const CURRENT_VERSION = "1.0.0";
// ЗАМЕНИ АДРЕС НИЖЕ НА СВОЙ ИЗ PLAYIT.GG (обязательно с http://)
const socket = io('http://throughout-exactly.gl.joinmc.link:3000'); // Убери /socket.io/ из конца, если он там был

let myName = "", myAvatar = "", currentTarget = "", currentRoom = "";

// ПРОВЕРКА ВЕРСИИ И ИНТЕРНЕТА
socket.on('connect', () => {
    document.getElementById('status-screen').classList.add('hidden');
    socket.emit('check_version', CURRENT_VERSION);
});

socket.on('version_status', (data) => {
    if (data.status === 'outdated') {
        showError(`Вышла новая версия ${data.latest}! Твоя: ${CURRENT_VERSION}`);
        
        // Создаем кнопку для перехода на GitHub, если её нет
        if (!document.getElementById('update-btn')) {
            const btn = document.createElement('button');
            btn.id = 'update-btn';
            btn.innerText = "Скачать обновление";
            btn.style.marginTop = "20px";
            btn.onclick = () => {
                // Откроет браузер на твоей странице релизов
                require('electron').shell.openExternal("https://github.com/pearplee/MellGram/releases");
            };
            document.getElementById('status-screen').appendChild(btn);
        }
    } else {
        document.getElementById('auth-box').classList.remove('hidden');
    }
});

socket.on('connect_error', () => showError("Нет связи с сервером. Проверь туннель Playit."));

function showError(msg) {
    document.getElementById('status-screen').classList.remove('hidden');
    document.getElementById('status-text').innerText = msg;
    document.getElementById('auth-box').classList.add('hidden');
    document.getElementById('main-app').classList.add('hidden');
}

// АВТОРИЗАЦИЯ
function sendAuth(type) {
    const u = document.getElementById('username').value;
    const p = document.getElementById('password').value;
    if(u && p) socket.emit('auth', { type, username: u, password: p });
}

socket.on('auth_success', (data) => {
    myName = data.username;
    myAvatar = data.avatar || '';
    document.getElementById('auth-box').classList.add('hidden');
    document.getElementById('main-app').classList.remove('hidden');
    document.getElementById('my-name').innerText = myName;
    document.getElementById('my-ava').src = myAvatar || 'default-ava.png';
    
    // Сразу заходим в общий чат
    changeRoom('main', 'Общий чат');
});

socket.on('auth_error', (msg) => alert(msg));

// ЧАТ И СООБЩЕНИЯ
function changeRoom(id, name) {
    currentRoom = id;
    document.getElementById('chat-title').innerText = name;
    document.getElementById('chat-window').innerHTML = '';
    socket.emit('join_room', id);
}

function sendMessage() {
    const inp = document.getElementById('msg-input');
    if(inp.value.trim()) {
        socket.emit('new_message', { 
            user: myName, 
            text: inp.value, 
            roomId: currentRoom 
        });
        inp.value = "";
    }
}

socket.on('load_history', (msgs) => msgs.forEach(m => renderMsg(m)));
socket.on('show_message', (m) => { if(m.roomId === currentRoom) renderMsg(m); });

function renderMsg(m) {
    const win = document.getElementById('chat-window');
    const isMine = m.user === myName;
    const div = document.createElement('div');
    div.style.display = "flex";
    div.style.justifyContent = isMine ? "flex-end" : "flex-start";
    div.style.marginBottom = "10px";
    div.innerHTML = `
        <div style="background: ${isMine ? '#2b5278' : '#182533'}; padding: 8px 12px; border-radius: 10px; max-width: 70%;">
            <div style="font-size: 11px; color: #5288c1; font-weight: bold;">${m.user}</div>
            <div style="word-wrap: break-word;">${m.text}</div>
            <div style="font-size: 10px; color: #7f8c8d; text-align: right; margin-top: 4px;">${m.time}</div>
        </div>
    `;
    win.appendChild(div);
    win.scrollTop = win.scrollHeight;
}