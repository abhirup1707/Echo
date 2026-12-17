import { useContext } from "react";
import "./Sidebar.css";

import { House, Search, Sparkles, Video, Tv, Users, CircleUserRound, Settings, Gamepad2 } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { Clapperboard } from "lucide-react";
import { SessionContext } from "../../context/SessionContext";
import { StreamContext } from "../../context/StreamContext";

function Sidebar() {
    const location = useLocation();
    const { hasUnreadChat } = useContext(SessionContext);
    const { activeStream } = useContext(StreamContext);
    const activeGamePath = sessionStorage.getItem("echo_active_game") || "/games";

    const menu = [
        {
            name: "Home",
            path: "/",
            icon: <House />
        },
        {
            name: "Music",
            path: "/search",
            icon: <Search />
        },
        {
            name: "AI DJ",
            path: "/dj",
            icon: <Sparkles />
        },
        {
            name: "Videos",
            path: "/videos",
            icon: <Video />
        },
        {
            name: "Movie Hall",
            path: "/movie-hall",
            icon: <Clapperboard size={18} />
        },
        {
            name: "Watch Party",
            path: "/stream",
            icon: <Tv />,
            hasDot: Boolean(activeStream)
        },
        {
            name: "Session",
            path: "/room",
            icon: <Users />,
            hasDot: hasUnreadChat
        },
        {
            name: "Mini Games",
            path: activeGamePath,
            basePath: "/games",
            icon: <Gamepad2 />
        },
        {
            name: "Profile",
            path: "/profile",
            icon: <CircleUserRound />
        },
        {
            name: "Settings",
            path: "/settings",
            icon: <Settings />
        }
    ];

    return (
        <div className="sidebar">
            <div className="logo">
                <img src="/favicon.svg" alt="" width="36" height="36" /> Echo
            </div>

            <div className="sidebar-menu">
                {menu.map(item => {
                    const isActive = item.basePath
                        ? location.pathname.startsWith(item.basePath)
                        : location.pathname === item.path;

                    return (
                        <Link
                            key={item.name}
                            to={item.path}
                            className={isActive ? "active-link" : ""}
                        >
                            <div className="sidebar-icon-wrap">
                                {item.icon}
                                {item.hasDot && <span className="sidebar-unread-dot" title="New chat message" />}
                            </div>
                            <span>{item.name}</span>
                        </Link>
                    );
                })}
            </div>
        </div>
    );
}

export default Sidebar;