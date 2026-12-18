import MediaDiscovery from "../components/MediaDiscovery";
import useMediaSearch from "../hooks/useMediaSearch";
import { Skeletons } from "../components/layout/Appearance";
import { useState, useEffect, useContext } from "react";
import { searchSongs } from "../services/youtube";
import { SessionContext } from "../context/SessionContext";
import { ProfileContext } from "../context/ProfileContext";
import SongCard from "../components/music/SongCard";
import { startBackgroundAudio } from "../utils/backgroundAudio";
import "./Search.css";

function Search() {
    const { profile } = useContext(ProfileContext);
    const { addToQueue, playWithAutoQueue } = useContext(SessionContext);

    // Retrieve cached search state to preserve history across page navigation
    const cacheKey = "echo_search_tab_cache:" + profile.username;
    const [cached] = useState(() => {
        try {
            const raw = sessionStorage.getItem(cacheKey);
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    });

    // Search State
    const [query, setQuery] = useState(() => cached?.query || "");
    const [songs, setSongs] = useState(() => cached?.songs || []);



    // Persist search state across navigation
    useEffect(() => {
        try {
            const stateToSave = { query, songs };
            sessionStorage.setItem(cacheKey, JSON.stringify(stateToSave));
        } catch {}
    }, [query, songs, cacheKey]);

    const loading = useMediaSearch(query, searchSongs, setSongs);

    function handlePlayTrack(songObj) {
        try {
            startBackgroundAudio();
        } catch {}
        playWithAutoQueue(songObj);
    }

    return (
        <div className="search-page">
            <MediaDiscovery kind="music" query={query} setQuery={setQuery} />

            {!loading && query.trim() && songs.length === 0 && <p className="search-empty" role="status">No results found. Try another search.</p>}
            {loading ? <Skeletons/> : <div className="results-grid">
                {songs.map((song) => (
                    <SongCard
                        key={song.id.videoId}
                        song={{
                            title: song.snippet.title,
                            artist: song.snippet.channelTitle,
                            cover: song.snippet.thumbnails?.high?.url || song.snippet.thumbnails?.default?.url,
                            videoId: song.id.videoId
                        }}
                        onPlay={handlePlayTrack}
                        onQueue={(s) => addToQueue(s, profile?.username || "You")}
                    />
                ))}
            </div>}
        </div>
    );
}

export default Search;
