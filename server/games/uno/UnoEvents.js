const {
    createRoom,
    getRoom,
    startUnoGame,
    playCard,
    playerDrawCard,
    playerCallUno,
    getPublicUnoRoom,
    resetUnoGame,
} = require("./UnoManager");

function broadcastUnoRoom(io, room) {
    require("../RoomGames").publish(io, "uno", room);
}

function registerUnoEvents(io, socket) {
    // JOIN UNO
    socket.on("uno-join", ({ roomCode, username, spectate }) => {
        if (spectate && !getRoom(roomCode)?.players.length) {
            socket.emit("uno-error", {message:"This match has ended."});
            return;
        }
        let room = getRoom(roomCode);
        if (!room) {
            room = createRoom(roomCode);
        }

        const existingPlayer = room.players.find(p => p.id === socket.id);
        if (!existingPlayer) {
            if (spectate || room.players.length >= 15 || room.status === "playing") {
                // Enter Spectate / Waiting Mode
                if (!room.spectators) room.spectators = [];
                if (!room.spectators.find(s => s.id === socket.id)) {
                    room.spectators.push({
                        id: socket.id,
                        username: username || "Spectator", watchOnly: Boolean(spectate)
                    });
                }
                socket.join(`uno-${roomCode}`);
                broadcastUnoRoom(io, room);
                return;
            }
            room.spectators = room.spectators.filter(p => p.id !== socket.id);
            room.players.push({
                id: socket.id,
                username,
                hand: [],
                hasCalledUno: false
            });
        }

        socket.join(`uno-${roomCode}`);
        broadcastUnoRoom(io, room);
    });

    // START GAME
    socket.on("uno-start", ({ roomCode }) => {
        const room = getRoom(roomCode);
        if (!room) return;
        // Only host (first player) can start
        if (!room.players[0] || room.players[0].id !== socket.id) return;

        const started = startUnoGame(room);
        if (started) {
            broadcastUnoRoom(io, room);
        }
    });

    // PLAY CARD
    socket.on("uno-play", ({ roomCode, cardId, chosenColor, targetPlayerId }) => {
        const room = getRoom(roomCode);
        if (!room) return;

        const result = playCard(room, socket.id, cardId, chosenColor, targetPlayerId);
        if (result.success) {
            broadcastUnoRoom(io, room);
            if (room.status === "finished") {
                if (room.autoResetTimer) clearTimeout(room.autoResetTimer);
                room.autoResetTimer = setTimeout(() => {
                    if (room.status === "finished") {
                        resetUnoGame(room);
                        broadcastUnoRoom(io, room);
                    }
                }, 7000);
            }
        } else {
            socket.emit("uno-error", { message: result.message });
        }
    });

    // DRAW CARD
    socket.on("uno-draw", ({ roomCode }) => {
        const room = getRoom(roomCode);
        if (!room) return;

        const result = playerDrawCard(room, socket.id);
        if (result.success) {
            broadcastUnoRoom(io, room);
        }
    });

    // CALL UNO
    socket.on("uno-call-uno", ({ roomCode }) => {
        const room = getRoom(roomCode);
        if (!room) return;

        const called = playerCallUno(room, socket.id);
        if (called) {
            broadcastUnoRoom(io, room);
        }
    });

    // RESTART / PLAY AGAIN UNO
    socket.on("uno-play-again", ({ roomCode }) => {
        const room = getRoom(roomCode);
        if (!room) return;
        resetUnoGame(room);
        broadcastUnoRoom(io, room);
    });

    socket.on("uno-restart", ({ roomCode }) => {
        const room = getRoom(roomCode);
        if (!room) return;
        resetUnoGame(room);
        broadcastUnoRoom(io, room);
    });

    // RESET UNO (Play Again / Return to Lobby)
    socket.on("uno-reset", ({ roomCode }) => {
        const room = getRoom(roomCode);
        if (!room) return;
        resetUnoGame(room);
        broadcastUnoRoom(io, room);
    });
}

module.exports = registerUnoEvents;
