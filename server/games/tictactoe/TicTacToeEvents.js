const {
    createRoom,
    getRoom,
    checkWinner,
    getPublicRoom,
    resetTTTRoom
} = require("./TicTacToeManager");
const { notifyGameActivity } = require("../GameStatusTracker");

function registerTicTacToeEvents(io, socket) {

    // =====================================================
    // JOIN TIC TAC TOE
    // =====================================================

    socket.on("ttt-join", ({ roomCode, username, spectate }) => {
        if (spectate && !getRoom(roomCode)?.players.length) {
            socket.emit("ttt-error", {message:"This match has ended."});
            return;
        }

        let room = getRoom(roomCode);

        if (!room) {
            room = createRoom(roomCode);
        }

        const alreadyPlayer = room.players.some(
            p => p.id === socket.id
        );

        if (!alreadyPlayer) {
            if (spectate || room.players.length >= 2 || room.status === "playing") {
                // Enter Spectate / Waiting Mode
                if (!room.spectators) room.spectators = [];
                if (!room.spectators.find(s => s.id === socket.id)) {
                    room.spectators.push({
                        id: socket.id,
                        username: username || "Spectator", watchOnly: Boolean(spectate)
                    });
                }
                socket.join(`ttt-${roomCode}`);
                io.to(`ttt-${roomCode}`).emit("ttt-room", getPublicRoom(room));
                notifyGameActivity(io, room.roomCode);
                return;
            }
            const symbol = room.players.length === 0 ? "X" : "O";
            room.spectators = room.spectators.filter(p => p.id !== socket.id);
            room.players.push({
                id: socket.id,
                username,
                symbol
            });
        }

        socket.join(`ttt-${roomCode}`);

        const publicRoom = getPublicRoom(room);

        if (room.players.length === 2 && room.status === "waiting") {
            room.status = "playing";
            publicRoom.status = "playing";
        }

        io.to(`ttt-${roomCode}`).emit("ttt-room", publicRoom);
        notifyGameActivity(io, room.roomCode);

    });


    // =====================================================
    // MAKE MOVE
    // =====================================================

    socket.on("ttt-move", ({ roomCode, index }) => {

        const room = getRoom(roomCode);
        if (!room) return;
        if (room.status !== "playing") return;

        const player = room.players.find(p => p.id === socket.id);
        if (!player) return;
        if (player.symbol !== room.currentTurn) return;
        if (room.board[index] !== null) return;

        room.board[index] = player.symbol;

        const result = checkWinner(room.board);

        if (result) {
            room.status = "finished";
            room.winner = result.winner;
            room.winLine = result.line;

            if (result.winner !== "draw") {
                room.scores[result.winner]++;
            }

            if (room.autoResetTimer) clearTimeout(room.autoResetTimer);
            room.autoResetTimer = setTimeout(() => {
                if (room.status === "finished") {
                    resetTTTRoom(room);
                    io.to(`ttt-${roomCode}`).emit("ttt-room", getPublicRoom(room));
                    notifyGameActivity(io, room.roomCode);
                }
            }, 6000);
        } else {
            room.currentTurn = room.currentTurn === "X" ? "O" : "X";
        }

        io.to(`ttt-${roomCode}`).emit("ttt-room", getPublicRoom(room));
        notifyGameActivity(io, room.roomCode);

    });


    // =====================================================
    // RESTART / PLAY AGAIN
    // =====================================================

    socket.on("ttt-play-again", ({ roomCode }) => {
        handleTttRestart(roomCode);
    });

    socket.on("ttt-restart", ({ roomCode }) => {
        handleTttRestart(roomCode);
    });

    socket.on("ttt-reset", ({ roomCode }) => {
        handleTttRestart(roomCode);
    });

    function handleTttRestart(roomCode) {

        const room = getRoom(roomCode);
        if (!room) return;
        if (room.autoResetTimer) clearTimeout(room.autoResetTimer);

        resetTTTRoom(room);
        io.to(`ttt-${roomCode}`).emit("ttt-room", getPublicRoom(room));
        notifyGameActivity(io, room.roomCode);

    }
}

module.exports = registerTicTacToeEvents;
