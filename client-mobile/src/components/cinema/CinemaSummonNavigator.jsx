import { useContext, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { SessionContext } from "../../context/SessionContext";

/**
 * Listens for session-wide Movie Hall summons from Host / peers
 * and navigates connected session members into /movie-hall cleanly.
 */
export default function CinemaSummonNavigator() {
    const navigate = useNavigate();
    const location = useLocation();
    const { roomCode, cinemaSummonedAt } = useContext(SessionContext);
    const lastHandledSummonRef = useRef(0);

    useEffect(() => {
        if (!roomCode || !cinemaSummonedAt) return;
        if (cinemaSummonedAt <= lastHandledSummonRef.current) return;
        lastHandledSummonRef.current = cinemaSummonedAt;

        if (!location.pathname.startsWith("/movie-hall")) {
            navigate("/movie-hall");
        }
    }, [roomCode, cinemaSummonedAt, location.pathname, navigate]);

    return null;
}
