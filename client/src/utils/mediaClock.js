import socket from "../socket";

// The initial room snapshot can arrive before the YouTube iframe is ready.
// Sample again when usable and account for half the round trip on running media.
export function mediaClock(roomCode, kind, videoId, apply) {
    if (!roomCode || !socket.connected) return apply(null);
    const sent = performance.now();
    socket.timeout(3000).emit("media-clock", {roomCode, kind, videoId}, (err, state) => {
        if (err || !state) return apply(null);
        const transit = state.playing ? (performance.now() - sent) / 2000 : 0;
        apply({...state, time: Math.max(0, state.time + transit)});
    });
}
