import { useEffect } from "react";
import "./SplashScreen.css";

export default function SplashScreen({ onFinish }) {
    useEffect(() => {
        const fallback = setTimeout(onFinish, 1050);
        return () => clearTimeout(fallback);
    }, [onFinish]);

    return (
        <button className="echo-intro" aria-label="Skip Echo intro" onClick={onFinish}
            onAnimationEnd={event => {
                if (event.target === event.currentTarget) onFinish();
            }}>
            <img src="/favicon.svg" alt="" width="58" height="58" />
            Echo
        </button>
    );
}
