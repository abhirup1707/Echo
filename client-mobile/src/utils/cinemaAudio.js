// One Web Audio graph per incoming WebRTC stream. Keep the muted media element
// attached for Chromium's remote stream decoder, never mix it with the panner.
let context;
let seats = null;
const streams = new Map();

function route(peer) {
    const { audio, id, enabled } = peer;
    const position = seats?.get(id);
    if (peer.source && (!position || peer.stream !== audio.srcObject)) {
        peer.source.disconnect();
        peer.pan.disconnect();
        peer.gain.disconnect();
        peer.source = null;
    }
    if (position && !peer.source) {
        try {
            context ??= new (window.AudioContext || window.webkitAudioContext)();
            peer.stream = audio.srcObject;
            peer.pan = context.createPanner();
            peer.pan.panningModel = "HRTF";
            peer.pan.distanceModel = "inverse";
            peer.pan.refDistance = 1.2;
            peer.pan.rolloffFactor = 0.26;
            peer.gain = context.createGain();
            peer.source = context.createMediaStreamSource(peer.stream);
            peer.source.connect(peer.pan).connect(peer.gain).connect(context.destination);
            resumeCinemaAudio();
        } catch {
            peer.source?.disconnect();
            peer.source = null;
        }
    }
    if (peer.source) {
        peer.pan.setPosition(...position);
        peer.gain.gain.value = enabled ? 1 : 0;
    }
    // In the theatre only admitted guests are audible.
    audio.muted = !enabled || Boolean(peer.source) || Boolean(seats && !position);
    audio.volume = audio.muted ? 0 : 1;
}

export function routeVoice(id, audio, enabled) {
    const peer = streams.get(id) || { id, audio };
    peer.enabled = enabled;
    streams.set(id, peer);
    route(peer);
}

export function releaseVoice(id) {
    const peer = streams.get(id);
    peer?.source?.disconnect();
    peer?.pan?.disconnect();
    peer?.gain?.disconnect();
    streams.delete(id);
}

export function setAudience(positions) {
    seats = positions;
    streams.forEach(route);
    if (!positions && context) {
        context.close().catch(() => {});
        context = null;
    }
}

export function resumeCinemaAudio() {
    if (context?.state === "suspended") context.resume().catch(() => {});
}

export function orientAudience(position, direction) {
    if (!context || !seats) return;
    const listener = context.listener;
    listener.setPosition(...position);
    listener.setOrientation(direction.x, direction.y, direction.z, 0, 1, 0);
}
