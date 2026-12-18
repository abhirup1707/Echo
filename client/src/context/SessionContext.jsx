import { createContext, useContext, useEffect, useState, useRef } from "react";
import socket from "../socket";
import { MusicContext } from "./MusicContext";
import { ProfileContext } from "./ProfileContext";
import { playJoinSound, playLeaveSound } from "../utils/audioFx";
import { getRelatedSongs } from "../services/youtube";

export const SessionContext = createContext();

export default function SessionProvider({ children }) {

    const {
        currentSong,
        playSong,
        pauseSong: localPause,
        resumeSong: localResume,
        stopSong: localStop,
        setSongSyncCommand,
        isPlaying
    } = useContext(MusicContext);

const {

    profile,

    queueSong,

    joinSession

} = useContext(ProfileContext);

    const [roomCode, setRoomCode] = useState(() => {
        return localStorage.getItem("echo_active_room_code") || "";
    });

const [currentVideo, setCurrentVideo] = useState(null);
const [currentMovie,setCurrentMovie]=useState(null);
const [videoSyncCommand, setVideoSyncCommand] = useState(null);

    const [username, setUsername] = useState("");

    const [members, setMembers] = useState([]);

    const [queue, setQueue] = useState([]);
    const [autoQueueEnabled, setAutoQueueEnabled] = useState(true);
    const seenAutoQueueIdsRef = useRef(new Set());
    const sessionQueueHistoryTitlesRef = useRef(new Set());
    const isFetchingAutoQueueRef = useRef(false);
    const lastReplenishedSongIdRef = useRef(null);
    
    const [messages, setMessages] = useState([]);
    const [hasUnreadChat, setHasUnreadChat] = useState(false);
    const prevMembersCountRef = useRef(null);

    const queueRef = useRef(queue);
    queueRef.current = queue;

    const roomCodeRef = useRef(roomCode);
    roomCodeRef.current = roomCode;

    const isHost = Boolean(
        members.find(m => (m.id === socket?.id || m.username === profile?.username) && m.isHost)
    );

    useEffect(() => {

        socket.on("song-changed", (song) => {

            console.log("Received song:", song.title);

            playSong(song);

        });

        socket.on("song-paused", ({ time }) => {
            console.log("Song paused at:", time);
            localPause();
            setSongSyncCommand({ type: "pause", time, id: Date.now() });
        });

        socket.on("song-resumed", ({ time }) => {
            console.log("Song resumed at:", time);
            localResume();
            setSongSyncCommand({ type: "resume", time, id: Date.now() });
        });

        socket.on("song-stopped", () => {
            console.log("Song stopped");
            localStop();
            setSongSyncCommand({ type: "stop", id: Date.now() });
        });

        socket.on("song-seeked", ({ time }) => {
            console.log("Song seeked to:", time);
            setSongSyncCommand({ type: "seek", time, id: Date.now() });
        });

        socket.on("sync-song-heartbeat", ({ time }) => {
            setSongSyncCommand({ type: "heartbeat", time, id: Date.now() });
        });

        socket.on("video-changed", (video) => {
            console.log("Received video:", video.title);
            setCurrentVideo(video);
        });

        socket.on("video-paused", ({ time }) => {
            console.log("Video paused at:", time);
            setVideoSyncCommand({ type: "pause", time, id: Date.now() });
        });

        socket.on("video-resumed", ({ time }) => {
            console.log("Video resumed at:", time);
            setVideoSyncCommand({ type: "resume", time, id: Date.now() });
        });

        socket.on("video-seeked", ({ time }) => {
            console.log("Video seeked to:", time);
            setVideoSyncCommand({ type: "seek", time, id: Date.now() });
        });

        socket.on("video-stopped", () => {
            console.log("Video stopped");
            setCurrentVideo(null);
            setVideoSyncCommand({ type: "stop", id: Date.now() });
        });

        socket.on("movie-stopped", () => {
            console.log("Movie stopped");
            setCurrentMovie(null);
        });

        socket.on("members-updated", (members) => {

            setMembers(members);

        });

        socket.on("queue-updated", (queue) => {

            console.log("Queue Updated:", queue);

            setQueue(queue);

        });

        socket.on("chat-message", (message) => {

    setMessages(prev => [

        ...prev,

        message

    ]);

    if (window.location.pathname !== "/room") {
        setHasUnreadChat(true);
    }

});

socket.on("chat-history", (history) => {

    setMessages(history);

});

socket.on("movie-changed",(movie)=>{

    console.log("Movie Received",movie);

    setCurrentMovie(movie);

});

        socket.on("room-not-found", () => {
            console.warn("Room no longer active on server");
            localStorage.removeItem("echo_active_room_code");
            setRoomCode("");
        });

        socket.on("kicked-from-room", ({ roomCode: kickedCode, reason }) => {
            console.warn("Kicked from room:", kickedCode, reason);
            playLeaveSound();
            localStop();
            sessionStorage.removeItem("echo_active_game");
            localStorage.removeItem("echo_active_room_code");
            sessionStorage.removeItem("echo_auto_join_room");
            sessionStorage.removeItem("echoRoomCode");
            setRoomCode("");
            setMembers([]);
            setQueue([]);
            alert(reason || `You were removed from room ${kickedCode} by the host.`);
            window.location.href = "/room";
        });

        return () => {

            socket.off("song-changed");
            socket.off("song-paused");
            socket.off("song-resumed");
            socket.off("song-stopped");
            socket.off("song-seeked");
            socket.off("sync-song-heartbeat");
            socket.off("video-changed");
            socket.off("video-paused");
            socket.off("video-resumed");
            socket.off("video-seeked");
            socket.off("video-stopped");
            socket.off("movie-stopped");
            socket.off("movie-changed");
            socket.off("members-updated");
            socket.off("queue-updated");
            socket.off("chat-message");
            socket.off("chat-history");
            socket.off("room-not-found");
            socket.off("kicked-from-room");

        };

    }, []);

    // Auto-restore room session when reopening browser or refreshing
    useEffect(() => {
        const savedRoom = localStorage.getItem("echo_active_room_code");
        if (savedRoom && socket) {
            const user = profile?.username || localStorage.getItem("echo_username") || "Echo User";
            const avatar = profile?.avatar || "";
            console.log("Auto-restoring room session on mount:", savedRoom);
            socket.emit("join-session", {
                roomCode: savedRoom,
                username: user,
                avatar: avatar
            });
        }
    }, [profile?.username]);

    // Re-sync with room when network reconnects (e.g. laptop wakes from sleep or screen unlocked)
    useEffect(() => {
        function handleReconnect() {
            const savedRoom = localStorage.getItem("echo_active_room_code");
            if (savedRoom && socket) {
                const user = profile?.username || "Echo User";
                const avatar = profile?.avatar || "";
                console.log("Socket reconnected! Re-joining room:", savedRoom);
                socket.emit("join-session", {
                    roomCode: savedRoom,
                    username: user,
                    avatar: avatar
                });
            }
        }

        socket.on("connect", handleReconnect);
        return () => socket.off("connect", handleReconnect);
    }, [profile?.username]);

    const markChatRead = () => {
        setHasUnreadChat(false);
    };

    useEffect(() => {
        if (!roomCode) {
            sessionStorage.removeItem("echo_active_game");
            return;
        }
        const departed = data => {
            if (data.roomCode === roomCode && data.id !== socket.id) playLeaveSound();
        };
        socket.on("member-departed", departed);
        return () => socket.off("member-departed", departed);
    }, [roomCode]);

    // Joining chime is based on the roster. Departures are explicit events.
    useEffect(() => {
        if (!roomCode) {
            prevMembersCountRef.current = null;
            return;
        }

        if (members.length === 0) return;

        if (prevMembersCountRef.current === null) {
            prevMembersCountRef.current = members.length;
            return;
        }

        if (members.length > prevMembersCountRef.current) {
            playJoinSound();

        }

        prevMembersCountRef.current = members.length;
    }, [members, roomCode]);

    function sendSong(song) {

        console.log("Sending song");

        if (roomCode === "") {

            playSong(song);

            return;

        }

        socket.emit("play-song", {

            roomCode,

            song

        });

    }

    function pauseSong(time = 0) {
        localPause();
        setSongSyncCommand({ type: "pause", time, id: Date.now() });
        if (roomCode !== "") {
            socket.emit("pause-song", { roomCode, time });
        }
    }

    function resumeSong(time = 0) {
        localResume();
        setSongSyncCommand({ type: "resume", time, id: Date.now() });
        if (roomCode !== "") {
            socket.emit("resume-song", { roomCode, time });
        }
    }

    function stopSong() {
        localStop();
        setSongSyncCommand({ type: "stop", id: Date.now() });
        if (roomCode !== "") {
            socket.emit("stop-song", { roomCode });
        }
    }

    function seekSong(time = 0) {
        setSongSyncCommand({ type: "seek", time, id: Date.now() });
        if (roomCode !== "") {
            socket.emit("seek-song", { roomCode, time });
        }
    }

function addToQueue(song, username) {
    queueSong();

    const activeRoom = roomCodeRef.current;
    if (!activeRoom) {
        const queuedSong = {
            song,
            addedBy: {
                username: username || profile?.username || "Echo User"
            },
            addedAt: Date.now()
        };

        setQueue(prev => [
            ...prev,
            queuedSong
        ]);
        return;
    }

    // Room Mode
    socket.emit("add-to-queue", {
        roomCode: activeRoom,
        song,
        username: username || profile?.username || "Echo User"
    });
}

function playNext() {
    const activeRoom = roomCodeRef.current;
    if (!activeRoom) {
        const currentQ = queueRef.current;
        if (!currentQ || currentQ.length === 0) return;

        const nextItem = currentQ[0];
        const nextSong = nextItem?.song || nextItem;

        setQueue(prev => prev.slice(1));

        if (nextSong) {
            playSong(nextSong);
        }
        return;
    }

    // Room Mode
    socket.emit("play-next", {
        roomCode: activeRoom
    });
}

function clearQueue() {
    setQueue([]);
    const activeRoom = roomCodeRef.current;
    if (activeRoom) {
        socket.emit("clear-queue", {
            roomCode: activeRoom
        });
    }
}

async function playWithAutoQueue(song) {
    if (!song) return;

    setAutoQueueEnabled(true);

    // Collect all titles and IDs from existing queue and session history to avoid re-queueing previous tracks
    const previousTitles = Array.from(sessionQueueHistoryTitlesRef.current);
    const currentQ = queueRef.current || [];
    currentQ.forEach(item => {
        const vid = item?.song?.videoId || item?.videoId;
        const title = item?.song?.title || item?.title;
        if (vid) seenAutoQueueIdsRef.current.add(String(vid));
        if (title) {
            sessionQueueHistoryTitlesRef.current.add(title);
            previousTitles.push(title);
        }
    });

    // Mark current song as seen so it and its variations (8k, 16k, lyrical) won't be queued
    if (song.videoId) seenAutoQueueIdsRef.current.add(String(song.videoId));
    if (song.title) {
        sessionQueueHistoryTitlesRef.current.add(song.title);
        previousTitles.push(song.title);
    }
    lastReplenishedSongIdRef.current = song.videoId;

    clearQueue();
    sendSong(song);

    try {
        isFetchingAutoQueueRef.current = true;
        const related = await getRelatedSongs(
            song,
            Array.from(seenAutoQueueIdsRef.current),
            2,
            previousTitles
        );
        for (const track of related) {
            if (track.videoId && !seenAutoQueueIdsRef.current.has(String(track.videoId))) {
                seenAutoQueueIdsRef.current.add(String(track.videoId));
                if (track.title) sessionQueueHistoryTitlesRef.current.add(track.title);
                addToQueue(track, "Smart Auto-Queue");
            }
        }
    } catch (e) {
        console.warn("[Auto-Queue] Error fetching initial related tracks:", e);
    } finally {
        isFetchingAutoQueueRef.current = false;
    }
}

// Dynamic 2-track auto-queue replenishment when each subsequent song starts playing
useEffect(() => {
    if (!autoQueueEnabled || !currentSong || !currentSong.videoId) return;
    if (lastReplenishedSongIdRef.current === currentSong.videoId) return;

    const activeRoom = roomCodeRef.current;
    if (activeRoom && !isHost) return;

    lastReplenishedSongIdRef.current = currentSong.videoId;
    seenAutoQueueIdsRef.current.add(String(currentSong.videoId));
    if (currentSong.title) sessionQueueHistoryTitlesRef.current.add(currentSong.title);

    const currentQ = queueRef.current || [];
    currentQ.forEach(item => {
        const vid = item?.song?.videoId || item?.videoId;
        const title = item?.song?.title || item?.title;
        if (vid) seenAutoQueueIdsRef.current.add(String(vid));
        if (title) sessionQueueHistoryTitlesRef.current.add(title);
    });

    async function replenish() {
        if (isFetchingAutoQueueRef.current) return;
        try {
            isFetchingAutoQueueRef.current = true;
            console.log(`[Auto-Queue] Replenishing 2 tracks for current song: ${currentSong.title}`);
            const related = await getRelatedSongs(
                currentSong,
                Array.from(seenAutoQueueIdsRef.current),
                2,
                Array.from(sessionQueueHistoryTitlesRef.current)
            );

            for (const track of related) {
                if (track.videoId && !seenAutoQueueIdsRef.current.has(String(track.videoId))) {
                    seenAutoQueueIdsRef.current.add(String(track.videoId));
                    if (track.title) sessionQueueHistoryTitlesRef.current.add(track.title);
                    addToQueue(track, "Smart Auto-Queue");
                }
            }
        } catch (e) {
            console.warn("[Auto-Queue] Replenishment error:", e);
        } finally {
            isFetchingAutoQueueRef.current = false;
        }
    }

    replenish();
}, [currentSong?.videoId, autoQueueEnabled, isHost]);


function sendVideo(video){
    setCurrentVideo(video);
    if(roomCode==="") return;
    socket.emit("play-video",{
        roomCode,
        video
    });
}

function pauseVideo(time = 0) {
    setVideoSyncCommand({ type: "pause", time, id: Date.now() });
    if (roomCode !== "") {
        socket.emit("pause-video", { roomCode, time });
    }
}

function resumeVideo(time = 0) {
    setVideoSyncCommand({ type: "resume", time, id: Date.now() });
    if (roomCode !== "") {
        socket.emit("resume-video", { roomCode, time });
    }
}

function stopVideo() {
    setCurrentVideo(null);
    setVideoSyncCommand({ type: "stop", id: Date.now() });
    if (roomCode !== "") {
        socket.emit("stop-video", { roomCode });
    }
}

function seekVideo(time = 0) {
    setVideoSyncCommand({ type: "seek", time, id: Date.now() });
    if (roomCode !== "") {
        socket.emit("seek-video", { roomCode, time });
    }
}

function stopMovie() {
    setCurrentMovie(null);
    if (roomCode !== "") {
        socket.emit("stop-movie", { roomCode });
    }
}

    

function sendMessage(text) {

    if (!text.trim()) return;

    const message = {
        id: Date.now(),
        username: profile.username,
        avatar: profile.avatar || "",
        message: text,
        time: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit"
        })
    };

    // Solo Mode
    if (roomCode === "") {

        setMessages(prev => [

            ...prev,

            message

        ]);

        return;

    }

    socket.emit("send-message", {

        roomCode,

        message

    });

}

// Call this whenever a room is successfully created or joined
function recordSession(room) {
    if (!room) {
        setCurrentMovie(null);
        setVideoSyncCommand(null);
        setSongSyncCommand(null);
        setHasUnreadChat(false);
    }

    setMessages([]);

    setQueue([]);

    setCurrentVideo(null);

    setRoomCode(room || "");

    if (room) {
        localStorage.setItem("echo_active_room_code", room);
        joinSession(room);
    } else {
        localStorage.removeItem("echo_active_room_code");
    }

}

    function kickMember(targetSocketId, targetUsername) {
        if (!roomCode) return;
        socket.emit("kick-member", {
            roomCode,
            targetSocketId,
            targetUsername
        });
    }

    const [cinemaState, setCinemaState] = useState({
        phase: "idle",
        format: "IMAX",
        audienceDensity: 0,
        isAudienceVisible: true,
        sourcePriority: null,
        openedBy: null,
        seatClaims: {},
        participants: [],
        currentMovie: null,
        currentVideo: null
    });
    const [cinemaSummonedAt, setCinemaSummonedAt] = useState(0);
    const [cinemaSummonedBy, setCinemaSummonedBy] = useState("");
    const [cinemaHallEnteredAt, setCinemaHallEnteredAt] = useState(0);
    const [cinemaReactions, setCinemaReactions] = useState([]);
    const [cinemaError, setCinemaError] = useState("");

    useEffect(() => {
        if (!roomCode) {
            setCinemaState({
                phase: "idle",
                format: "IMAX",
                audienceDensity: 0,
                isAudienceVisible: true,
                sourcePriority: null,
                openedBy: null,
                seatClaims: {},
                participants: [],
                currentMovie: null,
                currentVideo: null
            });
            setCinemaSummonedAt(0);
            setCinemaSummonedBy("");
            setCinemaHallEnteredAt(0);
            setCinemaReactions([]);
            setCinemaError("");
            return;
        }
        socket.emit("cinema-get-state", { roomCode });
    }, [roomCode]);

    useEffect(() => {
        const handleCinemaState = (nextState) => {
            if (!nextState || nextState.roomCode !== roomCode) return;
            setCinemaState((prev) => ({ ...prev, ...nextState }));
        };

        const handleCinemaSummoned = (payload) => {
            if (payload?.roomCode !== roomCode) return;
            setCinemaSummonedBy(payload?.triggeredBy || "Host");
            setCinemaSummonedAt(Date.now());
        };

        const handleCinemaHallEntered = () => {
            setCinemaHallEnteredAt(Date.now());
        };

        const handleCinemaReaction = (reaction) => {
            if (!reaction) return;
            const enriched = {
                ...reaction,
                leftPct: 12 + Math.floor(Math.random() * 76)
            };
            setCinemaReactions((prev) => [...prev.slice(-18), enriched]);
            setTimeout(() => {
                setCinemaReactions((prev) => prev.filter((r) => r.id !== enriched.id));
            }, 2800);
        };

        const handleCinemaError = (payload) => {
            if (!payload?.message) return;
            setCinemaError(payload.message);
            setTimeout(() => {
                setCinemaError((cur) => (cur === payload.message ? "" : cur));
            }, 4000);
        };

        socket.on("cinema-state", handleCinemaState);
        socket.on("cinema-summoned", handleCinemaSummoned);
        socket.on("cinema-hall-entered", handleCinemaHallEntered);
        socket.on("cinema-reaction", handleCinemaReaction);
        socket.on("cinema-error", handleCinemaError);

        return () => {
            socket.off("cinema-state", handleCinemaState);
            socket.off("cinema-summoned", handleCinemaSummoned);
            socket.off("cinema-hall-entered", handleCinemaHallEntered);
            socket.off("cinema-reaction", handleCinemaReaction);
            socket.off("cinema-error", handleCinemaError);
        };
    }, [roomCode]);

    const clearCinemaError = () => setCinemaError("");

    const refreshCinemaState = () => {
        if (roomCode) socket.emit("cinema-get-state", { roomCode });
    };

    const openMovieHall = (meta = {}) => {
        if (!roomCode) return;
        socket.emit("cinema-open", {
            roomCode,
            username: meta.username,
            avatar: meta.avatar
        });
    };

    const selectCinemaSeat = (seatId, meta = {}) => {
        if (!roomCode || !seatId) return;
        socket.emit("cinema-select-seat", {
            roomCode,
            seatId,
            username: meta.username,
            avatar: meta.avatar
        });
    };

    const confirmCinemaTicket = (seatId, meta = {}) => {
        if (!roomCode) return;
        socket.emit("cinema-confirm-ticket", {
            roomCode,
            seatId,
            username: meta.username,
            avatar: meta.avatar
        });
    };

    const unconfirmCinemaTicket = (meta = {}) => {
        if (!roomCode) return;
        socket.emit("cinema-unconfirm-ticket", {
            roomCode,
            username: meta.username
        });
    };

    const enterCinemaHall = (meta = {}) => {
        if (!roomCode) return;
        socket.emit("cinema-enter-hall", {
            roomCode,
            username: meta.username
        });
    };

    const setCinemaFormat = (format, meta = {}) => {
        if (!roomCode) return;
        socket.emit("cinema-set-format", {
            roomCode,
            format,
            username: meta.username
        });
    };

    const setCinemaDensity = (audienceDensity, isAudienceVisible, meta = {}) => {
        if (!roomCode) return;
        socket.emit("cinema-set-density", {
            roomCode,
            audienceDensity,
            isAudienceVisible,
            username: meta.username
        });
    };

    const setCinemaSource = (sourcePriority, meta = {}) => {
        if (!roomCode) return;
        socket.emit("cinema-set-source", {
            roomCode,
            sourcePriority,
            username: meta.username
        });
    };

    const sendCinemaReaction = (emoji, meta = {}) => {
        if (!roomCode || !emoji) return;
        socket.emit("cinema-react", {
            roomCode,
            emoji,
            username: meta.username
        });
    };

    const closeCinemaHall = (meta = {}) => {
        if (!roomCode) return;
        socket.emit("cinema-close", {
            roomCode,
            username: meta.username
        });
    };

    const resetCinemaHall = (meta = {}) => {
        if (!roomCode) return;
        socket.emit("cinema-reset", {
            roomCode,
            username: meta.username
        });
    };

    return (

<SessionContext.Provider
value={{

    roomCode,

    setRoomCode: recordSession,

    username,

    setUsername,

    members,

    setMembers,

    isHost,
    kickMember,

    queue,

    setQueue,

    autoQueueEnabled,
    setAutoQueueEnabled,
    playWithAutoQueue,

    currentVideo,

    setCurrentVideo,

  currentMovie,
setCurrentMovie,

    addToQueue,

    playNext,

    clearQueue,

    sendSong,
    pauseSong,
    resumeSong,
    stopSong,
    seekSong,
    sendVideo,
    pauseVideo,
    resumeVideo,
    stopVideo,
    seekVideo,
    videoSyncCommand,
    stopMovie,

    messages,

    sendMessage,

    hasUnreadChat,
    markChatRead,

    cinemaState,
    cinemaSummonedAt,
    cinemaSummonedBy,
    cinemaHallEnteredAt,
    cinemaReactions,
    cinemaError,
    clearCinemaError,
    refreshCinemaState,
    openMovieHall,
    selectCinemaSeat,
    confirmCinemaTicket,
    unconfirmCinemaTicket,
    enterCinemaHall,
    setCinemaFormat,
    setCinemaDensity,
    setCinemaSource,
    sendCinemaReaction,
    closeCinemaHall,
    resetCinemaHall

}}
>

            {children}

        </SessionContext.Provider>

    );

}