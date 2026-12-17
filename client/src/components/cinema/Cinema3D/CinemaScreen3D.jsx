import { targetTime } from "../useScreeningClock";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getSeatCameraView } from "../../../utils/cinemaSeats";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

function resolveMovieUrl(movieUrl) {
    if (!movieUrl) return "";
    if (movieUrl.startsWith("blob:")) return movieUrl;
    if (/^https?:\/\//i.test(movieUrl)) return movieUrl;
    return `${API_BASE}${movieUrl.startsWith("/") ? "" : "/"}${movieUrl}`;
}

const CAM_MULTS = [1, -1, 1, 1, 1, -1, 1, 1, 1, -1, 1, 1, 1, -1, 1, 1];
const _vObj = new THREE.Vector3();
const _vCam = new THREE.Vector3();
const _vDir = new THREE.Vector3();

function epsilon(value) {
    return Math.abs(value) < 1e-10 ? 0 : value;
}

function getCssMatrix(matrix, multipliers, prepend = "") {
    let str = "matrix3d(";
    const el = matrix.elements;
    for (let i = 0; i < 16; i++) {
        str += epsilon(multipliers[i] * el[i]) + (i !== 15 ? "," : ")");
    }
    return prepend + str;
}

/**
 * Pure R3F useFrame sync component that maps our 3D Cinema Screen plane
 * onto a native DOM container using CSS3D perspective — zero ReactDOM.createRoot!
 */
export function CinemaScreen3D({
    selectedFormat = "IMAX",
    mediaMode = "idle", // "idle" | "movie" | "youtube"
    currentMovie = null,
    currentVideo = null,
    isPlaying = true,
    isMuted = true,
    volume = 0.85,
    activeViewingSeatId = "H17",
    seekRequest = null,
    syncCommand = null,
    playbackReportRef = null,
    roomCode = "",
    claimedCount = 0,
    isHost = false,
    ytStageRef = null,
    ytOuterRef = null,
    ytInnerRef = null,
    ytPxWidth = 960,
    onDurationChange,
    onAutoplayMuted
}) {
    const isIMAX = selectedFormat === "IMAX";
    const screenWidth = isIMAX ? 14.6 : 13.0;
    const screenHeight = isIMAX ? 7.2 : 6.2;
    const screenCenterY = isIMAX ? 4.72 : 4.45;
    const screenZ = -10.55;

    const screenAnchorRef = useRef(null);
    const [movieTexture, setMovieTexture] = useState(null);
    const [screenError, setScreenError] = useState("");
    const videoElRef = useRef(null);

    // Web Audio Dolby Spatial nodes for uploaded MP4/WebM movies
    const audioCtxRef = useRef(null);
    const gainNodeRef = useRef(null);
    const pannerNodeRef = useRef(null);

    const clock = useRef(null);
    clock.current = syncCommand;
    const [aspect, setAspect] = useState(16 / 9);
    function align(video) {
        const command = clock.current;
        if (!command || !video?.readyState || !Number.isFinite(video.duration)) return;
        const time = Math.min(video.duration, targetTime(command));
        if (Math.abs(video.currentTime - time) > (command.playing ? 0.4 : 0.06)) video.currentTime = time;
        if (!command.playing || time >= video.duration) video.pause();
        else if (video.paused) video.play().catch(() => {});
    }
    const lastSeekSeqRef = useRef(0);
    const latestPlaybackRef = useRef({ isPlaying, isMuted, volume });
    latestPlaybackRef.current = { isPlaying, isMuted, volume };

    const callbacksRef = useRef({ onDurationChange, onAutoplayMuted });
    callbacksRef.current = { onDurationChange, onAutoplayMuted };

    // Static / event-driven Pre-show idle canvas texture (0 per-frame GPU uploads)
    const idleTexture = useMemo(() => {
        const canvas = document.createElement("canvas");
        canvas.width = 768;
        canvas.height = 384;
        const ctx = canvas.getContext("2d");
        if (!ctx) return null;

        const w = canvas.width;
        const h = canvas.height;
        const bgGrad = ctx.createRadialGradient(384, 194, 12, 384, 192, 420);
        bgGrad.addColorStop(0, "#52287a");
        bgGrad.addColorStop(1, "#0e0a21");
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#e5caff20";
        for (let r=132;r<380;r+=22) {
            ctx.beginPath(); ctx.arc(384,192,r,0,Math.PI*2); ctx.stroke();
        }
        ctx.fillStyle = "#d5bcff";
        ctx.textAlign = "center";
        ctx.font = "600 16px system-ui";
        ctx.fillText("E C H O    /    C I N E M A",384,132);
        ctx.fillStyle = "white";
        ctx.font = "bold 46px system-ui";
        ctx.fillText(mediaMode === "youtube" ? "Loading screening…" : "The lights are down",384,209,660);
        ctx.fillStyle = "#dacbe9";
        ctx.font = "500 19px system-ui";
        ctx.fillText(mediaMode === "youtube" ? currentVideo?.title || "" : currentVideo?.title || "Choose a film to begin",384,260,600);
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }, [selectedFormat, mediaMode, currentVideo?.title, roomCode, claimedCount, isHost]);

    useEffect(() => {
        return () => {
            idleTexture?.dispose();
        };
    }, [idleTexture]);

    // Synchronize the native DOM YouTube wrapper with 3D camera at 60fps
    useFrame(({ camera, size }) => {
        if (
            mediaMode !== "youtube" ||
            !ytStageRef?.current ||
            !ytOuterRef?.current ||
            !ytInnerRef?.current ||
            !screenAnchorRef.current
        ) {
            return;
        }

        const anchor = screenAnchorRef.current;
        camera.updateMatrixWorld();
        anchor.updateWorldMatrix(true, false);

        _vObj.setFromMatrixPosition(anchor.matrixWorld);
        _vCam.setFromMatrixPosition(camera.matrixWorld);
        _vObj.sub(_vCam);
        camera.getWorldDirection(_vDir);
        const isBehind = _vObj.angleTo(_vDir) > Math.PI / 2;

        ytStageRef.current.style.visibility = isBehind ? "hidden" : "visible";
        ytStageRef.current.style.opacity = isBehind ? "0" : "1";
        if (isBehind) return;

        const widthHalf = size.width / 2;
        const heightHalf = size.height / 2;
        const fov = camera.projectionMatrix.elements[5] * heightHalf;

        ytStageRef.current.style.perspective = `${fov}px`;
        ytOuterRef.current.style.width = `${size.width}px`;
        ytOuterRef.current.style.height = `${size.height}px`;
        ytOuterRef.current.style.transform =
            `translateZ(${fov}px)` +
            getCssMatrix(camera.matrixWorldInverse, CAM_MULTS) +
            `translate(${widthHalf}px,${heightHalf}px)`;

        const ratio = screenWidth / ytPxWidth;
        const objMults = [
            ratio, ratio, ratio, 1,
            -ratio, -ratio, -ratio, -1,
            ratio, ratio, ratio, 1,
            1, 1, 1, 1
        ];
        ytInnerRef.current.style.transform = getCssMatrix(
            anchor.matrixWorld,
            objMults,
            "translate(-50%,-50%)"
        );
    });

    // Uploaded MP4/WebM VideoTexture & Dolby Web Audio Spatial Engine
    useEffect(() => {
        if (mediaMode !== "movie" || !currentMovie?.url) {
            if (videoElRef.current) {
                try {
                    videoElRef.current.pause();
                    videoElRef.current.removeAttribute("src");
                    videoElRef.current.load();
                } catch {
                    // ignore cleanup error
                }
                videoElRef.current = null;
            }
            setMovieTexture((prev) => {
                if (prev) prev.dispose();
                return null;
            });
            return;
        }

        const srcUrl = resolveMovieUrl(currentMovie.url);
        const video = document.createElement("video");
        video.crossOrigin = "anonymous";
        video.playsInline = true;
        video.preload = "auto";
        video.loop = false;
        video.muted = latestPlaybackRef.current.isMuted;
        video.volume = latestPlaybackRef.current.volume;
        video.src = srcUrl;
        videoElRef.current = video;
        setScreenError("");

        const tex = new THREE.VideoTexture(video);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        setMovieTexture(tex);

        const initDolbyChain = () => {
            if (audioCtxRef.current) return;
            try {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (!AudioCtx) return;
                const ctx = new AudioCtx();
                video.volume = 1;
                const source = ctx.createMediaElementSource(video);
                const bass = ctx.createBiquadFilter();
                bass.type = "lowshelf";
                bass.frequency.value = 85;
                bass.gain.value = 5;

                const panner = ctx.createStereoPanner();
                const gain = ctx.createGain();
                gain.gain.value = latestPlaybackRef.current.isMuted ? 0 : latestPlaybackRef.current.volume;

                source.connect(bass);
                bass.connect(panner);
                panner.connect(gain);
                gain.connect(ctx.destination);

                audioCtxRef.current = ctx;
                pannerNodeRef.current = panner;
                gainNodeRef.current = gain;
            } catch {
                // Native <video> audio fallback
            }
        };

        const handleLoadedMetadata = () => {
            setAspect(video.videoWidth / video.videoHeight || 16/9);
            align(video);
            callbacksRef.current.onDurationChange?.(video.duration || 0);
        };

        const handleTimeUpdate = () => {
            if (playbackReportRef) {
                playbackReportRef.current = {
                    currentTime: video.currentTime || 0,
                    duration: video.duration || 0,
                    isPlaying: !video.paused
                };
            }
        };

        const handleCanPlay = () => {
            initDolbyChain();
            if (latestPlaybackRef.current.isPlaying && !video.ended) {
                video.play().catch(() => {
                    video.muted = true;
                    video.play().catch(() => {});
                    callbacksRef.current.onAutoplayMuted?.();
                });
            }
        };

        const handleError = () => {
            if (playbackReportRef) playbackReportRef.current.error = "This video cannot play here. Try an H.264 MP4 or WebM.";
            setScreenError("Unable to decode this video stream on the 3D screen.");
        };

        video.addEventListener("loadedmetadata", handleLoadedMetadata);
        video.addEventListener("timeupdate", handleTimeUpdate);
        video.addEventListener("canplay", handleCanPlay);
        video.addEventListener("error", handleError);

        if (latestPlaybackRef.current.isPlaying) {
            video.play().catch(() => {
                video.muted = true;
                video.play().catch(() => {});
                callbacksRef.current.onAutoplayMuted?.();
            });
        }

        return () => {
            video.removeEventListener("loadedmetadata", handleLoadedMetadata);
            video.removeEventListener("timeupdate", handleTimeUpdate);
            video.removeEventListener("canplay", handleCanPlay);
            video.removeEventListener("error", handleError);
            try {
                video.pause();
                video.removeAttribute("src");
                video.load();
            } catch {
                // ignore
            }
            if (audioCtxRef.current) {
                audioCtxRef.current.close().catch(() => {});
                audioCtxRef.current = null;
                gainNodeRef.current = null;
                pannerNodeRef.current = null;
            }
            tex.dispose();
            videoElRef.current = null;
        };
    }, [mediaMode, currentMovie?.url, playbackReportRef]);

    // Sync play/pause & mute/volume & spatial pan on uploaded movie
    useEffect(() => {
        if (mediaMode !== "movie" || !videoElRef.current) return;
        const video = videoElRef.current;

        video.muted = isMuted;
        video.volume = gainNodeRef.current ? 1 : volume;

        if (audioCtxRef.current && audioCtxRef.current.state === "suspended" && !isMuted) {
            audioCtxRef.current.resume().catch(() => {});
        }
        if (gainNodeRef.current && audioCtxRef.current) {
            gainNodeRef.current.gain.setTargetAtTime(
                isMuted ? 0 : volume,
                audioCtxRef.current.currentTime,
                0.08
            );
        }

        if (pannerNodeRef.current && audioCtxRef.current) {
            const view = getSeatCameraView(activeViewingSeatId);
            const seatX = view.cameraPosition[0];
            const pan = Math.max(-0.85, Math.min(0.85, -seatX * 0.1));
            pannerNodeRef.current.pan.setTargetAtTime(pan, audioCtxRef.current.currentTime, 0.15);
        }

        if (isPlaying && video.paused && !video.ended) {
            video.play().catch(() => {});
        } else if (!isPlaying && !video.paused) {
            video.pause();
        }
    }, [mediaMode, isPlaying, isMuted, volume, activeViewingSeatId]);

    // Handle HUD seek for uploaded movie
    useEffect(() => {
        if (!seekRequest || seekRequest.seq === lastSeekSeqRef.current) return;
        lastSeekSeqRef.current = seekRequest.seq;
        if (mediaMode === "movie" && videoElRef.current) {
            videoElRef.current.currentTime = seekRequest.time;
        }
    }, [seekRequest, mediaMode]);

    useEffect(() => {
        if (mediaMode === "movie") align(videoElRef.current);
    }, [syncCommand, mediaMode]);


    return (
        <group ref={screenAnchorRef} position={[0, screenCenterY, screenZ]}>
            {/* Proscenium Velvet Black Frame */}
            <mesh position={[0, 0, -0.06]}>
                <boxGeometry args={[screenWidth + 0.65, screenHeight + 0.55, 0.1]} />
                <meshLambertMaterial color="#06070c" />
            </mesh>

            {/* Uploaded Movie or Pre-Show Canvas Plane */}
            <mesh position={[0, 0, 0.01]}>
                <planeGeometry args={mediaMode === "movie" ? [Math.min(screenWidth, screenHeight * aspect), Math.min(screenHeight, screenWidth / aspect)] : [screenWidth, screenHeight]} />
                <meshBasicMaterial
                    map={mediaMode === "movie" && movieTexture ? movieTexture : idleTexture}
                    toneMapped={false}
                />
            </mesh>

            {screenError && (
                <mesh position={[0, -screenHeight / 2 - 0.35, 0.05]}>
                    <boxGeometry args={[4, 0.05, 0.02]} />
                    <meshBasicMaterial color="#dc2626" />
                </mesh>
            )}
        </group>
    );
}
