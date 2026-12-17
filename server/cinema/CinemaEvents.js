const { getSession } = require("../rooms/SessionManager");
const { ensureCinemaState, getPublicCinemaState, removeCinemaParticipant, snapshot, updateClock } = require("./CinemaManager");

// Each pair is the inclusive range printed on one row of the seat map.
const rows = [[9,29],[8,26],[8,26],[8,26],[4,19],[5,21],[8,27],[8,28],[8,25],[8,28],[8,28],[8,28]];
const validSeats = new Set(rows.flatMap(([first,last], i) =>
    Array.from({ length: last - first + 1 }, (_, j) => String.fromCharCode(65+i) + (j+first))
));

module.exports = function registerCinemaEvents(io, socket) {
    const fail = message => socket.emit("cinema-error", { message });

    function on(event, action, hostOnly = false) {
        socket.on("cinema-" + event, (data, ack) => {
            const code = data?.roomCode;
            const room = typeof code === "string" && getSession(code);
            const member = room?.members?.find(m => m.id === socket.id);
            if (!member || !socket.rooms.has(code)) return fail("Join this room first.");
            if (hostOnly && room.host !== socket.id) return fail("Only the room owner controls the screening.");
            const c = ensureCinemaState(room);
            const publish = () => io.to(code).emit("cinema-state", getPublicCinemaState(code));
            action({ code, room, c, member, data, ack, publish, part: c.participants[socket.id] });
        });
    }

    on("get-state", ({code}) => socket.emit("cinema-state", getPublicCinemaState(code)));
    on("open", ({c, member, publish}) => {
        c.participants[socket.id] ??= {
            socketId: socket.id, username: member.username, avatar: member.avatar,
            seatId: null, hasTicket: false, enteredHall: false
        };
        publish();
    });
    on("leave", ({code, publish}) => {
        removeCinemaParticipant(code, socket.id);
        publish();
    });

    // The regular room player can change independently of the booked screening.
    on("feature", ({room, c, data, code, member, publish}) => {
        const id = data.video?.id;
        if (typeof id === "string" && /^[\w-]{11}$/.test(id)) {
            c.feature = { video: { id, videoId: id, title: String(data.video.title || "YouTube").slice(0,180) } };
        } else if (data.url && data.url === room.currentMovie?.url) {
            c.feature = { movie: { ...room.currentMovie } };
        } else return fail("Choose a valid YouTube video or upload a movie first.");
        const invite = c.phase === "idle";
        if (invite) c.phase = "booking";
        updateClock(c, 0, c.phase === "hall");
        publish();
        if (invite) socket.to(code).emit("cinema-summoned", {roomCode: code, triggeredBy: member.username});
    }, true);

    function reserve({c, part, data, publish}, confirmed) {
        if (!c.feature || !part) return fail("Wait for the owner to choose a movie.");
        const id = data.seatId || part.seatId;
        if (!validSeats.has(id)) return fail("Choose a seat on the map.");
        const holder = c.seatClaims[id];
        if (holder && holder.socketId !== socket.id) return fail("Seat " + id + " is already taken.");
        if (part.seatId) delete c.seatClaims[part.seatId];
        Object.assign(part, {seatId: id, hasTicket: confirmed, enteredHall: confirmed && c.phase === "hall"});
        c.seatClaims[id] = {socketId: socket.id, username: part.username, avatar: part.avatar, confirmed};
        publish();
    }
    on("select-seat", ctx => reserve(ctx, false));
    on("confirm-ticket", ctx => reserve(ctx, true));
    on("unconfirm-ticket", ({part,c,publish}) => {
        if (!part) return;
        delete c.seatClaims[part.seatId];
        Object.assign(part,{seatId:null,hasTicket:false,enteredHall:false});
        publish();
    });
    on("enter-hall", ({c,part,publish,code}) => {
        if (!c.feature || !part?.hasTicket) return fail("Select the movie and confirm your seat first.");
        if (c.phase === "hall") return;
        c.phase = "hall";
        for (const p of Object.values(c.participants)) p.enteredHall = p.hasTicket;
        updateClock(c, 0, true);
        publish();
        io.to(code).emit("cinema-hall-entered", {roomCode:code});
    }, true);

    on("clock", ({c,ack}) => {
        if (typeof ack === "function" && c.phase === "hall") ack(snapshot(c));
    });
    on("control", ({c,data,code}) => {
        const { time, playing } = data;
        if (c.phase !== "hall" || typeof playing !== "boolean" || !Number.isFinite(time) || time < 0 || time > 604800) return;
        updateClock(c, time, playing);
        io.to(code).emit("cinema-clock", {roomCode:code, ...snapshot(c)});
    }, true);
    on("lights", ({ c, data, publish }) => {
        if (c.phase !== "hall" || typeof data.lightsOff !== "boolean") return;
        c.lightsOff = data.lightsOff;
        publish();
    }, true);
    on("set-format", ({c,data,publish}) => {
        if (["2D","3D","IMAX"].includes(data.format)) c.format = data.format;
        publish();
    }, true);
    on("set-density", ({c,data,publish}) => {
        if (Number.isFinite(data.audienceDensity)) c.audienceDensity = Math.min(85,Math.max(0,data.audienceDensity));
        if (typeof data.isAudienceVisible === "boolean") c.isAudienceVisible = data.isAudienceVisible;
        publish();
    }, true);
    on("react", ({code,member,data,part}) => {
        if (!part?.enteredHall || typeof data.emoji !== "string") return;
        io.to(code).emit("cinema-reaction", {id:socket.id+Date.now(),emoji:data.emoji.slice(0,12),username:member.username});
    });
    on("close", ({c,publish}) => {
        c.phase = "booking";
        c.lightsOff = false;
        for (const p of Object.values(c.participants)) p.enteredHall = false;
        updateClock(c,0,false);
        publish();
    }, true);
    on("reset", ({room,publish}) => { room.cinema = null; publish(); }, true);
};
