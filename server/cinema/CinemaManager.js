const { getSession } = require("../rooms/SessionManager");

function ensureCinemaState(session) {
    return session.cinema ??= {
        phase: "idle", lightsOff: false, format: "IMAX", audienceDensity: 0, isAudienceVisible: true,
        seatClaims: {}, participants: {}, feature: null,
        playback: { time: 0, playing: false, updatedAt: Date.now(), revision: 0 }
    };
}

function snapshot(cinema, now = Date.now()) {
    const { time, playing, updatedAt, revision } = cinema.playback;
    return { playing, revision, time: time + (playing ? Math.max(0, now - updatedAt) / 1000 : 0) };
}

function updateClock(cinema, time, playing) {
    cinema.playback = { time, playing, updatedAt: Date.now(), revision: cinema.playback.revision + 1 };
}

function getPublicCinemaState(roomCode) {
    const session = getSession(roomCode);
    if (!session) return null;
    const c = ensureCinemaState(session);
    return {
        roomCode, hostId: session.host, phase: c.phase, lightsOff: c.lightsOff, format: c.format,
        audienceDensity: c.audienceDensity, isAudienceVisible: c.isAudienceVisible,
        seatClaims: c.seatClaims, participants: Object.values(c.participants),
        currentMovie: c.feature?.movie || null, currentVideo: c.feature?.video || null,
        sourcePriority: c.feature?.movie ? "movie" : c.feature?.video ? "youtube" : null,
        clock: snapshot(c)
    };
}

function removeCinemaParticipant(roomCode, socketId) {
    const c = getSession(roomCode)?.cinema;
    if (!c) return;
    const part = c.participants[socketId];
    if (part?.seatId) delete c.seatClaims[part.seatId];
    delete c.participants[socketId];
}

module.exports = { ensureCinemaState, getPublicCinemaState, removeCinemaParticipant, snapshot, updateClock };
