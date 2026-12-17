const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, '../dist')));

const rooms = new Map();

io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    socket.on('create_room', (data) => {
        const roomId = Math.random().toString(36).substring(2, 8).toUpperCase();
        rooms.set(roomId, {
            id: roomId,
            players: [{ id: socket.id, username: data.username, side: 'home' }],
            gameState: 'waiting'
        });
        socket.join(roomId);
        socket.emit('room_created', { roomId });
    });

    socket.on('join_room', (data) => {
        const room = rooms.get(data.roomId.toUpperCase());
        if (room && room.players.length < 2) {
            room.players.push({ id: socket.id, username: data.username, side: 'away' });
            socket.join(room.id);
            io.to(room.id).emit('player_joined', { players: room.players });
            room.gameState = 'selection';
            io.to(room.id).emit('start_selection');
        } else {
            socket.emit('error', { message: 'Room full or does not exist' });
        }
    });

    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
        // Handle room cleanup and match cancellation
        for (const [roomId, room] of rooms.entries()) {
            const playerIndex = room.players.findIndex(p => p.id === socket.id);
            if (playerIndex !== -1) {
                io.to(roomId).emit('player_disconnected');
                rooms.delete(roomId);
                break;
            }
        }
    });
});

server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
