import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { MessageCircle, Send, X } from "lucide-react";
import { catalog } from "./catalog";
import socket from "../../socket";
import "./GameChat.css";

export default function GameChat({ roomCode }) {
    const { pathname, search } = useLocation();
    const game = catalog.find(g => pathname === "/games/" + g.slug);
    if (!game || new URLSearchParams(search).has("solo")) return null;
    return <Chat key={roomCode + ":" + game.id} game={game} roomCode={roomCode}/>;
}

function Chat({ game, roomCode }) {
    const [open, setOpen] = useState(false);
    const [messages, setMessages] = useState([]);
    const [unread, setUnread] = useState(0);
    const [draft, setDraft] = useState("");
    const [error, setError] = useState("");
    const [pending, setPending] = useState(false);
    const log = useRef(null);
    const input = useRef(null);
    const button = useRef(null);
    const panel = useRef(null);

    useEffect(() => {
        function receive(message) {
            if (message.roomCode !== roomCode || message.game !== game.id) return;
            const mine = message.from === socket.id;
            setMessages(old => [...old.slice(-59), {...message, mine}]);
            if (!open && !mine) setUnread(count => count + 1);
        }
        socket.on("game-chat:message", receive);
        return () => socket.off("game-chat:message", receive);
    }, [roomCode, game, open]);

    useEffect(() => {
        if (!open) return;
        setUnread(0);
        const viewport = window.visualViewport;
        function fit() {
            if (viewport && panel.current) {
                panel.current.style.maxHeight = Math.max(130, viewport.height - 96) + "px";
            }
        }
        function dismiss(event) {
            if (window.innerWidth < 1100 && !panel.current?.contains(event.target) && !button.current?.contains(event.target)) setOpen(false);
        }
        fit();
        viewport?.addEventListener("resize", fit);
        document.addEventListener("pointerdown", dismiss);
        return () => {
            viewport?.removeEventListener("resize", fit);
            document.removeEventListener("pointerdown", dismiss);
        };
    }, [open]);

    useEffect(() => {
        if (open && log.current) log.current.scrollTop = log.current.scrollHeight;
    }, [messages, open]);

    function send(event) {
        event.preventDefault();
        if (!draft.trim() || pending) return;
        if (!socket.connected) return setError("Reconnecting. Try again shortly.");
        setPending(true);
        setError("");
        input.current?.focus();
        socket.timeout(5000).emit("game-chat:send", {roomCode, game:game.id, text:draft.trim()}, (timeout, reason) => {
            setPending(false);
            if (timeout || reason) return setError(reason || "Delivery unconfirmed. Check chat before retrying.");
            setDraft(value => value === draft ? "" : value);
        });
    }

    return <>
        <button type="button" ref={button} className="gc-toggle" title="Game chat" aria-expanded={open}
            aria-label={"Game chat" + (unread ? ", " + unread + " unread" : "")} onClick={()=>setOpen(!open)}>
            <MessageCircle/>{unread > 0 && <b>{unread > 99 ? "99+" : unread}</b>}
        </button>
        {open && createPortal(<aside ref={panel} className="gc-panel" aria-label={game.title+" chat"}
            onKeyDown={e=>{ e.stopPropagation(); if (e.key === "Escape") { setOpen(false); button.current?.focus(); } }}>
            <header><MessageCircle size={19}/><div><strong>{game.title} chat</strong>
                <small>Only visible in this game</small></div>
                <button type="button" aria-label="Minimize chat" onClick={()=>setOpen(false)}><X size={18}/></button>
            </header>
            <div ref={log} role="log" aria-label="Game messages" className="gc-log">
                {!messages.length && <p>Say hi to the table. Messages stay out of room chat.</p>}
                {messages.map(m=><div key={m.id} className={m.mine ? "gc-mine" : ""}>
                    <small>{m.mine ? "You" : m.name} · {new Date(m.at).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</small>
                    <div>{m.text}</div>
                </div>)}
            </div>
            {error && <small role="alert">{error}</small>}
            <form onSubmit={send}>
                <input ref={input} aria-label="Game message" placeholder="Write a message…" maxLength={400}
                    autoComplete="off" value={draft} onChange={e=>setDraft(e.target.value)}/>
                <button type="submit" aria-label="Send game message" disabled={!draft.trim() || pending}><Send size={17}/></button>
            </form>
        </aside>, document.body)}
    </>;
}
