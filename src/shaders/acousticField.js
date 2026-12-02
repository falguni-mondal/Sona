export const orbVertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uBass;
  uniform float uMid;
  uniform float uTreble;
  uniform float uSpeaking;
  uniform float uScroll;
  uniform float uVelocity;

  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vDisplacement;
  varying float vFresnel;

  vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);

    vec3 i  = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);

    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);

    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;

    i = mod(i, 289.0);
    vec4 p = permute(permute(permute(
      i.z + vec4(0.0, i1.z, i2.z, 1.0))
      + i.y + vec4(0.0, i1.y, i2.y, 1.0))
      + i.x + vec4(0.0, i1.x, i2.x, 1.0));

    float n_ = 1.0 / 7.0;
    vec3 ns = n_ * D.wyz - D.xzx;

    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);

    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);

    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);

    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));

    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;

    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);

    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x;
    p1 *= norm.y;
    p2 *= norm.z;
    p3 *= norm.w;

    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }

  void main() {
    vec3 pos = position;

    float slowFlow = snoise(pos * 1.15 + vec3(uTime * 0.22, uScroll * 1.4, -uTime * 0.16));
    float harmonic = snoise(pos * (2.6 + uMid * 1.8) - vec3(0.0, uTime * (0.55 + uSpeaking * 1.4), 0.0));
    float shimmer = sin(pos.y * 14.0 + uTime * 4.5) * cos(pos.x * 11.0 - uTime * 3.2) * uTreble * 0.09;

    float scrollKick = clamp(abs(uVelocity) * 0.025, 0.0, 0.14);
    float displacement =
      slowFlow * (0.14 + uBass * 0.34 + scrollKick) +
      harmonic * (0.045 + uMid * 0.24) +
      shimmer;

    vec3 displaced = pos + normal * displacement;
    vec4 worldPosition = modelMatrix * vec4(displaced, 1.0);

    vec3 viewDir = normalize(cameraPosition - worldPosition.xyz);
    vec3 worldNormal = normalize(mat3(modelMatrix) * normal);

    vNormal = worldNormal;
    vWorldPos = worldPosition.xyz;
    vDisplacement = displacement;
    vFresnel = pow(1.0 - max(dot(viewDir, worldNormal), 0.0), 2.7);

    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

export const orbFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uBass;
  uniform float uMid;
  uniform float uTreble;
  uniform float uSpeaking;
  uniform float uLightMode;

  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vDisplacement;
  varying float vFresnel;

  void main() {
    // Dark studio obsidian palette
    vec3 darkCore = vec3(0.028, 0.032, 0.045);
    vec3 darkMid  = vec3(0.08, 0.095, 0.135);
    vec3 darkAmber = vec3(1.0, 0.42, 0.208);
    vec3 darkCyan  = vec3(0.133, 0.827, 0.933);

    // Light gallery porcelain palette
    vec3 lightCore = vec3(0.86, 0.87, 0.90);
    vec3 lightMid  = vec3(0.97, 0.97, 0.98);
    vec3 lightAmber = vec3(0.90, 0.325, 0.125);
    vec3 lightCyan  = vec3(0.03, 0.57, 0.70);

    vec3 coreColor = mix(darkCore, lightCore, uLightMode);
    vec3 midColor  = mix(darkMid, lightMid, uLightMode);
    vec3 amberCol  = mix(darkAmber, lightAmber, uLightMode);
    vec3 cyanCol   = mix(darkCyan, lightCyan, uLightMode);

    vec3 keyLight = normalize(vec3(2.2, 2.5, 3.0));
    vec3 fillLight = normalize(vec3(-2.8, -1.5, 1.5));
    float diffKey = max(dot(vNormal, keyLight), 0.0);
    float diffFill = max(dot(vNormal, fillLight), 0.0);

    float spectrumMix = clamp(
      0.5 + vDisplacement * 2.2 + (uTreble - uBass) * 0.65 + sin(uTime * 0.45 + vWorldPos.y) * 0.18,
      0.0,
      1.0
    );
    vec3 accent = mix(amberCol, cyanCol, spectrumMix);

    vec3 baseColor = mix(coreColor, midColor, diffKey * 0.75 + diffFill * 0.25);

    float crest = smoothstep(0.05, 0.32, vDisplacement);
    float crestGain = mix(0.28 + uSpeaking * 0.55 + uBass * 0.4, 0.22 + uSpeaking * 0.38, uLightMode);
    baseColor = mix(baseColor, accent, clamp(crest * crestGain, 0.0, 0.75));

    float rimStrength = mix(0.55 + uSpeaking * 0.45 + uMid * 0.35, 0.48 + uSpeaking * 0.38, uLightMode);
    baseColor = mix(baseColor, accent, clamp(vFresnel * rimStrength, 0.0, 0.85));

    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 halfVec = normalize(keyLight + viewDir);
    float spec = pow(max(dot(vNormal, halfVec), 0.0), 40.0);
    baseColor += vec3(1.0) * spec * (0.22 + uTreble * 0.3);

    gl_FragColor = vec4(baseColor, mix(0.94, 0.82, uLightMode));
  }
`;

export const haloVertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uMid;
  uniform float uTreble;
  uniform float uScroll;
  uniform float uPixelRatio;

  attribute float aScale;
  attribute float aPhase;

  varying float vAlpha;
  varying float vMix;

  void main() {
    vec3 pos = position;

    float wave = sin(uTime * 0.75 + aPhase * 6.2831) * (0.08 + uMid * 0.28);
    pos.y += wave;
    pos.xz *= 1.0 + uTreble * 0.14 + sin(uTime * 0.3 + aPhase * 12.0) * 0.03;
    pos.y += (uScroll - 0.5) * 0.45;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float size = aScale * uPixelRatio * (1.0 + uTreble * 0.75);
    gl_PointSize = clamp(size * (14.0 / max(-mvPosition.z, 1.0)), 1.5, 14.0);

    vAlpha = 0.22 + 0.48 * (0.5 + 0.5 * sin(uTime * 1.1 + aPhase * 9.0)) + uMid * 0.25;
    vMix = fract(aPhase * 3.17);
  }
`;

export const haloFragmentShader = /* glsl */ `
  uniform float uLightMode;

  varying float vAlpha;
  varying float vMix;

  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;

    float softCircle = smoothstep(0.5, 0.05, dist);
    vec3 darkA = vec3(1.0, 0.42, 0.208);
    vec3 darkB = vec3(0.133, 0.827, 0.933);
    vec3 lightA = vec3(0.90, 0.325, 0.125);
    vec3 lightB = vec3(0.03, 0.57, 0.70);

    vec3 color = mix(mix(darkA, lightA, uLightMode), mix(darkB, lightB, uLightMode), vMix);
    gl_FragColor = vec4(color, softCircle * vAlpha * mix(1.0, 0.65, uLightMode));
  }
`;