'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ENV_PRESETS,
  getQualityBudget,
  type SimParams,
} from '../data/freshbhojBrand';
import { createMascotCreature, type MascotMood } from '../three/mascotCreature';
import { createFastFurSystem } from '../three/furSystem';

interface MascotViewportProps {
  params: SimParams;
  boopSignal: number;
  moodSignal: { mood: MascotMood; seq: number };
  mascotName: string;
  isWidgetMode?: boolean;
  /** CSS background behind the canvas. Defaults to the environment gradient. */
  background?: string;
  onUserBoop?: () => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createSoftCircleTexture(
  innerRgba: string,
  midRgba: string,
  outerRgba: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0.0, innerRgba);
  grad.addColorStop(0.45, midRgba);
  grad.addColorStop(1.0, outerRgba);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export default function MascotViewport({
  params,
  boopSignal,
  moodSignal,
  mascotName,
  isWidgetMode = false,
  background,
  onUserBoop,
}: MascotViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const paramsRef = useRef<SimParams>(params);
  const onUserBoopRef = useRef(onUserBoop);
  const creatureActionsRef = useRef<{
    triggerBoop: () => void;
    setMood: (m: MascotMood) => void;
    syncFromParams: (p: SimParams) => void;
  } | null>(null);

  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    paramsRef.current = params;
    onUserBoopRef.current = onUserBoop;
  }, [params, onUserBoop]);

  const activeEnv =
    ENV_PRESETS.find((e) => e.id === params.environment) || ENV_PRESETS[0];

  // Sync param changes directly into live Three.js uniforms without remounting WebGL
  useEffect(() => {
    creatureActionsRef.current?.syncFromParams(params);
  }, [params]);

  // Trigger 3D bounce & fur shockwave when parent increments boopSignal
  useEffect(() => {
    if (boopSignal > 0) {
      creatureActionsRef.current?.triggerBoop();
    }
  }, [boopSignal]);

  // Trigger expressive mood pose when AI assistant thinks or replies
  useEffect(() => {
    if (moodSignal.seq > 0) {
      creatureActionsRef.current?.setMood(moodSignal.mood);
    }
  }, [moodSignal]);

  // Mount WebGLRenderer and Three.js scene ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const budget = getQualityBudget(isSoftwareGl, window.devicePixelRatio || 1);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: budget.antialias,
        powerPreference: 'high-performance',
        alpha: true,
      });
    } catch {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reports a WebGL start-up failure, runs once
      setContextLost(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(budget.pixelRatio);
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.shadowMap.enabled = budget.shadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(40, width / Math.max(1, height), 0.1, 60);
    const baseZ = isWidgetMode ? 4.55 : width < 540 ? 6.1 : 5.7;
    camera.position.set(0.0, isWidgetMode ? 0.5 : 0.28, baseZ);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    // Embedded in a scrolling page: leave wheel and vertical swipes to the page.
    controls.enableZoom = !isWidgetMode;
    if (isWidgetMode) renderer.domElement.style.touchAction = 'pan-y';
    controls.minDistance = 2.8;
    controls.maxDistance = 10.5;
    controls.maxPolarAngle = Math.PI * 0.62;
    controls.target.set(0, isWidgetMode ? 0.27 : -0.22, 0);
    controls.update();

    // 3-Point Studio Rig
    const initP = paramsRef.current;
    const keyLight = new THREE.DirectionalLight(initP.keyColor, initP.keyIntensity * 1.35);
    keyLight.castShadow = budget.shadows;
    if (budget.shadows) {
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.camera.left = -2.0;
      keyLight.shadow.camera.right = 2.0;
      keyLight.shadow.camera.top = 2.0;
      keyLight.shadow.camera.bottom = -2.0;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(initP.rimColor, initP.rimIntensity * 1.15);
    rimLight.position.set(-2.2, 1.8, -3.0);
    scene.add(rimLight);

    const hemiLight = new THREE.HemisphereLight(
      initP.hemiSkyColor,
      initP.hemiGroundColor,
      initP.hemiIntensity
    );
    scene.add(hemiLight);

    // Build Composite Mascot + Lightweight Fur System
    const creature = createMascotCreature(
      budget.sphereWidthSegments,
      budget.sphereHeightSegments,
      initP.baseColor
    );
    scene.add(creature.root);

    const furSystem = createFastFurSystem(creature.bodyGeometry, initP, budget);
    creature.root.add(furSystem.shellMesh);
    creature.root.add(furSystem.strandMesh);

    // Grounded Contact Shadow Disc
    const shadowTex = createSoftCircleTexture(
      'rgba(4, 24, 17, 0.62)',
      'rgba(4, 24, 17, 0.25)',
      'rgba(4, 24, 17, 0.0)'
    );
    const shadowGeo = new THREE.CircleGeometry(1.4, 32);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.position.y = -0.94;
    scene.add(shadowMesh);

    // Lightweight Mint & Golden Bokeh Motes
    const moteTex = createSoftCircleTexture(
      'rgba(255, 255, 255, 0.95)',
      'rgba(94, 230, 208, 0.55)',
      'rgba(52, 201, 138, 0.0)'
    );
    const moteCount = isSoftwareGl ? 24 : 56;
    const moteGeo = new THREE.BufferGeometry();
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 5.2;
      motePos[i * 3 + 1] = (Math.random() - 0.3) * 3.2;
      motePos[i * 3 + 2] = (Math.random() - 0.5) * 3.8 - 0.5;
    }
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = new THREE.PointsMaterial({
      color: '#5EE6D0',
      map: moteTex,
      size: 0.048,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let boopShockwave = 0;

    function syncFromParams(p: SimParams) {
      const u = furSystem.sharedUniforms;
      const rad = (p.lightAngle * Math.PI) / 180.0;
      const lx = Math.sin(rad) * 2.8;
      const ly = 2.1;
      const lz = Math.cos(rad) * 2.8;

      keyLight.position.set(lx, ly, lz);
      keyLight.intensity = p.keyIntensity * 1.35;
      keyLight.color.set(p.keyColor);

      rimLight.intensity = p.rimIntensity * 1.15;
      rimLight.color.set(p.rimColor);

      hemiLight.color.set(p.hemiSkyColor);
      hemiLight.groundColor.set(p.hemiGroundColor);
      hemiLight.intensity = p.hemiIntensity;

      u.uKeyLightDir.value.set(lx, ly, lz).normalize();
      u.uKeyLightColor.value.set(p.keyColor);
      u.uKeyLightIntensity.value = p.keyIntensity;
      u.uRimLightColor.value.set(p.rimColor);
      u.uRimIntensity.value = p.rimIntensity;
      u.uEnvSkyColor.value.set(p.hemiSkyColor);
      u.uEnvGroundColor.value.set(p.hemiGroundColor);

      u.uBaseColor.value.set(p.baseColor);
      u.uTipColor.value.set(p.tipColor);
      u.uFurLength.value = p.furLength;
      u.uCurliness.value = p.curliness;
      u.uClumping.value = p.clumping;
      u.uRoughness.value = p.roughness;
      u.uSpecular.value = p.specular;
      u.uWindStrength.value = p.windStrength;
      furSystem.updateDensity(p.furDensity);

      creature.skinMaterial.color.set(p.baseColor).multiplyScalar(0.62);
    }

    syncFromParams(initP);

    creatureActionsRef.current = {
      triggerBoop: () => {
        creature.triggerBoop(1.0);
        boopShockwave = 1.0;
      },
      setMood: (m: MascotMood) => {
        creature.setMood(m);
        if (m === 'excited' || m === 'happy') {
          boopShockwave = 0.85;
        }
      },
      syncFromParams,
    };

    // Interactive Raycasting (restricted to bodyMesh only, never scene.children)
    const raycaster = new THREE.Raycaster();
    const pointerNDC = new THREE.Vector2(0, 0);
    const pointerLocalPos = new THREE.Vector3(0, 0, 2);
    const prevPointerLocalPos = new THREE.Vector3(0, 0, 2);
    const pointerVelocity = new THREE.Vector3(0, 0, 0);
    let isPointerOver = false;
    let downX = 0;
    let downY = 0;
    let lastMoveRaycast = 0;

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNDC.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2.0 - 1.0;
      pointerNDC.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2.0 + 1.0;

      const now = performance.now();
      if (now - lastMoveRaycast < 24) return;
      lastMoveRaycast = now;

      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObject(creature.bodyMesh, false);
      if (hits.length > 0) {
        prevPointerLocalPos.copy(pointerLocalPos);
        pointerLocalPos.copy(hits[0].point);
        creature.root.worldToLocal(pointerLocalPos);
        if (isPointerOver) {
          pointerVelocity.subVectors(pointerLocalPos, prevPointerLocalPos).multiplyScalar(28.0);
        }
        isPointerOver = true;
        renderer.domElement.style.cursor = 'pointer';
      } else {
        isPointerOver = false;
        pointerVelocity.multiplyScalar(0.5);
        renderer.domElement.style.cursor = 'grab';
      }
    };

    // Phones have no hover, so "is the finger on Bhoju?" must be answered at the moment of the touch,
    // not from an earlier pointermove (which a plain tap never produces).
    const tmpNDC = new THREE.Vector2();
    const hitBody = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      tmpNDC.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2.0 - 1.0;
      tmpNDC.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2.0 + 1.0;
      raycaster.setFromCamera(tmpNDC, camera);
      return raycaster.intersectObject(creature.bodyMesh, false).length > 0;
    };

    let downOnBody = false;
    let downIsTouch = false;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
      downIsTouch = e.pointerType !== 'mouse';
      // Touch: refresh pointer state from the touch point itself.
      if (downIsTouch) {
        pointerNDC.x = ((e.clientX - renderer.domElement.getBoundingClientRect().left) / Math.max(1, renderer.domElement.clientWidth)) * 2.0 - 1.0;
        pointerNDC.y = -((e.clientY - renderer.domElement.getBoundingClientRect().top) / Math.max(1, renderer.domElement.clientHeight)) * 2.0 + 1.0;
      }
      downOnBody = hitBody(e.clientX, e.clientY);
      isPointerOver = downOnBody || isPointerOver;
      // Mouse: dragging on Bhoju pets him. Touch: a drag always spins him, a tap boops him.
      if (!downIsTouch && downOnBody) controls.enabled = false;
    };

    const onPointerUp = (e: PointerEvent) => {
      controls.enabled = true;
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      const tapSlop = downIsTouch ? 14 : 6;
      if (dist < tapSlop && downOnBody) {
        creature.triggerBoop(1.0);
        boopShockwave = 1.0;
        onUserBoopRef.current?.();
      }
      downOnBody = false;
      if (downIsTouch) isPointerOver = false;
    };

    // On a phone a finger that starts on Bhoju should spin/boop him, not scroll the page.
    // Fingers that start on the empty background still scroll as usual.
    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t && e.cancelable && hitBody(t.clientX, t.clientY)) e.preventDefault();
    };
    renderer.domElement.addEventListener('touchstart', onTouchStart, { passive: false });

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);

    // ResizeObserver for crisp layout transitions (e.g. toggling side drawer)
    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || 1;
      const h = container.clientHeight || 1;
      camera.aspect = w / h;
      camera.zoom = isWidgetMode ? Math.min(1, camera.aspect / 0.95) : 1;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Pre-allocated zero-GC spring-damper scratch helpers
    let lastTickMs = performance.now();
    const inertiaDisp = new THREE.Vector3(0, 0, 0);
    const inertiaVel = new THREE.Vector3(0, 0, 0);
    const forceTmp = new THREE.Vector3(0, 0, 0);
    let elapsedTime = 0;
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 30);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 30);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const nowMs = performance.now();
      const dt = Math.min(Math.max((nowMs - lastTickMs) / 1000, 0.001), 0.05);
      lastTickMs = nowMs;
      elapsedTime += dt;

      if (!isSoftwareGl) {
        controls.update();
      }

      if (boopShockwave > 0.001) {
        boopShockwave *= Math.exp(-dt * 2.4);
      } else {
        boopShockwave = 0;
      }

      pointerVelocity.multiplyScalar(Math.exp(-dt * 10.0));
      creature.update(dt, pointerNDC);

      // Analytical spring-damper inertia (zero RTT overhead, lively bounce)
      forceTmp.set(0, -0.32, 0);
      forceTmp.addScaledVector(creature.velocity, -2.4);
      if (isPointerOver) {
        forceTmp.addScaledVector(pointerVelocity, 1.25);
      }
      forceTmp.addScaledVector(inertiaDisp, -18.0);
      inertiaVel.addScaledVector(forceTmp, dt);
      inertiaVel.multiplyScalar(Math.exp(-4.0 * dt));
      inertiaDisp.addScaledVector(inertiaVel, dt);
      if (inertiaDisp.lengthSq() > 0.95) {
        inertiaDisp.normalize().multiplyScalar(0.97);
      }

      const u = furSystem.sharedUniforms;
      u.uTime.value = elapsedTime;
      u.uPointerLocalPos.value.copy(pointerLocalPos);
      u.uPointerActive.value = isPointerOver ? 1.0 : 0.0;
      u.uInertia.value.copy(inertiaDisp);
      u.uBoopShockwave.value = boopShockwave;

      // Ground shadow & subtle floating motes
      const shadowScale = 1.0 - creature.root.position.y * 0.42;
      shadowMesh.scale.set(shadowScale, shadowScale, 1.0);
      shadowMesh.position.x = creature.root.position.x * 0.75;
      motes.rotation.y = elapsedTime * 0.045;

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      controls.dispose();
      furSystem.dispose();
      creature.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
      moteGeo.dispose();
      moteMat.dispose();
      moteTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      creatureActionsRef.current = null;
    };
  }, [isWidgetMode]);

  return (
    <div
      className="relative w-full h-full overflow-hidden transition-colors duration-300"
      style={{ background: background ?? activeEnv.bgGradient }}
      data-testid="mascot-viewport"
      data-env={params.environment}
      data-preset={params.presetId}
    >
      <div
        ref={mountRef}
        className="w-full h-full"
        aria-label={`Interactive 3D ${mascotName} mascot viewport — drag to pet or click to boop`}
      />

      {contextLost && (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#07261B]"
          role="status"
        >
          <div className="w-20 h-20 rounded-full bg-[#12865F]/30 border border-[#34C98A]/50 flex items-center justify-center mb-4">
            <span className="font-display text-2xl font-bold text-[#34C98A]">
              {mascotName.slice(0, 1)}
            </span>
          </div>
          <p className="font-display text-lg font-semibold text-[#F2FBF7]">
            3D Viewport Paused
          </p>
          <p className="text-sm text-[#A7F3D0]/80 mt-1 max-w-xs">
            WebGL context is unavailable right now, but {mascotName} AI Assistant is still ready to help you.
          </p>
        </div>
      )}
    </div>
  );
}
