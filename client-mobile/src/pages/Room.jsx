import JoinStatus, { useConnectionId } from "../components/games/JoinStatus";
import { useLocation, useNavigate } from "react-router-dom";
import { catalog } from "../components/games/catalog";
import { useEffect, useEffectEvent, useState, useContext } from "react";
import socket from "../socket";
import "./Room.css";
import { ProfileContext } from "../context/ProfileContext";
import { MusicContext } from "../context/MusicContext";
import { SessionContext } from "../context/SessionContext";
import { VoiceContext } from "../context/VoiceContext";
import ChatBox from "../components/chat/ChatBox";
import UserAvatar from "../components/common/UserAvatar";
import ShareModal from "../components/common/ShareModal";
import { 
  FaMicrophone, 
  FaMicrophoneSlash, 
  FaVolumeUp, 
  FaVolumeMute, 
  FaQrcode, 
  FaShareAlt, 
  FaCheck, 
  FaCopy,
  FaSignOutAlt,
  FaPhoneAlt,
  FaPhoneSlash
} from "react-icons/fa";


const GAME_EMOJIS = {
  chess: "♟️",
  ludo: "🎲",
  uno: "🎴",
  tictactoe: "⭕",
  wordrush: "⚡",
  snakeandladder: "🐍",
  scribble: "🎨"
};

const GAME_NAMES = {
  chess: "Chess",
  ludo: "Ludo",
  uno: "UNO",
  tictactoe: "Tic Tac Toe",
  wordrush: "Word Rush",
  snakeandladder: "Snake & Ladder",
  scribble: "Scribble"
};

function Room() {
  const { profile } = useContext(ProfileContext);
  const [username] = useState(profile.username);
  const [showShareModal, setShowShareModal] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const {
    roomCode: sessionRoomCode,
    setRoomCode: setSessionRoomCode,
    username: sessionUsername,
    setUsername: setSessionUsername,
    members,
    setMembers,
    queue,
    setQueue,
    playNext,
    markChatRead,
    isHost,
    kickMember
  } = useContext(SessionContext);

  const navigate = useNavigate();
  const { state } = useLocation();
  const connected = useConnectionId();
  const [pending, setPending] = useState(null);
  useEffect(() => {
    if (!sessionRoomCode || !members.some(member => member.id === socket.id)) return;
    const game = catalog.find(g => g.slug === state?.game);
    if (game) navigate("/games/" + game.slug, {replace:true});
  }, [state, sessionRoomCode, members, navigate]);

  const [isJoiningPending, setIsJoiningPending] = useState(() => {
    return Boolean(sessionStorage.getItem("echo_auto_join_room")) && !sessionRoomCode;
  });

  const [roomCode, setRoomCode] = useState(
    sessionRoomCode ||
    sessionStorage.getItem("echo_auto_join_room") ||
    sessionStorage.getItem("echoRoomCode") || ""
  );

const {
    setCurrentSong,
    currentSong,
    isPlaying,
    setIsPlaying
} = useContext(MusicContext);

const {
    isMicOn,
    isSpeakerOn,
    isInCall,
    isConnecting,
    voiceError,
    peerStatuses,
    speakingUsers = {},
    toggleMic,
    toggleSpeaker,
    joinVoiceCall,
    leaveVoiceCall
} = useContext(VoiceContext);

useEffect(() => {
    if (markChatRead) {
        markChatRead();
    }
}, [markChatRead]);

  // Seamless auto-join for users arriving via an invite link
  useEffect(() => {
    const autoCode = (
      sessionStorage.getItem("echo_auto_join_room") ||
      sessionStorage.getItem("echoRoomCode") ||
      ""
    ).trim().toUpperCase();

    if (autoCode && connected && profile?.username && sessionRoomCode !== autoCode) {
      console.log("⚡ Auto-joining room from invite link:", autoCode);
      sessionStorage.removeItem("echo_auto_join_room");
      sessionStorage.removeItem("echoRoomCode");
      setIsJoiningPending(false);

      socket.emit("join-session", {
        roomCode: autoCode,
        username: profile.username,
        avatar: profile.avatar || ""
      });

      setSessionRoomCode(autoCode);
      setSessionUsername(profile.username);
      setRoomCode(autoCode);
    } else if (sessionRoomCode) {
      setIsJoiningPending(false);
    }
  }, [connected, profile?.username, sessionRoomCode]);

  useEffect(() => {
    const created = room => {
      setSessionRoomCode(room.code);
      setSessionUsername(username);
      setMembers(room.members);
      setIsJoiningPending(false);
    };
    const updated = members => {
      setMembers(members);
      setIsJoiningPending(false);
    };
    const missing = () => {
      alert("Room not found or session has ended.");
      setIsJoiningPending(false);
      setSessionRoomCode("");
      sessionStorage.removeItem("echo_auto_join_room");
      sessionStorage.removeItem("echoRoomCode");
    };
    socket.on("session-created", created);
    socket.on("members-updated", updated);
    socket.on("room-not-found", missing);
    return () => {
      socket.off("session-created", created);
      socket.off("members-updated", updated);
      socket.off("room-not-found", missing);
    };
  }, []);

  function requestRoom(action) {
    if (pending || sessionRoomCode) return;
    if (!profile?.username || (action === "join" && !roomCode.trim())) return;
    setPending({ action, code: roomCode.trim().toUpperCase() });
    if (!socket.connected) socket.connect();
  }

  // Keep a single request on this page, not in Socket.IO's offline buffer.
  // Navigating away or cancelling before connection discards it.
  const sendRequest = useEffectEvent(({ action, code }) => {
    const member = { username: profile.username, avatar: profile.avatar || "" };
    if (action === "create") {
      socket.emit("create-session", { ...member, sessionName: "Echo Session" });
    } else {
      socket.emit("join-session", { ...member, roomCode: code });
      setSessionRoomCode(code);
      setSessionUsername(member.username);
      sessionStorage.removeItem("echoRoomCode");
    }
  });

  useEffect(() => {
    if (!pending || !connected || !socket.connected) return;
    setPending(null);
    if (!sessionRoomCode) sendRequest(pending);
  }, [pending, connected, sessionRoomCode]);

function leaveRoom() {

    // Leave voice call
    leaveVoiceCall();

    // Tell server we are leaving
    socket.emit("leave-session", {
        roomCode: sessionRoomCode
    });

    // Stop music
    setCurrentSong(null);
    setIsPlaying(false);

    // Clear local session state
    setSessionRoomCode("");
    setSessionUsername("");
    setMembers([]);
    setQueue([]);
    setIsJoiningPending(false);
    sessionStorage.removeItem("echo_auto_join_room");
    sessionStorage.removeItem("echoRoomCode");

}
return (

<div className="room-page">
<JoinStatus room pending={pending?.action} cancel={() => setPending(null)}/>

<div className="room-top">

<div className="room-title">

<h1>🎧 Echo Session</h1>

<p className="room-code">

Room Code

<strong>

{sessionRoomCode || "------"}

</strong>

<button
className="copy-room-btn"
onClick={() => setShowShareModal(true)}
title="Share Room & QR Code"
>
<FaShareAlt /> Share
</button>



</p>

{

sessionRoomCode && (

<div
className="invite-box"
>

<p>

🔗 Invite Link

</p>

<input

readOnly

value={`${window.location.origin}/join/${sessionRoomCode}`}

/>

<div className="invite-buttons">

<button
type="button"
className="invite-btn qr-btn"
onClick={() => setShowShareModal(true)}
title="Show QR Code & Social Share Options"
>
<FaQrcode /> QR & Share
</button>

<button
type="button"
className={`invite-btn copy-btn ${copiedInvite ? "copied" : ""}`}
onClick={() => {
navigator.clipboard.writeText(`${window.location.origin}/join/${sessionRoomCode}`);
setCopiedInvite(true);
setTimeout(() => setCopiedInvite(false), 2200);
}}
>
{copiedInvite ? <FaCheck /> : <FaCopy />}
<span>{copiedInvite ? "Copied!" : "Copy Link"}</span>
</button>

</div>

</div>

)

}

</div>

{sessionRoomCode && (
    <div className="room-voice-controls-wrapper">
        <div className="room-voice-status">
            <span className={`voice-status-indicator-dot ${isInCall ? "active" : isConnecting ? "connecting" : ""}`} />
            <span>{isInCall ? "Voice Connected" : isConnecting ? "Connecting Voice..." : "Voice Idle"}</span>
        </div>

        <div className="room-voice-actions">
            {isInCall ? (
                <>
                    <button
                        type="button"
                        className={`room-voice-toggle-btn ${isMicOn ? "mic-on" : "mic-off"}`}
                        onClick={toggleMic}
                        title={isMicOn ? "Turn Microphone Off (Mute)" : "Turn Microphone On (Unmute)"}
                    >
                        {isMicOn ? <FaMicrophone /> : <FaMicrophoneSlash />}
                        <span>{isMicOn ? "Mic On" : "Mic Off"}</span>
                    </button>

                    <button
                        type="button"
                        className={`room-voice-toggle-btn ${isSpeakerOn ? "speaker-on" : "speaker-off"}`}
                        onClick={toggleSpeaker}
                        title={isSpeakerOn ? "Turn Speaker Off (Deafen)" : "Turn Speaker On"}
                    >
                        {isSpeakerOn ? <FaVolumeUp /> : <FaVolumeMute />}
                        <span>{isSpeakerOn ? "Speaker On" : "Speaker Off"}</span>
                    </button>

                    <button
                        type="button"
                        className="room-voice-leave-btn"
                        onClick={leaveVoiceCall}
                        title="Disconnect from Voice Call"
                    >
                        <FaPhoneSlash />
                        <span>Leave Voice</span>
                    </button>
                </>
            ) : (
                <button
                    type="button"
                    className="room-voice-join-btn"
                    onClick={() => joinVoiceCall(sessionRoomCode)}
                    disabled={isConnecting}
                    title="Join Voice Chat in this room"
                >
                    <FaPhoneAlt />
                    <span>{isConnecting ? "Connecting..." : "Join Voice"}</span>
                </button>
            )}
        </div>

        {voiceError && <span className="room-voice-error-text">⚠️ {voiceError}</span>}
    </div>
)}

<div className="room-top-right-bar">
    {sessionRoomCode && (
        <button
            type="button"
            className="leave-room-btn"
            onClick={leaveRoom}
            title="Leave this session"
        >
            <span className="leave-btn-icon-wrapper">
                <FaSignOutAlt className="leave-icon" />
            </span>
            <span className="leave-btn-label">Leave Session</span>
        </button>
    )}

    <div className="room-status">
        <div className="status-dot"/>
        {sessionRoomCode ? "Connected" : "Idle"}
    </div>
</div>

</div>

{!sessionRoomCode ? (
    isJoiningPending ? (
        <div className="room-card" style={{ textAlign: "center", padding: "48px 24px" }}>
            <div
                style={{
                    width: "44px",
                    height: "44px",
                    margin: "0 auto 16px auto",
                    border: "3px solid rgba(124, 58, 237, 0.25)",
                    borderTopColor: "#7c3aed",
                    borderRadius: "50%",
                    animation: "spin 0.8s linear infinite"
                }}
            />
            <h2>Entering Room #{roomCode}...</h2>
            <p style={{ color: "#9ca3af", marginTop: "8px" }}>Connecting you to the session</p>
        </div>
    ) : (
<div className="room-card join-session-card">
    <div className="join-session-header">
        <span className="join-session-badge">LIVE MULTIPLAYER</span>
        <h2>Enter or Create Session</h2>
        <p>Listen together, watch movies, chat, and play mini-games in real-time.</p>
    </div>

    <div className="join-session-user-box">
        <UserAvatar
            avatar={profile.avatar}
            username={profile.username}
            size={52}
        />
        <div className="join-session-user-info">
            <strong>{profile.username || "Guest User"}</strong>
            <span>Ready to listen together 🎵</span>
        </div>
    </div>

    <div className="join-session-form">
        <input
            className="join-session-input" disabled={!!pending}
            placeholder="ENTER ROOM CODE (E.G. WGRG23)"
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
            maxLength={12}
        />

        <div className="join-session-btn-row">
            <button
                type="button"
                className="join-session-btn create-btn"
                disabled={!!pending} onClick={() => requestRoom("create")}
            >
                ✨ Create Room
            </button>

            <button
                type="button"
                className="join-session-btn join-btn"
                onClick={() => requestRoom("join")}
                disabled={!!pending || !roomCode.trim()}
            >
                🚀 Join Room
            </button>
        </div>
    </div>
</div>
)

) : (

<>

<div className="room-grid">

<div className="left-column">

    <div className="room-card members-card">

        <h2>

            👥 Members ({members.length})

        </h2>

        {
            members.map(member => {
                const isMe = member.username === profile.username;
                const inVoice = isMe ? isInCall : Boolean(member.inVoice || peerStatuses[member.id]);

                return (
                    <div
                        className={`member ${speakingUsers[member.id] ? "is-speaking" : ""}`}
                        key={member.id}
                    >
                        <div className="member-left">
                            <div className="member-avatar-box">
                                <UserAvatar
                                    avatar={member.avatar || (isMe ? profile.avatar : "")}
                                    username={member.username}
                                    size={38}
                                />
                                {speakingUsers[member.id] && <span className="avatar-speaking-glow" />}
                            </div>

                            <div className="member-info-col">
                                <div className="member-name-row">
                                    <strong>
                                        {member.username} {isMe ? " (You)" : ""}
                                    </strong>
                                    {member.currentGame && GAME_EMOJIS[member.currentGame] && (
                                        <span
                                            className="room-member-game-badge"
                                            title={`Playing ${GAME_NAMES[member.currentGame] || member.currentGame}`}
                                        >
                                            {GAME_EMOJIS[member.currentGame]}
                                        </span>
                                    )}
                                    {member.isHost && (
                                        <span className="room-member-host-badge" title="Room Host">
                                            👑 Host
                                        </span>
                                    )}
                                    {speakingUsers[member.id] && (
                                        <div className="voice-talking-bars" title={`${member.username} is speaking`}>
                                            <span className="voice-bar bar-1" />
                                            <span className="voice-bar bar-2" />
                                            <span className="voice-bar bar-3" />
                                            <span className="voice-bar bar-4" />
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="member-right">
                            {/* Voice Status (Mic / Deafen) - shown when member is in voice */}
                            {inVoice && (
                                <div className="member-voice-status">
                                    {isMe ? (
                                        isMicOn ? (
                                            <span className="member-mic on" title="Your mic is ON"><FaMicrophone /></span>
                                        ) : (
                                            <span className="member-mic off" title="Your mic is OFF"><FaMicrophoneSlash /></span>
                                        )
                                    ) : peerStatuses[member.id]?.isMuted ? (
                                        <span className="member-mic off" title={`${member.username}'s mic is OFF`}><FaMicrophoneSlash /></span>
                                    ) : (
                                        <span className="member-mic on" title={`${member.username}'s mic is ON`}><FaMicrophone /></span>
                                    )}

                                    {isMe ? (
                                        !isSpeakerOn && (
                                            <span className="member-speaker off" title="Your speaker is OFF (Deafened)"><FaVolumeMute /></span>
                                        )
                                    ) : peerStatuses[member.id]?.isDeafened ? (
                                        <span className="member-speaker off" title={`${member.username} has speaker OFF`}><FaVolumeMute /></span>
                                    ) : null}
                                </div>
                            )}

                            {/* Kick Button (Only for Host, never for self or another host) */}
                            {isHost && !isMe && !member.isHost && (
                                <button
                                    type="button"
                                    className="room-member-kick-btn"
                                    onClick={() => {
                                        if (window.confirm(`Kick ${member.username} from this room?`)) {
                                            kickMember(member.id, member.username);
                                        }
                                    }}
                                    title={`Kick ${member.username} from the room`}
                                >
                                    👢 Kick
                                </button>
                            )}

                            {/* Voice Status Dot: Green if in voice call, Red if not in voice call */}
                            <div
                                className={`member-voice-dot ${inVoice ? "voice-joined" : "voice-not-joined"}`}
                                title={inVoice ? `${member.username} has joined Voice Call (Online)` : `${member.username} has not joined Voice Call`}
                            />
                        </div>
                    </div>
                );
            })
        }

    </div>

</div>

<div className="right-column">

    {/* Side-by-Side Compact Music Section: Now Playing + Scrollable Queue */}
    <div className="room-music-section">
        {/* Compact Now Playing Card */}
        <div className="room-card now-playing-card compact">
            <div className="now-playing-header">
                <h2>🎵 Now Playing</h2>
            </div>

            {currentSong ? (
                <div className={`playing-card compact ${isPlaying ? "is-playing" : "is-paused"}`}>
                    <div className={`ambient-album-glow-wrap room-size-compact ${isPlaying ? "playing" : "paused"}`}>
                        <div
                            className="ambient-album-glow"
                            style={{ backgroundImage: `url(${currentSong.cover})` }}
                        />
                        <img
                            src={currentSong.cover}
                            className="playing-cover compact"
                            alt={currentSong.title}
                        />
                    </div>

                    <div className="playing-info compact">
                        <div className="room-playing-status-pill compact">
                            <span className={`playing-dot ${isPlaying ? "live" : "paused"}`} />
                            <span className="playing-status-text">{isPlaying ? "Live" : "Paused"}</span>
                            <div className={`music-wave-visualizer mini ${isPlaying ? "playing" : "paused"}`}>
                                <span className="wave-bar bar-1" />
                                <span className="wave-bar bar-2" />
                                <span className="wave-bar bar-3" />
                                <span className="wave-bar bar-4" />
                            </div>
                        </div>

                        <h3 title={currentSong.title}>
                            {currentSong.title}
                        </h3>

                        <p title={currentSong.artist}>
                            {currentSong.artist}
                        </p>
                    </div>
                </div>
            ) : (
                <div className="nothing-playing compact">
                    <span>No music playing</span>
                </div>
            )}
        </div>

        {/* Scrollable Queue Card */}
        <div className="room-card room-queue-card">
            <div className="room-queue-header">
                <h2>🎵 Queue ({queue.length})</h2>
                <button
                    className="room-play-next"
                    onClick={playNext}
                    disabled={queue.length === 0}
                    title={queue.length > 0 ? "Skip to next song" : "Queue is empty"}
                >
                    ▶ Play Next
                </button>
            </div>

            <div className="room-queue-scrollable">
                {queue.length === 0 ? (
                    <div className="room-queue-empty">
                        <p>Queue Empty</p>
                        <small>Add songs from Home or Search</small>
                    </div>
                ) : (
                    queue.map((item, index) => (
                        <div className="room-queue-song" key={index}>
                            <span className="room-queue-num">{index + 1}</span>
                            <img
                                src={item.song.cover}
                                alt={item.song.title}
                                className="room-queue-thumb"
                            />
                            <div className="room-queue-info">
                                <strong title={item.song.title}>
                                    {item.song.title}
                                </strong>
                                <p title={item.song.artist}>
                                    {item.song.artist}
                                </p>
                            </div>
                            {item.addedBy?.username === "Smart Auto-Queue" || item.song?.isAutoQueue ? (
                                <span className="room-queue-auto-badge">✨ Auto-Vibe</span>
                            ) : (
                                <span className="room-queue-adder" title={`Added by ${item.addedBy?.username || "Friend"}`}>
                                    👤 {item.addedBy?.username || "Friend"}
                                </span>
                            )}
                        </div>
                    ))
                )}
            </div>
        </div>
    </div>

    {/* Chat Section */}
    <div className="chat-section">
        <ChatBox/>
    </div>

</div>



</div>



</>

)}

{showShareModal && sessionRoomCode && (
  <ShareModal
    roomCode={sessionRoomCode}
    onClose={() => setShowShareModal(false)}
  />
)}

</div>

);
}

export default Room;