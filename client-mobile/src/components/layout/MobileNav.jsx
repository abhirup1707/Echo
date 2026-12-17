import { useContext, useEffect, useRef, useState } from "react";
import { House, Search, Sparkles, Video, Tv, Users, CircleUserRound, Settings, Gamepad2, Clapperboard, Ellipsis } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import { SessionContext } from "../../context/SessionContext";
import { StreamContext } from "../../context/StreamContext";
import "./MobileNav.css";

export default function MobileNav() {
    const { hasUnreadChat } = useContext(SessionContext);
    const { activeStream } = useContext(StreamContext);
    const activeGamePath = sessionStorage.getItem("echo_active_game") || "/games";
    const [open, setOpen] = useState(false);
    const location = useLocation();
    const toggle = useRef(null);

    useEffect(() => setOpen(false), [location]);
    useEffect(() => {
        if (!open) return;
        function close(event) {
            if (event.key === "Escape") {
                setOpen(false);
                toggle.current?.focus();
            }
        }
        document.addEventListener("keydown", close);
        return () => document.removeEventListener("keydown", close);
    }, [open]);

    const extra = [
        ["/dj", "AI DJ", Sparkles],
        ["/movie-hall", "Movie Hall", Clapperboard],
        ["/stream", "Watch Party", Tv],
        [activeGamePath, "Games", Gamepad2],
        ["/profile", "Profile", CircleUserRound],
        ["/settings", "Settings", Settings]
    ];
    const inExtra = extra.some(([path]) => location.pathname === path) || location.pathname.startsWith("/games/");
    const closeMenu = () => setOpen(false);

    return (
        <nav className="mobile-nav" aria-label="Main">
            <NavLink to="/" onClick={closeMenu}><House />Home</NavLink>
            <NavLink to="/search" onClick={closeMenu}><Search />Music</NavLink>
            <NavLink to="/videos" onClick={closeMenu}><Video />Videos</NavLink>
            <NavLink to="/room" onClick={closeMenu}>
                <Users />Rooms
                {hasUnreadChat && <span className="mobile-unread-dot" aria-label="Unread messages" />}
            </NavLink>
            <button ref={toggle} className={inExtra || open ? "active" : ""}
                aria-expanded={open} aria-controls="echo-extra" onClick={() => setOpen(!open)}>
                <Ellipsis />More
                {activeStream && <span className="mobile-unread-dot" aria-label="Live stream" />}
            </button>
            {open && <button className="mobile-menu-shade" aria-label="Close menu" onClick={closeMenu} />}
            <div id="echo-extra" hidden={!open}>
                {extra.map(([path, name, Icon]) => (
                    <NavLink key={name} to={path} onClick={closeMenu}><Icon />{name}</NavLink>
                ))}
            </div>
        </nav>
    );
}
