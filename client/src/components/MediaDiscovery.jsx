import { useContext, useEffect, useRef, useState } from "react";
import { History, X, ArrowUpRight, Disc3, Play, Search, MoonStar, Headphones, Zap, Guitar, Piano, CassetteTape, Mic2, Mountain, Film, Drama, Clapperboard, Orbit } from "lucide-react";
import { ProfileContext } from "../context/ProfileContext";
import "./MediaDiscovery.css";

const icons = { music: [MoonStar, Headphones, Zap, Guitar, Piano, CassetteTape], videos: [Mic2, Mountain, Film, Drama, Clapperboard, Orbit] };
const collections = {
    music: [
        ["Late night", "Dream pop"], ["Focus", "Lo-fi beats"], ["Energy", "Dance hits"],
        ["Unplugged", "Acoustic covers"], ["After hours", "Smooth jazz"], ["Throwbacks", "2000s pop"]
    ],
    videos: [
        ["Live sets", "Tiny Desk concerts"], ["Explore", "Cinematic travel 4K"], ["Film club", "Short films"],
        ["On stage", "Stand up comedy"], ["Next up", "New movie trailers"], ["Beyond Earth", "Space documentaries"]
    ]
};

function readHistory(key) {
    try {
        const entries = JSON.parse(localStorage.getItem(key));
        return Array.isArray(entries) ? entries.filter(item => typeof item === "string").slice(0, 8) : [];
    } catch { return []; }
}

export default function MediaDiscovery(props) {
    const { profile } = useContext(ProfileContext);
    const storageKey = "echo:recent:" + props.kind + ":" + profile.username;
    return <Discovery key={storageKey} storageKey={storageKey} {...props} />;
}

function Discovery({ storageKey, kind, query, setQuery }) {
    const music = kind === "music";
    const Icon = music ? Disc3 : Play;
    const [history, setHistory] = useState(() => readHistory(storageKey));
    const [pending, setPending] = useState("");
    const input = useRef(null);

    useEffect(() => {
        try {
            if (history.length) localStorage.setItem(storageKey, JSON.stringify(history));
            else localStorage.removeItem(storageKey);
        } catch { /* Private browsing can restrict storage. */ }
    }, [history, storageKey]);

    function remember(value) {
        const term = value.trim();
        if (term) setHistory(list => [term, ...list.filter(t => t.toLowerCase() !== term.toLowerCase())].slice(0, 8));
        setPending("");
    }

    useEffect(() => {
        if (!pending) return;
        const timer = setTimeout(() => remember(pending), 1500);
        return () => clearTimeout(timer);
    }, [pending]);

    function replay(value) {
        remember(value);
        setQuery(value);
    }

    return <>
        <header className={"discover-hero " + kind}>
            <div className="discover-art" aria-hidden="true"><Icon /></div>
            <span className="echo-label">{music ? "Echo radio" : "Watch together"}</span>
            <h1>{music ? "Music" : "Videos"}</h1>
            <p>{music ? "Pick a track. Echo lines up the next ones." : "Find a video and play it in sync with your room."}</p>
            <form role="search" onSubmit={e => { e.preventDefault(); remember(query); input.current.blur(); }}>
                <Search size={20} />
                <input ref={input} className={music ? "search-input" : "video-search"}
                    aria-label={music ? "Search music" : "Search videos"}
                    placeholder={music ? "Songs, artists or lyrics" : "Search YouTube videos"}
                    value={query} enterKeyHint="search"
                    onChange={e => { setQuery(e.target.value); setPending(e.target.value); }}
                    onBlur={() => pending && remember(pending)} />
                {query && <button type="button" aria-label="Clear search" onClick={() => {
                    setQuery(""); setPending(""); input.current.focus();
                }}><X size={18} /></button>}
            </form>
        </header>
        {history.length > 0 && <section className="discover-recent">
            <div><h2><History size={17}/>Recent searches</h2>
                <button onClick={() => { setPending(""); setHistory([]); setQuery(""); }}>Clear all</button>
            </div>
            <ul>{history.map(term => <li key={term}>
                <button title={term} onClick={() => replay(term)}>{term}</button>
                <button aria-label={"Remove " + term} onClick={() => {
                    if (query.trim().toLowerCase() === term.toLowerCase()) setQuery("");
                    setHistory(list => list.filter(t => t !== term));
                }}><X size={14} /></button>
            </li>)}</ul>
        </section>}
        {!query.trim() && <section className="discover-picks">
            <h2>{music ? "Browse by mood" : "Explore videos"}</h2>
            <div>{collections[kind].map(([name, term], index) => {
                const Artwork = icons[kind][index];
                return <button key={name} onClick={() => replay(term)}>
                    <Artwork aria-hidden="true"/><ArrowUpRight size={17}/>
                    <strong>{name}</strong><small>{term}</small>
                </button>;
            })}</div>
        </section>}
    </>;
}
