import { useEffect, useState, useSyncExternalStore } from "react";
import socket from "../../socket";

function subscribe(update) {
    socket.on("connect", update);
    socket.on("disconnect", update);
    return () => {
        socket.off("connect", update);
        socket.off("disconnect", update);
    };
}

export function useConnectionId() {
    return useSyncExternalStore(subscribe, () => socket.id);
}

export default function JoinStatus({ retry, label = "Joining game…", room = false, pending, cancel }) {
    const connected = useConnectionId();
    const [slow, setSlow] = useState(false);
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        if (room && connected) return;
        setSlow(false);
        const timer = setTimeout(() => setSlow(true), connected ? 10000 : 1200);
        return () => clearTimeout(timer);
    }, [connected, attempt, room]);
    useEffect(() => {
        if (!room || connected) return;
        // One HTTP wake request when the first socket handshake is slow.
        // No periodic traffic while the app is idle.
        const controller = new AbortController();
        const wake = () => {
            if (socket.connected || !navigator.onLine) return;
            socket.connect();
            const api = import.meta.env.VITE_API_URL;
            if (!api) return;
            fetch(api, {signal: controller.signal, cache: "no-store"})
                .then(response => {
                    if (response.ok && !controller.signal.aborted && !socket.connected) socket.connect();
                })
                .catch(() => {}); // Socket.IO continues its normal reconnect cycle.
        };
        const timer = setTimeout(wake, 1500);
        window.addEventListener("online", wake);
        return () => {
            clearTimeout(timer);
            controller.abort();
            window.removeEventListener("online", wake);
        };
    }, [room, connected]);

    if (room && connected) return null;
    if (room && (pending || slow)) {
        const action = pending === "create" ? "create your room" : "join the room";
        return <div role="status" style={{padding: 12, textAlign: "center"}}>
            <p>Connecting to Echo. Waking the server can take about a minute.</p>
            {pending && <p>We’ll {action} automatically when connected.</p>}
            <button type="button" className="arc-secondary" onClick={pending ? cancel : () => socket.connect()}>
                {pending ? "Cancel" : "Retry connection"}
            </button>
        </div>;
    }
    if (room && connected) return null;
    if (!slow) return <p role="status">{connected ? label : "Connecting to the room server…"}</p>;
    return <div role="status" style={{padding: 12, textAlign: "center"}}>
        <p>{connected ? "The game hasn’t responded." :
            "Room server unavailable. Reconnecting automatically. Solo games are available."}</p>
        <button type="button" className="arc-secondary" onClick={() => {
            setSlow(false);
            setAttempt(n => n + 1);
            if (socket.connected) retry?.();
            else socket.connect();
        }}>Retry connection</button>
    </div>;
}
