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
    const isDragging = useRef(false);
    const prevPointer = useRef({ x: 0, y: 0 });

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

    // Interactive 360° drag (mouse & touch via pointer events on canvas wrapper so Html occlude="blending" doesn't block)
    useEffect(() => {
        const domElement = gl.domElement.parentNode || gl.domElement;

        const onPointerDown = (e) => {
            if (e.target && e.target.closest && e.target.closest(".cinema-no-drag")) {
                return;
            }
            isDragging.current = true;
            prevPointer.current = { x: e.clientX, y: e.clientY };
        };

        const onPointerMove = (e) => {
            if (!isDragging.current) return;
            const dx = e.clientX - prevPointer.current.x;
            const dy = e.clientY - prevPointer.current.y;
            prevPointer.current = { x: e.clientX, y: e.clientY };

            const sensitivity = is360Active ? 0.0038 : 0.0022;

            targetLookOffset.current.yaw -= dx * sensitivity;
            targetLookOffset.current.pitch -= dy * sensitivity;

            targetLookOffset.current.pitch = Math.max(
                -0.55,
                Math.min(0.55, targetLookOffset.current.pitch)
            );

            if ((viewMode === "seat" || viewMode === "focus") && !is360Active) {
                targetLookOffset.current.yaw = Math.max(
                    -0.95,
                    Math.min(0.95, targetLookOffset.current.yaw)
                );
            }
        };

        const onPointerUp = () => {
            isDragging.current = false;
        };

        domElement.addEventListener("pointerdown", onPointerDown);
        window.addEventListener("pointermove", onPointerMove);
        window.addEventListener("pointerup", onPointerUp);
        window.addEventListener("pointercancel", onPointerUp);

        return () => {
            domElement.removeEventListener("pointerdown", onPointerDown);
            window.removeEventListener("pointermove", onPointerMove);
            window.removeEventListener("pointerup", onPointerUp);
            window.removeEventListener("pointercancel", onPointerUp);
        };
    }, [gl, is360Active, viewMode]);

    const vectors = useRef([new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3(0,1,0)]);
    useFrame(() => {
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
        lookOffset.current.yaw += (targetLookOffset.current.yaw - lookOffset.current.yaw) * 0.14;
        lookOffset.current.pitch += (targetLookOffset.current.pitch - lookOffset.current.pitch) * 0.14;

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
