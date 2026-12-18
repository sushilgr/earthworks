// Unit metres, origin at neutral driver eye. +X right, +Y up, +Z ahead.
// Every moving item has a joint in the same stream. Labels are UVs on the
// physical console. No screen-aligned dashboard or frame-time canvas work.
import {buildTrim20} from './trim20.js';
const TAU=2*Math.PI;
export const controls20=[
 ['ignition','ENGINE',-.556,-.345,.644,'Start or stop engine','O'],
 ['park','PARK',-.460,-.345,.644,'Parking brake','B'],
 ['lamp','LIGHTS',-.373,-.345,.644,'Work lamps','L'],
 ['wipe','WIPER',-.303,-.345,.644,'Windshield wipers','F'],
 ['abs','ABS',-.372,-.427,.636,'Anti-lock braking',''],
 ['tc','TC',-.303,-.427,.636,'Traction control',''],
 ['reverse','R',.293,-.339,.644,'Reverse range',''],
 ['neutral','N',.348,-.339,.644,'Neutral',''],
 ['drive','D',.403,-.339,.644,'Drive range',''],
 ['raise','LIFT',.488,-.339,.644,'Hold to raise bed','I'],
 ['lower','DROP',.556,-.339,.644,'Hold to lower bed','K'],
 ['hazard','△',.294,-.420,.636,'Hazard flashers','U'],
 ['display','PAGE',.372,-.420,.636,'Cycle trip computer','M'],
 ['horn','HORN',0,-.438,.462,'Hold air horn','J'],
 ['brake','BRAKE',-.095,-.737,.460,'Hold service brake','G'],
 ['throttle','GAS',.105,-.737,.460,'Hold accelerator in selected gear','W'],
 ['wheel','STEER',0,-.438,.484,'Drag wheel to steer','A / D'],
 ['port','L',-.70,-.035,1.055,'Drag left mirror to aim',''],
 ['starboard','R', .92,-.035,1.20,'Drag right mirror to aim',''],
 ...['Creep','Trim','Full'].map((label,i)=>['flow'+i,String(i+1),.453+i*.047,-.438,.605,label+' hoist speed',''])
].map(([key,tag,x,y,z,label,shortcut],i)=>({key,tag,x,y,z,label,shortcut,joint:10+i}));
export const switches20=Object.fromEntries(controls20.map(v=>[v.key,v]));
export function cabGeometry20(){
 const v=[],idx=[],canvas=document.createElement('canvas');canvas.width=canvas.height=2048;
 const g=canvas.getContext('2d',{alpha:false});g.fillStyle='#111818';g.fillRect(0,0,2048,2048);
 const metal=[.39,.403,.41,.35,.72],black=[.072,.084,.087,.69,.05],grip=[.129,.144,.15,.67,.04],mold=[.215,.231,.226,.73,.035],trim=[.32,.323,.299,.52,.3],yellow=[.986,.65,.142,.39,.12],red=[.68,.105,.066,.39,.15],white=[.96,.97,.95,.64,.01];
 const vert=(p,n,c,j=0,u=0,w=0,kind=0)=>{const a=v.length/16;v.push(...p,...n,...c,j,u,w,kind,0);return a};
 const quad=(a,b,c,d)=>idx.push(a,b,d,b,c,d);
 function face(x,y,z,w,h,c,j=0,uv=null,mode=1){
  const f=v.length/16,[u,t,U,T]=uv||[0,0,0,0];
  for(const [a,b] of [[-1,1],[1,1],[1,-1],[-1,-1]])vert([x+a*w/2,y+b*h/2,z],[0,0,-1],c,j,(a<0?u:U)/2048,(b>0?t:T)/2048,uv?mode:0);
  quad(f,f+1,f+2,f+3)
 }
 function shape(x,y,z,w,h,depth,r,c,j=0,bevel=.0025,s=4){
   r=Math.min(r,w*.499,h*.499);const b=Math.min(r*.8,bevel,depth*.38);
   const rings=[],N=(s+1)*4;
   for(const [offset,d,nx,nz] of [[b,-depth/2,0,-1],[.3*b,-depth/2+b*.22,.7,-.714],[0,-depth/2+b,1,0],[0,depth/2,1,0]]){
    const start=v.length/16;rings.push(start);
    for(let i=0;i<4;i++)for(let k=0;k<=s;k++){
     const a=Math.PI*.5*(i+k/s),cx=Math.cos(a),cy=Math.sin(a);
     vert([x+(i===0||i===3?1:-1)*(w/2-r)+(r-offset)*cx,y+(i<2?1:-1)*(h/2-r)+(r-offset)*cy,z+d],[nx*cx,nx*cy,nz],c,j)
    }
   }
   const front=vert([x,y,z-depth/2],[0,0,-1],c,j),back=vert([x,y,z+depth/2],[0,0,1],c,j);
   for(let k=0;k<N;k++){
    let q=(k+1)%N;
    idx.push(front,rings[0]+k,rings[0]+q,back,rings[3]+q,rings[3]+k);
    for(let e=0;e<3;e++)quad(rings[e]+k,rings[e]+q,rings[e+1]+q,rings[e+1]+k)
   }
 }
 const cylinder=(x,y,z,r,d,c,j=0,s=10)=>shape(x,y,z,2*r,2*r,d,r,c,j,.0019,s);
 const fasten=(x,y,z,r=.004)=>{cylinder(x,y,z,r,.0026,metal,0,2);shape(x,y,z-.00155,r*1.32,r*.27,.0005,.0003,black,0,.0002,1)};
 function text(s,x,y,size,fill='#f4ecdf',weight=670,font='system-ui'){
   g.font=weight+' '+size+'px '+font;g.fillStyle=fill;g.textAlign='center';g.textBaseline='middle';g.fillText(s,x,y)
 }
 const label=(s,x,y,z,w,h,tone='#e3e0d5',bg='#202828',joint=0)=>{
   const slot=legend++,u=(slot%8)*256,t=768+Math.floor(slot/8)*80;
   g.fillStyle=bg;g.fillRect(u,t,256,80);text(s,u+128,t+40,Math.min(56,382/s.length),tone,675);
   face(x,y,z,w,h,white,joint,[u+1,t+1,u+255,t+79])
 };
 let legend=0;
 const a=buildTrim20(-.438);
 for(let i=0;i<a.vertices.length;i+=12){
   const k=a.vertices,p=k[i+11];
   v.push(k[i],k[i+1],k[i+2],k[i+3],k[i+4],k[i+5],k[i+6],k[i+7],k[i+8],k[i+9],k[i+10],p,0,0,0,0)
 }
 for(const n of a.indices)idx.push(n);
 // Layered crash pad, fascia, glove box, lower kick panels and floor.
 shape(.14,-.515,.858,1.887,.438,.380,.049,mold,0,.014);
 shape(.14,-.314,.855,1.909,.048,.363,.022,grip,0,.011);
 shape(.14,-.346,.687,1.883,.010,.036,.004,trim);
 shape(.14,-.509,.663,1.817,.013,.018,.005,black);
 shape(.14,-.646,.707,1.87,.263,.115,.034,grip,0,.008);
 for(const x of [-.693,.688]){
   shape(x,-.372,.668,.134,.129,.043,.016,black);
   shape(x,-.372,.643,.127,.121,.013,.014,trim);
   shape(x,-.372,.634,.119,.111,.012,.012,black);
   for(let i=-3;i<=3;i++)shape(x,-.372+i*.013,.627,.104,.005,.023,.002,grip);
   shape(x,-.368,.614,.043,.009,.012,.003,trim);
   for(const k of [-1,1])fasten(x+k*.058,-.429,.629)
 }
 shape(.897,-.427,.697,.265,.203,.071,.020,black);
 shape(.897,-.427,.661,.254,.192,.016,.018,mold);
 shape(.897,-.392,.649,.113,.029,.018,.009,grip);
 shape(.897,-.386,.636,.098,.011,.011,.004,metal);
 // Leg well and high-contrast tactile pedal ribs.
 shape(.11,-.853,.58,1.92,.077,1.01,.026,black);
 for(let j=0;j<13;j++){
   shape(-.32+.051*j,-.808,.509,.033,.009,.513,.004,grip)
 }
 for(const k of ['brake','throttle']){
   const {x,y,z,joint:j}=switches20[k],w=k==='brake'?.123:.074;
   shape(x,y+.065,z+.04,.038,.185,.05,.01,metal,j);
   shape(x,y,z,w,.122,.022,.012,black,j);
   for(let i=-3;i<=3;i++)shape(x,y+.014*i,z-.014,w-.014,.006,.008,.002,trim,j);
 }
 // Mirror glass is attached to each machined bracket, lit by two rear cameras.
 for(const side of [-1,1]){
   const {x,y,z,joint:j}=switches20[side<0?'port':'starboard'];
   const w=z*.175,h=z*.253;
   shape(x,y,z+.026,w+.037,h+.040,.068,.037,black,0,.011);
   shape(x,y,z-.011,w+.014,h+.017,.014,.019,trim);
   shape(x,y,z-.018,w+.007,h+.009,.008,.015,black);
   face(x,y,z-.023,w,h,white,j,[0,0,2048,2048],side<0?2:3);
   shape(x+side*w*.23,-.236,z+.04,.022,.222,.032,.006,grip);
   shape(x+side*w*.23,-.293,(z+.91)/2,.036,.029,z-.81,.008,black)
 }
 // Twin sweep arms, anchored below the screen, and parked blades.
 for(const [k,x] of [-.657,.078].entries()){
  const j=4+k;cylinder(x,-.288,.959,.018,.034,black);
  shape(x+.177,-.273,.95,.382,.009,.016,.004,metal,j);
  shape(x+.357,-.26,.94,.566,.014,.016,.005,black,j);
  shape(x+.357,-.25,.94,.515,.004,.008,.001,trim,j);
  cylinder(x+.357,-.265,.935,.011,.024,grip,j)
 }
 // Double hood over the instrument recess with independently moving pointers.
 shape(0,-.328,.727,.558,.266,.15,.062,grip,0,.012,9);
 shape(0,-.310,.669,.529,.220,.044,.044,black,0,.006,9);
 shape(0,-.304,.649,.510,.202,.014,.042,trim,0,.004);
 shape(0,-.302,.641,.503,.196,.011,.04,black);
 const dials=[[-.113,-.271,.061,40,'km/h',8],[.113,-.271,.061,30,'rpm ×100',6],[-.206,-.277,.034,12,'bar',4],[.206,-.277,.034,16,'tonnes',4]];
 const axes=[];
 for(const [i,[x,y,r,max,title,major]] of dials.entries()){
   const X=256+512*i,Y=256;
   const dial=g.createRadialGradient(X-59,Y-80,30,X,Y,257);
   dial.addColorStop(0,'#263033');dial.addColorStop(.82,'#161f21');dial.addColorStop(1,'#090e10');g.fillStyle=dial;g.fillRect(X-256,0,512,512);
   for(let k=0;k<=major*5;k++){
     const f=k/(major*5),a=(.75+1.5*f)*Math.PI,c=Math.cos(a),s=Math.sin(a),bold=k%5===0,alarm=f>.8&&i!==0;
     const col=alarm?'#ff8c60':'#f7f1e2';
     g.strokeStyle=col;g.lineWidth=bold?7.5:3;g.beginPath();g.moveTo(X+c*225,Y+s*225);g.lineTo(X+c*(bold?191:208),Y+s*(bold?191:208));g.stroke();
     if(bold)text(String(Math.round(max*f)),X+158*c,Y+158*s,i<2?39:44,col,600);
   }
   text(title,X,Y+113,i<2?31:43,'#ddd7c9',560);
   if(i===1){g.beginPath();g.strokeStyle='#8ab9a0';g.arc(X,Y,235,1.17*Math.PI,1.72*Math.PI);g.lineWidth=9;g.stroke()}
   cylinder(x,y,.629,r+.005,.017,metal);cylinder(x,y,.619,r+.001,.009,black);
   const f=v.length/16,N=80,rv=(a,d)=>vert([x+Math.cos(a)*r*d,y+Math.sin(a)*r*d,.613],[0,0,-1],white,0,(X+Math.cos(a)*d*253)/2048,(Y-Math.sin(a)*d*253)/2048,1);
   rv(0,0);for(let k=0;k<N;k++){rv(TAU*k/N,1);idx.push(f,f+1+k,f+1+(k+1)%N)}
   const j=6+i;axes.push([x,y,.609]);
   shape(x,y+r*.34,.609,r*.050,r*1.07,.003,.0007,[1,.30,.10,.33,.15],j);
   cylinder(x,y,.604,r*.124,.010,grip);
   cylinder(x,y,.598,r*.079,.002,metal)
 }
 // Segmented LCD. Digits share a static atlas and change only in GPU uniforms.
 shape(0,-.271,.628,.097,.095,.022,.011,trim);
 shape(0,-.271,.614,.091,.089,.009,.009,[.042,.084,.082,.24,.3]);
 for(const [i,ch] of [...'0123456789NRDP- '].entries()){
   g.fillStyle='#0c1b1a';g.fillRect(128*i,512,128,176);text(ch,128*i+64,600,153,'#ccfbdb',650,'Menlo')
 }
 const segment=(x,y,w,h,j)=>face(x,y,.607,w,h,white,j,[1,513,127,687],4);
 segment(-.026,-.252,.023,.029,32);
 for(let i=0;i<2;i++)segment(.006+i*.019,-.252,.019,.029,33+i);
 label('km/h',.019,-.275,.607,.039,.011,'#bcd2c5','#0c1b1a');
 for(let i=0;i<4;i++)segment(-.009+.013*i,-.294,.0128,.018,35+i);
 face(-.028,-.294,.607,.022,.014,white,39,[0,1360,160,1440],5);
 for(const [i,s] of ['kg','rpm','slip','m'].entries()){g.fillStyle='#0c1b1a';g.fillRect(i*160,1360,160,80);text(s,i*160+80,1400,s==='slip'?49:60,'#9ebaae')}
 for(const [i,s] of ['ABS','TC','HOLD','PARK','LIGHT','WIPER'].entries()){
   const x=(i-2.5)*.043;
   shape(x,-.357,.63,.04,.021,.02,.005,grip);
   label(s,x,-.357,.619,.038,.012,'#f9eec9','#29312f',40+i)
 }
 // Pressable switch decks with recessed screws and extruded caps.
 for(const [x,w] of [[-.429,.335],[.424,.333]]){
   shape(x,-.387,.657,w,.184,.044,.018,black,0,.005);
   shape(x,-.387,.638,w-.012,.172,.014,.015,grip);
   for(const k of [-1,1])for(const z of [-1,1])fasten(x+k*(w/2-.016),-.387+z*.074,.627,.0035)
 }
 for(const o of controls20.slice(0,13)){
   const {key:k,x,y,z,joint:j,tag}=o;
   const gear=['reverse','neutral','drive'].includes(k),circle=k==='ignition'||k==='park';
   const w=gear?.043:circle?.058:.054;
   if(circle){
     cylinder(x,y,z-.013,.033,.022,metal);
     cylinder(x,y,z-.027,.030,.019,black);
     cylinder(x,y,z-.039,.026,.02,k==='park'?yellow:grip,j);
     label(tag,x,y,z-.050,.045,.016,k==='park'?'#27261b':'#d6f5e1',k==='park'?'#edaf42':'#222c2b',j);
   }else{
     shape(x,y,z-.011,w+.005,.068,.022,.006,black);
     shape(x,y,z-.026,w,.061,.019,.006,k==='hazard'?red:grip,j);
     label(tag,x,y-.004,z-.036,w-.005,gear||k==='hazard'?.022:.015,'#fffbeb',k==='hazard'?'#8c2214':'#20292a',j);
   }
   if(!circle)shape(x,y+.019,z-.036,w*.52,.004,.002,.001,[.72,.785,.66,.29,.08],j);
 }
 label('EARTHWORKS',-.495,-.421,.621,.139,.023,'#cbccbb','#202829');
 label('6 × 4    /    25 t',-.495,-.444,.621,.134,.016,'#b8c1b8','#202829');
 label('HYDRAULICS',.504,-.402,.619,.119,.019,'#e8dfc2','#202829');
 for(const [i,x] of [.453,.500,.547].entries()){
   cylinder(x,-.438,.63,.018,.021,black);cylinder(x,-.438,.616,.014,.018,grip,29+i);
   label(String(i+1),x,-.438,.605,.017,.019,'#e3f8dc','#202829',29+i)
 }
 // Cowl service seams and the fasteners along the padded ledge.
 for(let i=-5;i<=7;i++){shape(i*.125,-.304,.700,.113,.003,.003,.001,trim);if(Math.abs(i)>2)fasten(i*.125,-.316,.663,.003)}
 face(.10,.049,.973,1.89,.681,white,0,[0,0,2048,2048],6);
 return {vertices:new Float32Array(v),indices:new Uint32Array(idx),atlas:canvas,axes}
}
