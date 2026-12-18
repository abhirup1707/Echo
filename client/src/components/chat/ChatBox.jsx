import { useContext, useEffect, useRef, useState } from "react";
import { ArrowDown, MessageCircle, Send, Smile } from "lucide-react";
import { SessionContext } from "../../context/SessionContext";
import { ProfileContext } from "../../context/ProfileContext";
import UserAvatar from "../common/UserAvatar";
import "./ChatBox.css";

export default function ChatBox({ visible }) {
    const { messages, sendMessage, members } = useContext(SessionContext);
    const { profile } = useContext(ProfileContext);
    const [text, setText] = useState("");
    const [emojis, setEmojis] = useState(false);
    const [unread, setUnread] = useState(false);
    const log = useRef(null);
    const input = useRef(null);
    const following = useRef(true);

    function latest() {
        log.current.scrollTop = log.current.scrollHeight;
        following.current = true;
        setUnread(false);
    }

    useEffect(() => {
        if (!visible) return;
        if (following.current || !messages.length) latest();
        else setUnread(true);
    }, [messages, visible]);

    function submit(event) {
        event.preventDefault();
        if (!text.trim()) return;
        following.current = true;
        sendMessage(text.trim());
        setText("");
        setEmojis(false);
        input.current.focus({ preventScroll: true });
    }

    return <section className="room-chat" aria-label="Room chat">
        <header>
            <h2><MessageCircle size={20}/>Room chat</h2>
            <span>{members.length} in room</span>
        </header>
        <div className="room-log" ref={log} role="log" aria-label="Messages" onScroll={({currentTarget: el}) => {
            following.current = el.scrollHeight - el.clientHeight - el.scrollTop < 44;
            if (following.current) setUnread(false);
        }}>
            {!messages.length && <div className="room-chat-welcome">
                <MessageCircle size={30}/>
                <strong>Start the conversation</strong>
                <p>What should everyone play next?</p>
                <button onClick={() => { setText("Any song requests?"); input.current.focus(); }}>Any song requests?</button>
            </div>}
            {messages.map((msg, index) => {
                const mine = msg.username === profile.username;
                const grouped = index > 0 && messages[index - 1].username === msg.username && messages[index - 1].time === msg.time;
                return <article key={msg.id} className={mine ? "outgoing" : ""}>
                    {!mine && !grouped && <UserAvatar avatar={msg.avatar} username={msg.username} size={31}/>}
                    <div>
                        {!grouped && <div className="room-byline"><strong>{mine ? "You" : msg.username}</strong><time>{msg.time}</time></div>}
                        <p>{msg.message}</p>
                    </div>
                </article>;
            })}
        </div>
        {unread && <button className="room-unread" onClick={latest}><ArrowDown size={14}/>New messages</button>}
        <form onSubmit={submit}>
            {emojis && <div className="room-reactions">
                {["👋","💜","😂","🔥","👏","🎧","🙌","🍿"].map(symbol =>
                    <button type="button" key={symbol} onClick={() => {
                        setText(t => t + symbol); setEmojis(false); input.current.focus();
                    }}>{symbol}</button>)}
            </div>}
            <button type="button" aria-label="Add emoji" aria-expanded={emojis} onClick={() => setEmojis(!emojis)}><Smile size={21}/></button>
            <input ref={input} placeholder="Message the room…" aria-label="Message the room" value={text}
                onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === "Escape") setEmojis(false); }} />
            <button type="submit" aria-label="Send message" disabled={!text.trim()}><Send size={18}/></button>
        </form>
    </section>;
}
