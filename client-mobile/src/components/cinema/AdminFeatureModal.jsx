import React, { useState, useRef } from "react";
import axios from "axios";
import { searchVideos } from "../../services/youtube";
import { FaTimes, FaYoutube, FaCloudUploadAlt, FaSearch, FaPlay, FaFilm } from "react-icons/fa";
import "./AdminFeatureModal.css";

function extractYouTubeId(input = "") {
    const trimmed = input.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
    const match = trimmed.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([a-zA-Z0-9_-]{11})/);
    return match ? match[1] : null;
}

export default function AdminFeatureModal({
    isOpen,
    roomCode,
    currentMovie,
    currentVideo,
    onSelectYoutube,
    onSelectLocalMovie,
    onSwitchSource,
    onClose
}) {
    const [tab, setTab] = useState("youtube");
    const [query, setQuery] = useState("");
    const [results, setResults] = useState([]);
    const [searching, setSearching] = useState(false);

    const fileInputRef = useRef(null);
    const [uploading, setUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [uploadStatus, setUploadStatus] = useState("");

    if (!isOpen) return null;

    async function handleSearch(e) {
        if (e) e.preventDefault();
        if (!query.trim()) return;

        // Check if user pasted a direct YouTube link
        const directId = extractYouTubeId(query);
        if (directId) {
            onSelectYoutube?.({
                title: "YouTube Screening",
                channel: "Direct Link",
                cover: `https://img.youtube.com/vi/${directId}/hqdefault.jpg`,
                videoId: directId
            });
            onClose?.();
            return;
        }

        setSearching(true);
        const list = await searchVideos(query);
        setResults(list || []);
        setSearching(false);
    }

    async function handleFileUpload(file) {
        if (!file) return;
        if (!roomCode) {
            if (onSelectLocalMovie) {
                const localUrl = URL.createObjectURL(file);
                onSelectLocalMovie({
                    title: file.name,
                    url: localUrl,
                    uploadedBy: "You (Solo)",
                    isLocalBlob: true
                });
                onClose?.();
                return;
            }
            alert("Join or create a session room first to upload movies for everyone!");
            return;
        }

        const formData = new FormData();
        formData.append("movie", file);

        try {
            setUploading(true);
            setUploadProgress(0);
            setUploadStatus("Uploading to Cinema Server...");

            const { data } = await axios.post(
                `${import.meta.env.VITE_API_URL}/upload/${roomCode}`,
                formData,
                {
                    headers: { "Content-Type": "multipart/form-data" },
                    onUploadProgress: (ev) => {
                        const pct = Math.round((ev.loaded * 100) / (ev.total || 1));
                        setUploadProgress(pct);
                    }
                }
            );

            onSelectLocalMovie?.({ url: data.videoUrl, title: file.name });
            setUploadProgress(100);
            setUploadStatus("Movie Ready on 3D Screen ✅");
            setTimeout(() => {
                setUploading(false);
                onClose?.();
            }, 600);
        } catch (err) {
            console.error("Cinema movie upload failed:", err);
            setUploadStatus("Upload Failed ⚠️");
            setUploading(false);
        }
    }

    return (
        <div className="afm-overlay" onClick={onClose}>
            <div className="afm-modal" onClick={(e) => e.stopPropagation()}>
                <div className="afm-header">
                    <div className="afm-title">
                        <FaFilm />
                        <span>Host Screening Controls</span>
                    </div>
                    <button type="button" className="afm-close-btn" onClick={onClose}>
                        <FaTimes />
                    </button>
                </div>

                {/* Quick switch if both YouTube and Uploaded Movie are loaded */}
                {(currentMovie || currentVideo) && (
                    <div className="afm-active-sources">
                        {currentMovie && (
                            <button
                                type="button"
                                className="afm-quick-source"
                                onClick={() => {
                                    onSwitchSource?.("movie");
                                    onClose?.();
                                }}
                            >
                                🎞️ Play Uploaded: <strong>{currentMovie.title}</strong>
                            </button>
                        )}
                        {currentVideo && (
                            <button
                                type="button"
                                className="afm-quick-source yt"
                                onClick={() => {
                                    onSwitchSource?.("youtube");
                                    onClose?.();
                                }}
                            >
                                ▶️ Play YouTube: <strong>{currentVideo.title}</strong>
                            </button>
                        )}
                    </div>
                )}

                <div className="afm-tabs">
                    <button
                        type="button"
                        className={`afm-tab ${tab === "youtube" ? "active" : ""}`}
                        onClick={() => setTab("youtube")}
                    >
                        <FaYoutube /> YouTube Video / Link
                    </button>
                    <button
                        type="button"
                        className={`afm-tab ${tab === "upload" ? "active" : ""}`}
                        onClick={() => setTab("upload")}
                    >
                        <FaCloudUploadAlt /> Upload Movie File
                    </button>
                </div>

                {tab === "youtube" ? (
                    <div className="afm-tab-body">
                        <form className="afm-search-form" onSubmit={handleSearch}>
                            <input
                                type="text"
                                placeholder="Search YouTube or paste a YouTube link..."
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                autoFocus
                            />
                            <button type="submit" disabled={searching}>
                                <FaSearch /> {searching ? "..." : "Find"}
                            </button>
                        </form>

                        <div className="afm-results-list">
                            {results.map((item) => {
                                const vid = item?.id?.videoId;
                                if (!vid) return null;
                                return (
                                    <div
                                        key={vid}
                                        className="afm-result-row"
                                        onClick={() => {
                                            onSelectYoutube?.({
                                                title: item.snippet.title,
                                                channel: item.snippet.channelTitle,
                                                cover: item.snippet.thumbnails?.high?.url || item.snippet.thumbnails?.default?.url,
                                                videoId: vid
                                            });
                                            onClose?.();
                                        }}
                                    >
                                        <img
                                            src={item.snippet.thumbnails?.default?.url}
                                            alt=""
                                        />
                                        <div className="afm-result-info">
                                            <strong>{item.snippet.title}</strong>
                                            <span>{item.snippet.channelTitle}</span>
                                        </div>
                                        <span className="afm-play-chip">
                                            <FaPlay /> Screen
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                ) : (
                    <div className="afm-tab-body afm-upload-body">
                        <p>
                            Upload any MP4, WebM, or MKV movie from your device. It streams directly onto the 3D CineVerse curved screen with Dolby Atmos spatial audio!
                        </p>

                        <button
                            type="button"
                            className="afm-upload-btn"
                            disabled={uploading}
                            onClick={() => fileInputRef.current?.click()}
                        >
                            <FaCloudUploadAlt />
                            <span>{uploading ? uploadStatus : "Choose Movie File"}</span>
                        </button>

                        {uploading && (
                            <div className="afm-upload-progress">
                                <div className="afm-progress-bar">
                                    <div style={{ width: `${uploadProgress}%` }} />
                                </div>
                                <span>{uploadProgress}%</span>
                            </div>
                        )}

                        <input
                            ref={fileInputRef}
                            type="file"
                            hidden
                            accept="video/*"
                            onChange={(e) => {
                                if (e.target.files?.[0]) {
                                    handleFileUpload(e.target.files[0]);
                                }
                            }}
                        />
                    </div>
                )}
            </div>
        </div>
    );
}
