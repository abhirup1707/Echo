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

export default function JoinStatus({ retry, label = "Joining game…", room = false }) {
    const connected = useConnectionId();
    const [slow, setSlow] = useState(false);
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        if (room && connected) return;
        setSlow(false);
        const timer = setTimeout(() => setSlow(true), connected ? 10000 : 1200);
        return () => clearTimeout(timer);
    }, [connected, attempt, room]);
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
