import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import type { QualidadeConfig } from "@/lib/locadora/qualidade";

const VignetteShader = {
  uniforms: {
    tDiffuse: { value: null },
    darkness: { value: 0.24 },
    offset: { value: 1.04 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float darkness;
    uniform float offset;
    varying vec2 vUv;
    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec2 uv = (vUv - vec2(0.5)) * vec2(offset);
      float vig = clamp(1.0 - dot(uv, uv) * darkness, 0.55, 1.0);
      gl_FragColor = vec4(texel.rgb * vig, texel.a);
    }
  `,
};

export interface RendererBundle {
  renderer: THREE.WebGLRenderer;
  width: number;
  height: number;
  requestRender: () => void;
  setupPipeline: (scene: THREE.Scene, camera: THREE.Camera) => void;
  renderFrame: (scene: THREE.Scene, camera: THREE.Camera) => void;
  setFrameHandler: (fn: (dt: number) => boolean) => void;
  dispose: () => void;
}

/**
 * Cria o WebGLRenderer, EffectComposer (conforme nível de qualidade),
 * laço sob demanda e medição de FPS em tempo real para rebaixamento automático.
 */
export function createRenderer(
  container: HTMLElement,
  qualidade: QualidadeConfig,
  callbacks: {
    onResize: (width: number, height: number) => void;
    onFpsSample?: (fps: number) => void;
    onContextLost?: () => void;
  },
): RendererBundle {
  while (container.firstChild) {
    container.removeChild(container.firstChild);
  }

  let disposed = false;
  let rafId = 0;
  let renderScheduled = false;
  let lastTime = performance.now();
  let frameHandler: ((dt: number) => boolean) | null = null;
  let composer: EffectComposer | null = null;
  let composerRT: THREE.WebGLRenderTarget | null = null;
  let gtaoPass: GTAOPass | null = null;
  let bloomPass: UnrealBloomPass | null = null;

  const fpsWindow: number[] = [];
  let lastFpsReport = performance.now();

  const renderer = new THREE.WebGLRenderer({
    antialias: qualidade.nivel !== "economica",
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qualidade.maxPixelRatio));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.93;
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = qualidade.shadows;
  if (qualidade.shadows) {
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;
  renderer.setSize(width, height, false);
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  renderer.domElement.style.display = "block";
  renderer.domElement.setAttribute("aria-label", "Cena 3D da Locadora Japonesa");
  container.appendChild(renderer.domElement);

  const onWebglContextLost = (e: Event) => {
    e.preventDefault();
    callbacks.onContextLost?.();
  };
  renderer.domElement.addEventListener("webglcontextlost", onWebglContextLost);

  const tick = (now: number) => {
    renderScheduled = false;
    if (disposed || document.hidden) return;
    const rawDeltaMs = now - lastTime;
    const dt = Math.min(0.1, Math.max(0.001, rawDeltaMs / 1000));
    lastTime = now;

    if (rawDeltaMs > 0 && rawDeltaMs < 250) {
      fpsWindow.push(1000 / rawDeltaMs);
      if (fpsWindow.length > 45) fpsWindow.shift();
      if (
        callbacks.onFpsSample &&
        fpsWindow.length >= 25 &&
        now - lastFpsReport > 2000
      ) {
        const avg = fpsWindow.reduce((a, b) => a + b, 0) / fpsWindow.length;
        lastFpsReport = now;
        callbacks.onFpsSample(avg);
      }
    }

    const keepAnimating = frameHandler ? frameHandler(dt) : false;
    if (keepAnimating) requestRender();
  };

  const requestRender = () => {
    if (disposed || document.hidden || renderScheduled) return;
    renderScheduled = true;
    rafId = window.requestAnimationFrame(tick);
  };

  const onVisibilityChange = () => {
    if (document.hidden) {
      if (renderScheduled) {
        window.cancelAnimationFrame(rafId);
        renderScheduled = false;
      }
    } else {
      lastTime = performance.now();
      requestRender();
    }
  };

  const resizeObserver = new ResizeObserver((entries) => {
    const entry = entries[0];
    if (!entry || disposed) return;
    const w = Math.max(1, Math.round(entry.contentRect.width));
    const h = Math.max(1, Math.round(entry.contentRect.height));
    renderer.setSize(w, h, false);
    if (composer) composer.setSize(w, h);
    if (gtaoPass) {
      gtaoPass.setSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
    }
    if (bloomPass) bloomPass.setSize(w, h);
    callbacks.onResize(w, h);
    requestRender();
  });

  resizeObserver.observe(container);
  document.addEventListener("visibilitychange", onVisibilityChange);

  const disposePipeline = () => {
    if (gtaoPass) {
      gtaoPass.dispose();
      gtaoPass = null;
    }
    if (composer) {
      composer.dispose();
      composer = null;
    }
    if (composerRT) {
      composerRT.dispose();
      composerRT = null;
    }
    bloomPass = null;
  };

  return {
    renderer,
    width,
    height,
    requestRender,
    setupPipeline: (scene, camera) => {
      disposePipeline();
      if (qualidade.postProcessing === "none") {
        renderer.info.autoReset = true;
        return;
      }

      const cw = container.clientWidth || width;
      const ch = container.clientHeight || height;

      // Acumula draw calls de todos os passes do composer por quadro
      renderer.info.autoReset = false;

      // Render target HalfFloat preserva valores HDR (> 1.0) para bloom seletivo apenas na TV
      composerRT = new THREE.WebGLRenderTarget(cw, ch, {
        type: THREE.HalfFloatType,
        samples: renderer.capabilities.isWebGL2 ? 4 : 0,
      });
      composer = new EffectComposer(renderer, composerRT);
      composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qualidade.maxPixelRatio));
      composer.setSize(cw, ch);
      composer.addPass(new RenderPass(scene, camera));

      if (qualidade.screenSpaceAO) {
        const aoW = Math.max(1, Math.floor(cw * 0.5));
        const aoH = Math.max(1, Math.floor(ch * 0.5));
        gtaoPass = new GTAOPass(scene, camera, aoW, aoH);
        gtaoPass.output = GTAOPass.OUTPUT.Default;
        gtaoPass.blendIntensity = 0.52;
        gtaoPass.updateGtaoMaterial({
          radius: 0.34,
          distanceExponent: 1.75,
          thickness: 0.85,
          distanceFallOff: 0.9,
          scale: 1.0,
          samples: 12,
        });
        gtaoPass.updatePdMaterial({
          lumaPhi: 8,
          depthPhi: 2,
          normalPhi: 3,
          radius: 3,
          rings: 2,
          samples: 8,
        });
        composer.addPass(gtaoPass);
      }

      if (qualidade.postProcessing === "full") {
        // Threshold 1.45 garante bloom apenas na TV ativa e LED HDR (zero halo em capas brancas)
        bloomPass = new UnrealBloomPass(
          new THREE.Vector2(cw, ch),
          0.16,
          0.45,
          1.45,
        );
        composer.addPass(bloomPass);
      }

      composer.addPass(new ShaderPass(VignetteShader));
      // OutputPass encerra a cadeia aplicando ACESFilmicToneMapping + sRGB
      composer.addPass(new OutputPass());
    },
    renderFrame: (scene, camera) => {
      if (composer) {
        renderer.info.reset();
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
    },
    setFrameHandler: (fn) => {
      frameHandler = fn;
    },
    dispose: () => {
      disposed = true;
      frameHandler = null;
      if (renderScheduled) window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      renderer.domElement.removeEventListener("webglcontextlost", onWebglContextLost);
      disposePipeline();
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
