import { useLocation } from "react-router-dom";
import FloatingVideoPlayer from "../video/FloatingVideoPlayer";

/**
 * Cleanly unmounts FloatingVideoPlayer while inside /movie-hall so the
 * CineVerse 3D theater screen exclusively owns YouTube & movie playback.
 */
export default function CinemaFloatingVideoGuard() {
    const location = useLocation();
    if (location.pathname.startsWith("/movie-hall")) {
        return null;
    }
    return <FloatingVideoPlayer />;
}
