import { ThemePicker } from "../components/layout/Appearance";
import { ArrowRight, Camera, Gamepad2, Headphones, Play, UserRound } from "lucide-react";
import { useContext, useState, useMemo } from "react";
import { ProfileContext } from "../context/ProfileContext";
import UserAvatar from "../components/common/UserAvatar";
import AvatarModal from "../components/profile/AvatarModal";
import "./Welcome.css";

function Welcome() {
    const [name, setName] = useState("");
    const [selectedAvatar, setSelectedAvatar] = useState("");
    const [showAvatarModal, setShowAvatarModal] = useState(false);
    const { profile, setProfile } = useContext(ProfileContext);

    // Detect if user opened an invite link (/join/:roomCode)
    const inviteRoomCode = useMemo(() => {
        const path = window.location.pathname;
        const match = path.match(/\/join\/([a-zA-Z0-9_-]+)/i);
        if (match && match[1]) return match[1].toUpperCase();

        const params = new URLSearchParams(window.location.search);
        const queryCode = params.get("join") || params.get("room") || params.get("code");
        if (queryCode) return queryCode.toUpperCase();

        return (sessionStorage.getItem("echo_auto_join_room") || "").toUpperCase();
    }, []);

    function continueApp() {
        if (!name.trim()) return;

        if (inviteRoomCode) {
            sessionStorage.setItem("echo_auto_join_room", inviteRoomCode);
            sessionStorage.setItem("echoRoomCode", inviteRoomCode);
        }

        setProfile({
            ...profile,
            username: name.trim(),
            avatar: selectedAvatar || ""
        });
    }

    function handleKeyDown(e) {
        if (e.key === "Enter") {
            continueApp();
        }
    }

    return (
        <div className="welcome-container">
            <ThemePicker/>
            <section className="welcome-scene">
                <div className="welcome-brand"><img src="/favicon.svg" width="40" height="40" alt="" />Echo</div>
                <div className="welcome-caption">
                    <p>Better together.</p>
                    <div><Headphones /> Listen <i /><Play /> Watch <i /><Gamepad2 /> Play</div>
                </div>
            </section>
            <main className="welcome-card">
                {inviteRoomCode && <strong className="welcome-invite-badge">Room #{inviteRoomCode}</strong>}
                <h1>{inviteRoomCode ? "Join your friends" : "Welcome to "}<em>{!inviteRoomCode && "Echo"}</em></h1>
                <p>{inviteRoomCode ? "Choose a name to join the room." : "Set up your profile to get started."}</p>
                <button className="welcome-avatar" onClick={() => setShowAvatarModal(true)}>
                    <div className="welcome-portrait">
                        {selectedAvatar || name.trim()
                            ? <UserAvatar avatar={selectedAvatar} username={name.trim()} size={88} />
                            : <UserRound size={40} strokeWidth={1.6} />}
                        <span><Camera size={16} /></span>
                    </div>
                    {selectedAvatar ? "Change avatar" : "Choose avatar"}
                </button>
                <label htmlFor="echo-name">Username</label>
                <div className="welcome-field">
                    <UserRound size={19} />
                    <input id="echo-name" placeholder="Enter your name" autoComplete="nickname"
                        value={name} maxLength={25} onChange={e => setName(e.target.value)}
                        onKeyDown={handleKeyDown} />
                </div>
                <button className="welcome-btn" disabled={!name.trim()} onClick={continueApp}>
                    {inviteRoomCode ? "Join room" : "Enter Echo"} <ArrowRight size={20} />
                </button>
            </main>

            {/* Avatar Modal */}
            {showAvatarModal && (
                <AvatarModal
                    currentAvatar={selectedAvatar}
                    username={name || "Guest"}
                    onClose={() => setShowAvatarModal(false)}
                    onSave={(avatar) => setSelectedAvatar(avatar)}
                />
            )}
        </div>
    );
}

export default Welcome;