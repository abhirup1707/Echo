import { orientAudience } from "../../../utils/cinemaAudio";
import React, { useEffect, useRef } from "react";
import { useThree, useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { getSeatCameraView, CAMERA_PRESETS } from "../../../utils/cinemaSeats";

export function CameraController3D({
    activeViewingSeatId = "H17",
    viewMode = "seat",
    is360Active = false
}) {
    const { camera, gl, size } = useThree();

    const transition = useRef(null);
    const listener = useRef(null);
    const currentTarget = useRef(new THREE.Vector3(0, 4.45, -10.7));
    const lookOffset = useRef({ yaw: 0, pitch: 0 });
    const targetLookOffset = useRef({ yaw: 0, pitch: 0 });

    useEffect(() => {
        let targetPos;
        let lookTarget;
        let targetFov = 56;

        if (viewMode === "seat") {
            const view = getSeatCameraView(activeViewingSeatId);
            targetPos = view.cameraPosition;
            listener.current = targetPos;
            lookTarget = view.targetPosition;
            targetFov = view.fov;
        } else if (viewMode === "theatre") {
            targetPos = CAMERA_PRESETS.theatre.cameraPosition;
            lookTarget = CAMERA_PRESETS.theatre.targetPosition;
            targetFov = CAMERA_PRESETS.theatre.fov;
        } else if (viewMode === "side") {
            targetPos = CAMERA_PRESETS.side.cameraPosition;
            lookTarget = CAMERA_PRESETS.side.targetPosition;
            targetFov = CAMERA_PRESETS.side.fov;
        } else {
            targetPos = CAMERA_PRESETS.focus.cameraPosition;
            lookTarget = CAMERA_PRESETS.focus.targetPosition;
            targetFov = CAMERA_PRESETS.focus.fov;
        }

        // Fit the screen horizontally even when the viewport is portrait.
        const distance = Math.hypot(...targetPos.map((v,i) => v - lookTarget[i]));
        const fit = 2 * Math.atan(7.95 / distance * size.height / Math.max(1,size.width)) * 180 / Math.PI;
        targetFov = Math.min(132, Math.max(targetFov, fit));
        targetLookOffset.current = { yaw: 0, pitch: 0 };
        transition.current = {
            from: camera.position.clone(), to: new THREE.Vector3(...targetPos),
            startTarget: currentTarget.current.clone(), endTarget: new THREE.Vector3(...lookTarget),
            startFov: camera.fov, targetFov,
            start: performance.now(), duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 750
        };
    }, [activeViewingSeatId, viewMode, camera, size.width, size.height]);

    useEffect(() => {
        const canvas = gl.domElement;
        let drag = null;
        let lastTap = null;

        function start(event) {
            if (drag || !event.isPrimary || event.button !== 0) return;
            const { pointerId, clientX: x, clientY: y } = event;
            canvas.setPointerCapture(pointerId);
            drag = { pointerId, x, y, distance: 0 };
        }

        function move(event) {
            if (event.pointerId !== drag?.pointerId) return;
            const dx = event.clientX - drag.x;
            const dy = event.clientY - drag.y;
            drag.x = event.clientX;
            drag.y = event.clientY;
            drag.distance += Math.hypot(dx, dy);

            // A thumb swipe should turn comfortably on narrow screens.
            const touch = event.pointerType === "touch";
            const speed = touch ? Math.min(.009, Math.PI / canvas.clientWidth) : .0038;
            const look = targetLookOffset.current;
            look.yaw -= dx * speed * (is360Active ? 1 : .6);
            look.pitch = THREE.MathUtils.clamp(look.pitch - dy * (touch ? .004 : .0038), -.55, .55);
            if (!is360Active && (viewMode === "seat" || viewMode === "focus")) {
                look.yaw = THREE.MathUtils.clamp(look.yaw, -.95, .95);
            }
        }

        function end(event) {
            if (event.pointerId !== drag?.pointerId) return;
            if (event.type === "pointerup" && drag.distance < 8) {
                if (lastTap && event.timeStamp - lastTap.time < 350 &&
                    Math.hypot(drag.x - lastTap.x, drag.y - lastTap.y) < 35) {
                    targetLookOffset.current = { yaw: 0, pitch: 0 };
                    lastTap = null;
                } else {
                    lastTap = { time: event.timeStamp, x: drag.x, y: drag.y };
                }
            } else lastTap = null;
            drag = null;
        }

        const events = { pointerdown: start, pointermove: move, pointerup: end,
            pointercancel: end, lostpointercapture: end };
        for (const [type, handler] of Object.entries(events)) canvas.addEventListener(type, handler);
        return () => {
            if (drag && canvas.hasPointerCapture(drag.pointerId)) canvas.releasePointerCapture(drag.pointerId);
            for (const [type, handler] of Object.entries(events)) canvas.removeEventListener(type, handler);
        };
    }, [gl, is360Active, viewMode]);

    const vectors = useRef([new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3(0,1,0)]);
    useFrame((_, delta) => {
        const move = transition.current;
        if (move) {
            const progress = Math.min(1, (performance.now()-move.start)/move.duration);
            const t = progress*progress*(3-2*progress);
            camera.position.lerpVectors(move.from,move.to,t);
            currentTarget.current.lerpVectors(move.startTarget,move.endTarget,t);
            camera.fov = THREE.MathUtils.lerp(move.startFov,move.targetFov,t);
            camera.updateProjectionMatrix();
            if (progress === 1) transition.current = null;
        }
        const response = 1 - Math.exp(-16 * delta);
        lookOffset.current.yaw += (targetLookOffset.current.yaw - lookOffset.current.yaw) * response;
        lookOffset.current.pitch += (targetLookOffset.current.pitch - lookOffset.current.pitch) * response;

        const [finalTarget,forward,right,up] = vectors.current;
        forward.copy(currentTarget.current).sub(camera.position);
        const distance = forward.length() || 1;

        forward.applyAxisAngle(up, lookOffset.current.yaw);
        right.crossVectors(forward, up).normalize();
        if (right.lengthSq() > 0.0001) {
            forward.applyAxisAngle(right, lookOffset.current.pitch);
        }

        finalTarget.copy(camera.position).add(forward.normalize().multiplyScalar(distance));
        camera.lookAt(finalTarget);
        if (listener.current) orientAudience(listener.current, forward);
    });

    return null;
}
