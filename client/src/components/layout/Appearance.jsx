import GameChat from "../games/GameChat";
import { useContext, useEffect, useState } from "react";
import { Check, Mic, MicOff, Palette, Pause, Play, Users } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { MusicContext } from "../../context/MusicContext";
import { SessionContext } from "../../context/SessionContext";
import { VoiceContext } from "../../context/VoiceContext";
import socket from "../../socket";
import { startBackgroundAudio, stopBackgroundAudio } from "../../utils/backgroundAudio";

const themes = {
    midnight: "Midnight Purple",
    black: "OLED Black",
    aurora: "Aurora",
    sunset: "Sunset"
};

function applyTheme(id) {
    document.documentElement.dataset.theme = id;
    const color = getComputedStyle(document.documentElement).getPropertyValue("--bg-main").trim();
    if (color) document.querySelector('meta[name="theme-color"]')?.setAttribute("content", color);
}

const saved = localStorage.getItem("echo-theme");
applyTheme(Object.hasOwn(themes, saved) ? saved : "midnight");

export function ThemePicker() {
    const [theme,setTheme] = useState(document.documentElement.dataset.theme);
    const [ambient,setAmbient] = useState(localStorage.getItem("echo-ambient") !== "off");
    const [haptics,setHaptics] = useState(localStorage.getItem("echo-haptics") !== "off");
    useEffect(() => {
        applyTheme(theme);
        localStorage.setItem("echo-theme", theme);
    },[theme]);
    useEffect(() => {
        document.documentElement.dataset.ambient = ambient ? "on" : "off";
        localStorage.setItem("echo-ambient", ambient ? "on" : "off");
    },[ambient]);
    useEffect(() => {
        localStorage.setItem("echo-haptics", haptics ? "on" : "off");
        if (!haptics || !navigator.vibrate) return;
        function feedback(event) {
            if (event.pointerType === "touch" && event.target.closest("button:enabled,a[href]")) navigator.vibrate(8);
        }
        document.addEventListener("pointerup",feedback);
        return () => document.removeEventListener("pointerup",feedback);
    },[haptics]);

    return <>
        <button className="theme-toggle" title="Appearance" aria-label="Appearance" popoverTarget="appearance-panel"><Palette size={19}/></button>
        <div id="appearance-panel" popover="auto">
            <h2>Appearance</h2>
            <div className="theme-options">
                {Object.entries(themes).map(([id,name])=>
                    <button key={id} data-skin={id} aria-pressed={id===theme} onClick={()=>setTheme(id)}>
                        <span>{id===theme && <Check size={16}/>}</span>{name}
                    </button>)}
            </div>
            <label>Artwork lighting<input type="checkbox" checked={ambient} onChange={e=>setAmbient(e.target.checked)}/></label>
            {"vibrate" in navigator && <label>Touch feedback<input type="checkbox" checked={haptics} onChange={e=>setHaptics(e.target.checked)}/></label>}
        </div>
    </>;
}

export function ActivityDock() {
    const {currentSong,isPlaying,currentTime} = useContext(MusicContext);
    const {roomCode,currentVideo,currentMovie,hasUnreadChat,pauseSong,resumeSong} = useContext(SessionContext);
    const {isInCall,isMicOn,toggleMic,speakingUsers} = useContext(VoiceContext);
    const navigate = useNavigate();
    const art = currentVideo?.cover || currentSong?.cover;
    function toggleSong() {
        if (isPlaying) {
            pauseSong(currentTime);
            stopBackgroundAudio();
        } else {
            resumeSong(currentTime);
            startBackgroundAudio();
        }
    }
    useEffect(()=>{
        const root = document.documentElement;
        root.style.removeProperty("--media-tint");
        root.style.removeProperty("--media-art");
        if (art) {
            let url;
            try { url = new URL(art, location.href); } catch { return; }
            if (["http:","https:","blob:","data:"].includes(url.protocol))
                root.style.setProperty("--media-art",'url("'+url.href.replaceAll('"','%22')+'")');
        }
        if (!currentMovie) return;
        // Sample one tiny frame occasionally, keeping video decoding in the player.
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 1;
        const ctx = canvas.getContext("2d",{willReadFrequently:true});
        const timer = setInterval(()=>{
            if (document.hidden || root.dataset.ambient==="off") return;
            const video = document.querySelector(".videos-page video");
            if (!video || video.readyState < 2 || video.paused) return;
            try {
                ctx.drawImage(video,0,0,1,1);
                const [r,g,b] = ctx.getImageData(0,0,1,1).data;
                root.style.removeProperty("--media-art");
                root.style.setProperty("--media-tint","rgb("+[r,g,b].join(" ")+")");
            } catch { clearInterval(timer); }
        },2000);
        return ()=>{ clearInterval(timer); root.style.removeProperty("--media-tint"); };
    },[art,currentMovie]);

    if (!currentSong && !roomCode) return null;
    return <div className="activity-dock" aria-label="Active session" role="group">
        {currentSong && <button className="dock-track" onClick={toggleSong}
            title={currentSong.title} aria-label={isPlaying?"Pause music":"Resume music"}>
            {currentSong.cover && <img src={currentSong.cover} alt=""/>}
            <span>{currentSong.title}</span>
            <i className={isPlaying ? "dock-wave moving" : "dock-wave"} aria-hidden="true"><b/><b/><b/><b/></i>{isPlaying?<Pause/>:<Play/>}
        </button>}
        {roomCode && <GameChat roomCode={roomCode}/>}
        {roomCode && <div id="game-voice-slot"/>}
        {roomCode && <button onClick={()=>navigate("/room")} className={hasUnreadChat?"dock-unread":""} aria-label={"Room "+roomCode}>
            <Users/><span>{roomCode}</span>
        </button>}
        {roomCode && isInCall && <button className={speakingUsers[socket.id]?"dock-speaking":""}
            onClick={toggleMic} aria-label={isMicOn?"Mute microphone":"Unmute microphone"}>{isMicOn?<Mic/>:<MicOff/>}</button>}
    </div>;
}

export function Skeletons({count=6}) {
    return <div role="status" aria-label="Loading" className="echo-skeletons">
        {Array.from({length:count},(_,i)=><div key={i}><i/><i/><i/></div>)}
    </div>;
}
