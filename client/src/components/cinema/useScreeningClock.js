import { useEffect, useRef, useState } from "react";
import socket from "../../socket";

// Use elapsed local time since receipt so device clocks need not match.
export function targetTime(command) {
    return command.time + (command.playing ? (performance.now() - command.received) / 1000 : 0);
}

export default function useScreeningClock(roomCode, initial) {
    const [command, setCommand] = useState(null);
    const delay = useRef(0);
    useEffect(() => {
        if (!roomCode) {
            setCommand(null);
            return;
        }
        let live = true;
        function receive(state) {
            if (!live || !state || (state.roomCode && state.roomCode !== roomCode)) return;
            const next = { ...state, received: performance.now() - delay.current };
            setCommand(old => old && old.revision > next.revision ? old : next);
        }
        function sync() {
            if (!socket.connected) return;
            const start = performance.now();
            socket.timeout(3000).emit("cinema-clock", {roomCode}, (err, state) => {
                if (err || !live) return;
                delay.current = (performance.now() - start) / 2;
                receive(state);
            });
        }
        receive(initial);
        socket.on("cinema-clock", receive);
        socket.on("connect", sync);
        document.addEventListener("visibilitychange", sync);
        const timer = setInterval(sync, 4000);
        sync();
        return () => {
            live = false;
            clearInterval(timer);
            socket.off("cinema-clock", receive);
            socket.off("connect", sync);
            document.removeEventListener("visibilitychange", sync);
        };
    }, [roomCode, initial]);
    return command;
}
