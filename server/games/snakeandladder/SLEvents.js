const {
    PLAYER_COLORS,
    createRoom,
    getRoom,
    rollDice,
    getEffect,
    getPublicRoom,
    resetSLGame
} = require("./SLManager");
const { notifyGameActivity } = require("../GameStatusTracker");

let rollIdCounter = 0;

function scheduleSLAutoReset(io, room) {
    if (!room) return;
    if (room.autoResetTimer) clearTimeout(room.autoResetTimer);
    room.autoResetTimer = setTimeout(() => {
        if (room.status === "finished") {
            resetSLGame(room);
            io.to(`sl-${room.roomCode}`).emit("sl-room", getPublicRoom(room));
            notifyGameActivity(io, room.roomCode);
        }
    }, 7000);
}

function registerSnakeLadderEvents(io, socket) {

    socket.on("sl-join", ({ roomCode, username, spectate }) => {
        if (spectate && !getRoom(roomCode)?.players.length) {
            socket.emit("sl-error", {message:"This match has ended."});
            return;
        }

        let room = getRoom(roomCode);
        if (!room) room = createRoom(roomCode);

        const alreadyPlayer = room.players.some(p => p.id === socket.id);
        const alreadySpectator = room.spectators?.some(s => s.id === socket.id);

        if (!alreadyPlayer) {
            if (spectate || room.players.length >= 6 || room.status === "playing") {
                // Enter Spectate / Waiting Mode
                if (!room.spectators) room.spectators = [];
                if (!alreadySpectator) {
                    room.spectators.push({
                        id: socket.id,
                        username: username || "Spectator", watchOnly: Boolean(spectate)
                    });
                }
                socket.join(`sl-${roomCode}`);
                io.to(`sl-${roomCode}`).emit("sl-room", getPublicRoom(room));
                notifyGameActivity(io, room.roomCode);
                return;
            }
            room.spectators = room.spectators.filter(p => p.id !== socket.id);
            room.players.push({
                id: socket.id,
                username,
                position: 0,
                color: PLAYER_COLORS.find(color => !room.players.some(p=>p.color === color))
            });
        }

        socket.join(`sl-${roomCode}`);
        io.to(`sl-${roomCode}`).emit("sl-room", getPublicRoom(room));
        notifyGameActivity(io, room.roomCode);

    });


    socket.on("sl-start", ({ roomCode }) => {

        const room = getRoom(roomCode);
        if (!room) return;
        if (room.players.length < 2) return;

        room.mapIndex = 0;
        room.status = "playing";
        room.currentTurn = 0;
        room.dice = null;
        room.lastMove = null;
        room.winner = null;
        room.players.forEach(p => { p.position = 0; });

        io.to(`sl-${roomCode}`).emit("sl-room", getPublicRoom(room));
        notifyGameActivity(io, room.roomCode);

    });


    socket.on("sl-roll", ({ roomCode }) => {

        const room = getRoom(roomCode);
        if (!room) return;
        if (room.status !== "playing") return;

        const player = room.players[room.currentTurn];
        if (!player || player.id !== socket.id) return;

        const diceValue = rollDice();
        let newPos = player.position + diceValue;

        if (newPos > 100) {
            newPos = player.position;
            room.dice = { value: diceValue, id: ++rollIdCounter, overshoot: true };
            room.lastMove = {
                playerId: player.id,
                from: player.position,
                to: player.position,
                final: player.position,
                effect: null
            };
            room.currentTurn = (room.currentTurn + 1) % room.players.length;
            io.to(`sl-${roomCode}`).emit("sl-room", getPublicRoom(room));
            notifyGameActivity(io, room.roomCode);
            return;
        }

        if (newPos === 100) {
            player.position = 100;
            room.status = "finished";
            room.winner = { id: player.id, username: player.username };
            room.dice = { value: diceValue, id: ++rollIdCounter };
            room.lastMove = {
                playerId: player.id,
                from: newPos - diceValue,
                to: 100,
                final: 100,
                effect: null
            };
            room.gameCount++;
            io.to(`sl-${roomCode}`).emit("sl-room", getPublicRoom(room));
            notifyGameActivity(io, room.roomCode);
            scheduleSLAutoReset(io, room);
            return;
        }

        const effect = getEffect(room, newPos);
        const finalPos = effect ? effect.to : newPos;

        player.position = finalPos;

        if (finalPos === 100) {
            room.status = "finished";
            room.winner = { id: player.id, username: player.username };
            room.dice = { value: diceValue, id: ++rollIdCounter };
            room.lastMove = {
                playerId: player.id,
                from: newPos - diceValue,
                to: newPos,
                final: 100,
                effect
            };
            room.gameCount++;
            io.to(`sl-${roomCode}`).emit("sl-room", getPublicRoom(room));
            notifyGameActivity(io, room.roomCode);
            scheduleSLAutoReset(io, room);
            return;
        }

        room.dice = { value: diceValue, id: ++rollIdCounter };
        room.lastMove = {
            playerId: player.id,
            from: newPos - diceValue,
            to: newPos,
            final: finalPos,
            effect
        };

        room.currentTurn = (room.currentTurn + 1) % room.players.length;

        io.to(`sl-${roomCode}`).emit("sl-room", getPublicRoom(room));
        notifyGameActivity(io, room.roomCode);

    });


    socket.on("sl-play-again", ({ roomCode }) => {

        const room = getRoom(roomCode);
        if (!room) return;
        resetSLGame(room);
        io.to(`sl-${roomCode}`).emit("sl-room", getPublicRoom(room));
        notifyGameActivity(io, room.roomCode);

    });

    socket.on("sl-restart", ({ roomCode }) => {

        const room = getRoom(roomCode);
        if (!room) return;
        resetSLGame(room);
        io.to(`sl-${roomCode}`).emit("sl-room", getPublicRoom(room));
        notifyGameActivity(io, room.roomCode);

    });

    socket.on("sl-reset", ({ roomCode }) => {

        const room = getRoom(roomCode);
        if (!room) return;
        resetSLGame(room);
        io.to(`sl-${roomCode}`).emit("sl-room", getPublicRoom(room));
        notifyGameActivity(io, room.roomCode);

    });
}

module.exports = registerSnakeLadderEvents;
