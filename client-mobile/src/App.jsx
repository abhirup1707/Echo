import { Skeletons } from "./components/layout/Appearance";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import "./App.css";
import { lazy, Suspense, useContext, useState, useCallback } from "react";
import { ProfileContext } from "./context/ProfileContext";
import SplashScreen from "./components/common/SplashScreen";
import Welcome from "./pages/Welcome";
import Home from "./pages/Home";
import Search from "./pages/Search";
import AIDJ from "./pages/AIDJ";
import Settings from "./pages/Settings";
import Room from "./pages/Room";
import Profile from "./pages/Profile";
import Videos from "./pages/Videos";
import WatchParty from "./pages/WatchParty";
import FloatingVideoPlayer from "./components/video/FloatingVideoPlayer";
import CinemaSummonNavigator from "./components/cinema/CinemaSummonNavigator";
import CinemaFloatingVideoGuard from "./components/cinema/CinemaFloatingVideoGuard";
import VoiceBar from "./components/voice/VoiceBar";
import Navbar from "./components/layout/Navbar";
import Sidebar from "./components/layout/Sidebar";
import BottomPlayer from "./components/player/BottomPlayer";
import MobileNav from "./components/layout/MobileNav";
import BraveInstallBanner from "./components/common/BraveInstallBanner";
import JoinRoom from "./pages/JoinRoom";
import MiniGames from "./pages/MiniGames";
import Playlist from "./pages/Playlist";

const MovieHall = lazy(() => import("./pages/MovieHall"));
const WordRush = lazy(() => import("./pages/games/WordRush"));
const Scribble = lazy(() => import("./pages/games/Scribble"));
const TicTacToe = lazy(() => import("./pages/games/TicTacToe"));
const SnakeLadder = lazy(() => import("./pages/games/SnakeLadder"));
const Uno = lazy(() => import("./pages/games/Uno"));
const Chess = lazy(() => import("./pages/games/Chess"));
const Ludo = lazy(() => import("./pages/games/Ludo"));

function App() {
  const { profile } = useContext(ProfileContext);
  const [showSplash, setShowSplash] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  const handleFinishSplash = useCallback(() => setShowSplash(false), []);

  return (
    <>
      {showSplash && <SplashScreen onFinish={handleFinishSplash} />}

      {!profile.username ? (
        <Welcome />
      ) : (
        <BrowserRouter>
          <Navbar />
          <VoiceBar />
          <div className="app">
            <div className="sidebar-container">
              <Sidebar />
            </div>
            <div className="main-content">
              <BraveInstallBanner />
              <CinemaSummonNavigator />
              <CinemaFloatingVideoGuard />
              <Suspense fallback={<Skeletons/>}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/search" element={<Search />} />
                <Route path="/dj" element={<AIDJ />} />
                <Route path="/videos" element={<Videos />} />
                <Route path="/movie-hall" element={<MovieHall />} />
                <Route path="/stream" element={<WatchParty />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/room" element={<Room />} />
                <Route path="/join/:roomCode" element={<JoinRoom />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/games" element={<MiniGames />} />
                <Route path="/games/word-rush" element={<WordRush />} />
                <Route path="/games/scribble" element={<Scribble />} />
                <Route path="/games/tictactoe" element={<TicTacToe />} />
                <Route path="/games/snakeandladder" element={<SnakeLadder />} />
                <Route path="/games/uno" element={<Uno />} />
                <Route path="/games/chess" element={<Chess />} />
                <Route path="/games/ludo" element={<Ludo />} />
                <Route path="/playlist/:id" element={<Playlist />} />
                <Route path="/playlist/collab/:code" element={<Playlist />} />
              </Routes>
              </Suspense>
            </div>
          </div>
          <MobileNav />
          <BottomPlayer />
        </BrowserRouter>
      )}
    </>
  );
}

export default App;