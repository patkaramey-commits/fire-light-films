import * as THREE from '../vendor.js';
// Cinema hall, projected gallop, audience and incoming lantern flash.
const quadVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
// 1. Dark Timber Cinema Hall + Stretched Linen Projection Screen
const cinemaRoomFragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uOpacity;
  uniform float uFlicker;
  uniform float uTime;

  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.12);
    return fract(p.x * p.y);
  }

  void main() {
    if (uOpacity < 0.005) discard;

    vec3 col = texture2D(uMap, clamp(vUv, 0.002, 0.998)).rgb;

    // Slight warm vintage cinema hall depth grade
    col = pow(max(col, vec3(0.0)), vec3(1.04));

    // Stretched linen projection screen mask inside s6_room_screen_93f22747.webp
    // (Screen canvas spans u: 0.296..0.704, v: 0.362..0.668)
    float inScreenX = smoothstep(0.292, 0.308, vUv.x) * (1.0 - smoothstep(0.692, 0.708, vUv.x));
    float inScreenY = smoothstep(0.358, 0.376, vUv.y) * (1.0 - smoothstep(0.654, 0.672, vUv.y));
    float screenMask = inScreenX * inScreenY;

    // 24fps vintage projector shutter flicker + delicate warm silver-halide pulse on the linen cloth
    float gateFlicker = 0.94 + 0.06 * sin(uTime * 22.0) * cos(uTime * 13.7) + 0.04 * (uFlicker - 1.0);
    float grain = (hash21(floor(vUv * vec2(420.0, 315.0)) + floor(uTime * 24.0)) - 0.5) * 0.022;
    vec2 scDelta = (vUv - vec2(0.50, 0.515)) * vec2(2.6, 3.6);
    float screenHotspot = exp(-dot(scDelta, scDelta) * 0.55);

    col += vec3(0.11, 0.09, 0.055) * screenMask * screenHotspot * gateFlicker;
    col = mix(col, col * gateFlicker + vec3(grain), screenMask * 0.65);

    // Live warm oil-sconce flame flicker on left wall (0.078, 0.505) & right wall (0.922, 0.505)
    vec2 sconceL = (vUv - vec2(0.078, 0.505)) * vec2(1.0, 0.75);
    vec2 sconceR = (vUv - vec2(0.922, 0.505)) * vec2(1.0, 0.75);
    float glowL = exp(-dot(sconceL, sconceL) * 48.0);
    float glowR = exp(-dot(sconceR, sconceR) * 48.0);
    float sconcePulseL = 0.86 + 0.14 * sin(uTime * 9.3 + 0.5) + 0.07 * cos(uTime * 17.1);
    float sconcePulseR = 0.86 + 0.14 * sin(uTime * 8.7 + 2.4) + 0.07 * cos(uTime * 15.9);
    col += vec3(0.65, 0.36, 0.10) * (glowL * sconcePulseL + glowR * sconcePulseR) * 0.34;

    // Warm brass footlights shimmer along the wooden stage apron
    vec2 footL = (vUv - vec2(0.427, 0.285)) * vec2(2.4, 2.8);
    vec2 footR = (vUv - vec2(0.573, 0.285)) * vec2(2.4, 2.8);
    float footGlow = exp(-dot(footL, footL) * 32.0) + exp(-dot(footR, footR) * 32.0);
    col += vec3(0.58, 0.34, 0.10) * footGlow * 0.22 * sconcePulseL;

    // Subtle atmospheric theatre corner vignette
    vec2 vc = (vUv - vec2(0.5, 0.48)) * vec2(1.12, 1.18);
    float vig = 1.0 - smoothstep(0.44, 0.98, length(vc)) * 0.26;
    col *= vig;

    gl_FragColor = vec4(col, uOpacity);
  }
`;
export function createCinemaRoomMaterial(map) {
    return new THREE.ShaderMaterial({
        vertexShader: quadVertexShader,
        fragmentShader: cinemaRoomFragmentShader,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        uniforms: {
            uMap: { value: map },
            uOpacity: { value: 0 },
            uFlicker: { value: 1.0 },
            uTime: { value: 0 },
        },
    });
}
// 2. Project the intact horse sprite onto the actual linen, including its curved edges.
const cinemaHorseFragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform sampler2D uRoom;
  uniform vec2 uRoomCenter;
  uniform vec2 uRoomSize;
  uniform float uOpacity;
  uniform float uFlicker;
  uniform float uTime;

  varying vec2 vUv;

  void main() {
    if (uOpacity < 0.005) discard;
    vec2 roomUv = uRoomCenter + (vUv - 0.5) * uRoomSize;
    // Only the cloth is bright in this part of the hall. Sample its actual
    // silhouette so the horse passes behind the wooden frame and lashings.
    if (abs(roomUv.x - 0.5) > 0.215) discard;
    float screenClip = smoothstep(0.07, 0.19, texture2D(uRoom, roomUv).g);
    if (screenClip < 0.005) discard;
    vec4 tex = texture2D(uMap, vUv);

    // Tight alpha threshold strips 100% of faint WebP block compression fringes around transparent edges!
    float cleanA = smoothstep(0.28, 0.62, tex.a);
    if (cleanA < 0.015) discard;

    // Recover crisp un-darkened edge pigment when sampling partially transparent border pixels
    vec3 col = tex.rgb / max(0.32, smoothstep(0.18, 0.85, tex.a));
    col = clamp(col, vec3(0.0), vec3(1.0));

    // Integrate projected print onto the warm woven ivory linen screen (subtle cloth texture + 24fps gate pulse)
    float weave = 0.975 + 0.025 * sin(roomUv.x * 640.0) * sin(roomUv.y * 540.0);
    float projFlicker = 0.95 + 0.05 * sin(uTime * 23.4) * cos(uTime * 11.2) + 0.03 * (uFlicker - 1.0);
    // Warm vintage projector illumination tint (matches 06_The_Cinema_output reference warmth)
    col = col * vec3(1.03, 0.98, 0.90) * weave * projFlicker;
    // Slight dark cinema ink lift so horse shadows read rich & crisp like projected celluloid on cloth
    col = mix(col, pow(max(col, vec3(0.0)), vec3(1.08)), 0.35);

    gl_FragColor = vec4(col, cleanA * screenClip * uOpacity * 0.96);
  }
`;
export function createCinemaHorseMaterial(map) {
    return new THREE.ShaderMaterial({
        vertexShader: quadVertexShader,
        fragmentShader: cinemaHorseFragmentShader,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        uniforms: {
            uMap: { value: map },
            uOpacity: { value: 0 },
            uFlicker: { value: 1.0 },
            uTime: { value: 0 },
            uRoom: { value: null },
            uRoomCenter: { value: new THREE.Vector2() },
            uRoomSize: { value: new THREE.Vector2() },
        },
    });
}
// 3. Foreground Vintage Victorian Cinema Audience (`s6_audience_d61cefbd.webp`)
const cinemaAudienceFragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uOpacity;
  uniform float uFlicker;
  uniform float uTime;

  varying vec2 vUv;

  void main() {
    if (uOpacity < 0.005) discard;

    // Surgical cleanup: strip 100% of stray top-edge white cutout specks above audience silhouette
    if (vUv.y > 0.285) discard;

    vec4 tex = texture2D(uMap, clamp(vUv, 0.001, 0.999));

    // Clean tight alpha matte kills stray 1-2px bright hat-edge cutout dots
    float cleanA = smoothstep(0.30, 0.62, tex.a);
    if (cleanA < 0.015) discard;

    vec3 col = tex.rgb;

    // Subtle dark rich shadow depth on lower backs + live flickering warm silver-amber screen rim light on hats & shoulders!
    float topRim = smoothstep(0.11, 0.25, vUv.y);
    float screenBounce = 0.88 + 0.12 * sin(uTime * 18.5) * cos(uTime * 9.7) * uFlicker;
    float centerFocus = 1.0 - smoothstep(0.12, 0.62, abs(vUv.x - 0.52)) * 0.42;
    col *= mix(0.84, 1.02, topRim);
    col += vec3(0.18, 0.13, 0.07) * topRim * centerFocus * screenBounce * 0.36;

    gl_FragColor = vec4(col, cleanA * uOpacity);
  }
`;
export function createCinemaAudienceMaterial(map) {
    return new THREE.ShaderMaterial({
        vertexShader: quadVertexShader,
        fragmentShader: cinemaAudienceFragmentShader,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        uniforms: {
            uMap: { value: map },
            uOpacity: { value: 0 },
            uFlicker: { value: 1.0 },
            uTime: { value: 0 },
        },
    });
}
// 4. The lantern flash recedes into the centre of the cinema screen.
const cinemaFlashFragmentShader = /* glsl */ `
  uniform float uIntensity;
  uniform float uPhase;
  uniform float uTime;
  uniform float uAspect;

  varying vec2 vUv;

  float noise1(float x) {
    float i = floor(x);
    float f = fract(x);
    float u = f * f * (3.0 - 2.0 * f);
    return mix(
      fract(sin(i * 127.1) * 43758.5453),
      fract(sin((i + 1.0) * 127.1) * 43758.5453),
      u
    );
  }

  void main() {
    if (uIntensity < 0.004) discard;

    vec2 origin = mix(vec2(0.76, 0.49), vec2(0.54, 0.54), smoothstep(0.0, 0.5, uPhase));
    vec2 delta = vUv - origin;
    vec2 aspectDelta = vec2(delta.x * max(0.6, uAspect), delta.y);
    float dist = length(aspectDelta);
    float ang = atan(aspectDelta.y, aspectDelta.x);

    // Dramatic shimmering radial optical god-ray bursts
    float rays = 0.58
      + 0.28 * noise1(ang * 14.0 + uTime * 0.9 + uPhase * 4.0)
      + 0.18 * noise1(ang * 34.0 - uTime * 1.4)
      + 0.12 * sin(ang * 52.0 + uPhase * 8.0);

    // Expanding heavy flash-light envelope + blazing horizontal anamorphic cinema lens streak!
    float radius = mix(0.26, 2.15, pow(uIntensity, 0.76));
    float radialFlare = exp(-pow(dist / max(0.08, radius), 1.45));
    float coreHotspot = exp(-dist * dist * mix(16.0, 1.4, uIntensity));
    float anamorphicStreak = exp(-abs(delta.y) * mix(18.0, 4.2, uIntensity))
                           * exp(-abs(delta.x) * mix(2.2, 0.32, uIntensity));

    // At peak flash (uIntensity -> 1.0), heavy warm amber-gold -> blinding silver-ivory optical light floods the frame
    float whiteoutWash = pow(uIntensity, 1.65);
    float edgeGlow = clamp(radialFlare * (0.68 + 0.52 * rays) + anamorphicStreak * 0.72, 0.0, 1.25);
    float flareEnergy = clamp(
      edgeGlow * uIntensity + whiteoutWash * 0.92,
      0.0,
      1.0
    );

    // Rich golden lantern warmth around edges, blazing creamy silver-white in core & anamorphic streak
    vec3 warmAmber = vec3(1.0, 0.68, 0.22);
    vec3 warmGold = vec3(1.0, 0.87, 0.56);
    vec3 pureCore = vec3(1.0, 0.99, 0.94);

    vec3 col = mix(warmAmber, warmGold, smoothstep(0.10, 0.72, edgeGlow));
    col = mix(col, pureCore, clamp(coreHotspot * 0.85 + anamorphicStreak * 0.55 + whiteoutWash * 0.65, 0.0, 1.0));

    float alpha = clamp(flareEnergy * (0.90 + whiteoutWash * 0.10), 0.0, 1.0);
    if (alpha < 0.004) discard;

    gl_FragColor = vec4(col, alpha);
  }
`;
export function createCinemaFlashMaterial() {
    return new THREE.ShaderMaterial({
        vertexShader: quadVertexShader,
        fragmentShader: cinemaFlashFragmentShader,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        uniforms: {
            uIntensity: { value: 0 },
            uPhase: { value: 0 },
            uTime: { value: 0 },
            uAspect: { value: 1.778 },
        },
    });
}
