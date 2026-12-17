import useMediaSearch from "../hooks/useMediaSearch";
import { Skeletons } from "../components/layout/Appearance";
import { useState, useEffect, useContext } from "react";
import { searchSongs } from "../services/youtube";
import { SessionContext } from "../context/SessionContext";
import { ProfileContext } from "../context/ProfileContext";
import SongCard from "../components/music/SongCard";
import { startBackgroundAudio } from "../utils/backgroundAudio";
import { FaSearch } from "react-icons/fa";
import "./Search.css";

function Search() {
    const { profile } = useContext(ProfileContext);
    const { addToQueue, playWithAutoQueue } = useContext(SessionContext);

    // Retrieve cached search state to preserve history across page navigation
    const cached = (() => {
        try {
            const raw = sessionStorage.getItem("echo_search_tab_cache");
            return raw ? JSON.parse(raw) : null;
        } catch (e) {
            return null;
        }
    })();

    // Search State
    const [query, setQuery] = useState(() => cached?.query || "");
    const [songs, setSongs] = useState(() => cached?.songs || []);



    // Persist search state across navigation
    useEffect(() => {
        try {
            const stateToSave = { query, songs };
            sessionStorage.setItem("echo_search_tab_cache", JSON.stringify(stateToSave));
        } catch (e) {}
    }, [query, songs]);

    const loading = useMediaSearch(query, searchSongs, setSongs);

    function handlePlayTrack(songObj) {
        try {
            startBackgroundAudio();
        } catch (e) {}
        playWithAutoQueue(songObj);
    }

    const standardSuggestions = [
        "Blinding Lights - The Weeknd",
        "Levitating - Dua Lipa",
        "Bohemian Rhapsody - Queen",
        "Shape of You - Ed Sheeran",
        "Stairway to Heaven - Led Zeppelin",
        "Smells Like Teen Spirit - Nirvana",
        "Hotel California - Eagles",
        "Lose Yourself - Eminem",
        "Sweet Child O' Mine - Guns N Roses",
        "Watermelon Sugar - Harry Styles",
        "Bad Guy - Billie Eilish",
        "Starboy - The Weeknd"
    ];

    return (
        <div className="search-page">
            <div className="search-header-container">
                <h1 className="search-title">Music Search</h1>
                <p className="search-subtitle">
                    Choose a song and Echo will queue similar tracks.
                </p>
            </div>

            <div className="search-input-wrapper">
                <span className="search-icon-adornment">
                    <FaSearch />
                </span>
                <input
                    className="search-input"
                    placeholder="Search songs, artists, albums, or lyrics..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    autoFocus
                />
                {query && (
                    <button
                        className="search-clear-input-btn"
                        onClick={() => {
                            setQuery("");
                            setSongs([]);
                        }}
                        title="Clear search"
                    >
                        ✕
                    </button>
                )}
            </div>

            {!query.trim() && songs.length === 0 && (
                <div className="search-suggestions">
                    <span className="search-suggestion-label">Try a favorite</span>
                    <div className="search-suggestions-chips">
                        {standardSuggestions.map((s, i) => (
                            <button
                                key={i}
                                className="search-suggestion-chip"
                                onClick={() => setQuery(s.split(" - ")[0])}
                                style={{ animationDelay: `${i * 0.04}s` }}
                            >
                                {s}
                            </button>
                        ))}
                    </div>
                    <p className="search-hint-text">
                        Select a title to search for it.
                    </p>
                </div>
            )}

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
