import * as THREE from 'three';
import {
  SHELL_VERTEX_SHADER,
  SHELL_FRAGMENT_SHADER,
  STRAND_VERTEX_SHADER,
  STRAND_FRAGMENT_SHADER,
} from './furShaders';
import { evaluateFollicleMask, evaluateGroomFlow } from './mascotMath';
import type { QualityBudget, SimParams } from '../data/freshbhojBrand';

function createHairBladeTemplateGeometry(segments: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s <= segments; s++) {
    const h = s / segments;
    positions.push(-1.0, h, 0.0);
    positions.push(1.0, h, 0.0);
  }

  for (let s = 0; s < segments; s++) {
    const row0 = s * 2;
    const row1 = row0 + 2;
    indices.push(row0, row0 + 1, row1);
    indices.push(row0 + 1, row1 + 1, row1);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  return geom;
}

export interface FurSystemHandle {
  shellMesh: THREE.Mesh;
  strandMesh: THREE.Mesh;
  sharedUniforms: {
    uFurLength: { value: number };
    uFurDensity: { value: number };
    uClumping: { value: number };
    uCurliness: { value: number };
    uBaseColor: { value: THREE.Color };
    uTipColor: { value: THREE.Color };
    uRoughness: { value: number };
    uSpecular: { value: number };
    uKeyLightDir: { value: THREE.Vector3 };
    uKeyLightColor: { value: THREE.Color };
    uKeyLightIntensity: { value: number };
    uRimLightDir: { value: THREE.Vector3 };
    uRimLightColor: { value: THREE.Color };
    uRimIntensity: { value: number };
    uAmbientIntensity: { value: number };
    uEnvSkyColor: { value: THREE.Color };
    uEnvGroundColor: { value: THREE.Color };
    uTime: { value: number };
    uWindStrength: { value: number };
    uPointerLocalPos: { value: THREE.Vector3 };
    uPointerActive: { value: number };
    uInertia: { value: THREE.Vector3 };
    uBoopShockwave: { value: number };
    uStrandWidthBoost: { value: number };
  };
  updateDensity: (density: number) => void;
  dispose: () => void;
}

export function createFastFurSystem(
  baseGeometry: THREE.BufferGeometry,
  initialParams: SimParams,
  budget: QualityBudget
): FurSystemHandle {
  const maxStrands = budget.strandCount;
  const shellCount = budget.shellCount;

  const sharedUniforms = {
    uFurLength: { value: initialParams.furLength },
    uFurDensity: { value: initialParams.furDensity },
    uClumping: { value: initialParams.clumping },
    uCurliness: { value: initialParams.curliness },
    uBaseColor: { value: new THREE.Color(initialParams.baseColor) },
    uTipColor: { value: new THREE.Color(initialParams.tipColor) },
    uRoughness: { value: initialParams.roughness },
    uSpecular: { value: initialParams.specular },
    uKeyLightDir: { value: new THREE.Vector3(0.6, 0.8, 0.7).normalize() },
    uKeyLightColor: { value: new THREE.Color(initialParams.keyColor) },
    uKeyLightIntensity: { value: initialParams.keyIntensity },
    uRimLightDir: { value: new THREE.Vector3(-0.6, 0.4, -0.85).normalize() },
    uRimLightColor: { value: new THREE.Color(initialParams.rimColor) },
    uRimIntensity: { value: initialParams.rimIntensity },
    uAmbientIntensity: { value: 0.72 },
    uEnvSkyColor: { value: new THREE.Color(initialParams.hemiSkyColor) },
    uEnvGroundColor: { value: new THREE.Color(initialParams.hemiGroundColor) },
    uTime: { value: 0.0 },
    uWindStrength: { value: initialParams.windStrength },
    uPointerLocalPos: { value: new THREE.Vector3(0, 0, 2) },
    uPointerActive: { value: 0.0 },
    uInertia: { value: new THREE.Vector3(0, 0, 0) },
    uBoopShockwave: { value: 0.0 },
    uStrandWidthBoost: { value: budget.isSoftwareGl ? 1.25 : 1.0 },
  };

  // 1. Lightweight Volumetric Shell Geometry
  const shellGeometry = new THREE.InstancedBufferGeometry();
  shellGeometry.index = baseGeometry.index;
  shellGeometry.attributes.position = baseGeometry.attributes.position;
  shellGeometry.attributes.normal = baseGeometry.attributes.normal;
  shellGeometry.attributes.uv = baseGeometry.attributes.uv;
  shellGeometry.attributes.aFollicleMask = baseGeometry.attributes.aFollicleMask;
  shellGeometry.attributes.aGroomTangent = baseGeometry.attributes.aGroomTangent;

  const shellIndices = new Float32Array(shellCount);
  for (let i = 0; i < shellCount; i++) {
    shellIndices[i] = (i + 1) / shellCount;
  }
  shellGeometry.setAttribute('aShellIndex', new THREE.InstancedBufferAttribute(shellIndices, 1));
  shellGeometry.instanceCount = shellCount;

  const shellMaterial = new THREE.ShaderMaterial({
    vertexShader: SHELL_VERTEX_SHADER,
    fragmentShader: SHELL_FRAGMENT_SHADER,
    uniforms: sharedUniforms,
    transparent: false,
    depthWrite: true,
    side: THREE.FrontSide,
  });

  const shellMesh = new THREE.Mesh(shellGeometry, shellMaterial);
  shellMesh.name = 'FreshBhojFurShells';
  shellMesh.frustumCulled = false;
  shellMesh.renderOrder = 1;

  // 2. Fast GPU-Instanced Tapered Hair Strands (4,500 on GPU / 1,200 on Software GL)
  const templateGeo = createHairBladeTemplateGeometry(budget.strandSegments);
  const strandGeometry = new THREE.InstancedBufferGeometry();
  strandGeometry.index = templateGeo.index;
  strandGeometry.attributes.position = templateGeo.attributes.position;

  const posAttr = baseGeometry.attributes.position as THREE.BufferAttribute;
  const normAttr = baseGeometry.attributes.normal as THREE.BufferAttribute;
  const idxAttr = baseGeometry.index!;
  const triCount = idxAttr.count / 3;

  const cumulativeAreas = new Float32Array(triCount);
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const edge1 = new THREE.Vector3();
  const edge2 = new THREE.Vector3();
  const crossVec = new THREE.Vector3();

  let totalArea = 0;
  for (let t = 0; t < triCount; t++) {
    const i0 = idxAttr.getX(t * 3);
    const i1 = idxAttr.getX(t * 3 + 1);
    const i2 = idxAttr.getX(t * 3 + 2);
    vA.fromBufferAttribute(posAttr, i0);
    vB.fromBufferAttribute(posAttr, i1);
    vC.fromBufferAttribute(posAttr, i2);
    edge1.subVectors(vB, vA);
    edge2.subVectors(vC, vA);
    const area = crossVec.crossVectors(edge1, edge2).length() * 0.5;
    totalArea += area;
    cumulativeAreas[t] = totalArea;
  }

  const CLUMP_COUNT = 240;
  const clumpCenters = new Float32Array(CLUMP_COUNT * 3);
  for (let c = 0; c < CLUMP_COUNT; c++) {
    const rArea = ((c + 0.5) / CLUMP_COUNT) * totalArea;
    let lo = 0;
    let hi = triCount - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cumulativeAreas[mid] < rArea) lo = mid + 1;
      else hi = mid;
    }
    const i0 = idxAttr.getX(lo * 3);
    clumpCenters[c * 3] = posAttr.getX(i0);
    clumpCenters[c * 3 + 1] = posAttr.getY(i0);
    clumpCenters[c * 3 + 2] = posAttr.getZ(i0);
  }

  const rootPosArray = new Float32Array(maxStrands * 3);
  const rootNormalArray = new Float32Array(maxStrands * 3);
  const groomDirArray = new Float32Array(maxStrands * 3);
  const clumpOffsetArray = new Float32Array(maxStrands * 3);
  const strandSeedArray = new Float32Array(maxStrands);
  const maskValueArray = new Float32Array(maxStrands);

  let validCount = 0;
  let prngState = 133742;
  const nextRand = () => {
    prngState = (prngState * 1664525 + 1013904223) >>> 0;
    return prngState / 4294967296;
  };

  while (validCount < maxStrands) {
    const targetArea = nextRand() * totalArea;
    let lo = 0;
    let hi = triCount - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cumulativeAreas[mid] < targetArea) lo = mid + 1;
      else hi = mid;
    }

    const i0 = idxAttr.getX(lo * 3);
    const i1 = idxAttr.getX(lo * 3 + 1);
    const i2 = idxAttr.getX(lo * 3 + 2);

    const r1 = Math.sqrt(nextRand());
    const r2 = nextRand();
    const w0 = 1.0 - r1;
    const w1 = r1 * (1.0 - r2);
    const w2 = r1 * r2;

    const px = posAttr.getX(i0) * w0 + posAttr.getX(i1) * w1 + posAttr.getX(i2) * w2;
    const py = posAttr.getY(i0) * w0 + posAttr.getY(i1) * w1 + posAttr.getY(i2) * w2;
    const pz = posAttr.getZ(i0) * w0 + posAttr.getZ(i1) * w1 + posAttr.getZ(i2) * w2;

    const mask = evaluateFollicleMask(px, py, pz);
    if (mask < 0.04) continue;

    let nx = normAttr.getX(i0) * w0 + normAttr.getX(i1) * w1 + normAttr.getX(i2) * w2;
    let ny = normAttr.getY(i0) * w0 + normAttr.getY(i1) * w1 + normAttr.getY(i2) * w2;
    let nz = normAttr.getZ(i0) * w0 + normAttr.getZ(i1) * w1 + normAttr.getZ(i2) * w2;
    const nLen = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1.0;
    nx /= nLen;
    ny /= nLen;
    nz /= nLen;

    const [gx, gy, gz] = evaluateGroomFlow(px, py, pz, nx, ny, nz);

    let nearestIdx = 0;
    let minDistSq = Infinity;
    const startC = Math.floor(((py + 1.1) / 2.2) * (CLUMP_COUNT - 28));
    const searchStart = Math.max(0, Math.min(CLUMP_COUNT - 28, startC));
    for (let c = searchStart; c < searchStart + 28; c++) {
      const dx = clumpCenters[c * 3] - px;
      const dy = clumpCenters[c * 3 + 1] - py;
      const dz = clumpCenters[c * 3 + 2] - pz;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq < minDistSq) {
        minDistSq = dSq;
        nearestIdx = c;
      }
    }

    let cx = clumpCenters[nearestIdx * 3] - px;
    let cy = clumpCenters[nearestIdx * 3 + 1] - py;
    let cz = clumpCenters[nearestIdx * 3 + 2] - pz;
    const dotCN = cx * nx + cy * ny + cz * nz;
    cx -= dotCN * nx;
    cy -= dotCN * ny;
    cz -= dotCN * nz;

    const idx3 = validCount * 3;
    rootPosArray[idx3] = px;
    rootPosArray[idx3 + 1] = py;
    rootPosArray[idx3 + 2] = pz;

    rootNormalArray[idx3] = nx;
    rootNormalArray[idx3 + 1] = ny;
    rootNormalArray[idx3 + 2] = nz;

    groomDirArray[idx3] = gx;
    groomDirArray[idx3 + 1] = gy;
    groomDirArray[idx3 + 2] = gz;

    clumpOffsetArray[idx3] = cx;
    clumpOffsetArray[idx3 + 1] = cy;
    clumpOffsetArray[idx3 + 2] = cz;

    strandSeedArray[validCount] = validCount / maxStrands;
    maskValueArray[validCount] = mask;
    validCount++;
  }

  strandGeometry.setAttribute('aRootPos', new THREE.InstancedBufferAttribute(rootPosArray, 3));
  strandGeometry.setAttribute('aRootNormal', new THREE.InstancedBufferAttribute(rootNormalArray, 3));
  strandGeometry.setAttribute('aGroomDir', new THREE.InstancedBufferAttribute(groomDirArray, 3));
  strandGeometry.setAttribute('aClumpOffset', new THREE.InstancedBufferAttribute(clumpOffsetArray, 3));
  strandGeometry.setAttribute('aStrandSeed', new THREE.InstancedBufferAttribute(strandSeedArray, 1));
  strandGeometry.setAttribute('aMaskValue', new THREE.InstancedBufferAttribute(maskValueArray, 1));
  strandGeometry.instanceCount = Math.floor(maxStrands * initialParams.furDensity);

  const strandMaterial = new THREE.ShaderMaterial({
    vertexShader: STRAND_VERTEX_SHADER,
    fragmentShader: STRAND_FRAGMENT_SHADER,
    uniforms: sharedUniforms,
    transparent: false,
    depthWrite: true,
    side: THREE.DoubleSide,
  });

  const strandMesh = new THREE.Mesh(strandGeometry, strandMaterial);
  strandMesh.name = 'FreshBhojFurStrands';
  strandMesh.frustumCulled = false;
  strandMesh.renderOrder = 2;

  function updateDensity(density: number) {
    const clamped = Math.max(0.1, Math.min(1.0, density));
    sharedUniforms.uFurDensity.value = clamped;
    strandGeometry.instanceCount = Math.floor(maxStrands * clamped);
  }

  function dispose() {
    shellGeometry.dispose();
    shellMaterial.dispose();
    templateGeo.dispose();
    strandGeometry.dispose();
    strandMaterial.dispose();
  }

  return {
    shellMesh,
    strandMesh,
    sharedUniforms,
    updateDensity,
    dispose,
  };
}
