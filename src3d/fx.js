// Renderer, sky, light, particles and the final image.
import * as T from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { clamp, lerp, TAU } from './kit.js'

export function createFx(canvas, low) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.localClippingEnabled = true
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(34, 1, 0.1, 400)
  scene.fog = new T.Fog(0x000000, 40, 160)

  // soft studio light for reflections
  const pm = new T.PMREMGenerator(renderer), es = new T.Scene()
  es.add(new T.Mesh(new T.BoxGeometry(20, 12, 20), new T.MeshBasicMaterial({ color: 0x15110f, side: T.BackSide })))
  const panel = (c, k, w, h, p) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); es.add(m) }
  panel(0xffd9ab, 7, 7, 3, [5, 5, -6]); panel(0x8fb4ff, 2.6, 8, 2.5, [-8, 3.5, 2]); panel(0xffe6c8, 2.2, 9, 5, [0, 5.8, 0]); panel(0xff9c52, 2, 5, 1.2, [2, 1.5, 9])
  scene.environment = pm.fromScene(es, 0.035).texture

  const sun = new T.DirectionalLight(0xffffff, 3)
  sun.castShadow = true
  sun.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048)
  sun.shadow.radius = 3
  scene.add(sun, sun.target)
  const rim = new T.DirectionalLight(0x9cc0ff, 0.6); scene.add(rim, rim.target)

  const skyU = { top: { value: new T.Color() }, mid: { value: new T.Color() }, bot: { value: new T.Color() }, sunDir: { value: new T.Vector3(0, 1, 0) }, glow: { value: new T.Color() }, stars: { value: 0 }, time: { value: 0 } }
  const sky = new T.Mesh(new T.SphereGeometry(200, 32, 20), new T.ShaderMaterial({
    uniforms: skyU, side: T.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 top,mid,bot,glow,sunDir;uniform float stars,time;
      float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      void main(){vec3 n=normalize(d);float y=n.y;vec3 c=mix(mid,top,smoothstep(0.,.75,y));c=mix(c,bot,smoothstep(.02,-.55,y));
      float s=max(dot(n,sunDir),0.);c+=glow*(pow(s,6.)*.35+pow(s,60.)*.8);
      vec3 q=n*150.;vec3 i=floor(q);float r=h(i);float st=step(.9972,r)*smoothstep(.5,.1,length(fract(q)-.5));c+=vec3(1.,.88,.7)*st*stars*(.6+.4*sin(time*1.4+r*9999.));
      gl_FragColor=vec4(c,1.);}`,
  }))
  sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky)

  // ---- particles: one pool that glows and one that does not
  class Puffs {
    constructor(n, additive) {
      this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ life: 0 }))
      const g = this.g = new T.BufferGeometry()
      for (const [k, s] of [['position', 3], ['col', 4], ['size', 1]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * s), s).setUsage(T.DynamicDrawUsage))
      this.mat = new T.ShaderMaterial({
        uniforms: { H: { value: 1 } }, transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending,
        vertexShader: 'attribute vec4 col;attribute float size;varying vec4 c;uniform float H;void main(){c=col;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=min(size*H/-m.z,600.);gl_Position=projectionMatrix*m;}',
        fragmentShader: `varying vec4 c;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;gl_FragColor=vec4(c.rgb,c.a*${additive ? 'pow(1.-r,1.6)' : 'smoothstep(1.,.15,r)'});}`,
      })
      this.o = new T.Points(g, this.mat); this.o.frustumCulled = false; this.o.renderOrder = 8; scene.add(this.o)
    }
    spawn(o) { const p = this.p[this.i = (this.i + 1) % this.n]; Object.assign(p, { vx: 0, vy: 0, vz: 0, size: 0.1, grow: 0, life: 1, a: 1, g: 0, drag: 0, r: 1, gr: 1, b: 1 }, o); p.max = p.life }
    update(dt) {
      const { position: P, col: K, size: Z } = this.g.attributes
      this.p.forEach((p, i) => {
        if (p.life <= 0) { Z.array[i] = 0; K.array[i * 4 + 3] = 0; return }
        p.life -= dt; p.vy -= p.g * dt
        const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; p.vz *= d
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.size += p.grow * dt
        const k = clamp(p.life / p.max), f = Math.min(1, (1 - k) * 7) * Math.min(1, k * 2.2)
        P.setXYZ(i, p.x, p.y, p.z); K.setXYZW(i, p.r, p.gr, p.b, p.a * f); Z.array[i] = p.size
      })
      P.needsUpdate = K.needsUpdate = Z.needsUpdate = true
    }
  }
  const glow = new Puffs(low ? 500 : 1100, true), dust = new Puffs(low ? 350 : 800, false)

  // ---- image
  const composer = new EffectComposer(renderer, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }))
  composer.addPass(new RenderPass(scene, camera))
  const bloom = new UnrealBloomPass(new T.Vector2(4, 4), 0.36, 0.6, 1.15)
  composer.addPass(bloom)
  const tilt = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, res: { value: new T.Vector2(1, 1) }, amt: { value: 1 }, mid: { value: 0.5 }, band: { value: 0.2 }, time: { value: 0 }, flash: { value: 0 }, vig: { value: 1 } },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 v;uniform sampler2D tDiffuse;uniform vec2 res;uniform float amt,mid,band,time,flash,vig;
      void main(){float b=smoothstep(band,band+.42,abs(v.y-mid))*amt;vec3 c=texture2D(tDiffuse,v).rgb;
      if(b>.01){float w=1.;vec2 s=vec2(res.y/res.x,1.)*b*.0125;for(int i=0;i<22;i++){float f=float(i)+.5,r=sqrt(f/22.),a=f*2.39996;vec3 t=texture2D(tDiffuse,v+vec2(cos(a),sin(a))*r*s).rgb;float k=1.+min(dot(t,vec3(.33)),2.)*.8;c+=t*k;w+=k;}c/=w;}
      vec2 q=v-.5;c*=mix(1.,1.-dot(q,q)*1.05,vig);c+=vec3(1.,.62,.3)*flash;
      float n=fract(sin(dot(gl_FragCoord.xy+mod(time,10.)*61.,vec2(12.9898,78.233)))*43758.5453);c*=1.+(n-.5)*.05;
      gl_FragColor=vec4(c,1.);}`,
  })
  composer.addPass(tilt); composer.addPass(new OutputPass())

  // ---- mood: colours and light that blend from place to place
  const col = () => new T.Color(), now = { top: col(), mid: col(), bot: col(), sun: col(), glow: col(), k: 1, env: 1, az: 0, el: 1, stars: 0, fog: 1, exp: 1 }
  const parse = m => ({ ...m, top: new T.Color(m.top), mid: new T.Color(m.mid), bot: new T.Color(m.bot), sun: new T.Color(m.sun), glow: new T.Color(m.glow ?? 0) })
  const parsed = new Map(), get = m => { if (!parsed.has(m)) parsed.set(m, parse(m)); return parsed.get(m) }
  const setMood = (m, k) => {
    const t = get(m)
    for (const c of ['top', 'mid', 'bot', 'sun', 'glow']) now[c].lerp(t[c], k)
    for (const c of ['k', 'env', 'el', 'stars', 'fog', 'exp']) now[c] = lerp(now[c], t[c] ?? { stars: 0, fog: 1, exp: 1, env: 0.5 }[c], k)
    let d = (t.az - now.az + Math.PI) % TAU; if (d < 0) d += TAU; now.az += (d - Math.PI) * k
  }
  const dir = new T.Vector3()
  const applyMood = (target, dist, radius) => {
    dir.set(Math.sin(now.az) * Math.cos(now.el), Math.sin(now.el), Math.cos(now.az) * Math.cos(now.el))
    sun.color.copy(now.sun); sun.intensity = now.k
    // snap the light to shadow texels so that edges do not crawl
    const c = sun.shadow.camera, step = radius * 2 / sun.shadow.mapSize.x * 4
    sun.target.position.set(Math.round(target.x / step) * step, target.y, Math.round(target.z / step) * step)
    sun.position.copy(sun.target.position).addScaledVector(dir, radius * 2.2)
    if (Math.abs(c.right - radius) > radius * 0.02) { c.left = c.bottom = -radius; c.right = c.top = radius; c.near = 0.1; c.far = radius * 5; c.updateProjectionMatrix(); sun.shadow.bias = -0.00025 * Math.min(4, radius / 4); sun.shadow.normalBias = 0.006 * radius }
    rim.position.copy(target).add(new T.Vector3(-dir.x, 0.35, -dir.z).multiplyScalar(20)); rim.target.position.copy(target); rim.color.copy(now.mid).lerp(new T.Color(0x9cc0ff), 0.5); rim.intensity = 0.55 * now.env + 0.15
    skyU.top.value.copy(now.top); skyU.mid.value.copy(now.mid); skyU.bot.value.copy(now.bot); skyU.glow.value.copy(now.glow); skyU.sunDir.value.copy(dir); skyU.stars.value = now.stars
    scene.environmentIntensity = now.env; renderer.toneMappingExposure = now.exp
    scene.fog.color.copy(now.mid).lerp(now.bot, 0.45); scene.fog.near = dist * 1.6 * now.fog; scene.fog.far = (dist * 3.4 + 34) * now.fog
    sky.position.copy(camera.position)
  }

  let ratio = 1, W = 1, H = 1
  const resize = (w, h, r) => {
    W = w; H = h; ratio = r
    renderer.setPixelRatio(r); renderer.setSize(w, h, false); composer.setPixelRatio(r); composer.setSize(w, h)
    tilt.uniforms.res.value.set(w * r, h * r)
    for (const p of [glow, dust]) p.mat.uniforms.H.value = h * r / (2 * Math.tan(camera.fov * Math.PI / 360))
    camera.aspect = w / h
  }
  return {
    renderer, scene, camera, sun, sky, glow, dust, bloom, tilt: tilt.uniforms, resize, setMood, applyMood, now, dir,
    get ratio() { return ratio },
    render(dt, t) { skyU.time.value = tilt.uniforms.time.value = t; glow.update(dt); dust.update(dt); composer.render(dt) },
  }
}
