import * as T from "three";

// 从同一帧的深度缓冲重建视空间中的邻域。相反方向成对采样，平面斜率相互抵消。
export function finish(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera) {
  const available = renderer.extensions.has("EXT_color_buffer_float");
  const target = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    samples: 0,
  });
  const pass = new T.Scene();
  const mat = new T.ShaderMaterial({
    uniforms: {
      beauty: { value: target.texture },
      closeFocus: { value: 0 },
      depth: { value: target.depthTexture },
      frustum: { value: new T.Vector2() },
      clip: { value: new T.Vector2(camera.near, camera.far) },
    },
    vertexShader: `
      varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader: `
      varying vec2 coord;
      uniform sampler2D beauty, depth;
      uniform vec2 frustum, clip;uniform float closeFocus;
      float viewZ(vec2 uv){
        float z=texture2D(depth,uv).r;
        return clip.x*clip.y/(clip.y-z*(clip.y-clip.x));
      }
      float occlusion(vec2 uv,float z,float r){
        float dz=z-viewZ(uv);
        return clamp((dz-.003)/(r+abs(dz)), -.5,.78)*(1.-smoothstep(.28,1.26,abs(dz)));
      }
      void main(){
        vec3 light=texture2D(beauty,coord).rgb;
        float z=viewZ(coord);
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        float shade=0.;
        for(int i=0;i<9;++i){
          float t=(float(i)+.43)/9.;
          float a=2.4*float(i)+grain*3.14;
          float r=.023+.369*t*t;
          vec2 d=r*vec2(cos(a),sin(a))/(z*frustum);
          shade+=max(0.,occlusion(coord+d,z,r)+occlusion(coord-d,z,r));
        }
        float ao=exp(-.382*shade);
        float radius=mix(3.1*(1.-smoothstep(29.,33.,z)),3.9*smoothstep(6.91,11.,abs(z-29.8)),closeFocus);
        if(radius>.1){
          vec2 px=radius/vec2(textureSize(beauty,0));
          for(int j=0;j<12;j++){
            float a=float(j)*2.4;
            light+=texture2D(beauty,coord+vec2(cos(a),sin(a))*px*sqrt(float(j)+.5)*.446).rgb;
          }
          light/=13.;
        }
        vec2 pos=(coord-.5)*2.;
        float falloff=1.-.084*dot(pos,pos);
        light*=vec3(pow(ao,.84),pow(ao,.97),ao)*falloff;
        gl_FragColor=vec4(light,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb+=vec3(.017,.02,.029)*(1.-gl_FragColor.rgb)+.027*(grain-.5);
      }`,
    depthWrite: false,
    depthTest: false,
  });
  const plane = new T.Mesh(new T.PlaneGeometry(2, 2), mat);
  plane.frustumCulled = false;
  pass.add(plane);
  return {
    render(scene: T.Scene, low: boolean, focus: number) {
      if (!available || low) {
        renderer.render(scene, camera);
        return;
      }
      const { width, height } = renderer.domElement;
      target.setSize(width, height);
      mat.uniforms.closeFocus.value = focus;
      const y = Math.tan((camera.fov * Math.PI) / 360) * 2;
      mat.uniforms.frustum.value.set(y * camera.aspect, y);
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(pass, camera);
    },
    dispose() {
      plane.geometry.dispose();
      mat.dispose();
      target.dispose();
    },
  };
}
