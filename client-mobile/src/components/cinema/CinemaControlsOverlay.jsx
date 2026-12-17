import { useContext, useEffect, useState } from "react";
import { Lightbulb, LightbulbOff, Armchair, Maximize2, Minimize2, Mic, MicOff, Pause, Play, Volume2, VolumeX, Settings2, Smile, ChevronLeft, Headphones } from "lucide-react";
import { VoiceContext } from "../../context/VoiceContext";
import "./CinemaControlsOverlay.css";

function timer(seconds) {
    const s = Math.floor(seconds || 0);
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2,"0");
}

export function CinemaControlsOverlay({
    lightsOff, onToggleLights, mySeatId, mediaTitle, mediaMode, isPlaying, isMuted, volume, viewMode, is360Active,
    isFullscreen, isHost, roomCode, claimedCount, playbackReportRef, duration, reactions,
    onTogglePlay, onToggleMute, onVolumeChange, onSeek, onChangeViewMode, onToggle360,
    onChangeDensity, onToggleAudience, onChangeFormat, onOpenFeatureModal, onChangeSeat,
    onToggleFullscreen, onSendReaction, onCloseHall, isAudienceVisible, selectedFormat,
    allowYtInteraction, onToggleYtInteraction
}) {
    const voice = useContext(VoiceContext);
    const [panel,setPanel] = useState("");
    const [elapsed,setElapsed] = useState(0);
    const [hidden,setHidden] = useState(false);
    const [error,setError] = useState("");
    useEffect(()=>{
        const id = setInterval(()=>{
            setElapsed(playbackReportRef.current.currentTime || 0);
            setError(playbackReportRef.current.error || "");
        },300);
        return ()=>clearInterval(id);
    },[playbackReportRef]);
    useEffect(()=>{
        let timeout;
        function reveal() {
            clearTimeout(timeout);
            setHidden(false);
            if (!panel && isPlaying && mediaMode !== "idle")
                timeout = setTimeout(()=>setHidden(true),3500);
        }
        const events = ["pointermove","pointerdown","keydown","focusin"];
        events.forEach(e=>window.addEventListener(e,reveal));
        reveal();
        return ()=>{
            clearTimeout(timeout);
            events.forEach(e=>window.removeEventListener(e,reveal));
        };
    },[panel,isPlaying,mediaMode]);
    const toggle = name => setPanel(panel===name ? "" : name);
    return <>
        <div className="hall-reactions">{reactions.map(r=><span key={r.id}>{r.username} {r.emoji}</span>)}</div>
        {error && <div className="hall-warning" role="alert">{error}</div>}
        <div className={"hall-hud" + (hidden ? " faded" : "")}>
            <header>
                <button onClick={onChangeSeat}><ChevronLeft/> Seats</button>
                <div><strong>{mediaTitle}</strong><small>{roomCode ? "Room " + roomCode + " · " : ""}{claimedCount} seated · {mySeatId}</small></div>
                {isHost && <button type="button" onClick={onToggleLights}
                    aria-label={lightsOff ? "Turn lights on" : "Turn lights off"}
                    title={lightsOff ? "Turn lights on" : "Turn lights off"}>
                    {lightsOff ? <LightbulbOff/> : <Lightbulb/>}
                    <span className="hall-light-label">{lightsOff ? "Lights on" : "Lights off"}</span>
                </button>}
                {isHost && <button onClick={onOpenFeatureModal}>Choose film</button>}
                <button aria-label="Fullscreen" onClick={onToggleFullscreen}>{isFullscreen?<Minimize2/>:<Maximize2/>}</button>
            </header>
            <section>
                {panel && <aside>
                    {panel==="settings" && <>
                        <button onClick={onToggle360}>360° look {is360Active?"on":"off"}</button>
                        {isHost && <>
                            <button onClick={()=>onChangeFormat(selectedFormat==="IMAX"?"2D":"IMAX")}>{selectedFormat==="IMAX"?"Standard screen":"Large screen"}</button>
                            <button onClick={()=>{if(!isAudienceVisible)onToggleAudience();onChangeDensity(0);}}>Friends only</button>
                            <button onClick={()=>{if(!isAudienceVisible)onToggleAudience();onChangeDensity(25);}}>Add audience</button>
                            {roomCode && <button onClick={onCloseHall}>End screening</button>}
                        </>}
                        {!roomCode && mediaMode==="youtube" && <button onClick={onToggleYtInteraction}>{allowYtInteraction?"Lock":"Unlock"} player</button>}
                        {voice.isInCall && <>
                            <button onClick={voice.toggleSpeaker}>{voice.isSpeakerOn?"Mute":"Hear"} friends</button>
                            <button onClick={()=>voice.leaveVoiceCall()}>Leave voice</button>
                        </>}
                    </>}
                    {panel==="reactions" && ["🍿","🔥","😂","😱","❤️","👏"].map(e=>
                        <button key={e} onClick={()=>{onSendReaction(e);setPanel("");}}>{e}</button>)}
                    {panel==="views" && Object.entries({seat:"My seat",focus:"Screen focus",theatre:"Hall Wide",side:"Side view"}).map(([key,name])=>
                        <button key={key} aria-pressed={viewMode===key} onClick={()=>{onChangeViewMode(key);setPanel("");}}>{name}</button>)}
                </aside>}
                {roomCode && voice.voiceError && <small>{voice.voiceError}</small>}
                {duration>0 && <div className="hall-progress"><small>{timer(elapsed)}</small>
                    <input aria-label="Seek" type="range" min="0" step="0.1" max={duration} value={Math.min(elapsed,duration)}
                        disabled={!isHost} onChange={e=>onSeek(+e.target.value)}/><small>{timer(duration)}</small>
                </div>}
                <div className="hall-tools">
                    {isHost && mediaMode!=="idle" && <button className="hall-play" aria-label={isPlaying?"Pause":"Play"} onClick={onTogglePlay}>{isPlaying?<Pause/>:<Play/>}</button>}
                    <button onClick={onToggleMute} aria-label={isMuted?"Unmute film":"Mute film"}>{isMuted?<VolumeX/>:<Volume2/>}{isMuted && <span>Unmute</span>}</button>
                    <input aria-label="Film volume" type="range" min="0" max="1" step=".05" value={isMuted?0:volume} onChange={e=>onVolumeChange(+e.target.value)}/>
                    {roomCode && (voice.isInCall ?
                        <button onClick={voice.toggleMic} aria-label={voice.isMicOn?"Mute microphone":"Unmute microphone"}>{voice.isMicOn?<Mic/>:<MicOff/>}</button> :
                        <button disabled={voice.isConnecting} onClick={()=>voice.joinVoiceCall(roomCode)} title="Spatial voice works best with headphones"><Headphones/>Join voice</button>)}
                    <button aria-label="Camera views" onClick={()=>toggle("views")}><Armchair/><span>View</span></button>
                    <button aria-label="Reactions" onClick={()=>toggle("reactions")}><Smile/></button>
                    <button aria-label="Theater settings" onClick={()=>toggle("settings")}><Settings2/></button>
                </div>
            </section>
        </div>
    </>;
}
