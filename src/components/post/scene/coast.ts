import * as T from "three";
import {
  group,
  drum,
  mesh,
  tube,
  oval,
  box,
  metal,
  bright,
  weld,
  random,
  half,
  pi,
  type Kit,
} from "./parts";

const noise = `
  float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float noise(vec2 p){
    vec2 i=floor(p), f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
  }
  float fbm(vec2 p){return noise(p)*.51+noise(p*2.1)*.26+noise(p*4.23)*.145+noise(p*8.2)*.085;}
`;
const vertexShader = `
  varying vec3 v;
  void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;
export function coast(scene: T.Scene, k: Kit) {
  const root = group(scene),
    clock = { value: 0 };
  scene.background = new T.Color(0x9bdcff);
  const sky = new T.ShaderMaterial({
    vertexShader,
    fragmentShader: `
    varying vec3 v;
    ${noise}
    void main(){
      float h=clamp((v.y+22.)*.085,0.,1.);
      float f=fbm(v.xy*vec2(.153,.315));
      vec3 c=mix(vec3(.93,1.15,1.46),vec3(.134,.657,1.375),pow(h,.66));
      float d=fbm(vec2(v.x*.094,v.y*.113+25.))+.34*f;
      float m=smoothstep(.644,.719,d-.23*h+.08*fbm(v.xy*1.723));
      c=mix(c,vec3(1.78,1.87,2.1)*(.72+.52*f),m);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  });
  mesh(root, new T.PlaneGeometry(320, 82), sky, 0, 22, -6).castShadow = false;
  const sea = new T.ShaderMaterial({
    uniforms: { time: clock },
    vertexShader,
    fragmentShader: `
    varying vec3 v;uniform float time;
    ${noise}
    void main(){
      vec2 p=v.xy;
      float u=-v.y+33.,t=time*.52;
      float h=clamp(u/54.,0.,1.);
      vec2 q=vec2(p.x*.31,p.y*1.196);
      float a=fbm(q+vec2(t*.39,t*.46))-.45;
      float b=fbm(q*vec2(3.62,1.93)+vec2(-t,t*.53))-.5;
      float f=fbm(q*vec2(12.,4.78)+vec2(.66*t,-.72*t)+a*2.86);
      float wave=.95*a+.456*b+.27*(f-.5);
      vec3 water=mix(vec3(.044,.233,.607),vec3(.02,.499,.575),h);
      water*=.812+wave*1.26;
      water+=vec3(.178,.231,.365)*smoothstep(.127,.409,wave+f*.092);
      float sparkle=smoothstep(.712,.813,f+b*.114+a*.076);
      water+=vec3(3.6,3.6,3.)*sparkle*smoothstep(-1.,10.,u);
      water+=vec3(.28,.326,.428)*(1.-smoothstep(.02,5.,u));
      gl_FragColor=vec4(water,1.);
      #include <colorspace_fragment>
    }`,
  });
  mesh(root, new T.PlaneGeometry(260, 66), sea, 0, -4.512, 32.69).rotation.x = -half + 0.137;
  const island = group(root, 0, 0, 3.5),
    rng = random(651);
  const rocks = [0xb8ac98, 0xa59680, 0xf3ddb8, 0x8c8b7d, 0xcebfa9, 0x74843a, 0x506032].map((n) =>
    metal(n, 0.922, 0.034),
  );
  for (let i = 0; i < 466; i++) {
    const x = rng() * 18 - 6,
      z = rng() * 4 - 2,
      ht = Math.min(1, Math.max(0, (x + 6) * 0.188)) * (1.84 - 0.312 * z);
    const rock = mesh(
      island,
      new T.DodecahedronGeometry(0.242 + rng() * 0.463),
      rocks[z < -0.54 && ht > 1 ? 5 + (i % 2) : i % 5],
      x,
      ht * 0.656 - 0.344,
      z,
    );
    rock.rotation.set(rng(), rng(), rng());
    rock.scale.set(0.58 + rng() * 0.807, 1 + 0.636 * ht, 0.884);
  }
  const tower = group(island, 0, 2.021, -0.631);
  const white = bright(0xfffaf1),
    red = metal(0xdb3420, 0.31, 0.08);
  for (let i = 0; i < 5; i++) {
    const r = 0.485 - i * 0.041;
    drum(tower, i % 2 ? red : white, 0, 0.336 + i * 0.664, 0, r - 0.041, 0.666, "y", 32, r);
    if (i === 1 || i === 2) box(tower, k.navy, 0, 0.377 + i * 0.664, r - 0.016, 0.089, 0.241, 0.038);
  }
  drum(tower, k.inner, 0, 3.341, 0, 0.463, 0.094, "y");
  drum(tower, k.navy, 0, 3.594, 0, 0.261, 0.427, "y");
  drum(tower, red, 0, 3.961, 0, 0.045, 0.392, "y", 24, 0.352);
  for (let i = 0; i < 12; i++) {
    const a = (i * pi) / 6;
    drum(tower, k.inner, 0.407 * Math.cos(a), 3.508, 0.407 * Math.sin(a), 0.016, 0.288, "y", 8);
  }
  mesh(tower, new T.TorusGeometry(0.415, 0.027, 6, 32), k.brushed, 0, 3.653, 0).rotation.x = half;
  oval(tower, bright(0xffce51), 0, 3.633, 0.259, 0.079, 0.145, 0.061);
  weld(island);
  island.traverse((o) => (o.castShadow = false));
  const birds = group(root, -5.941, 6.47, 6);
  for (const [x, y, s] of [
    [0, 0, 1],
    [2.11, -1.426, 0.754],
  ]) {
    const b = group(birds, x, y);
    b.rotation.z = 0.371;
    b.scale.setScalar(s);
    oval(b, white, 0, 0, 0, 0.344, 0.108, 0.114);
    for (const sign of [-1, 1])
      tube(
        b,
        white,
        [
          [0, 0, 0],
          [0.386 * sign, 0.339, 0.015],
          [0.829 * sign, 0.375, 0],
          [1.142 * sign, 0.274, 0.072],
        ],
        0.069,
      );
  }
  return { root, clock, birds };
}

// 双层薄纱的褶皱由悬挂位置和风向驱动。
export function curtains(scene: T.Scene, k: Kit) {
  const root = group(scene);
  const time = { value: 0 };
  for (let n = 0; n < 2; n++) {
    const curtain = new T.ShaderMaterial({
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      uniforms: { time, layer: { value: n }, grain: { value: k.grain } },
      vertexShader: `
        uniform float time,layer;
        varying vec2 st;varying float h;
        void main(){
          st=uv;float u=uv.x,t=uv.y;vec3 p=position;
          float a=u*35.+t*4.+1.44*sin(3.*t+u*6.)+layer+sin(time*1.49+t*11.)*(1.-t)*.92;
          h=sin(a)+.17*sin(a*2.176);
          p.z+=h*.525+sin(time*1.07+u*2.)*(1.-t)*.812;
          p.x+=t*t*4.326+.34*h+(1.-t)*(sin(time+layer*.62+t*2.4)*.694-3.021);
          p.y+=.127*cos(a)+1.67*u+1.53*sin(u*4.21)*(1.-t);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader: `
        uniform sampler2D grain;varying vec2 st;varying float h;
        void main(){
          float thread=texture2D(grain,st*4.2).r;
          float alpha=.421+.179*h+.158*thread;
          if(st.x>.975||st.y<.019)alpha+=.226;
          gl_FragColor=vec4(vec3(1.28,1.196,1.114)*(.91+.23*h+.11*thread),alpha);
          #include <colorspace_fragment>
        }`,
    });
    mesh(root, new T.PlaneGeometry(7.492, 18.663, 124, 43), curtain, -0.273 * n, -0.428 * n, 0.416 * n);
  }
  return { root, time };
}
