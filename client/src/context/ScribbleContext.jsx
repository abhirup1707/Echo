import {
    createContext,
    useContext,
    useEffect,
    useState,
    useRef, useCallback
} from "react";

import socket from "../socket";

import {
    SessionContext
} from "./SessionContext";

import {
    ProfileContext
} from "./ProfileContext";


export const ScribbleContext =
    createContext(null);


export function ScribbleProvider({
    children
}) {

    const {
        roomCode
    } = useContext(SessionContext);

    const {
        profile
    } = useContext(ProfileContext);

    const [
        scribbleRoom,
        setScribbleRoom
    ] = useState(null);

    const [
        joined,
        setJoined
    ] = useState(false);


    const intent = useRef(null);
    const joinScribble = useCallback((spectate = false) => {
        if (!roomCode || !profile?.username) return;
        intent.current = {roomCode,username:profile.username,spectate};
        socket.emit("scribble-join",intent.current);
    },[roomCode,profile?.username]);

    useEffect(() => {
        if (intent.current?.roomCode !== roomCode) {
            intent.current = null;
            setJoined(false);
            setScribbleRoom(null);
        }
    },[roomCode]);

    const leaveScribble =
        useCallback(() => {

            intent.current = null;
            if (!roomCode) return;

            socket.emit(
                "scribble-leave",
                {
                    roomCode
                }
            );

            setJoined(false);

            setScribbleRoom(null);

        }, [roomCode]);


    useEffect(() => {

        function handleRoom(room) {

            console.log(
                "🎨 Scribble room updated:",
                room
            );

            if (!intent.current || room.roomCode !== roomCode) return;
            setScribbleRoom(room);

            setJoined(true);

        }


        function handleDisconnect() {

            setJoined(false);

        }


        function handleReconnect() {
            if (intent.current?.roomCode === roomCode && roomCode) {
                socket.emit("scribble-join",intent.current);
            }
        }

        socket.on(
            "scribble-room",
            handleRoom
        );

        socket.on(
            "disconnect",
            handleDisconnect
        );

        socket.on(
            "connect",
            handleReconnect
        );


        return () => {

            socket.off(
                "scribble-room",
                handleRoom
            );

            socket.off(
                "disconnect",
                handleDisconnect
            );

            socket.off(
                "connect",
                handleReconnect
            );

        };

    }, [
        roomCode,
        profile?.username
    ]);


    return (

        <ScribbleContext.Provider
            value={{

                scribbleRoom,

                joined,

                joinScribble,

                leaveScribble

            }}
        >

            {children}

        </ScribbleContext.Provider>

    );

}


export function useScribble() {

    const context =
        useContext(ScribbleContext);

    if (!context) {

        throw new Error(
            "useScribble must be used inside ScribbleProvider"
        );

    }

    return context;

}