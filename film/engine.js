// Film camera for the 3D lesson. Every frame is the average of many samples taken while a virtual shutter is open,
// so motion blur, depth of field, soft shadows and sky shading are real and not painted on.
import * as T from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { TexturePass } from 'three/addons/postprocessing/TexturePass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
const fr = x => x - Math.floor(x)

export function createEngine(fx, W, H) {
  const { renderer, scene, camera, sun } = fx
  renderer.setPixelRatio(1); renderer.setSize(W, H, false); camera.aspect = W / H
  const half = { type: T.HalfFloatType }, sampleRT = new T.WebGLRenderTarget(W, H, half), accRT = new T.WebGLRenderTarget(W, H, { type: T.FloatType, depthBuffer: false })
  // sky light: one shadowed lamp that jumps to a new place on the dome in every sample
  const dome = new T.DirectionalLight(0xffffff, 0); dome.castShadow = true; dome.shadow.mapSize.set(1024, 1024); dome.shadow.radius = 2; scene.add(dome, dome.target)

  const addQ = new FullScreenQuad(new T.ShaderMaterial({
    uniforms: { t: { value: sampleRT.texture }, w: { value: 1 } }, vertexShader: VS,
    fragmentShader: 'varying vec2 v;uniform sampler2D t;uniform float w;void main(){vec3 c=texture2D(t,v).rgb;c=clamp(c,0.,14.);if(!(c.r+c.g+c.b>=0.))c=vec3(0.);gl_FragColor=vec4(c*w,1.);}',
    blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, depthTest: false, depthWrite: false,
  }))

  const ldr = new T.WebGLRenderTarget(W, H, { ...half, depthBuffer: false }), hold = new T.WebGLRenderTarget(W, H, { ...half, depthBuffer: false })
  const composer = new EffectComposer(renderer, new T.WebGLRenderTarget(W, H, { ...half, depthBuffer: false })); composer.renderToScreen = false
  const bloom = new UnrealBloomPass(new T.Vector2(W, H), 0.34, 0.65, 1.1)
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, flash: { value: new T.Vector3() }, expo: { value: 1 }, vig: { value: 1 }, ca: { value: 0 }, sat: { value: 1.06 } }, vertexShader: VS,
    fragmentShader: `varying vec2 v;uniform sampler2D tDiffuse;uniform vec3 flash;uniform float expo,vig,ca,sat;void main(){vec2 q=v-.5;float r=dot(q,q);vec2 d=q*r*ca;
      vec3 c=vec3(texture2D(tDiffuse,v+d).r,texture2D(tDiffuse,v).g,texture2D(tDiffuse,v-d).b);c*=expo;c*=mix(1.,1.-r*1.15,vig);c+=flash;float l=dot(c,vec3(.2126,.7152,.0722));c=max(vec3(0.),mix(vec3(l),c,sat));gl_FragColor=vec4(c,1.);}`,
  })
  composer.addPass(new TexturePass(accRT.texture)); composer.addPass(bloom); composer.addPass(grade); composer.addPass(new OutputPass())

  const ink = document.createElement('canvas'); ink.width = W; ink.height = H
  const inkT = new T.CanvasTexture(ink); inkT.generateMipmaps = false; inkT.minFilter = T.LinearFilter; inkT.premultiplyAlpha = true; inkT.colorSpace = T.NoColorSpace
  const copyM = new T.ShaderMaterial({ uniforms: { t: { value: null } }, vertexShader: VS, fragmentShader: 'varying vec2 v;uniform sampler2D t;void main(){gl_FragColor=texture2D(t,v);}', depthTest: false, depthWrite: false })
  const copyQ = new FullScreenQuad(copyM)
  const last = new T.ShaderMaterial({
    uniforms: { img: { value: ldr.texture }, old: { value: hold.texture }, ink: { value: inkT }, mode: { value: 0 }, k: { value: 0 }, ang: { value: 0 }, asp: { value: W / H }, seed: { value: 0 }, fade: { value: 1 } },
    vertexShader: VS, depthTest: false, depthWrite: false,
    fragmentShader: `varying vec2 v;uniform sampler2D img,old,ink;uniform float mode,k,ang,asp,seed,fade;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fbm(vec2 p){return n(p)*.5+n(p*2.1+7.)*.26+n(p*4.3+3.)*.15+n(p*9.1)*.09;}
      void main(){vec3 c=texture2D(img,v).rgb;
        if(mode>.5&&mode<1.5){ // the picture itself is cut in two, through the knot
          vec2 O=vec2(.24,.0),p=(v-.5)*vec2(asp,1.)-O,d=vec2(cos(ang),sin(ang)),m=vec2(-d.y,d.x);
          for(int i=0;i<2;i++){float s=i==0?1.:-1.;vec2 q=p-m*s*k*1.35-d*s*k*k*.5;float r=s*k*.22;q=mat2(cos(r),sin(r),-sin(r),cos(r))*q;float side=dot(q,m)*s;vec2 u=(q+O)/vec2(asp,1.)+.5;
            if(side<0.&&side>-.06)c*=mix(1.,.45,smoothstep(-.06,0.,side)*smoothstep(0.,.04,k));
            if(side>0.){vec3 a=(u.x<0.||u.x>1.||u.y<0.||u.y>1.)?vec3(.018,.012,.008):texture2D(old,u).rgb;float e=smoothstep(.007,.0,side);c=mix(a,vec3(1.,.86,.6),e*smoothstep(1.3,.2,k));}}
        } else if(mode>2.5){ // sand blows the picture away
          vec2 p=(v-.5)*vec2(asp,1.);float e=fbm(vec2(p.x*2.2-k*1.5,p.y*7.))*.7+v.x*.5-k*1.5+.12;vec3 a=texture2D(old,v+vec2(smoothstep(.25,0.,e)*.05,0.)).rgb;
          c=mix(c,a,smoothstep(0.,.16,e));
        } else if(mode>1.5){ // fire eats the picture
          vec2 p=(v-.5)*vec2(asp,1.);float e=fbm(p*3.2+3.)*.62+length(p*vec2(.8,1.)-vec2(.0,-.1))*.62-k*1.75+.12;
          vec3 a=texture2D(old,v+(fbm(p*5.)-.5)*.02*smoothstep(.3,0.,e)).rgb;a*=mix(.06,1.,smoothstep(.02,.2,e));
          vec3 glow=vec3(1.,.42,.09)*exp(-abs(e)*55.)*1.6+vec3(1.,.85,.5)*exp(-abs(e)*170.)*1.3;
          c=mix(c,a,smoothstep(-.004,.004,e))+glow*smoothstep(0.,.06,k)*smoothstep(1.,.85,k);}
        float g=h(gl_FragCoord.xy+seed*vec2(37.,17.))-.5;c+=g*.028*(1.-.5*dot(c,vec3(.33)));
        c*=fade;vec4 t=texture2D(ink,v);c=c*(1.-t.a)+t.rgb;gl_FragColor=vec4(c,1.);}`,
  }), lastQ = new FullScreenQuad(last)

  const P = new T.Vector3(), Fw = new T.Vector3(), Rt = new T.Vector3(), Up = new T.Vector3(), F = new T.Vector3(), tmp = new T.Vector3(), tmpC = new T.Color(), white = new T.Color(1, 1, 1)
  // cam: pos, look, fov, roll, focus (distance), ap (lens radius)
  const sample = (s, i, n, f, weight) => {
    const c = s.cam
    camera.fov = c.fov; camera.position.copy(c.pos); camera.up.set(0, 1, 0); camera.lookAt(c.look)
    if (c.roll) camera.rotateZ(c.roll)
    camera.updateMatrixWorld(); Rt.setFromMatrixColumn(camera.matrixWorld, 0); Up.setFromMatrixColumn(camera.matrixWorld, 1); Fw.setFromMatrixColumn(camera.matrixWorld, 2).negate()
    const k = i + f * 7.31, r = Math.sqrt(fr(0.5 + k * 0.7548776662)), a = fr(0.5 + k * 0.5698402910) * Math.PI * 2
    if (c.ap > 0 && n > 1) { F.copy(camera.position).addScaledVector(Fw, c.focus); camera.position.addScaledVector(Rt, Math.cos(a) * r * c.ap).addScaledVector(Up, Math.sin(a) * r * c.ap); camera.up.copy(Up); camera.lookAt(F) }
    camera.near = c.near ?? 0.05; camera.far = 420
    const jx = n > 1 ? fr(0.5 + k * 0.8191725134) - 0.5 : 0, jy = n > 1 ? fr(0.5 + k * 0.6710436067) - 0.5 : 0
    camera.setViewOffset(W, H, jx, jy, W, H); camera.updateMatrixWorld()
    fx.applyMood(s.centre, s.fogDist, s.radius)
    if (n > 1) { const q = Math.sqrt(fr(k * 0.618034)) * 0.035, b = fr(k * 0.754877) * Math.PI * 2; tmp.set(Math.cos(b) * q, 0, Math.sin(b) * q).multiplyScalar(s.radius * 2.2); sun.position.add(tmp) } // a sun with a real size
    const u1 = fr(0.5 + k * 0.7548776662 + 0.37), u2 = fr(0.5 + k * 0.5698402910 + 0.11), ct = Math.sqrt(0.12 + 0.88 * u1), st = Math.sqrt(1 - ct * ct)
    P.set(Math.cos(u2 * 6.28318) * st, ct, Math.sin(u2 * 6.28318) * st)
    dome.target.position.copy(s.centre); dome.position.copy(s.centre).addScaledVector(P, s.radius * 2.2)
    dome.color.copy(fx.now.mid).lerp(tmpC.copy(fx.now.top), 0.3).lerp(white, 0.35); dome.intensity = s.dome * fx.now.env * 2.1
    const sc = dome.shadow.camera
    if (Math.abs(sc.right - s.radius) > s.radius * 0.02) { sc.left = sc.bottom = -s.radius; sc.right = sc.top = s.radius; sc.near = 0.1; sc.far = s.radius * 5; sc.updateProjectionMatrix(); dome.shadow.bias = -0.0004 * Math.min(4, s.radius / 4); dome.shadow.normalBias = 0.012 * s.radius }
    scene.environmentIntensity = fx.now.env * 0.5
    renderer.toneMapping = T.NoToneMapping
    renderer.setRenderTarget(sampleRT); renderer.clear(); renderer.render(scene, camera)
    addQ.material.uniforms.w.value = weight; renderer.autoClear = false; renderer.setRenderTarget(accRT); addQ.render(renderer); renderer.autoClear = true
  }
  const begin = () => { renderer.setRenderTarget(accRT); renderer.setClearColor(0, 0); renderer.clear() }
  const finish = (s, frame) => {
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1
    grade.uniforms.flash.value.set(...(s.flash || [0, 0, 0])); grade.uniforms.expo.value = s.expo * fx.now.exp; grade.uniforms.ca.value = s.ca || 0; bloom.strength = s.bloom ?? 0.34
    composer.render(0.016)
    copyM.uniforms.t.value = composer.readBuffer.texture; renderer.toneMapping = T.NoToneMapping; renderer.setRenderTarget(ldr); copyQ.render(renderer)
    if (s.grab) { copyM.uniforms.t.value = ldr.texture; renderer.setRenderTarget(hold); copyQ.render(renderer) }
    inkT.needsUpdate = true
    const l = last.uniforms; l.mode.value = s.trans?.mode ?? 0; l.k.value = s.trans?.k ?? 0; l.ang.value = s.trans?.ang ?? 0; l.seed.value = frame % 97; l.fade.value = s.fade ?? 1
    renderer.setRenderTarget(null); lastQ.render(renderer)
  }
  const gl = renderer.getContext(), buf = new Uint8Array(W * H * 4)
  return { ink, sample, begin, finish, pixels() { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf); return buf } }
}
