import { targetTime } from "../useScreeningClock";
import React, { Suspense, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { DimAudience } from "./DimAudience";
import { CinemaAuditorium } from "./CinemaAuditorium";
import { CinemaScreen3D } from "./CinemaScreen3D";
import { CinemaSeats3D } from "./CinemaSeats3D";
import { CinemaSurroundSpeakers } from "./CinemaSurroundSpeakers";
import { CameraController3D } from "./CameraController3D";

/**
 * Native React YouTube Player mounted in the SAME React tree (zero Drei <Html> nested root)
 * and aligned in real-time with the 3D screen via CSS3D perspective transforms.
 */
function CinemaYouTubeSurface({
    videoId,
    widthPx,
    heightPx,
    allowYtInteraction,
    isPlaying,
    isMuted,
    volume,
    isHost,
    seekRequest,
    syncCommand,
    playbackReportRef,
    onMediaStateChange,
    onDurationChange,
    onAutoplayMuted,
    onHostPlayStateChange
}) {
    const hostRef = useRef(null);
    const playerRef = useRef(null);
    const readyRef = useRef(false);
    const lastSeekSeqRef = useRef(0);
    const clock = useRef(null);
    clock.current = syncCommand;
    function align(player) {
        const command = clock.current;
        if (!command) return;
        const time = targetTime(command);
        if (player.getDuration() && time >= player.getDuration()) {
            player.pauseVideo();
            return;
        }
        if (Math.abs(player.getCurrentTime() - time) > (command.playing ? 0.75 : 0.1)) player.seekTo(time, true);
        const state = player.getPlayerState();
        if (!command.playing) player.pauseVideo();
        else if (state !== 1 && state !== 3) player.playVideo();
    }
    const [embedError, setEmbedError] = useState("");

    const latestRef = useRef({ isPlaying, isMuted, volume, isHost });
    latestRef.current = { isPlaying, isMuted, volume, isHost };

    const callbacksRef = useRef({
        onMediaStateChange,
        onDurationChange,
        onAutoplayMuted,
        onHostPlayStateChange
    });
    callbacksRef.current = {
        onMediaStateChange,
        onDurationChange,
        onAutoplayMuted,
        onHostPlayStateChange
    };

    useEffect(() => {
        if (!videoId || !hostRef.current) return;
        let cancelled = false;
        let created = false;
        let pollTimer = null;
        let fallbackTimer = null;
        let progressTimer = null;
        setEmbedError("");
        readyRef.current = false;

        if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
            const tag = document.createElement("script");
            tag.src = "https://www.youtube.com/iframe_api";
            document.head.appendChild(tag);
        }

        const tryMountPlayer = () => {
            if (cancelled || created) return true;
            if (!hostRef.current || !window.YT?.Player) return false;

            created = true;
            hostRef.current.innerHTML = "";
            const targetEl = document.createElement("div");
            targetEl.style.width = "100%";
            targetEl.style.height = "100%";
            hostRef.current.appendChild(targetEl);

            playerRef.current = new window.YT.Player(targetEl, {
                videoId,
                width: "100%",
                height: "100%",
                playerVars: {
                    autoplay: 0,
                    mute: latestRef.current.isMuted ? 1 : 0,
                    controls: 1,
                    modestbranding: 1,
                    rel: 0,
                    fs: 1,
                    playsinline: 1,
                    enablejsapi: 1,
                    origin: typeof window !== "undefined" ? window.location.origin : undefined
                },
                events: {
                    onReady: (ev) => {
                        if (cancelled) return;
                        readyRef.current = true;
                        try {
                            const iframe = ev.target.getIframe?.();
                            if (iframe) {
                                iframe.setAttribute(
                                    "allow",
                                    "autoplay; encrypted-media; fullscreen; picture-in-picture"
                                );
                                iframe.style.width = "100%";
                                iframe.style.height = "100%";
                                iframe.style.border = "none";
                            }
                            const { isMuted: m, volume: v, isPlaying: p } = latestRef.current;
                            ev.target.setVolume(Math.round(v * 100));
                            if (m) ev.target.mute();
                            else ev.target.unMute();

                            align(ev.target);
                            if (p) {
                                ev.target.playVideo();
                                fallbackTimer = setTimeout(() => {
                                    if (cancelled || !playerRef.current) return;
                                    try {
                                        const st = ev.target.getPlayerState?.();
                                        if (
                                            latestRef.current.isPlaying &&
                                            st !== 1 &&
                                            st !== 3
                                        ) {
                                            ev.target.mute();
                                            ev.target.playVideo();
                                            callbacksRef.current.onAutoplayMuted?.();
                                        }
                                    } catch {
                                        // ignore
                                    }
                                }, 900);
                            }
                        } catch {
                            // ignore
                        }
                    },
                    onStateChange: (ev) => {
                        if (cancelled) return;
                        if (ev.data === 1) {
                            setEmbedError("");
                            callbacksRef.current.onMediaStateChange?.(true);
                            if (latestRef.current.isHost) {
                                const t = ev.target.getCurrentTime?.() || 0;
                                callbacksRef.current.onHostPlayStateChange?.(true, t);
                            }
                        } else if (ev.data === 2) {
                            callbacksRef.current.onMediaStateChange?.(false);
                            if (latestRef.current.isHost) {
                                const t = ev.target.getCurrentTime?.() || 0;
                                callbacksRef.current.onHostPlayStateChange?.(false, t);
                            }
                        }
                    },
                    onError: (ev) => {
                        if (cancelled) return;
                        if (ev?.data === 101 || ev?.data === 150) {
                            setEmbedError("This YouTube video disables embedding. Pick another video.");
                        } else {
                            setEmbedError("YouTube stream unavailable — pick another video.");
                        }
                    }
                }
            });
            return true;
        };

        if (!tryMountPlayer()) {
            pollTimer = setInterval(() => {
                if (tryMountPlayer()) {
                    clearInterval(pollTimer);
                    pollTimer = null;
                }
            }, 120);
        }

        progressTimer = setInterval(() => {
            const p = playerRef.current;
            if (cancelled || !p || !readyRef.current) return;
            try {
                const cur = typeof p.getCurrentTime === "function" ? p.getCurrentTime() : 0;
                const dur = typeof p.getDuration === "function" ? p.getDuration() : 0;
                const st = typeof p.getPlayerState === "function" ? p.getPlayerState() : -1;
                if (playbackReportRef) {
                    playbackReportRef.current = {
                        currentTime: cur || 0,
                        duration: dur || 0,
                        isPlaying: st === 1
                    };
                }
                if (dur) callbacksRef.current.onDurationChange?.(dur);
            } catch {
                // ignore
            }
        }, 500);

        return () => {
            cancelled = true;
            readyRef.current = false;
            if (pollTimer) clearInterval(pollTimer);
            if (fallbackTimer) clearTimeout(fallbackTimer);
            if (progressTimer) clearInterval(progressTimer);
            if (playerRef.current) {
                try {
                    playerRef.current.destroy();
                } catch {
                    // ignore
                }
                playerRef.current = null;
            }
        };
    }, [videoId, playbackReportRef]);

    // Sync HUD Play/Pause & Mute/Volume changes
    useEffect(() => {
        const player = playerRef.current;
        if (!player || !readyRef.current) return;
        try {
            player.setVolume?.(Math.round(volume * 100));
            if (isMuted) player.mute?.();
            else player.unMute?.();

            const st = player.getPlayerState?.();
            if (isPlaying && st !== 1 && st !== 3) player.playVideo?.();
            else if (!isPlaying && st === 1) player.pauseVideo?.();
        } catch {
            // ignore
        }
    }, [isPlaying, isMuted, volume]);

    // Sync HUD Scrubber Seek
    useEffect(() => {
        if (!seekRequest || seekRequest.seq === lastSeekSeqRef.current) return;
        lastSeekSeqRef.current = seekRequest.seq;
        const player = playerRef.current;
        if (!player || !readyRef.current) return;
        try {
            player.seekTo?.(seekRequest.time, true);
        } catch {
            // ignore
        }
    }, [seekRequest]);

    useEffect(() => {
        if (readyRef.current && playerRef.current) align(playerRef.current);
    }, [syncCommand]);

    return (
        <div
            className={
                allowYtInteraction
                    ? "cinema-yt-unlocked cinema-no-drag"
                    : "cinema-yt-locked"
            }
            style={{
                width: `${widthPx}px`,
                height: `${heightPx}px`,
                background: "#000",
                position: "relative",
                overflow: "hidden",
                borderRadius: "4px",
                boxShadow: "0 0 36px rgba(0, 0, 0, 0.85)",
                pointerEvents: allowYtInteraction ? "auto" : "none"
            }}
        >
            <div
                ref={hostRef}
                style={{
                    width: "100%",
                    height: "100%",
                    pointerEvents: allowYtInteraction ? "auto" : "none"
                }}
            />
            {embedError && (
                <div
                    style={{
                        position: "absolute",
                        inset: 0,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        background: "rgba(10, 12, 18, 0.92)",
                        color: "#fecaca",
                        fontSize: "22px",
                        fontWeight: 700,
                        textAlign: "center",
                        padding: "24px"
                    }}
                >
                    {embedError}
                </div>
            )}
        </div>
    );
}

export function CinemaCanvas({
    lightsOff = false,
    seats,
    seatClaims = {},
    npcOccupiedSeats = new Set(),
    mySeatId = "",
    myUsername = "",
    activeViewingSeatId = "H17",
    viewMode = "seat",
    is360Active = false,
    interactionMode = "select",
    bestSeatsFilter = "all",
    isAudienceVisible = true,
    selectedFormat = "IMAX",
    mediaMode = "idle",
    currentMovie = null,
    currentVideo = null,
    isPlaying = true,
    isMuted = true,
    volume = 0.85,
    allowYtInteraction = false,
    seekRequest = null,
    syncCommand = null,
    playbackReportRef = null,
    roomCode = "",
    claimedCount = 0,
    isHost = false,
    onSeatSelect,
    onSeatPreview,
    onMediaStateChange,
    onDurationChange,
    onAutoplayMuted,
    onHostPlayStateChange
}) {
    const ytStageRef = useRef(null);
    const ytOuterRef = useRef(null);
    const ytInnerRef = useRef(null);

    const isIMAX = selectedFormat === "IMAX";
    const screenWidth = isIMAX ? 14.6 : 13.0;
    const screenHeight = isIMAX ? 7.2 : 6.2;
    const ytPxWidth = 960;
    const ytPxHeight = Math.round(ytPxWidth * (screenHeight / screenWidth));

    return (
        <div
            className="cinema-canvas-stage"
            style={{
                position: "relative",
                width: "100%",
                height: "100%",
                background: "#030408",
                overflow: "hidden"
            }}
        >
            <Canvas
                dpr={[1, 1.4]}
                camera={{ position: [0.35, 3.8, 5.2], fov: 56, near: 0.1, far: 75 }}
                gl={{
                    alpha: false,
                    antialias: true,
                    powerPreference: "high-performance",
                    toneMapping: THREE.NoToneMapping,
                    toneMappingExposure: 1.08
                }}
            >
                <color attach="background" args={["#04050a"]} />
                <hemisphereLight intensity={1.08} color="#f0dafa" groundColor="#48233f" />
                <directionalLight position={[0, 5, -10]} intensity={1.65} color="#c5d9ff" />
                <directionalLight position={[2, 10, 3]} intensity={0.62} color="#fff7ed" />

                <Suspense fallback={null}>
                    <CameraController3D
                        activeViewingSeatId={activeViewingSeatId}
                        viewMode={viewMode}
                        is360Active={is360Active}
                    />

                    <group visible={!lightsOff}><CinemaAuditorium /></group>

                    <CinemaScreen3D
                        selectedFormat={selectedFormat}
                        mediaMode={mediaMode}
                        currentMovie={currentMovie}
                        currentVideo={currentVideo}
                        isPlaying={isPlaying}
                        isMuted={isMuted}
                        volume={volume}
                        activeViewingSeatId={activeViewingSeatId}
                        seekRequest={seekRequest}
                        syncCommand={syncCommand}
                        playbackReportRef={playbackReportRef}
                        roomCode={roomCode}
                        claimedCount={claimedCount}
                        isHost={isHost}
                        ytStageRef={ytStageRef}
                        ytOuterRef={ytOuterRef}
                        ytInnerRef={ytInnerRef}
                        ytPxWidth={ytPxWidth}
                        onDurationChange={onDurationChange}
                        onAutoplayMuted={onAutoplayMuted}
                    />

                    <group visible={!lightsOff}>
                    <CinemaSeats3D
                        seats={seats}
                        seatClaims={seatClaims}
                        npcOccupiedSeats={npcOccupiedSeats}
                        mySeatId={mySeatId}
                        myUsername={myUsername}
                        activeViewingSeatId={activeViewingSeatId}
                        viewMode={viewMode}
                        interactionMode={interactionMode}
                        bestSeatsFilter={bestSeatsFilter}
                        isAudienceVisible={isAudienceVisible}
                        onSeatSelect={onSeatSelect}
                        onSeatPreview={onSeatPreview}
                    />

                    <CinemaSurroundSpeakers isPlaying={isPlaying} isMuted={isMuted} />
                    </group>
                    {lightsOff && <DimAudience seats={seats} claims={seatClaims} mySeatId={mySeatId} />}
                </Suspense>
            </Canvas>

            {/* Native CSS3D YouTube layer aligned synchronously onto the 3D Cinema Screen */}
            {mediaMode === "youtube" && currentVideo?.id && (
                <div
                    ref={ytStageRef}
                    style={{
                        position: "absolute",
                        inset: 0,
                        overflow: "hidden",
                        pointerEvents: "none",
                        zIndex: 25
                    }}
                >
                    <div
                        ref={ytOuterRef}
                        style={{
                            position: "absolute",
                            top: 0,
                            left: 0,
                            width: "100%",
                            height: "100%",
                            transformStyle: "preserve-3d",
                            pointerEvents: "none"
                        }}
                    >
                        <div
                            ref={ytInnerRef}
                            style={{
                                position: "absolute",
                                top: 0,
                                left: 0,
                                pointerEvents: allowYtInteraction ? "auto" : "none"
                            }}
                        >
                            <CinemaYouTubeSurface
                                key={`yt-${currentVideo.id}`}
                                videoId={currentVideo.id}
                                widthPx={ytPxWidth}
                                heightPx={ytPxHeight}
                                allowYtInteraction={allowYtInteraction}
                                isPlaying={isPlaying}
                                isMuted={isMuted}
                                volume={volume}
                                isHost={isHost}
                                seekRequest={seekRequest}
                                syncCommand={syncCommand}
                                playbackReportRef={playbackReportRef}
                                onMediaStateChange={onMediaStateChange}
                                onDurationChange={onDurationChange}
                                onAutoplayMuted={onAutoplayMuted}
                                onHostPlayStateChange={onHostPlayStateChange}
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
