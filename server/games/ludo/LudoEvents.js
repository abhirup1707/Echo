const {
    createRoom,
    getRoom,
    startLudoGame,
    rollDice,
    moveToken,
    advanceTurn,
    getPublicLudoRoom,
    resetLudoGame,
} = require("./LudoManager");
const { notifyGameActivity } = require("../GameStatusTracker");

function registerLudoEvents(io, socket) {
    // JOIN LUDO
    socket.on("ludo-join", ({ roomCode, username, spectate }) => {
        if (spectate && !getRoom(roomCode)?.players.length) {
            socket.emit("ludo-error", {message:"This match has ended."});
            return;
        }
        let room = getRoom(roomCode);
        if (!room) {
            room = createRoom(roomCode);
        }

        const existing = room.players.find(p => p.id === socket.id);
        if (!existing) {
            if (spectate || room.players.length >= 4 || room.status === "playing") {
                // Enter Spectate / Waiting Mode
                if (!room.spectators) room.spectators = [];
                if (!room.spectators.find(s => s.id === socket.id)) {
                    room.spectators.push({
                        id: socket.id,
                        username: username || "Spectator", watchOnly: Boolean(spectate)
                    });
                }
                socket.join(`ludo-${roomCode}`);
                io.to(`ludo-${roomCode}`).emit("ludo-room", getPublicLudoRoom(room));
                notifyGameActivity(io, room.roomCode);
                return;
            }
            room.spectators = room.spectators.filter(p => p.id !== socket.id);
            room.players.push({
                id: socket.id,
                username,
                tokens: []
            });
        }

        socket.join(`ludo-${roomCode}`);
        io.to(`ludo-${roomCode}`).emit("ludo-room", getPublicLudoRoom(room));
        notifyGameActivity(io, room.roomCode);
    });

    // START LUDO
    socket.on("ludo-start", ({ roomCode }) => {
        const room = getRoom(roomCode);
        if (!room) return;
        if (!room.players[0] || room.players[0].id !== socket.id) return;

        const started = startLudoGame(room);
        if (started) {
            io.to(`ludo-${roomCode}`).emit("ludo-room", getPublicLudoRoom(room));
            notifyGameActivity(io, room.roomCode);
        }
    });

    // ROLL DICE
    socket.on("ludo-roll", ({ roomCode }) => {
        const room = getRoom(roomCode);
        if (!room) return;

        const result = rollDice(room, socket.id);
        if (result.success) {
            // First emit room with the rolled diceValue so all players see the result
            io.to(`ludo-${roomCode}`).emit("ludo-room", getPublicLudoRoom(room));
            notifyGameActivity(io, room.roomCode);

            // If autoAdvance is true (no legal moves or 3 consecutive sixes), delay advanceTurn so everyone sees the roll
            if (result.autoAdvance) {
                setTimeout(() => {
                    const currentRoom = getRoom(roomCode);
                    if (currentRoom === room && currentRoom.status === "playing" && currentRoom.diceRolled && currentRoom.players[currentRoom.turnIndex]?.id === socket.id) {
                        advanceTurn(currentRoom);
                        io.to(`ludo-${roomCode}`).emit("ludo-room", getPublicLudoRoom(currentRoom));
                        notifyGameActivity(io, room.roomCode);
                    }
                }, 1800);
            }
        } else {
            socket.emit("ludo-error", { message: result.message });
        }
    });

    // MOVE TOKEN
    socket.on("ludo-move", ({ roomCode, tokenId }) => {
        const room = getRoom(roomCode);
        if (!room) return;

        const result = moveToken(room, socket.id, tokenId);
        if (result.success) {
            io.to(`ludo-${roomCode}`).emit("ludo-room", getPublicLudoRoom(room));
            notifyGameActivity(io, room.roomCode);
            if (result.finished || room.status === "finished") {
                if (room.autoResetTimer) clearTimeout(room.autoResetTimer);
                room.autoResetTimer = setTimeout(() => {
                    if (room.status === "finished") {
                        resetLudoGame(room);
                        io.to(`ludo-${roomCode}`).emit("ludo-room", getPublicLudoRoom(room));
                        notifyGameActivity(io, room.roomCode);
                    }
                }, 7000);
            }
        } else {
            socket.emit("ludo-error", { message: result.message });
        }
    });

    // PLAY AGAIN / RESTART LUDO
    socket.on("ludo-play-again", ({ roomCode }) => {
        const room = getRoom(roomCode);
        if (!room) return;
        resetLudoGame(room);
        io.to(`ludo-${roomCode}`).emit("ludo-room", getPublicLudoRoom(room));
        notifyGameActivity(io, room.roomCode);
    });

    socket.on("ludo-restart", ({ roomCode }) => {
        const room = getRoom(roomCode);
        if (!room) return;
        resetLudoGame(room);
        io.to(`ludo-${roomCode}`).emit("ludo-room", getPublicLudoRoom(room));
        notifyGameActivity(io, room.roomCode);
    });

    // RESET LUDO (Play Again / Back to Lobby)
    socket.on("ludo-reset", ({ roomCode }) => {
        const room = getRoom(roomCode);
        if (!room) return;
        resetLudoGame(room);
        io.to(`ludo-${roomCode}`).emit("ludo-room", getPublicLudoRoom(room));
        notifyGameActivity(io, room.roomCode);
    });
}

module.exports = registerLudoEvents;
