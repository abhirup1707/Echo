import { ActivityDock, ThemePicker } from "./Appearance";
import { Search } from "lucide-react";
import { useContext } from "react";
import { useNavigate } from "react-router-dom";
import { ProfileContext } from "../../context/ProfileContext";
import { SessionContext } from "../../context/SessionContext";
import { StreamContext } from "../../context/StreamContext";
import UserAvatar from "../common/UserAvatar";
import "./Navbar.css";

function Navbar() {
  const navigate = useNavigate();
  const { profile } = useContext(ProfileContext);
  const { roomCode } = useContext(SessionContext);
  const { activeStream } = useContext(StreamContext);

  return (
    <div className="navbar">
      <div
        className="nav-title"
        onClick={() => navigate("/")}
        title="Go to Home"
      >
        <img src="/favicon.svg" alt="" width="36" height="36" /> Echo
      </div>

      <button className="nav-find" onClick={()=>navigate("/search")}><Search size={18}/> Search music</button>
      <ActivityDock/>
      <div className="nav-right">
        <ThemePicker/>
        {roomCode && activeStream && (
          <div
            className="nav-stream-pill"
            onClick={() => navigate("/stream")}
            title="Live Watch Party in progress! Click to watch"
          >
            <span className="live-pulsing-dot" />
            <span>LIVE Stream</span>
          </div>
        )}


        <div
          className="profile-nav-btn"
          onClick={() => navigate("/profile")}
          title={`Signed in as ${profile.username || "Guest"} - Click to view profile`}
        >
          <UserAvatar
            avatar={profile.avatar}
            username={profile.username}
            size={36}
          />
        </div>
      </div>
    </div>
  );
}

export default Navbar;