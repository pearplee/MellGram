const socket = io('http://throughout-exactly.gl.joinmc.link:3000'); 

let myName = "", myAvatar = "", currentPeer = "", currentRoomId = "";
const DEFAULT_AVATAR = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="%232b5278"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg>`;

window.onload = () => {
    switchScreen('auth-box');
};

function switchScreen(id) {
    document.getElementById('status-screen').classList.add('hidden');
    document.getElementById('auth-box').classList.add('hidden');
    document.getElementById('main-app').classList.add('hidden');
    document.getElementById(id).classList.remove('hidden');
}

function sendAuth(type) {
    const u = document.getElementById('username').value.trim();
    const p = document.getElementById('password').value.trim();
    if(u && p) socket.emit('auth', { type, username: u, password: p });
}

socket.on('auth_success', (name) => {
    myName = name;
    document.getElementById('my-name').innerText = name;
    switchScreen('main-app');
    socket.emit('get_ui', myName);
});

socket.on('auth_error', (err) => alert(err));

// Обновление левой панели чатов
socket.on('update_ui', (data) => {
    // Сохраняем свой аватар, если сервер его прислал
    if (data.myAvatar) myAvatar = data.myAvatar;

    const list = document.getElementById('chats-list');
    list.innerHTML = "";
    
    if (!data.friends || data.friends.length === 0) {
        list.innerHTML = "<div style='padding:20px; color:#555; text-align:center;'>Нет активных чатов</div>";
        return;
    }

    data.friends.forEach(f => {
        const item = document.createElement('div');
        item.className = 'chat-item';
        if (f.username === currentPeer) item.style.background = "#2b5278";
        
        const ava = f.avatar || DEFAULT_AVATAR;
        
        item.innerHTML = `
            <img src="${ava}" class="ava-mini" style="width:45px; height:45px; border-radius:50%; margin-right:12px; object-fit:cover;">
            <div style="flex:1; overflow:hidden; display:flex; flex-direction:column; justify-content:center;">
                <div style="display:flex; justify-content:space-between; align-items:baseline;">
                    <strong style="color:white; font-size:14px;">${f.username}</strong>
                    <span style="font-size:11px; color:#888;">${f.lastTime || ''}</span>
                </div>
                <div style="font-size:13px; color:#aaa; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:2px;">
                    ${f.lastText}
                </div>
            </div>
        `;
        item.onclick = () => openChat(f.username, ava);
        list.appendChild(item);
    });
});

// Открытие профиля (с актуальным фото)
function openProfileModal() {
    document.getElementById('profile-preview').src = myAvatar || DEFAULT_AVATAR;
    document.getElementById('profile-username').innerText = "@" + myName;
    toggleModal('profile-modal');
}

function openChat(name, avatar) {
    currentPeer = name;
    document.getElementById('chat-welcome').classList.add('hidden');
    document.getElementById('active-chat').classList.remove('hidden');
    document.getElementById('chat-header-name').innerText = name;
    document.getElementById('chat-header-ava').src = avatar || DEFAULT_AVATAR;
    
    currentRoomId = [myName, name].sort().join('_');
    socket.emit('join_room', currentRoomId);
    socket.emit('get_ui', myName);
}

function sendMessage() {
    const i = document.getElementById('msg-input');
    if(i.value.trim() && currentPeer) {
        socket.emit('new_message', { 
            user: myName, 
            targetPeer: currentPeer, 
            text: i.value, 
            roomId: currentRoomId
        });
        i.value = "";
    }
}

socket.on('load_history', (h) => {
    const win = document.getElementById('chat-window');
    win.innerHTML = "";
    h.forEach(m => displayMsg(m));
    win.scrollTop = win.scrollHeight;
});

socket.on('show_message', (m) => { 
    if(m.roomId === currentRoomId) {
        displayMsg(m);
        const win = document.getElementById('chat-window');
        win.scrollTop = win.scrollHeight;
    }
});

function displayMsg(m) {
    const win = document.getElementById('chat-window');
    const d = document.createElement('div');
    d.style.textAlign = m.user === myName ? 'right' : 'left';
    d.style.margin = "8px 0";
    
    const color = m.user === myName ? '#2b5278' : '#242f3d';
    d.innerHTML = `
        <div style="display:inline-block; background:${color}; padding:8px 12px; border-radius:12px; max-width:75%; text-align:left;">
            <div style="font-size:14px; color:white;">${m.text}</div>
            <div style="font-size:10px; color:#aaa; text-align:right; margin-top:4px;">${m.time || ''}</div>
        </div>
    `;
    win.appendChild(d);
}

function searchUser() {
    const name = document.getElementById('search-input').value.trim();
    if(name) socket.emit('search_user', name);
}

let foundUser = null;
socket.on('search_result', (u) => {
    if(!u) return alert("Пользователь не найден");
    foundUser = u;
    document.getElementById('found-user-name').innerText = u.username;
    document.getElementById('found-user-ava').src = u.avatar || DEFAULT_AVATAR;
    toggleModal('search-result-modal');
});

function openChatAction() {
    openChat(foundUser.username, foundUser.avatar);
    toggleModal('search-result-modal');
}

function toggleModal(id) {
    document.getElementById(id).classList.toggle('hidden');
}

function updateAvatar(e) {
    const file = e.target.files[0];
    if(file) {
        const reader = new FileReader();
        reader.onload = () => {
            const base64 = reader.result;
            myAvatar = base64; // Обновляем локально
            socket.emit('update_avatar', { username: myName, avatar: base64 });
            document.getElementById('profile-preview').src = base64;
        };
        reader.readAsDataURL(file);
    }
}