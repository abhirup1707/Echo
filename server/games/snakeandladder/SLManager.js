const MAPS = require("./maps");

const PLAYER_COLORS = [
    "#ef4444",
    "#3b82f6",
    "#22c55e",
    "#eab308",
    "#a855f7",
    "#f97316"
];

const rooms = {};

function newGame(roomCode) {
    return {
        roomCode,
        players: [],
        spectators: [],
        status: "waiting",
        currentTurn: 0,
        mapIndex: 0,
        gameCount: 0,
        dice: null,
        lastMove: null,
        winner: null,
        createdAt: new Date()
    };
}

function createRoom(roomCode) {
    rooms[roomCode] = newGame(roomCode);
    return rooms[roomCode];
}

function getRoom(roomCode) {
    return rooms[roomCode] || null;
}

function deleteRoom(roomCode) {
    delete rooms[roomCode];
}

function rollDice() {
    return Math.floor(Math.random() * 6) + 1;
}

function getEffect(room, position) {
    const map = MAPS[room.mapIndex];
    const snake = map.snakes.find(s => s.from === position);
    if (snake) return { type: "snake", from: snake.from, to: snake.to };
    const ladder = map.ladders.find(l => l.from === position);
    if (ladder) return { type: "ladder", from: ladder.from, to: ladder.to };
    return null;
}

function getPublicRoom(room) {
    return {
        roomCode: room.roomCode,
        players: room.players,
        spectators: (room.spectators || []).map(s => ({ id: s.id, username: s.username })),
        status: room.status,
        currentTurn: room.currentTurn,
        mapIndex: room.mapIndex,
        gameCount: room.gameCount,
        mapName: MAPS[room.mapIndex].name,
        snakes: MAPS[room.mapIndex].snakes,
        ladders: MAPS[room.mapIndex].ladders,
        dice: room.dice,
        lastMove: room.lastMove,
        winner: room.winner
    };
}

function resetSLGame(room) {
    if (!room) return;
    if (room.spectators && room.spectators.length > 0) {
        while (room.players.length < 6 && room.spectators.some(s => !s.watchOnly)) {
            const nextS = room.spectators.splice(room.spectators.findIndex(s => !s.watchOnly), 1)[0];
            if (!room.players.some(p => p.id === nextS.id)) {
                room.players.push({
                    id: nextS.id,
                    username: nextS.username,
                    position: 0,
                    color: PLAYER_COLORS.find(color => !room.players.some(p=>p.color === color))
                });
            }
        }
    }
    room.status = "waiting";
    room.currentTurn = 0;
    room.dice = null;
    room.lastMove = null;
    room.winner = null;
    room.players.forEach(p => {
        p.position = 0;
    });
}

module.exports = {
    newGame,
    PLAYER_COLORS,
    MAPS,
    rooms,
    createRoom,
    getRoom,
    deleteRoom,
    rollDice,
    getEffect,
    getPublicRoom,
    resetSLGame
};
