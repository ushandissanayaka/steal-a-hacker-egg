// The sky: a clear blue sky shading to bright cyan at the horizon, with soft, fluffy white clouds
// drifting over the world, and a thin veil of wispy high cloud above them. The clouds are fixed over
// the world (you walk under them; they do not follow you) and drift slowly with the wind. Each one is
// lit from above: bright tops and silver edges where it is thin, a soft grey underside where it is
// thick. In the evening they glow orange and pink; at night they go dim blue. In a storm (uStorm) the
// sky and the clouds darken and close in, and lightning (uFlash) lights them; the final stage (uVoid)
// turns everything dark purple.

import * as THREE from 'three';

const fragment = /* glsl */ `
  varying vec3 vDir;
  uniform float uTime;
  uniform float uFog;      // 0 = clear, 1 = thick mist
  uniform vec3 uFogColor;
  uniform float uStorm;    // 0 = clear, 1 = dark storm clouds everywhere
  uniform float uFlash;    // lightning, 0..1
  uniform float uVoid;     // the final stage: 0 = normal sky, 1 = a dark purple sky
  uniform vec3 uCam;       // the camera, in the world
  uniform float uNight;    // 0 = day, 1 = night
  uniform float uEvening;  // 0..1: the orange evening at the end of the day

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  const mat2 ROT = mat2(0.8, 0.6, -0.6, 0.8);   // each octave turned, so no grid shows through
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 6; i++) { v += a * noise(p); p = ROT * p * 2.03; a *= 0.5; }
    return v;
  }
  float fbm3(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 3; i++) { v += a * noise(p); p = ROT * p * 2.03; a *= 0.5; }
    return v;
  }

  void main() {
    vec3 dir = normalize(vDir);
    float up = clamp(dir.y, 0.0, 1.0);
    vec3 horizon = vec3(0.62, 0.92, 1.0);
    vec3 zenith = vec3(0.12, 0.33, 0.78);
    vec3 color = mix(horizon, zenith, pow(up, 0.5));
    // evening: orange and pink low down, purple higher; night: deep navy with stars
    color = mix(color, mix(vec3(1.0, 0.62, 0.38), vec3(0.42, 0.30, 0.62), pow(up, 0.55)), uEvening * 0.85);
    vec3 nightSky = mix(vec3(0.03, 0.05, 0.14), vec3(0.0, 0.01, 0.035), pow(up, 0.5));
    vec2 sc = floor(vec2(atan(dir.z, dir.x) * 180.0, dir.y * 260.0));
    float star = step(0.9975, hash(sc)) * smoothstep(0.05, 0.3, dir.y) * (0.6 + 0.4 * sin(uTime * 3.0 + hash(sc + 1.0) * 30.0));
    nightSky += vec3(0.9, 0.95, 1.0) * star;
    color = mix(color, nightSky, uNight);
    color = mix(color, mix(vec3(0.30, 0.33, 0.40), vec3(0.12, 0.13, 0.18), pow(up, 0.6)), uStorm);
    color = mix(color, mix(vec3(0.16, 0.08, 0.24), vec3(0.04, 0.02, 0.08), pow(up, 0.6)), uVoid);

    if (dir.y > 0.01) {
      float gloom = max(uStorm, uVoid);
      // fades the clouds out low down, where they would squash into noise at the horizon
      float skyFade = smoothstep(0.02, 0.2, dir.y);

      // ---- a thin veil of wispy high cloud
      {
        vec2 p = uCam.xz * 0.15 + dir.xz * (2600.0 / dir.y);
        vec2 q = p * vec2(0.00035, 0.0011) + vec2(uTime * 0.004, 0.0);
        float wisp = smoothstep(0.52, 0.85, fbm3(q + fbm3(q * 1.7) * 0.6));
        vec3 wc = mix(vec3(1.0), vec3(1.0, 0.75, 0.62), uEvening * 0.8);
        wc = mix(wc, vec3(0.14, 0.16, 0.28), uNight);
        color = mix(color, wc, wisp * 0.18 * skyFade * (1.0 - gloom));
      }

      // ---- the fluffy clouds: where this view meets the cloud layer, in the world
      float H = 650.0;
      vec2 p = uCam.xz + dir.xz * ((H - uCam.y) / dir.y);
      p += vec2(uTime * 7.0, uTime * 2.5);                   // a slow wind
      vec2 q = p * 0.0021;
      // warp the noise with more noise, so the clouds billow into round heaps instead of blobs
      vec2 warp = vec2(fbm3(q * 0.6 + vec2(1.7, 9.2) + uTime * 0.002), fbm3(q * 0.6 + vec2(8.3, 2.8) - uTime * 0.002));
      vec2 cq = q + warp * 0.8;
      float d = fbm(cq);
      float cover = 0.52 - 0.24 * gloom;                     // a storm closes the gaps
      float dens = smoothstep(cover, cover + 0.16, d);
      if (dens > 0.001) {
        // light from the sun: compare with the density a step towards it, so the near side of each
        // heap is lit and the far side falls into its own shadow
        float ds = fbm(cq + vec2(0.09, 0.06));
        float lit = clamp(0.6 + (d - ds) * 3.2, 0.0, 1.0);
        vec3 shadowCol = vec3(0.64, 0.71, 0.82);
        vec3 cloud = mix(shadowCol, vec3(1.0), lit);
        cloud = mix(cloud, cloud * vec3(0.86, 0.88, 0.93), smoothstep(0.55, 1.0, dens));  // thick cores greyer from below
        cloud = mix(cloud, vec3(1.0), (1.0 - dens) * 0.35);                               // silver at the thin edges
        // evening: warm orange-pink light; night: dim blue
        cloud = mix(cloud, cloud * mix(vec3(1.0, 0.72, 0.6), vec3(1.0, 0.6, 0.7), 1.0 - lit), uEvening * 0.85);
        cloud = mix(cloud, cloud * vec3(0.13, 0.15, 0.27), uNight);
        cloud = mix(cloud, mix(vec3(0.36, 0.37, 0.42), vec3(0.15, 0.15, 0.19), dens) * (0.8 + 0.3 * lit), uStorm);
        cloud = mix(cloud, mix(vec3(0.3, 0.14, 0.42), vec3(0.08, 0.03, 0.14), dens) * (0.8 + 0.3 * lit), uVoid);
        // far off they thin out into the sky
        float far = smoothstep(7000.0, 2500.0, length(p - uCam.xz));
        color = mix(color, cloud, dens * skyFade * far * 0.97);
      }
    }
    color += uFlash * mix(vec3(0.55, 0.6, 0.75), vec3(0.6, 0.35, 0.9), uVoid) * (0.4 + 0.6 * up);
    // the mist along the horizon, so the fogged-out world melts into the sky
    float band = 1.0 - smoothstep(-0.02, 0.06 + 0.3 * uFog, dir.y);
    color = mix(color, uFogColor, band * uFog);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

export class Sky {
  constructor() {
    this.material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      uniforms: { uTime: { value: 0 }, uFog: { value: 0 }, uFogColor: { value: new THREE.Color() }, uStorm: { value: 0 }, uFlash: { value: 0 }, uVoid: { value: 0 }, uCam: { value: new THREE.Vector3() }, uNight: { value: 0 }, uEvening: { value: 0 } },
      // z = w pins the dome to the far plane, so it never gets clipped when the
      // quality tier shortens camera.far below the sphere radius (that showed as black sky).
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }',
      fragmentShader: fragment,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(2600, 32, 20), this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
  }

  setFog(color, amount) {
    this.material.uniforms.uFogColor.value.copy(color);
    this.material.uniforms.uFog.value = amount;
  }

  setVoid(k) {
    this.material.uniforms.uVoid.value = k;
  }

  setStorm(storm, flash) {
    this.material.uniforms.uStorm.value = storm;
    this.material.uniforms.uFlash.value = flash;
  }

  setTime(night, evening) { this.material.uniforms.uNight.value = night; this.material.uniforms.uEvening.value = evening; }

  update(dt, cameraPosition) {
    this.material.uniforms.uTime.value += dt;
    this.material.uniforms.uCam.value.copy(cameraPosition);
    this.mesh.position.copy(cameraPosition);
  }
}
