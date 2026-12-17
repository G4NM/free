import { io } from 'socket.io-client';

export class NetworkManager {
    constructor(engine) {
        this.engine = engine;
        this.socket = null;
        this.roomId = null;
        this.username = null;
    }

    connect() {
        this.socket = io(window.location.origin);
        this.setupListeners();
    }

    setupListeners() {
        this.socket.on('room_created', (data) => {
            this.roomId = data.roomId;
            document.getElementById('menu-screen').style.display = 'none';
            document.getElementById('lobby-screen').style.display = 'block';
            document.getElementById('room-id-display').innerText = `ROOM ID: ${this.roomId}`;
        });

        this.socket.on('player_joined', (data) => {
            const list = document.getElementById('players-list');
            list.innerHTML = data.players.map(p => `<div>${p.username} (${p.side.toUpperCase()})</div>`).join('');
        });

        this.socket.on('start_selection', () => {
            document.getElementById('lobby-screen').style.display = 'none';
            document.getElementById('selection-screen').style.display = 'flex';
        });

        this.socket.on('error', (data) => {
            alert(data.message);
        });
    }

    createRoom(username) {
        this.username = username;
        this.socket.emit('create_room', { username });
    }

    joinRoom(roomId, username) {
        this.username = username;
        this.socket.emit('join_room', { roomId, username });
    }
}
