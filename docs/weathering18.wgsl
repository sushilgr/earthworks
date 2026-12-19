// Phase 18 machine finish. Rest-space wear for the excavator, dozer, crane,
// both tippers and the grader. Metres, +Z up, sRGB in and out.
// Needs noise(vec2f)->f32 from yard.wgsl. No bindings, loops or derivatives.
// Six value noises up close, four past 8.5 mm of footprint, three past 45 mm.
struct Finish18 {
  color: vec3f,      // sRGB. Where metallic is high this is the reflection tint
  roughness: f32,    // perceptual, .05 to .97
  metallic: f32,
  occlusion: f32,    // multiply ambient light only
  micro: vec2f       // tangent slopes, already faded with px
}
fn machineFinish18(base:vec3f, local:vec3f, n:vec3f, z:f32, actor:i32, joint:i32, wet:f32, px:f32)->Finish18 {
  let truck=actor==9||actor==19;
  let crawler=actor==6||actor==7;
  let crane=actor==8;

  // Material from source colour. Dust baked into the meshes sits near chroma .34.
  let hi=max(base.r,max(base.g,base.b));
  let chroma=(hi-min(base.r,min(base.g,base.b)))/max(hi,.02);
  let teal=select(0.,smoothstep(.26,.33,base.g)*smoothstep(1.2,1.4,base.g/max(base.r,.02)),actor==19&&base.b<base.g*1.1);
  let glass=smoothstep(1.32,1.46,base.b/max(base.r,.02))*smoothstep(.15,.165,base.b)*(1.-teal);
  let warmth=base.r/max(base.g,.02);
  let oxide=smoothstep(1.32,1.46,warmth)*(1.-smoothstep(1.75,1.95,warmth))*(1.-smoothstep(.43,.53,hi))
    *(1.-smoothstep(2.7,3.2,base.r/max(base.b,.02)))*smoothstep(.36,.5,chroma);

  // Wheels share their rest pose with the body, so radius comes from the hub.
  let wheel=(truck&&joint>=3&&joint<=8)||(actor==10&&joint>=2&&joint<=7);
  let axle=(joint-select(2,3,truck))/2;
  let hubX=select(select(-2.88,select(2.8,-1.6,axle==1),axle<2),select(-1.63,select(3.84,-.3,axle==1),axle<2),truck);
  let tyreR=select(.58,.51,truck);
  let rr=length(vec2f(local.x-hubX,local.z-tyreR))/tyreR;
  let tyre=select(0.,smoothstep(.625,.665,rr),wheel);
  let shoe=(crawler&&joint>=60&&joint<160)||(crane&&joint>=23);
  let rod=(actor==6&&(joint==8||joint==12||joint==16||joint==20))||(actor==7&&(joint==8||joint==12))||(truck&&(joint==11||joint==12));
  let pin=crawler&&((joint>=7&&joint<=22&&((joint-7)&3)>=2)||(actor==6&&(joint==27||joint==28))||(actor==7&&(joint==31||joint==32)));
  let rope=crane&&((joint>=4&&joint<=15)||joint==21||joint==22);
  let soil=actor==6&&joint==5;
  let rubble=actor==9&&joint>13;

  let vivid=smoothstep(.40,.56,chroma)*smoothstep(.24,.34,hi);
  let ivory=select(0.,smoothstep(.075,.12,chroma)*smoothstep(.50,.62,hi),(truck&&joint!=1)||actor==10);
  var paint=max(max(vivid,ivory),teal)*(1.-glass)*(1.-oxide)*(1.-tyre);
  if(shoe||rod||rope||soil||rubble||pin){paint=0.;}
  // Dark parts are painted castings, hose and plastic. Bright ones are bare steel.
  var steel=(1.-paint)*(1.-glass)*(1.-tyre);
  let baked=smoothstep(.12,.32,chroma)*steel*(1.-oxide);

  // ---------------------------------------------------------------- patterns
  let seed=vec2f(f32(actor)*3.71+f32(joint&255)*1.37,f32(joint&255)*.83);
  let q=local.xz+local.y*vec2f(.71,.84)+seed;
  let near=1.-smoothstep(.012,.045,px);
  let fine=1.-smoothstep(.0022,.0085,px);
  let broad=noise(q*1.9);
  let mid=noise(q*8.3+broad*1.6);
  let run=.57*noise(vec2f((local.x+local.y*.8)*8.+seed.x+mid*.35,local.z*2.2+broad*1.28))+.43*mid;
  var chip=.5;var g=vec2f(.5);
  if(near>0.){chip=mix(.5,noise(q*61.+mid*1.9),near);}
  if(fine>0.){g=mix(g,vec2f(noise(q*171.),noise(q.yx*183.+7.4)),fine);}

  // ---------------------------------------------------------------- where work touches the machine
  var edge=0.;      // paint loss
  var polish=0.;    // metal kept bright by soil or rock
  var grease=0.;var soot=0.;var recess=0.;
  if(wheel){
    edge=.80*(1.-smoothstep(.012,.05,abs(rr-.60)));
    recess=(1.-smoothstep(.36,.56,rr))*.5;
    grease=.55*(1.-smoothstep(.07,.17,rr));
  }else if(truck){
    if(joint==1){
      edge=smoothstep(1.97,2.05,local.z)*.85+.35*(1.-smoothstep(1.14,1.26,local.z));
      polish=.62*max(n.z,0.)*(1.-smoothstep(1.35,1.7,local.z))*(1.-paint);
    }else if(joint==2){edge=.55*smoothstep(2.02,2.12,local.z)+.75*(1.-smoothstep(1.22,1.34,local.z));}
    else if(joint==0){
      edge=.28*(1.-smoothstep(.55,1.15,local.z));
      let a=local.xy-vec2f(2.463,-.97);
      soot=(1.-smoothstep(.05,.30,length(a)))*smoothstep(1.9,2.9,local.z);
    }
  }else if(actor==10&&joint==1){
    polish=max(1.-smoothstep(.10,.17,local.z),.62*(1.-smoothstep(.26,.60,local.z+.18*(mid-.5)))*smoothstep(-.12,-.04,local.x));
    edge=.75*(1.-smoothstep(.16,.62,local.z));
    grease=.5*smoothstep(.69,.72,local.z)*(1.-smoothstep(.78,.82,local.z));
  }else if(actor==10&&joint==0){
    edge=.20*(1.-smoothstep(.70,1.1,local.z));
    soot=(1.-smoothstep(.06,.28,length(local.xy-vec2f(-2.26,.20))))*smoothstep(2.0,2.7,local.z);
  }else if(actor==6){
    if(joint==4){
      polish=smoothstep(.92,1.22,local.x+.22*(mid-.5));edge=.45+.4*polish;
      grease=.8*(1.-smoothstep(.09,.24,length(local.xz)));
    }else if(joint==2||joint==6){
      let tip=select(2.9,5.7,joint==2);
      let d=min(length(local.xz),length(local.xz-vec2f(tip,0.)));
      grease=1.-smoothstep(.10,.36,d+.12*(mid-.5));
      edge=.16+.34*select(0.,smoothstep(1.7,2.8,local.x),joint==6);
    }else if(joint==1){
      soot=(1.-smoothstep(.06,.34,length(local.xy-vec2f(-1.25,1.2))))*smoothstep(2.2,2.8,local.z);
      edge=.22*(1.-smoothstep(.95,1.35,local.z));
    }
  }else if(actor==7){
    if(joint==2){
      let face=smoothstep(-.34,-.12,local.x);
      polish=max(1.-smoothstep(.13,.24,local.z),.70*face*(1.-smoothstep(.30,.86,local.z+.30*(mid-.5)))*max(0.,1.-abs(n.z)));
      edge=max(.85*(1.-smoothstep(.22,.95,local.z)),.5*smoothstep(1.80,1.90,abs(local.y)));
    }else if(joint==1){
      soot=(1.-smoothstep(.06,.34,length(local.xy-vec2f(.75,-.22))))*smoothstep(2.0,2.7,local.z);
      edge=.25*(1.-smoothstep(.85,1.3,local.z));
    }
  }else if(crane){
    if(joint==2){
      edge=.42*smoothstep(.47,.57,max(abs(local.y),abs(local.z)));
      grease=.9*(1.-smoothstep(.10,.34,length(local.xz)));
    }else if(joint==3){polish=.34*smoothstep(.30,.80,mid*.6+broad*.4)*(1.-smoothstep(.2,.6,local.z));}
  }
  if(shoe){polish=(1.-smoothstep(.004,.028,local.z))*(.65+.35*mid);}
  if(pin){grease=.72;}
  if(rope){grease=.62;}

  // ---------------------------------------------------------------- bare finish
  var c=base;var rough=.6;var metal=0.;var bump=.020;
  let lum=dot(base,vec3f(.2126,.7152,.0722));
  // Weathered enamel: less chroma, slow tonal drift, chalk on upward faces.
  let up=max(n.z,0.);
  var coat=mix(base,vec3f(lum),(.136+.146*broad)*(1.-.45*ivory))*(.792+.158*broad+.059*mid);
  coat=mix(coat,vec3f(lum*.94+.055),.15*up*up*broad);
  coat*=1.-.10*smoothstep(.55,.85,run)*(1.-up);
  let coatRough=.28+.19*broad+.075*up;
  // Metals: dark castings stay dielectric, brighter parts move to bare steel.
  let bare=smoothstep(.30,.47,hi)*(1.-.75*baked)*(1.-oxide);
  var iron=mix(base*(.90+.20*mid),min(base*1.22+vec3f(.035),vec3f(.80)),bare);
  let oxideTone=mix(vec3f(.285,.185,.130),vec3f(.395,.262,.178),chip);
  let bloom=clamp(oxide*.8+.60*smoothstep(.57,.76,.45*chip+.25*mid+.30*broad)*(.35+.65*bare),0.,1.)*(1.-polish);
  iron=mix(iron,oxideTone*(.82+.3*mid),bloom);
  let ironMetal=mix(.10,.88,bare)*(1.-.85*bloom);
  let ironRough=mix(mix(.63,.43,bare)+.12*(mid-.5),.86,bloom);
  let rubber=mix(base,vec3f(lum),.55)*(.84+.18*broad+.10*mid);

  c=coat*paint+iron*steel+rubber*tyre+mix(base,vec3f(lum*.85),.28)*vec3f(.60,.63,.64)*glass;
  rough=coatRough*paint+ironRough*steel+(.80+.08*mid)*tyre+.065*glass;
  metal=ironMetal*steel;
  bump=.016*paint+.034*steel+.060*tyre+.002*glass;

  // ---------------------------------------------------------------- chips: primer rim, then steel or rust
  let low=1.-smoothstep(.35,1.7,z);
  let cluster=smoothstep(.38,.74,.6*broad+.4*run);
  let loss=clamp(edge*(.50+.42*cluster)+(.03+.13*low)*cluster,0.,1.);
  let at=mix(.91,.546,sqrt(loss));
  let field=.50*chip+.28*mid+.11*run+.11*g.x;
  let flake=mix(.36*loss*loss,smoothstep(at,at+.028,field),near)*paint;
  let core=mix(.4,smoothstep(at+.030,at+.085,field),near);
  let aged=smoothstep(.36,.66,broad)*(1.-.55*edge);
  let primer=vec3f(.315,.300,.282)*(.88+.22*mid);
  let under=mix(vec3f(.575,.565,.545),oxideTone*.74,aged);
  c=mix(c,mix(primer,under,core),flake);
  metal=mix(metal,.82*core*(1.-aged),flake);
  rough=mix(rough,mix(.70,mix(.40,.86,aged),core),flake);
  bump=mix(bump,.050,flake);

  // Scoured steel on cutting edges, shoes, bed floor and ball.
  let scour=clamp(polish*(1.-glass)*(1.-tyre),0.,1.)*mix(1.,smoothstep(.12,.42,chip*.5+mid*.5),.45*near);
  c=mix(c,vec3f(.655,.645,.625)*(.86+.20*mid),scour*.88);
  metal=mix(metal,.94,scour);rough=mix(rough,.29+.14*mid,scour);bump=mix(bump,.022,scour);

  // ---------------------------------------------------------------- dirt, soot and oil
  let mess=.55*(mid-.5)+.45*(broad-.5);
  let splash=1.-smoothstep(.10,1.28,z+mess);
  let settled=up*up*(.10+.24*broad);
  let streak=.13*smoothstep(.56,.80,run)*(1.-up)*(1.-smoothstep(1.2,3.4,z));
  var dirt=splash*(.34+.46*mid)+settled+streak+recess*.35;
  dirt*=select(1.,.64,truck||actor==10)*(1.-.45*baked);        // those meshes already carry road dust
  if(shoe){dirt=.30+.48*mid;}
  if(actor==6&&joint==4){dirt=max(dirt,.20+.40*broad);}
  dirt*=1.-.85*scour;
  dirt*=1.-.60*glass;
  dirt*=1.-tyre*.75*smoothstep(.955,.985,rr);                    // tread wears itself clean
  if(rod||rope){dirt*=.12;}
  dirt=clamp(dirt*(1.-.30*wet*(1.-splash)),0.,.86);
  let dust=mix(vec3f(.452,.412,.352),vec3f(.300,.262,.218),clamp(splash*.75+.35*(mid-.5),0.,1.))*(.88+.20*chip);
  c=mix(c,dust,dirt);rough=mix(rough,.93,dirt);metal*=1.-dirt;bump=mix(bump,.095,dirt);

  let carbon=clamp(soot*(.55+.6*mid),0.,.88);
  c=mix(c,vec3f(.066,.063,.060),carbon);rough=mix(rough,.88,carbon);metal*=1.-carbon;
  let oil=clamp(grease*(.30+.75*mid)+.16*smoothstep(.74,.9,run)*splash*paint,0.,.80)*(1.-glass);
  c=mix(c,vec3f(.092,.082,.068),oil);rough=mix(rough,.33+.12*chip,oil);metal*=1.-.8*oil;

  if(rod){                                                        // chrome, with a thin film of oil
    let film=.10+.16*smoothstep(.5,.8,mid);
    c=mix(min(base*1.05,vec3f(.86)),vec3f(.36,.34,.31),film);rough=.13+.16*film;metal=1.-.35*film;bump=.003;
  }
  if(actor==6&&joint>=160&&hi<.2){ c=base*(.86+.21*mid); metal=0.; rough=.65+.18*mid;bump=.018; }
  if(soil){
    c=mix(vec3f(.335,.262,.190),vec3f(.462,.378,.286),.55*mid+.45*chip)*(.88+.2*broad);rough=.95;metal=0.;bump=.14;
  }
  if(rubble){c=base*(.86+.14*broad+.10*mid);rough=.93;metal=0.;bump=.09;}

  // ---------------------------------------------------------------- water
  let w=clamp(wet,0.,1.);
  let porous=max(clamp(dirt+tyre*.35+flake*.3,0.,1.),select(0.,1.,soil||rubble));
  c*=1.-w*(.07+.33*porous)*(1.-glass);
  let film=w*(.52+.30*up)*(1.-.35*porous);
  rough=mix(rough,max(.055,rough*.34),film);

  var ao=.60+.40*smoothstep(.02,1.15,z);
  ao*=1.-.20*max(-n.z,0.)*(1.-smoothstep(.6,2.4,z));
  ao*=1.-.42*recess;
  if(shoe){ao*=.90;}
  rough=clamp(rough+.035*(1.-fine)*(1.-glass),.05,.97);
  return Finish18(clamp(c,vec3f(.02),vec3f(.92)),rough,clamp(metal,0.,1.),ao,(g-.5)*2.*bump*(1.-.55*w));
}
