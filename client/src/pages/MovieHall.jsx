import { setAudience } from "../utils/cinemaAudio";
import useScreeningClock from "../components/cinema/useScreeningClock";
import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
    Film,
    PlusCircle,
    Sparkles,
    Ticket,
    Users,

} from "lucide-react";
import socket from "../socket";
import { SessionContext } from "../context/SessionContext";
import { ProfileContext } from "../context/ProfileContext";
import {
    computeNpcOccupiedSeats,
    generateBaseSeats
} from "../utils/cinemaSeats";
import CinemaSeatMap from "../components/cinema/CinemaSeatMap";
import AdminFeatureModal from "../components/cinema/AdminFeatureModal";
import { CinemaCanvas } from "../components/cinema/Cinema3D/CinemaCanvas";
import { CinemaControlsOverlay } from "../components/cinema/CinemaControlsOverlay";
import "./MovieHall.css";

export default function MovieHall() {
    const navigate = useNavigate();
    const { profile, setProfile } = useContext(ProfileContext);
    const {
        roomCode,
        setRoomCode,
        setMembers,
        isHost: sessionIsHost,
        currentVideo,
        currentMovie,
        setCurrentMovie,

        cinemaState,
        cinemaReactions,
        cinemaError,
        clearCinemaError,

        selectCinemaSeat,
        confirmCinemaTicket,
        unconfirmCinemaTicket,
        enterCinemaHall,
        setCinemaFormat,
        setCinemaDensity,

        sendCinemaReaction,
        closeCinemaHall
    } = useContext(SessionContext);

    const myUsername = profile?.username || "MovieFan";
    const myAvatar = profile?.avatar || "";
    const isInRoom = Boolean(roomCode);

    // Solo / local fallback state when testing without joining a room
    const [soloVideo, setSoloVideo] = useState(null);
    const [soloEntered, setSoloEntered] = useState(false);
    const [soloStage, setSoloStage] = useState("booking");
    const [soloSeatId, setSoloSeatId] = useState("H17");
    const [soloHasTicket, setSoloHasTicket] = useState(false);
    const [soloFormat, setSoloFormat] = useState("IMAX");
    const [soloDensity, setSoloDensity] = useState(0);
    const [soloAudienceVisible, setSoloAudienceVisible] = useState(true);
    const [soloSourcePriority, setSoloSourcePriority] = useState("auto");
    const [soloReactions, setSoloReactions] = useState([]);
    const [creatingRoom, setCreatingRoom] = useState(false);

    // Shared 3D view & playback controls
    const [activeViewingSeatId, setActiveViewingSeatId] = useState("H17");
    const [viewMode, setViewMode] = useState("seat"); // "seat" | "focus" | "theatre" | "side"
    const [is360Active, setIs360Active] = useState(true);
    const interactionMode = "select";
    const bestSeatsFilter = "all";
    const [soloPlaying, setIsPlaying] = useState(true);
    const [isMuted, setIsMuted] = useState(true);
    const [volume, setVolume] = useState(0.85);
    const [allowYtInteraction, setAllowYtInteraction] = useState(false);
    const [duration, setDuration] = useState(0);
    const [seekRequest, setSeekRequest] = useState(null);
    const [showFeatureModal, setShowFeatureModal] = useState(false);
    const [mobileSplitTab, setMobileSplitTab] = useState("seats"); // "seats" | "preview3d"
    const [isFullscreen, setIsFullscreen] = useState(false);

    const hallStageRef = useRef(null);
    const playbackReportRef = useRef({ currentTime: 0, duration: 0, isPlaying: true });


    useEffect(() => {
        if (!roomCode) return;
        const join = () => socket.emit("cinema-open", { roomCode });
        join();
        socket.on("connect", join);
        return () => {
            socket.off("connect", join);
            if (socket.connected) socket.emit("cinema-leave", { roomCode });
        };
    }, [roomCode]);

    // Derive user's room participation details
    const participants = cinemaState?.participants || [];
    const myParticipant = useMemo(
        () => participants.find((p) => p.socketId === socket.id) || null,
        [participants, socket.id]
    );

    const effectiveIsAdmin = !isInRoom || (cinemaState?.hostId ? cinemaState.hostId === socket.id : sessionIsHost);
    const [soloLightsOff, setSoloLightsOff] = useState(false);
    const lightsOff = isInRoom ? Boolean(cinemaState?.lightsOff) : soloLightsOff;
    function toggleLights() {
        if (isInRoom) socket.emit("cinema-lights", { roomCode, lightsOff: !lightsOff });
        else setSoloLightsOff(value => !value);
    }

    const effectiveFormat = isInRoom ? cinemaState?.format || "IMAX" : soloFormat;
    const effectiveDensity = isInRoom
        ? typeof cinemaState?.audienceDensity === "number"
            ? cinemaState.audienceDensity
            : 0
        : soloDensity;
    const effectiveAudienceVisible = isInRoom
        ? cinemaState?.isAudienceVisible !== false
        : soloAudienceVisible;

    const effectiveSeatClaims = useMemo(() => {
        if (isInRoom) return cinemaState?.seatClaims || {};
        if (!soloSeatId) return {};
        return {
            [soloSeatId]: {
                username: myUsername,
                avatar: myAvatar,
                confirmed: soloHasTicket
            }
        };
    }, [isInRoom, cinemaState?.seatClaims, soloSeatId, myUsername, myAvatar, soloHasTicket]);

    const mySeatId = isInRoom ? myParticipant?.seatId || "" : soloSeatId;
    const myHasTicket = isInRoom ? Boolean(myParticipant?.hasTicket) : soloHasTicket;

    // Keep viewing seat synced when user's seat changes
    useEffect(() => {
        if (mySeatId) {
            setActiveViewingSeatId(mySeatId);
        }
    }, [mySeatId]);

    // Listen to fullscreenchange for button label accuracy
    useEffect(() => {
        const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
        document.addEventListener("fullscreenchange", onFs);
        return () => document.removeEventListener("fullscreenchange", onFs);
    }, []);

    // Active Movie vs YouTube source resolution
    const activeMovie = isInRoom ? cinemaState?.currentMovie : currentMovie;
    const activeVideo = isInRoom ? cinemaState?.currentVideo : soloVideo || currentVideo;
    const rawSourcePriority = isInRoom ? cinemaState?.sourcePriority : soloSourcePriority;

    const resolvedMediaMode = useMemo(() => {
        if (rawSourcePriority === "movie" && activeMovie?.url) return "movie";
        if (rawSourcePriority === "youtube" && (activeVideo?.id || activeVideo?.videoId)) {
            return "youtube";
        }
        if (activeMovie?.url) return "movie";
        if (activeVideo?.id || activeVideo?.videoId) return "youtube";
        return "idle";
    }, [rawSourcePriority, activeMovie, activeVideo]);

    const normalizedVideo = useMemo(() => {
        if (!activeVideo) return null;
        const vid =
            typeof activeVideo.id === "string"
                ? activeVideo.id
                : activeVideo.id?.videoId || activeVideo.videoId;
        if (!vid) return null;
        return { ...activeVideo, id: vid, videoId: vid };
    }, [activeVideo]);

    const mediaTitle =
        resolvedMediaMode === "movie"
            ? activeMovie?.title || "Uploaded Feature"
            : resolvedMediaMode === "youtube"
            ? normalizedVideo?.title || "YouTube Screening"
            : "CineVerse 3D Auditorium";

    const featureTypeLabel =
        resolvedMediaMode === "movie"
            ? "Uploaded MP4 / Cinema Server"
            : resolvedMediaMode === "youtube"
            ? "YouTube 3D Screening"
            : "Awaiting Admin Feature";

    // Generate static 3D seat coordinates once & dynamic NPC occupancy
    const seats = useMemo(() => generateBaseSeats(), []);
    const npcOccupiedSeats = useMemo(() => {
        const protectedSet = new Set(Object.keys(effectiveSeatClaims));
        if (activeViewingSeatId) protectedSet.add(activeViewingSeatId);
        return computeNpcOccupiedSeats(effectiveDensity, protectedSet);
    }, [effectiveDensity, effectiveSeatClaims, activeViewingSeatId]);

    // Determine high-level view stage:
    // "gateway" (not in room & hasn't picked solo) | "feature" | "booking" | "hall"
    const currentStage = useMemo(() => {
        if (!isInRoom && !soloEntered) return "gateway";
        if (!isInRoom) return soloStage;

        const alreadyInsideHall =
            cinemaState?.phase === "hall" && Boolean(myParticipant?.enteredHall);

        if (alreadyInsideHall) return "hall";
        if (resolvedMediaMode === "idle") return "feature";
        return "booking";
    }, [
        isInRoom,
        soloEntered,
        soloStage,
        cinemaState?.phase,
        myParticipant?.enteredHall,
        resolvedMediaMode
    ]);

    const screening = isInRoom && currentStage === "hall";
    const clock = useScreeningClock(screening ? roomCode : null, cinemaState?.clock);
    const isPlaying = isInRoom ? Boolean(clock?.playing) : soloPlaying;
    useEffect(() => {
        if (currentStage !== "hall" || !effectiveIsAdmin || !isPlaying || !Number.isFinite(duration) || !duration) return;
        const timer = setInterval(() => {
            const report = playbackReportRef.current;
            if (report.currentTime >= duration - .05 && !report.isPlaying) {
                if (screening) socket.emit("cinema-control", {roomCode, time: duration, playing: false});
                else setIsPlaying(false);
            }
        }, 750);
        return () => clearInterval(timer);
    }, [currentStage, effectiveIsAdmin, isPlaying, duration, screening, roomCode]);
    useEffect(() => {
        if (!screening) return;
        const positions = new Map();
        for (const seat of seats) {
            const claim = effectiveSeatClaims[seat.id];
            if (!claim?.confirmed) continue;
            const [x,y,z] = seat.position3D;
            positions.set(claim.socketId, [x, y + 0.83, z]);
        }
        setAudience(positions);
    }, [screening, seats, effectiveSeatClaims]);
    useEffect(() => {
        if (screening) return () => setAudience(null);
    }, [screening]);
    useEffect(() => {
        if (screening && mySeatId) {
            setActiveViewingSeatId(mySeatId);
            setViewMode("seat");
        }
    }, [screening, mySeatId]);
    useEffect(() => {
        setDuration(0);
        playbackReportRef.current = { currentTime: 0, duration: 0 };
        setSeekRequest(null);
    }, [normalizedVideo?.id, activeMovie?.url]);

    function handleCreateQuickSession() {
        if (creatingRoom) return;
        const hostName = (profile?.username || "").trim() || "Host";
        if (!profile?.username) {
            setProfile((prev) => ({ ...prev, username: hostName }));
        }
        setCreatingRoom(true);

        if (!socket.connected) {
            socket.connect();
        }

        const timeout = setTimeout(() => {
            socket.off("session-created", onCreated);
            setCreatingRoom(false);
        }, 6000);

        const onCreated = (room) => {
            clearTimeout(timeout);
            socket.off("session-created", onCreated);
            setCreatingRoom(false);
            const createdCode = room?.code || room?.roomCode;
            if (createdCode) {
                if (room?.members) setMembers(room.members);
                setRoomCode(createdCode);
            }
        };

        socket.on("session-created", onCreated);
        socket.emit("create-session", {
            username: hostName,
            avatar: myAvatar,
            sessionName: "Movie Night Hall"
        });
    }

    function handleSeatSelect(seatId) {
        setActiveViewingSeatId(seatId);
        if (isInRoom) {
            selectCinemaSeat(seatId, { username: myUsername, avatar: myAvatar });
        } else {
            setSoloSeatId(seatId);
            setSoloHasTicket(false);
        }
    }

    function handleConfirmTicket(seatId) {
        const chosen = seatId || mySeatId || activeViewingSeatId || "H17";
        if (isInRoom) {
            confirmCinemaTicket(chosen, { username: myUsername, avatar: myAvatar });
        } else {
            setSoloSeatId(chosen);
            setSoloHasTicket(true);
        }
    }

    function handleChangeSeat() {
        if (isInRoom) {
            unconfirmCinemaTicket({ username: myUsername });
        } else {
            setSoloHasTicket(false);
            setSoloStage("booking");
        }
    }

    function handleEnterHall() {
        if (isInRoom) {
            if (!myHasTicket) {
                const chosen = mySeatId || activeViewingSeatId || "H17";
                confirmCinemaTicket(chosen, { username: myUsername, avatar: myAvatar });
                enterCinemaHall();
            } else {
                enterCinemaHall({ username: myUsername });
            }
        } else {
            if (!soloHasTicket) {
                setSoloHasTicket(true);
            }
            setSoloStage("hall");
        }
    }

    function handleSetFormat(fmt) {
        if (isInRoom) setCinemaFormat(fmt, { username: myUsername });
        else setSoloFormat(fmt);
    }

    function handleSetDensity(val) {
        if (isInRoom) setCinemaDensity(val, undefined, { username: myUsername });
        else setSoloDensity(val);
    }

    function handleToggleAudience() {
        if (isInRoom) {
            setCinemaDensity(undefined, !effectiveAudienceVisible, { username: myUsername });
        } else {
            setSoloAudienceVisible((v) => !v);
        }
    }

    function handleSelectYoutube(vid) {
        const extractedId =
            typeof vid.videoId === "string"
                ? vid.videoId
                : typeof vid.id === "string"
                ? vid.id
                : vid.id?.videoId;
        const normalized = {
            id: extractedId,
            videoId: extractedId,
            title: vid.title,
            channel: vid.channel,
            cover: vid.cover
        };
        if (isInRoom) socket.emit("cinema-feature", { roomCode, video: normalized });
        else {
            setSoloVideo(normalized);
            setSoloSourcePriority("youtube");
            setIsPlaying(true);
        }
    }

    function handleSelectLocalMovie(localMovie) {
        if (isInRoom) return socket.emit("cinema-feature", { roomCode, url: localMovie.url });
        setCurrentMovie(localMovie);
        setSoloSourcePriority("movie");
        setIsPlaying(true);
        setIsMuted(false);
    }

    function handleSwitchSource(source) {
        if (isInRoom) return;
        else setSoloSourcePriority(source);
        setIsPlaying(true);
    }

    function handleTogglePlay() {
        if (!effectiveIsAdmin) return;
        const current = playbackReportRef.current.currentTime || 0;
        const time = duration > 0 && current >= duration - .1 ? 0 : current;
        if (isInRoom) socket.emit("cinema-control", {roomCode, time, playing: !isPlaying});
        else {
            if (!time) handleSeek(0);
            setIsPlaying(!isPlaying);
        }
    }

    function handleSeek(time) {
        if (!effectiveIsAdmin) return;
        if (isInRoom) socket.emit("cinema-control", {roomCode, time, playing: isPlaying});
        else setSeekRequest({ seq: Date.now(), time });
    }

    function handleSendReaction(emoji) {
        if (isInRoom) {
            sendCinemaReaction(emoji, { username: myUsername });
        } else {
            const item = {
                id: `${Date.now()}-${Math.random()}`,
                emoji,
                username: myUsername,
                leftPct: 14 + Math.floor(Math.random() * 72)
            };
            setSoloReactions((prev) => [...prev.slice(-14), item]);
            setTimeout(() => {
                setSoloReactions((prev) => prev.filter((r) => r.id !== item.id));
            }, 2600);
        }
    }

    function handleToggleFullscreen() {
        const target = hallStageRef.current;
        if (!target) return;
        if (!document.fullscreenElement) {
            target.requestFullscreen?.().catch(() => {});
        } else {
            document.exitFullscreen?.().catch(() => {});
        }
    }

    function handleCloseHall() {
        if (isInRoom) closeCinemaHall({ username: myUsername });
        else setSoloStage("booking");
    }

    const activeReactions = isInRoom ? cinemaReactions : soloReactions;

    if (currentStage === "feature") return (
        <section className="movie-hall-page">
            <div className="mh-gateway-card">
                <div className="mh-gateway-badge"><Film size={16} /> Room {roomCode}</div>
                <h1>{effectiveIsAdmin ? "Choose tonight’s film" : "Waiting for the host"}</h1>
                <p>{effectiveIsAdmin
                    ? "Choose a video to invite everyone to the seat map. Playback starts when you open the hall."
                    : "Once the host selects a film, you can pick a seat beside your friends."}</p>
                {effectiveIsAdmin && <button className="mh-btn-primary" onClick={() => setShowFeatureModal(true)}>Choose movie</button>}
                {cinemaError && <p role="alert">{cinemaError}</p>}
            </div>
            <AdminFeatureModal isOpen={effectiveIsAdmin && showFeatureModal} roomCode={roomCode}
                onSelectYoutube={handleSelectYoutube} onSelectLocalMovie={handleSelectLocalMovie}
                onClose={() => setShowFeatureModal(false)} />
        </section>
    );

    // 1. Not in a session yet — Gateway
    if (currentStage === "gateway") {
        return (
            <div className="movie-hall-page">
                <div className="mh-gateway-card">
                    <div className="mh-gateway-badge">
                        <Sparkles size={14} /> SPATIAL CINEMA
                    </div>
                    <h1>Movie Hall</h1>
                    <div className="screen-preview" aria-hidden="true">
                        <div><Film size={28}/></div>
                        {[10, 9, 8].map(count => <span key={count}>{Array.from({length:count}, (_, i) => <i key={i}/>)}</span>)}
                    </div>
                    <p>
                        Host a screening, choose your seats and hear friends around you in spatial audio. Headphones recommended.
                    </p>

                    <div className="mh-gateway-steps">
                        <div className="mh-step-pill">1. Choose a movie</div>
                        <div className="mh-step-pill">2. Pick your seat</div>
                        <div className="mh-step-pill">3. Watch together</div>
                    </div>

                    <div className="mh-gateway-actions">
                        <button
                            type="button"
                            className="mh-btn-primary"
                            onClick={() => {
                                setSoloEntered(true);
                                setSoloStage("booking");
                            }}
                        >
                            <Ticket size={17} />
                            <span>Explore the theater solo</span>
                        </button>

                        <button
                            type="button"
                            className="mh-btn-secondary"
                            disabled={creatingRoom}
                            onClick={handleCreateQuickSession}
                        >
                            <PlusCircle size={17} />
                            <span>
                                {creatingRoom
                                    ? "Starting Session..."
                                    : "Host a movie night"}
                            </span>
                        </button>

                        <button
                            type="button"
                            className="mh-btn-ghost"
                            onClick={() => navigate("/room")}
                        >
                            <Users size={16} />
                            <span>Join with room code</span>
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    if (currentStage === "booking") {
        const previewSeats = seats;
        return (
            <div className="movie-hall-page movie-hall-booking-shell">
                {cinemaError && (
                    <div className="mh-error-toast" onClick={clearCinemaError}>
                        {cinemaError}
                    </div>
                )}

                {isInRoom && cinemaState?.phase === "hall" && (
                    <div className="mh-late-join-banner">
                        <span>
                            The film is playing. Confirm a seat to join at the current scene.
                        </span>
                    </div>
                )}

                {/* Mobile Split Toggle (2D Seat Chart vs 3D Seat Preview) */}
                <div className="mh-mobile-split-bar">
                    <button
                        type="button"
                        className={mobileSplitTab === "seats" ? "active" : ""}
                        onClick={() => setMobileSplitTab("seats")}
                    >
                        Seat map
                    </button>
                    <button
                        type="button"
                        className={mobileSplitTab === "preview3d" ? "active" : ""}
                        onClick={() => setMobileSplitTab("preview3d")}
                    >
                        View from seat ({activeViewingSeatId})
                    </button>
                </div>

                <div className="mh-booking-grid">
                    <div
                        className={`mh-seatmap-pane ${
                            mobileSplitTab === "seats" ? "is-mobile-active" : ""
                        }`}
                    >
                        <CinemaSeatMap roomCode={roomCode}
                            seats={previewSeats}
                            seatClaims={effectiveSeatClaims}
                            npcOccupiedSeats={npcOccupiedSeats}
                            mySeatId={mySeatId}
                            myHasTicket={myHasTicket}
                            myUsername={myUsername}
                            activeViewingSeatId={activeViewingSeatId}
                            interactionMode={interactionMode}
                            bestSeatsFilter={bestSeatsFilter}
                            selectedFormat={effectiveFormat}
                            audienceDensity={effectiveDensity}
                            isAudienceVisible={effectiveAudienceVisible}
                            participants={
                                isInRoom
                                    ? participants
                                    : [
                                          {
                                              username: myUsername,
                                              seatId: soloSeatId,
                                              hasTicket: soloHasTicket
                                          }
                                      ]
                            }
                            isAdmin={effectiveIsAdmin}
                            hallAlreadyOpen={isInRoom && cinemaState?.phase === "hall"}
                            featureTitle={mediaTitle}
                            featureTypeLabel={featureTypeLabel}
                            onSeatPreview={(id) => setActiveViewingSeatId(id)}
                            onSeatSelect={handleSeatSelect}
                            onConfirmTicket={handleConfirmTicket}
                            onChangeSeat={handleChangeSeat}
                            onEnterHall={handleEnterHall}
                            onSetFormat={handleSetFormat}
                            onSetDensity={handleSetDensity}
                            onToggleAudience={handleToggleAudience}
                            onOpenFeaturePicker={() => setShowFeatureModal(true)}
                        />
                    </div>

                    <div
                        className={`mh-preview-pane ${
                            mobileSplitTab === "preview3d" ? "is-mobile-active" : ""
                        }`}
                    >
                        <div className="mh-preview-hud-top">
                            <span className="mh-preview-chip">
                                <Film size={13} /> Live View From Seat{" "}
                                <strong>{activeViewingSeatId}</strong>
                            </span>

                        </div>

                        <CinemaCanvas
                            seats={previewSeats}
                            seatClaims={effectiveSeatClaims}
                            npcOccupiedSeats={npcOccupiedSeats}
                            mySeatId={mySeatId}
                            myUsername={myUsername}
                            activeViewingSeatId={activeViewingSeatId}
                            viewMode="seat"
                            is360Active={true}
                            interactionMode={interactionMode}
                            bestSeatsFilter={bestSeatsFilter}
                            isAudienceVisible={effectiveAudienceVisible}
                            selectedFormat={effectiveFormat}
                            mediaMode="idle"
                            currentMovie={activeMovie}
                            currentVideo={resolvedMediaMode === "idle" ? null : {title:mediaTitle}}
                            isPlaying={true}
                            isMuted={isMuted}
                            volume={volume}
                            roomCode={roomCode}
                            claimedCount={
                                Object.values(effectiveSeatClaims).filter((c) => c?.confirmed).length
                            }
                            isHost={effectiveIsAdmin}
                            onSeatSelect={handleSeatSelect}
                            onSeatPreview={(id) => setActiveViewingSeatId(id)}
                        />

                        <div className="mh-preview-hud-bottom">
                            <span>Drag to look around · Double-tap to center</span>
                        </div>
                    </div>
                </div>

                <AdminFeatureModal
                    isOpen={showFeatureModal}
                    roomCode={roomCode}
                    currentMovie={activeMovie}
                    currentVideo={normalizedVideo}
                    onSelectYoutube={handleSelectYoutube}
                    onSelectLocalMovie={handleSelectLocalMovie}
                    onSwitchSource={handleSwitchSource}
                    onClose={() => setShowFeatureModal(false)}
                />
            </div>
        );
    }

    // 4. Full Immersive CineVerse 3D Movie Hall Screening Stage
    const confirmedCount = isInRoom
        ? Math.max(1, participants.filter((p) => p.hasTicket).length)
        : 1;

    return (
        <div
            ref={hallStageRef}
            className={`movie-hall-page movie-hall-3d-viewport ${
                isFullscreen ? "is-fullscreen" : ""
            }`}
        >
            {cinemaError && (
                <div className="mh-error-toast" onClick={clearCinemaError}>
                    {cinemaError}
                </div>
            )}

            <CinemaCanvas
                lightsOff={lightsOff}
                seats={seats}
                seatClaims={Object.fromEntries(Object.entries(effectiveSeatClaims).filter(([,claim]) => claim.confirmed))}
                npcOccupiedSeats={npcOccupiedSeats}
                mySeatId={mySeatId}
                myUsername={myUsername}
                activeViewingSeatId={activeViewingSeatId}
                viewMode={viewMode}
                is360Active={is360Active}
                interactionMode="preview"
                bestSeatsFilter="all"
                isAudienceVisible={effectiveAudienceVisible}
                selectedFormat={effectiveFormat}
                mediaMode={resolvedMediaMode}
                currentMovie={activeMovie}
                currentVideo={normalizedVideo}
                isPlaying={isPlaying}
                isMuted={isMuted}
                volume={volume}
                allowYtInteraction={!isInRoom && allowYtInteraction}
                seekRequest={seekRequest}
                syncCommand={clock}
                playbackReportRef={playbackReportRef}
                roomCode={roomCode}
                claimedCount={confirmedCount}
                isHost={effectiveIsAdmin}
                onMediaStateChange={isInRoom ? undefined : setIsPlaying}
                onDurationChange={(dur) => setDuration(dur)}
                onAutoplayMuted={() => setIsMuted(true)}
            />

            <CinemaControlsOverlay
                lightsOff={lightsOff}
                onToggleLights={toggleLights}
                mySeatId={mySeatId}
                activeViewingSeatId={activeViewingSeatId}
                selectedFormat={effectiveFormat}
                mediaMode={resolvedMediaMode}
                mediaTitle={mediaTitle}
                hasMovie={Boolean(activeMovie?.url)}
                hasVideo={Boolean(normalizedVideo?.id)}
                isPlaying={isPlaying}
                isMuted={isMuted}
                volume={volume}
                viewMode={viewMode}
                is360Active={is360Active}
                audienceDensity={effectiveDensity}
                isAudienceVisible={effectiveAudienceVisible}
                allowYtInteraction={allowYtInteraction}
                isFullscreen={isFullscreen}
                isHost={effectiveIsAdmin}
                roomCode={roomCode}
                claimedCount={confirmedCount}
                playbackReportRef={playbackReportRef}
                duration={duration}
                reactions={activeReactions}
                onTogglePlay={handleTogglePlay}
                onToggleMute={() => setIsMuted((m) => !m)}
                onVolumeChange={(v) => {
                    setVolume(v);
                    setIsMuted(v === 0);
                }}
                onSeek={handleSeek}
                onChangeViewMode={(mode) => {
                    setViewMode(mode);
                    if (mode === "seat" && mySeatId) {
                        setActiveViewingSeatId(mySeatId);
                    }
                }}
                onToggle360={() => setIs360Active((v) => !v)}
                onChangeDensity={handleSetDensity}
                onToggleAudience={handleToggleAudience}
                onChangeFormat={handleSetFormat}
                onToggleYtInteraction={() => setAllowYtInteraction((v) => !v)}
                onSwitchMediaSource={handleSwitchSource}
                onOpenFeatureModal={() => setShowFeatureModal(true)}
                onChangeSeat={handleChangeSeat}
                onToggleFullscreen={handleToggleFullscreen}
                onSendReaction={handleSendReaction}
                onCloseHall={handleCloseHall}
            />

            <AdminFeatureModal
                isOpen={showFeatureModal}
                roomCode={roomCode}
                currentMovie={activeMovie}
                currentVideo={normalizedVideo}
                onSelectYoutube={handleSelectYoutube}
                onSelectLocalMovie={handleSelectLocalMovie}
                onSwitchSource={handleSwitchSource}
                onClose={() => setShowFeatureModal(false)}
            />
        </div>
    );
}
