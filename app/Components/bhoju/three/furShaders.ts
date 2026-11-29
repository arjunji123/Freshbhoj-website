// Lightweight Physical Hair BSDF (Kajiya-Kay Dual-Specular + TT Rim Scatter + Follicle AO)
// Optimized for instant compilation and 60 FPS across desktop, mobile, and embedded web views.

const COMMON_HAIR_BSDF_GLSL = /* glsl */ `
  uniform vec3 uBaseColor;
  uniform vec3 uTipColor;
  uniform float uRoughness;
  uniform float uSpecular;
  uniform float uFurDensity;
  uniform vec3 uKeyLightDir;
  uniform vec3 uKeyLightColor;
  uniform float uKeyLightIntensity;
  uniform vec3 uRimLightDir;
  uniform vec3 uRimLightColor;
  uniform float uRimIntensity;
  uniform float uAmbientIntensity;
  uniform vec3 uEnvSkyColor;
  uniform vec3 uEnvGroundColor;

  vec3 shiftTangent(vec3 T, vec3 N, float shift) {
    return normalize(T + N * shift);
  }

  float hairSpecularLobe(vec3 T, vec3 N, vec3 V, vec3 L, float roughness) {
    vec3 H = normalize(L + V + vec3(1e-6));
    float dotTH = clamp(dot(T, H), -1.0, 1.0);
    float sinTH = sqrt(max(1e-5, 1.0 - dotTH * dotTH));
    float hemiVis = smoothstep(-0.25, 0.15, dot(N, L));
    float exponent = mix(180.0, 12.0, clamp(roughness * roughness, 0.0, 1.0));
    float normFactor = (exponent + 2.0) / 8.0;
    return hemiVis * pow(sinTH, exponent) * normFactor * 0.09;
  }

  vec3 evaluatePhysicalHairShading(
    vec3 worldPos,
    vec3 surfNormal,
    vec3 hairTangent,
    float h,
    float strandSeed,
    float combSheen
  ) {
    vec3 N = normalize(surfNormal);
    vec3 T = normalize(hairTangent);
    vec3 V = normalize(cameraPosition - worldPos);
    vec3 L = normalize(uKeyLightDir);
    vec3 Lrim = normalize(uRimLightDir);

    float rootTipMix = smoothstep(0.06, 0.92, pow(h, 0.82));
    vec3 strandTint = mix(vec3(0.93), vec3(1.07), fract(strandSeed * 13.37));
    vec3 albedo = mix(uBaseColor, uTipColor, rootTipMix) * strandTint;

    float follicleAO = mix(0.28, 1.0, pow(clamp(h, 0.0, 1.0), 0.72));

    float NdotL = dot(N, L);
    float opticalDepth = (1.0 - h) * (0.42 + 0.52 * uFurDensity) / max(0.25, NdotL * 0.5 + 0.58);
    float deepShadow = exp(-opticalDepth * 1.32);
    float wrapDiffuse = clamp((NdotL + 0.48) / 1.48, 0.0, 1.0);

    float sheenBoost = 1.0 + combSheen * 0.35;
    vec3 tPrimary = shiftTangent(T, N, -0.16 + (strandSeed - 0.5) * 0.05);
    float specR = hairSpecularLobe(tPrimary, N, V, L, uRoughness) * uSpecular * sheenBoost;
    vec3 colorR = specR * uKeyLightColor * mix(vec3(1.0), albedo, 0.18);

    vec3 tSecondary = shiftTangent(T, N, 0.24 + (strandSeed - 0.5) * 0.08);
    float specTRT = hairSpecularLobe(tSecondary, N, V, L, min(1.0, uRoughness * 1.32)) * uSpecular * 0.78;
    vec3 colorTRT = specTRT * mix(albedo, uTipColor, 0.65) * uKeyLightColor * 1.45;

    float forwardKey = pow(clamp(dot(V, -L + N * 0.35), 0.0, 1.0), 3.0);
    float forwardRim = pow(clamp(dot(V, -Lrim + N * 0.4), 0.0, 1.0), 2.3);
    float fresnelRim = pow(1.0 - max(0.0, dot(N, V)), 2.5);
    vec3 scatterTT = (
      forwardKey * uKeyLightColor * 0.34 +
      (forwardRim * 0.72 + fresnelRim * 0.62) * uRimLightColor * uRimIntensity
    ) * mix(uBaseColor, uTipColor, 0.75) * (0.35 + 0.65 * h);

    vec3 hemiFill = mix(uEnvGroundColor, uEnvSkyColor, N.y * 0.5 + 0.5) * uAmbientIntensity;

    vec3 balancedKeyTint = mix(vec3(1.0), uKeyLightColor, 0.52);
    vec3 directDiffuse = albedo * balancedKeyTint * uKeyLightIntensity * wrapDiffuse * deepShadow;
    vec3 directSpec = (colorR + colorTRT) * uKeyLightIntensity * deepShadow * (0.28 + 0.72 * h);
    vec3 ambientTerm = albedo * hemiFill * follicleAO;

    return directDiffuse + directSpec + scatterTT + ambientTerm;
  }
`;

export const SHELL_VERTEX_SHADER = /* glsl */ `
  attribute float aFollicleMask;
  attribute vec3 aGroomTangent;
  attribute float aShellIndex;

  uniform float uFurLength;
  uniform float uClumping;
  uniform float uCurliness;
  uniform float uTime;
  uniform float uWindStrength;
  uniform vec3 uPointerLocalPos;
  uniform float uPointerActive;
  uniform vec3 uInertia;
  uniform float uBoopShockwave;

  varying float vLayerHeight;
  varying float vFollicleMask;
  varying vec3 vLocalPos;
  varying vec3 vWorldPos;
  varying vec3 vSurfNormal;
  varying vec3 vHairTangent;
  varying float vCombSheen;

  void main() {
    float h = clamp(aShellIndex, 0.0, 1.0);
    vLayerHeight = h;
    vFollicleMask = aFollicleMask;
    vLocalPos = position;

    vec3 localNormal = normalize(normal);
    vec3 groomDir = normalize(aGroomTangent);
    vec3 sideDir = normalize(cross(localNormal, groomDir) + vec3(1e-4, 0.0, 0.0));

    vec3 disp = uInertia - localNormal * min(0.0, dot(uInertia, localNormal));
    if (uBoopShockwave > 0.01) {
      float waveFront = (1.0 - uBoopShockwave) * 2.2;
      float dFront = abs(distance(localNormal, vec3(0.0, 0.1, 0.98)) - waveFront);
      if (dFront < 0.48) {
        float ripple = (1.0 - dFront / 0.48) * uBoopShockwave;
        vec3 radial = normalize(localNormal - vec3(0.0, 0.1, 0.98) + vec3(0.0, 1e-4, 0.0));
        disp += radial * ripple * 1.15;
      }
    }

    float bendFactor = pow(h, 1.45);
    vec3 windWave = vec3(
      sin(position.y * 3.6 + position.x * 2.1 + uTime * 3.1) * 0.24,
      cos(position.x * 3.4 + position.z * 1.8 + uTime * 2.5) * 0.11,
      cos(position.z * 3.6 - position.y * 1.9 - uTime * 2.8) * 0.22
    ) * uWindStrength;

    vec3 pointerPush = vec3(0.0);
    vCombSheen = 0.0;
    if (uPointerActive > 0.5) {
      float pDist = distance(position, uPointerLocalPos);
      if (pDist < 0.72) {
        float falloff = pow(1.0 - pDist / 0.72, 1.5);
        vec3 away = normalize(position - uPointerLocalPos + vec3(0.0, 1e-4, 0.0));
        away -= localNormal * dot(away, localNormal);
        pointerPush = away * falloff * 0.92;
        vCombSheen = falloff * 0.85;
      }
    }

    float effectiveLen = uFurLength * aFollicleMask;

    float lockPhase = dot(position, vec3(5.2, 6.0, 4.8));
    float curlFreq = mix(3.0, 7.2, uCurliness);
    float wavePhase = h * curlFreq + lockPhase;
    float smoothEnv = h * h * (3.0 - 2.0 * h);
    float waveAmp = uCurliness * effectiveLen * 0.26 * smoothEnv;
    vec3 waveOffset = (sideDir * sin(wavePhase) + groomDir * (cos(wavePhase) - 1.0) * 0.52) * waveAmp;
    vec3 waveTangent = (sideDir * cos(wavePhase) - groomDir * sin(wavePhase) * 0.52) * (waveAmp * curlFreq);

    vec3 totalOffset =
      localNormal * (h * effectiveLen) +
      groomDir * (bendFactor * effectiveLen * (0.28 + 0.16 * uClumping)) +
      waveOffset +
      (disp * 0.90 + windWave + pointerPush) * bendFactor * effectiveLen;

    vec3 displacedLocal = position + totalOffset;
    vec4 worldPosition = modelMatrix * vec4(displacedLocal, 1.0);
    vWorldPos = worldPosition.xyz;

    vSurfNormal = normalize(mat3(modelMatrix) * localNormal);
    vec3 localHairDir = normalize(
      localNormal * effectiveLen +
      groomDir * (1.45 * pow(max(0.05, h), 0.45) * effectiveLen * 0.34) +
      waveTangent +
      (disp * 0.90 + windWave + pointerPush) * 1.45 * pow(max(0.05, h), 0.45)
    );
    vHairTangent = normalize(mat3(modelMatrix) * localHairDir);

    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

export const SHELL_FRAGMENT_SHADER = /* glsl */ `
  ${COMMON_HAIR_BSDF_GLSL}

  uniform float uClumping;
  uniform float uCurliness;

  varying float vLayerHeight;
  varying float vFollicleMask;
  varying vec3 vLocalPos;
  varying vec3 vWorldPos;
  varying vec3 vSurfNormal;
  varying vec3 vHairTangent;
  varying float vCombSheen;

  vec2 octahedralUV(vec3 n) {
    vec3 d = n / (abs(n.x) + abs(n.y) + abs(n.z) + 1e-6);
    vec2 oct = d.y >= 0.0
      ? d.xz
      : (1.0 - abs(d.zx)) * vec2(d.x >= 0.0 ? 1.0 : -1.0, d.z >= 0.0 ? 1.0 : -1.0);
    return oct * 0.5 + 0.5;
  }

  vec3 hash23(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(443.897, 441.423, 437.195));
    p3 += dot(p3, p3.yzx + 19.19);
    return fract((p3.xxz + p3.yxx) * p3.zyx);
  }

  void main() {
    if (vFollicleMask < 0.04) {
      discard;
    }

    float gridScale = mix(56.0, 96.0, clamp(uFurDensity, 0.0, 1.0));
    vec2 baseUV = octahedralUV(normalize(vLocalPos));
    vec2 warpedUV = baseUV + 0.008 * sin(baseUV.yx * 26.0);
    vec2 sampleUV = warpedUV * gridScale;

    vec2 clumpGrid = warpedUV * (gridScale * 0.24);
    vec2 clumpFract = fract(clumpGrid) - 0.5;
    sampleUV -= clumpFract * (vLayerHeight * uClumping * 1.45);

    vec2 cellId = floor(sampleUV);
    vec2 cellLocal = fract(sampleUV) - 0.5;
    vec3 rand = hash23(cellId);

    float densityFactor = clamp(uFurDensity * 1.12, 0.28, 1.0) * clamp(vFollicleMask * 1.15, 0.0, 1.0);
    float fiberMaxH = mix(0.45, 1.0, rand.z) * densityFactor;
    if (vLayerHeight > fiberMaxH) {
      discard;
    }

    float curlFreq = mix(3.0, 7.2, uCurliness);
    float curlAngle = vLayerHeight * curlFreq + rand.x * 6.28318;
    float smoothEnv = vLayerHeight * vLayerHeight * (3.0 - 2.0 * vLayerHeight);
    float curlRadius = (0.03 * uClumping + 0.11 * uCurliness) * smoothEnv;
    vec2 strandCenter = (rand.xy - 0.5) * 0.22 + vec2(cos(curlAngle), sin(curlAngle)) * curlRadius;
    float distToAxis = length(cellLocal - strandCenter);

    float normH = clamp(vLayerHeight / max(0.15, fiberMaxH), 0.0, 1.0);
    float maxRadius = 0.72 * (1.0 - pow(normH, 1.28));
    if (distToAxis > maxRadius) {
      discard;
    }

    vec3 color = evaluatePhysicalHairShading(
      vWorldPos,
      vSurfNormal,
      vHairTangent,
      vLayerHeight,
      rand.x,
      vCombSheen
    );

    gl_FragColor = vec4(color, 1.0);
  }
`;

export const STRAND_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aRootPos;
  attribute vec3 aRootNormal;
  attribute vec3 aGroomDir;
  attribute vec3 aClumpOffset;
  attribute float aStrandSeed;
  attribute float aMaskValue;

  uniform float uFurLength;
  uniform float uFurDensity;
  uniform float uClumping;
  uniform float uCurliness;
  uniform float uTime;
  uniform float uWindStrength;
  uniform vec3 uPointerLocalPos;
  uniform float uPointerActive;
  uniform vec3 uInertia;
  uniform float uBoopShockwave;
  uniform float uStrandWidthBoost;

  varying float vHeight;
  varying float vRibbonU;
  varying float vStrandSeed;
  varying vec3 vWorldPos;
  varying vec3 vSurfNormal;
  varying vec3 vHairTangent;
  varying float vCombSheen;

  void main() {
    float h = position.y;
    vHeight = h;
    vRibbonU = position.x;
    vStrandSeed = aStrandSeed;

    if (aStrandSeed > uFurDensity || aMaskValue < 0.05) {
      gl_Position = vec4(2.0, 2.0, 2.0, 0.0);
      return;
    }

    vec3 N = normalize(aRootNormal);
    vec3 G = normalize(aGroomDir);
    vec3 sideVec = normalize(cross(N, G) + vec3(1e-4, 0.0, 0.0));

    vec3 disp = uInertia - N * min(0.0, dot(uInertia, N));
    if (uBoopShockwave > 0.01) {
      float waveFront = (1.0 - uBoopShockwave) * 2.2;
      float dFront = abs(distance(N, vec3(0.0, 0.1, 0.98)) - waveFront);
      if (dFront < 0.48) {
        float ripple = (1.0 - dFront / 0.48) * uBoopShockwave;
        vec3 radial = normalize(N - vec3(0.0, 0.1, 0.98) + vec3(0.0, 1e-4, 0.0));
        disp += radial * ripple * 1.15;
      }
    }

    float lenVariation = 0.84 + 0.34 * fract(aStrandSeed * 17.31);
    float totalLen = uFurLength * aMaskValue * lenVariation * 1.15;

    float bend = pow(h, 1.45);
    float smoothEnv = h * h * (3.0 - 2.0 * h);

    vec3 windWave = vec3(
      sin(aRootPos.y * 3.8 + aRootPos.x * 2.1 + uTime * 3.2 + aStrandSeed * 3.14) * 0.28,
      cos(aRootPos.x * 3.4 + aRootPos.z * 1.9 + uTime * 2.6) * 0.13,
      cos(aRootPos.z * 3.6 - aRootPos.y * 1.8 - uTime * 2.9 + aStrandSeed * 3.14) * 0.26
    ) * uWindStrength;

    vec3 pointerPush = vec3(0.0);
    vCombSheen = 0.0;
    if (uPointerActive > 0.5) {
      float pDist = distance(aRootPos, uPointerLocalPos);
      if (pDist < 0.74) {
        float falloff = pow(1.0 - pDist / 0.74, 1.5);
        vec3 away = normalize(aRootPos - uPointerLocalPos + vec3(0.0, 1e-4, 0.0));
        away -= N * dot(away, N);
        pointerPush = away * falloff * 0.98;
        vCombSheen = falloff * 0.85;
      }
    }

    vec3 tuftAnchor = aRootPos + aClumpOffset;
    float coherentPhase = dot(tuftAnchor, vec3(5.2, 6.0, 4.8)) + (fract(aStrandSeed * 43.17) - 0.5) * 0.65;
    float curlFreq = mix(3.0, 7.6, uCurliness);
    float spiralAngle = h * curlFreq + coherentPhase;

    float curlAmp = uCurliness * totalLen * 0.32 * smoothEnv;
    vec3 curlOffset =
      sideVec * (sin(spiralAngle) - sin(coherentPhase)) * curlAmp +
      G * (cos(spiralAngle) - cos(coherentPhase)) * (curlAmp * 0.62);

    vec3 curlTangent =
      (sideVec * cos(spiralAngle) - G * sin(spiralAngle) * 0.62) * (curlAmp * curlFreq);

    vec3 clumpPull = aClumpOffset * (smoothEnv * uClumping * totalLen * 0.65);

    vec3 spineLocal =
      aRootPos +
      N * (h * totalLen * 0.86) +
      G * (bend * totalLen * 0.56) +
      clumpPull +
      curlOffset +
      (disp * 0.96 + windWave + pointerPush) * bend * totalLen;

    vec3 localTangent = normalize(
      N * (totalLen * 0.86) +
      G * (1.45 * pow(max(0.05, h), 0.45) * totalLen * 0.56) +
      clumpPull * 1.15 +
      curlTangent +
      (disp * 0.96 + windWave + pointerPush) * 1.45 * pow(max(0.05, h), 0.45)
    );

    vec3 worldSpine = (modelMatrix * vec4(spineLocal, 1.0)).xyz;
    vec3 worldTangent = normalize(mat3(modelMatrix) * localTangent);
    vSurfNormal = normalize(mat3(modelMatrix) * N);
    vHairTangent = worldTangent;

    vec3 viewDir = normalize(cameraPosition - worldSpine);
    vec3 billboardRight = normalize(cross(worldTangent, viewDir) + vec3(1e-5, 0.0, 0.0));

    float modelScale = length(modelMatrix[0].xyz);
    float baseWidth = 0.0115 * uStrandWidthBoost * (0.85 + 0.35 * (1.0 - uFurDensity)) * modelScale;
    float width = baseWidth * (1.0 - pow(h, 1.15));

    vec3 finalWorld = worldSpine + billboardRight * (position.x * width);
    vWorldPos = finalWorld;

    gl_Position = projectionMatrix * viewMatrix * vec4(finalWorld, 1.0);
  }
`;

export const STRAND_FRAGMENT_SHADER = /* glsl */ `
  ${COMMON_HAIR_BSDF_GLSL}

  varying float vHeight;
  varying float vRibbonU;
  varying float vStrandSeed;
  varying vec3 vWorldPos;
  varying vec3 vSurfNormal;
  varying vec3 vHairTangent;
  varying float vCombSheen;

  void main() {
    vec3 color = evaluatePhysicalHairShading(
      vWorldPos,
      vSurfNormal,
      vHairTangent,
      vHeight,
      vStrandSeed,
      vCombSheen
    );

    float radialDist = abs(vRibbonU);
    float cylinderRoundness = sqrt(max(0.2, 1.0 - radialDist * radialDist * 0.8));
    color *= (0.84 + 0.22 * cylinderRoundness);

    gl_FragColor = vec4(color, 1.0);
  }
`;
