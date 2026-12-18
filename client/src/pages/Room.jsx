import JoinStatus, { useConnectionId } from "../components/games/JoinStatus";
import RoomActivity, {useMatches} from "../components/games/RoomActivity";
import {playLeaveSound} from "../utils/audioFx";
import { Radio, MessageCircle, MonitorPlay, Music2, Gamepad2, Clapperboard, Crown, Plus, ArrowRight, Users, AudioLines, ListMusic } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { catalog } from "../components/games/catalog";
import { useEffect, useState, useContext, useSyncExternalStore, useEffectEvent } from "react";
import socket from "../socket";
import "./Room.css";
import "./RoomWorkspace.css";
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

const compactRoom = window.matchMedia("(max-width: 1050px)");
function subscribeToWidth(update) {
    compactRoom.addEventListener("change", update);
    return () => compactRoom.removeEventListener("change", update);
}

function Room() {
  const compact = useSyncExternalStore(subscribeToWidth, () => compactRoom.matches);
  const { profile } = useContext(ProfileContext);
  const [username] = useState(profile.username);
  const [showShareModal, setShowShareModal] = useState(false);
  const [panel, setPanel] = useState("chat");
  const [lastSeen, setLastSeen] = useState(0);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const {
    roomCode: sessionRoomCode,
    setRoomCode: setSessionRoomCode,
    setUsername: setSessionUsername,
    members,
    messages,
    cinemaState,
    setMembers,
    queue,
    setQueue,
    playNext,
    markChatRead,
    isHost,
    kickMember
  } = useContext(SessionContext);

  const matches = useMatches(sessionRoomCode);
  const liveCount = matches.length + Number(!!cinemaState?.participants?.length);
  const activePanel = !compact && panel === "chat" ? "people" : panel;
  const chatVisible = !compact || panel === "chat";
  useEffect(() => {
      if (chatVisible) setLastSeen(messages.length);
  }, [chatVisible, messages.length]);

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
  }, [connected, profile?.username, profile.avatar, sessionRoomCode, setSessionRoomCode, setSessionUsername]);

  // Socket handlers need the current session action without reconnecting on each message.
  const recordRoom = useEffectEvent(code => setSessionRoomCode(code));

  useEffect(() => {
    const created = room => {
      recordRoom(room.code);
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
      recordRoom("");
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
  }, [setMembers, setSessionUsername, username]);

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
    playLeaveSound();

    setPanel("chat");
    setLastSeen(0);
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

{sessionRoomCode && <div className="room-top">
    <div className="room-title">
        <span className="echo-label"><Radio size={15}/> Live room</span>
        <h1>{sessionRoomCode}</h1>
    </div>
    <div className="room-invites">
            <button onClick={() => setShowShareModal(true)}><FaQrcode/> Invite</button>
            <button onClick={async () => {
                try {
                    await navigator.clipboard.writeText(window.location.origin + "/join/" + sessionRoomCode);
                    setCopiedInvite(true);
                    setTimeout(() => setCopiedInvite(false), 2200);
                } catch { setShowShareModal(true); }
            }}>{copiedInvite ? <FaCheck/> : <FaCopy/>}{copiedInvite ? "Copied" : "Copy link"}</button>
    </div>
    <div className="room-voice-controls-wrapper">
        <div className="room-voice-status">
            <span className={`voice-status-indicator-dot ${isInCall ? "active" : isConnecting ? "connecting" : ""}`} />
            <span>{isInCall ? "Connected" : isConnecting ? "Connecting Voice..." : "Voice chat"}</span>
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
<div className="room-top-right-bar">
        <button
            type="button"
            className="leave-room-btn"
            onClick={leaveRoom}
            title="Leave this room" aria-label="Leave room"
        >
            <span className="leave-btn-icon-wrapper">
                <FaSignOutAlt className="leave-icon" />
            </span>
            <span className="leave-btn-label">Leave room</span>
        </button>
</div>
</div>}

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
        <div className="lobby-orbit" aria-hidden="true"><AudioLines/><img width="58" height="58" src="/favicon.svg" alt=""/><MessageCircle/></div>
        <span className="join-session-badge">ECHO ROOMS</span>
        <h2>Your room, your people</h2>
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
            <span>Your room profile</span>
        </div>
    </div>

    <button type="button" className="join-session-btn create-btn" disabled={!!pending} onClick={() => requestRoom("create")}>
        <Plus size={17}/> Create a new room
    </button>
    <div className="room-divider">or join with a code</div>
    <div className="join-session-form">
        <input
            className="join-session-input" disabled={!!pending}
            aria-label="Room code" placeholder="Room code" onKeyDown={e => { if (e.key === "Enter" && roomCode.trim()) requestRoom("join"); }}
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
            maxLength={12}
        />

            <button
                type="button"
                className="join-session-btn join-btn"
                onClick={() => requestRoom("join")}
                disabled={!!pending || !roomCode.trim()}
            >
                <ArrowRight size={17}/> Join room
            </button>
    </div>
</div>
)

) : (

<>

<nav className="room-launch" aria-label="Room activities">
    {[
        ["/search", Music2, "Music"],
        ["/movie-hall", Clapperboard, "Movie Hall"],
        ["/stream", MonitorPlay, "Watch Party"],
        ["/games", Gamepad2, "Games"]
    ].map(([path, Icon, label]) => (
        <button key={path} onClick={() => navigate(path)}><Icon size={19}/>{label}</button>
    ))}
</nav>

<div className="room-workspace" data-panel={activePanel}>
    <div className="room-switch" role="group" aria-label="Room sections">
        {[
            ["chat", MessageCircle, "Chat", Math.max(0, messages.length - lastSeen) || null],
            ["people", Users, "People", members.length],
            ["queue", ListMusic, "Queue", queue.length],
            ["live", Radio, "Live", liveCount]
        ].map(([key, Icon, label, count]) => (
            <button key={key} aria-pressed={key === activePanel} onClick={() => setPanel(key)}>
                <Icon size={16}/>{label}
                {count !== null && (key !== "chat" || panel !== "chat") && <span>{count}</span>}
            </button>
        ))}
    </div>
    <ChatBox visible={chatVisible}/>
    {activePanel === "live" && <RoomActivity matches={matches}/>}

    <div className="room-card members-card">

        <h2>

            <Users size={18}/> In the room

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
                                            <Crown size={12}/> Host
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

        <button className="room-add-person" onClick={() => setShowShareModal(true)}><Plus size={16}/> Invite friends</button>
    </div>

    {/* Shared playback */}
    <div className="room-music-section">
        {/* Compact Now Playing Card */}
        <div className="room-card now-playing-card compact">
            <div className="now-playing-header">
                <h2><AudioLines size={18}/> Now playing</h2>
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
                    <button className="room-find" onClick={() => navigate("/search")}><Plus size={16}/> Find music</button>
                </div>
            )}
        </div>

        {/* Scrollable Queue Card */}
        <div className="room-card room-queue-card">
            <div className="room-queue-header">
                <h2><ListMusic size={18}/> Queue ({queue.length})</h2>
                <button
                    className="room-play-next"
                    onClick={playNext}
                    disabled={queue.length === 0}
                    title={queue.length > 0 ? "Skip to next song" : "Queue is empty"}
                >
                    Play next
                </button>
            </div>

            <div className="room-queue-scrollable">
                {queue.length === 0 ? (
                    <div className="room-queue-empty">
                        <p>Nothing queued yet</p>
                        <small>Add tracks from Music</small>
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