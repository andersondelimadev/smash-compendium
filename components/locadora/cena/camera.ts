import * as THREE from "three";
import type { FaseLocadora } from "@/lib/locadora/estado";
import { CAMERA_FOV_DEG, clamp, easeInOutCubic, type PoseCamera } from "@/lib/locadora/layout";

export interface CameraController {
  camera: THREE.PerspectiveCamera;
  isTransitioning: () => boolean;
  startTransition: (pose: PoseCamera, duration?: number) => void;
  snapToPose: (pose: PoseCamera) => void;
  setParallaxTarget: (ndcX: number, ndcY: number) => void;
  step: (dt: number, fase: FaseLocadora, elapsedSec: number, ambientAnimations: boolean) => boolean;
}

/** Controla câmera, transições suaves, paralaxe e respiração leve quando ativa. */
export function createCameraController(
  width: number,
  height: number,
  initialPose: PoseCamera,
  prefersReducedMotion: boolean,
): CameraController {
  const camera = new THREE.PerspectiveCamera(
    CAMERA_FOV_DEG,
    width / Math.max(1, height),
    0.1,
    60,
  );
  camera.position.set(...initialPose.position);

  const baseCamPos = new THREE.Vector3(...initialPose.position);
  const camTarget = new THREE.Vector3(...initialPose.target);
  camera.lookAt(camTarget);

  const camAnim = {
    active: false,
    elapsed: 0,
    duration: 0.78,
    fromPos: new THREE.Vector3(...initialPose.position),
    toPos: new THREE.Vector3(...initialPose.position),
    fromTarget: new THREE.Vector3(...initialPose.target),
    toTarget: new THREE.Vector3(...initialPose.target),
  };

  const parallax = { targetX: 0, targetY: 0, currX: 0, currY: 0 };

  return {
    camera,
    isTransitioning: () => camAnim.active,
    startTransition: (pose, duration = 0.78) => {
      camAnim.active = true;
      camAnim.elapsed = 0;
      camAnim.duration = duration;
      camAnim.fromPos.copy(baseCamPos);
      camAnim.toPos.set(...pose.position);
      camAnim.fromTarget.copy(camTarget);
      camAnim.toTarget.set(...pose.target);
    },
    snapToPose: (pose) => {
      baseCamPos.set(...pose.position);
      camTarget.set(...pose.target);
      camera.position.copy(baseCamPos);
      camera.lookAt(camTarget);
    },
    setParallaxTarget: (ndcX, ndcY) => {
      parallax.targetX = clamp(ndcX, -1, 1);
      parallax.targetY = clamp(ndcY, -1, 1);
    },
    step: (dt, fase, elapsedSec, ambientAnimations) => {
      let keepAnimating = false;

      if (camAnim.active) {
        camAnim.elapsed += dt;
        const p = Math.min(1, camAnim.elapsed / camAnim.duration);
        const eased = easeInOutCubic(p);
        baseCamPos.lerpVectors(camAnim.fromPos, camAnim.toPos, eased);
        camTarget.lerpVectors(camAnim.fromTarget, camAnim.toTarget, eased);
        if (p < 1) {
          keepAnimating = true;
        } else {
          camAnim.active = false;
        }
      }

      const wantParallaxX =
        !prefersReducedMotion && fase !== "tv_ligada" ? parallax.targetX * 0.16 : 0;
      const wantParallaxY =
        !prefersReducedMotion && fase !== "tv_ligada" ? parallax.targetY * 0.07 : 0;
      if (
        Math.abs(wantParallaxX - parallax.currX) > 0.001 ||
        Math.abs(wantParallaxY - parallax.currY) > 0.001
      ) {
        parallax.currX += (wantParallaxX - parallax.currX) * Math.min(1, dt * 7);
        parallax.currY += (wantParallaxY - parallax.currY) * Math.min(1, dt * 7);
        keepAnimating = true;
      } else {
        parallax.currX = wantParallaxX;
        parallax.currY = wantParallaxY;
      }

      // Respiração sutil da câmera (somente em Alta/Média sem movimento reduzido, fora de tv_ligada)
      const breatheY =
        ambientAnimations && !prefersReducedMotion && fase !== "tv_ligada"
          ? Math.sin(elapsedSec * 1.15) * 0.012
          : 0;

      camera.position.set(
        baseCamPos.x + parallax.currX,
        baseCamPos.y + parallax.currY + breatheY,
        baseCamPos.z,
      );
      camera.lookAt(camTarget);

      return keepAnimating;
    },
  };
}
