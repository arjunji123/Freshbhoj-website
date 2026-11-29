import * as THREE from 'three';
import {
  evaluateFollicleMask,
  evaluateGroomFlow,
  sculptMascotPosition,
} from './mascotMath';

export type MascotMood = 'idle' | 'happy' | 'excited' | 'curious';

export interface MascotCreatureHandle {
  root: THREE.Group;
  bodyMesh: THREE.Mesh;
  bodyGeometry: THREE.BufferGeometry;
  skinMaterial: THREE.MeshStandardMaterial;
  velocity: THREE.Vector3;
  triggerBoop: (intensity?: number) => void;
  setMood: (mood: MascotMood) => void;
  update: (dt: number, pointerNDC: THREE.Vector2 | null) => void;
  dispose: () => void;
}

export function createMascotBodyGeometry(
  widthSegments = 48,
  heightSegments = 36
): THREE.BufferGeometry {
  const geom = new THREE.SphereGeometry(1.0, widthSegments, heightSegments);
  const posAttr = geom.attributes.position as THREE.BufferAttribute;
  const count = posAttr.count;

  for (let i = 0; i < count; i++) {
    const u = posAttr.getX(i);
    const v = posAttr.getY(i);
    const w = posAttr.getZ(i);
    const [sx, sy, sz] = sculptMascotPosition(u, v, w);
    posAttr.setXYZ(i, sx, sy, sz);
  }

  geom.computeVertexNormals();

  const normAttr = geom.attributes.normal as THREE.BufferAttribute;
  const follicleMaskArray = new Float32Array(count);
  const groomTangentArray = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const nx = normAttr.getX(i);
    const ny = normAttr.getY(i);
    const nz = normAttr.getZ(i);

    follicleMaskArray[i] = evaluateFollicleMask(x, y, z);
    const [tx, ty, tz] = evaluateGroomFlow(x, y, z, nx, ny, nz);
    groomTangentArray[i * 3] = tx;
    groomTangentArray[i * 3 + 1] = ty;
    groomTangentArray[i * 3 + 2] = tz;
  }

  geom.setAttribute('aFollicleMask', new THREE.BufferAttribute(follicleMaskArray, 1));
  geom.setAttribute('aGroomTangent', new THREE.BufferAttribute(groomTangentArray, 3));

  return geom;
}

/**
 * Creates a cupped 3D botanical mint leaf geometry for the FreshBhoj crown sprout.
 */
function createMintLeafGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.17, 16, 12);
  geo.scale(1.55, 0.14, 0.72);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const ly = pos.getY(i);
    const lz = pos.getZ(i);
    // Taper tip + gentle natural arch + concave leaf cupping
    const taper = Math.max(0.25, 1.0 - Math.max(0, lx) * 1.4);
    const arch = -Math.pow(lx / 0.26, 2.0) * 0.045 + Math.abs(lz) * 0.18;
    pos.setXYZ(i, lx + 0.22, ly + arch, lz * taper);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createMascotCreature(
  widthSegments = 48,
  heightSegments = 36,
  initialBaseColor = '#0C4A38'
): MascotCreatureHandle {
  const root = new THREE.Group();
  root.name = 'BhojiMascot';

  const disposableGeometries: THREE.BufferGeometry[] = [];
  const disposableMaterials: THREE.Material[] = [];

  const bodyGeometry = createMascotBodyGeometry(widthSegments, heightSegments);
  disposableGeometries.push(bodyGeometry);

  const skinMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialBaseColor).multiplyScalar(0.65),
    roughness: 0.78,
    metalness: 0.04,
  });
  disposableMaterials.push(skinMaterial);

  const bodyMesh = new THREE.Mesh(bodyGeometry, skinMaterial);
  bodyMesh.name = 'MascotBody';
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  root.add(bodyMesh);

  // Face Group: Eyes, Catchlights, Blush, Nose, Smile
  const faceGroup = new THREE.Group();
  faceGroup.name = 'MascotFace';
  root.add(faceGroup);

  const eyeMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#FFFFFF'),
    emissive: new THREE.Color('#F2FBF7'),
    emissiveIntensity: 0.28,
    roughness: 0.28,
    metalness: 0.0,
  });
  const pupilMaterial = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#070D0B'),
  });
  const highlightMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
  disposableMaterials.push(eyeMaterial, pupilMaterial, highlightMat);

  const eyeballGeo = new THREE.SphereGeometry(0.168, 24, 18);
  eyeballGeo.scale(0.94, 1.12, 0.68);
  const pupilGeo = new THREE.SphereGeometry(0.096, 20, 16);
  pupilGeo.scale(0.92, 1.08, 0.44);
  const catchlightMainGeo = new THREE.SphereGeometry(0.026, 12, 10);
  catchlightMainGeo.scale(1.0, 1.15, 0.35);
  disposableGeometries.push(eyeballGeo, pupilGeo, catchlightMainGeo);

  const eyes: Array<{
    pivot: THREE.Group;
    pupil: THREE.Mesh;
    catchlightMain: THREE.Mesh;
    side: number;
  }> = [];

  for (const side of [-1, 1]) {
    const eyePivot = new THREE.Group();
    eyePivot.position.set(side * 0.31, 0.16, 0.96);
    eyePivot.rotation.y = side * 0.20;
    eyePivot.rotation.x = -0.05;

    const eyeball = new THREE.Mesh(eyeballGeo, eyeMaterial);
    eyePivot.add(eyeball);

    const pupil = new THREE.Mesh(pupilGeo, pupilMaterial);
    pupil.position.set(0, 0.0, 0.078);
    eyePivot.add(pupil);

    const catchlightMain = new THREE.Mesh(catchlightMainGeo, highlightMat);
    catchlightMain.position.set(-side * 0.028, 0.036, 0.118);
    eyePivot.add(catchlightMain);

    faceGroup.add(eyePivot);
    eyes.push({ pivot: eyePivot, pupil, catchlightMain, side });
  }

  // Warm Coral-Mango Cheek Blush (appetizing contrast against FreshBhoj green!)
  const blushMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#FF8A65'),
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const blushGeo = new THREE.SphereGeometry(0.115, 16, 12);
  blushGeo.scale(1.38, 0.74, 0.34);
  disposableMaterials.push(blushMat);
  disposableGeometries.push(blushGeo);

  for (const side of [-1, 1]) {
    const blush = new THREE.Mesh(blushGeo, blushMat);
    blush.position.set(side * 0.50, 0.0, 0.98);
    blush.rotation.y = side * 0.34;
    blush.rotation.z = -side * 0.1;
    faceGroup.add(blush);
  }

  // Cute Mango-Coral Nose Bean + W-Smile
  const noseMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#FF9F68'),
    roughness: 0.30,
  });
  const noseGeo = new THREE.SphereGeometry(0.050, 16, 12);
  noseGeo.scale(1.32, 0.88, 0.78);
  const nose = new THREE.Mesh(noseGeo, noseMat);
  nose.position.set(0, 0.068, 1.08);
  faceGroup.add(nose);
  disposableMaterials.push(noseMat);
  disposableGeometries.push(noseGeo);

  const mouthMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#041D14') });
  const arcGeo = new THREE.TorusGeometry(0.052, 0.015, 8, 18, Math.PI * 0.92);
  disposableMaterials.push(mouthMat);
  disposableGeometries.push(arcGeo);

  for (const side of [-1, 1]) {
    const arc = new THREE.Mesh(arcGeo, mouthMat);
    arc.position.set(side * 0.048, 0.022, 1.072);
    arc.rotation.x = Math.PI + 0.14;
    arc.rotation.y = side * 0.14;
    faceGroup.add(arc);
  }

  // Signature FreshBhoj Mint Leaf Sprout Crest on Crown (3-part composite detail)
  const sproutPivot = new THREE.Group();
  sproutPivot.name = 'FreshBhojMintSprout';
  sproutPivot.position.set(0, 1.02, 0.08);

  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.06, 0),
    new THREE.Vector3(0.015, 0.16, 0.02),
    new THREE.Vector3(-0.01, 0.34, 0.03),
  ]);
  const stemGeo = new THREE.TubeGeometry(stemCurve, 10, 0.026, 8, false);
  const stemMat = new THREE.MeshStandardMaterial({
    color: '#12865F',
    roughness: 0.44,
    metalness: 0.05,
  });
  const stemMesh = new THREE.Mesh(stemGeo, stemMat);
  sproutPivot.add(stemMesh);

  const leafGeo = createMintLeafGeometry();
  const leafBrightMat = new THREE.MeshStandardMaterial({
    color: '#34C98A',
    roughness: 0.30,
    metalness: 0.06,
  });
  const leafLimeMat = new THREE.MeshStandardMaterial({
    color: '#C6F432',
    roughness: 0.28,
    metalness: 0.05,
  });

  const rightLeaf = new THREE.Mesh(leafGeo, leafBrightMat);
  rightLeaf.position.set(-0.01, 0.32, 0.03);
  rightLeaf.scale.setScalar(1.12);
  rightLeaf.rotation.set(0.18, -0.22, 0.44);
  sproutPivot.add(rightLeaf);

  const leftLeaf = new THREE.Mesh(leafGeo, leafLimeMat);
  leftLeaf.position.set(-0.01, 0.29, 0.02);
  leftLeaf.scale.setScalar(0.95);
  leftLeaf.rotation.set(-0.14, Math.PI + 0.28, 0.48);
  sproutPivot.add(leftLeaf);

  root.add(sproutPivot);
  disposableGeometries.push(stemGeo, leafGeo);
  disposableMaterials.push(stemMat, leafBrightMat, leafLimeMat);

  // Physics & animation state (zero-GC pre-allocated helpers)
  let time = 0;
  let blinkTimer = 0;
  let nextBlink = 2.6;
  let boopImpulse = 0;
  let boopPhase = 0;
  let currentMood: MascotMood = 'idle';
  let moodTimer = 0;

  const targetLook = new THREE.Vector2(0, 0);
  const currentLook = new THREE.Vector2(0, 0);
  const velocity = new THREE.Vector3(0, 0, 0);

  function triggerBoop(intensity = 1.0) {
    boopImpulse = Math.max(boopImpulse, intensity);
    boopPhase = 0;
  }

  function setMood(mood: MascotMood) {
    currentMood = mood;
    moodTimer = mood === 'idle' ? 0 : 2.8;
    if (mood === 'excited' || mood === 'happy') {
      triggerBoop(mood === 'excited' ? 1.05 : 0.65);
    }
  }

  function update(dt: number, pointerNDC: THREE.Vector2 | null) {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
    time += safeDt;

    if (moodTimer > 0) {
      moodTimer = Math.max(0, moodTimer - safeDt);
      if (moodTimer === 0) currentMood = 'idle';
    }

    if (pointerNDC) {
      targetLook.set(pointerNDC.x * 0.35, pointerNDC.y * 0.25);
    }
    currentLook.lerp(targetLook, Math.min(1.0, safeDt * 7.5));

    if (boopImpulse > 0.001) {
      boopPhase += safeDt * 13.5;
      boopImpulse *= Math.exp(-safeDt * 3.6);
    } else {
      boopImpulse = 0;
    }

    const breath = Math.sin(time * 2.3) * 0.032;
    const swayX = Math.sin(time * 1.35) * 0.055 + currentLook.x * 0.14;
    const jumpY =
      Math.sin(time * 2.3) * 0.04 +
      Math.abs(Math.sin(boopPhase)) * boopImpulse * 0.28;
    const squash =
      1.0 + breath + Math.cos(boopPhase * 2.0) * boopImpulse * 0.13;

    const prevX = root.position.x;
    const prevY = root.position.y;
    const prevZ = root.position.z;

    const curiousTilt = currentMood === 'curious' ? 0.22 : 0.0;

    root.position.set(swayX, jumpY, 0);
    root.scale.set(1.0 / Math.sqrt(squash), squash, 1.0 / Math.sqrt(squash));
    root.rotation.y = currentLook.x * 0.36 + Math.sin(time * 0.9) * 0.075;
    root.rotation.x = -currentLook.y * 0.22 + Math.cos(time * 1.8) * 0.035;
    root.rotation.z =
      -swayX * 0.32 +
      curiousTilt +
      Math.sin(boopPhase) * boopImpulse * 0.16;

    // Mint sprout springy secondary bobbing
    sproutPivot.rotation.z = -root.rotation.z * 0.65 + Math.sin(time * 3.2) * 0.08;
    sproutPivot.rotation.x = Math.cos(time * 2.7) * 0.07 + boopImpulse * 0.22;

    velocity.set(
      (root.position.x - prevX) / safeDt,
      (root.position.y - prevY) / safeDt,
      (root.position.z - prevZ) / safeDt
    );

    // Blinking & happy squint
    blinkTimer += safeDt;
    let blinkScaleY = 1.0;
    if (blinkTimer > nextBlink) {
      const blinkProgress = (blinkTimer - nextBlink) / 0.16;
      if (blinkProgress < 1.0) {
        blinkScaleY = Math.max(0.08, Math.abs(Math.cos(blinkProgress * Math.PI)));
      } else {
        blinkTimer = 0;
        nextBlink = 2.4 + Math.random() * 2.4;
      }
    }
    if (boopImpulse > 0.25) {
      blinkScaleY = Math.min(blinkScaleY, 0.2);
    }

    for (const eye of eyes) {
      eye.pivot.scale.y = blinkScaleY;
      eye.pupil.position.x = currentLook.x * 0.036;
      eye.pupil.position.y = currentLook.y * 0.03;
      eye.catchlightMain.position.x = -eye.side * 0.028 + currentLook.x * 0.036;
      eye.catchlightMain.position.y = 0.036 + currentLook.y * 0.03;
    }
  }

  function dispose() {
    disposableGeometries.forEach((g) => g.dispose());
    disposableMaterials.forEach((m) => m.dispose());
  }

  return {
    root,
    bodyMesh,
    bodyGeometry,
    skinMaterial,
    velocity,
    triggerBoop,
    setMood,
    update,
    dispose,
  };
}
