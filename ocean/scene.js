/* Local decorative layer. All geometry is drawn locally; no page text is rendered here. */
const DeepOcean = (() => {
  const logo = 'M6 14C9 8 16 5 23 6Q26 6 30 4Q32 4 29 8C29 12 38 21 42 24L43 21Q36 16 39 4Q42 12 47 11Q51 10 55 7Q55 16 47 18Q46 29 40 34Q40 36 45 38Q42 40 35 38C20 49 0 37 6 14ZM8 18C6 29 13 38 23 37Q20 35 21 31Q27 37 35 38C28 29 21 17 8 18ZM30 20Q35 21 38 26Q35 27 33 24L33 22L32 23Z';
  function path(c, d, fill, stroke, width=1) {
    const p = new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(p,'evenodd')}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p)}
  }
  function oval(c,x,y,a,b,color,angle=0) {
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,angle,0,Math.PI*2);c.fill();
  }
  function whale(c,t) {
    const wave=Math.sin(t*2.45), tip=wave*18, mid=Math.sin(t*2.45+.7)*7;
    const dark='#061122',white='#def6ff',rim='#87cde8';
    c.save();c.rotate(.045*Math.sin(t*1.22));
    // The flukes pitch behind the peduncle, lagging the torso.
    c.save();c.translate(-74,tip);c.rotate(-.24*wave);
    path(c,'M5 0Q-4 -13 -25 -15Q-18 -5 -8 0Q-18 4 -22 12Q-4 11 5 0Z',dark,rim,.7);
    c.restore();
    path(c,'M28 3Q39 10 43 19Q40 22 24 12Z','#193452');
    const skin=c.createLinearGradient(0,-22,0,19);
    skin.addColorStop(0,'#244868');skin.addColorStop(.38,'#0b203a');skin.addColorStop(1,dark);
    path(c,`M-76 ${tip-2} Q-50 ${mid-6} -19 -14 Q-15 -17 -25 -41 Q-17 -42 1 -18 C31 -24 62 -18 70 -5 Q82 9 60 14 C29 23 6 20 -22 11 Q-49 ${mid+6} -76 ${tip+2}Z`,skin,rim,.85);
    path(c,`M-54 ${mid+1} Q-20 -4 -14 2 C-2 13 23 16 36 12 Q61 7 72 5 Q69 15 38 17 C13 21 0 15 -15 10 Q-29 2 -54 ${mid+1}Z`,white);
    path(c,'M-23 -9Q-9 -21 5 -13Q-9 -14 -10 -4Z','#547592');
    oval(c,35,-5,11,4.8,white,.19);oval(c,52,2,2.3,2,dark);oval(c,53,1.5,.8,.8,'white');
    path(c,'M57 7Q67 8 73 4',null,dark,.9);
    c.save();c.translate(21,8);c.rotate(.19*Math.sin(t*2.45-.6));
    path(c,'M6 0C0 20 -22 30 -21 19Q-16 5 -10 1',dark,'#5c95b5',.65);c.restore();c.restore();
  }
  function girl(c,t) {
    const black='#0c162a',line='#92d7ef',snow='#f4fbff',skin='#ffdfcd';
    c.save();c.rotate(.06*Math.sin(2*t));
    c.save();c.translate(12,22);c.rotate(.16*Math.sin(3*t));
    path(c,'M-3 4Q27 5 27 -24Q17 -30 19 -40L30 -34L42 -42Q44 -31 33 -25Q35 14 -3 13Z',black,line);
    path(c,'M2 10Q24 8 31 -10Q28 11 2 11',snow);c.restore();
    for(const s of [-1,1]){
      c.save();c.scale(s,1);
      path(c,'M4 17L12 20L13 37Q9 43 4 38Z',snow,line);
      oval(c,9,37,6,4,black);
      path(c,'M16 -18Q33 -3 29 8Q28 20 38 14Q28 30 12 11Z',black,line);
      c.restore();
    }
    path(c,'M-11 5L-23 26Q0 35 23 26L11 5Z',black,line);
    path(c,'M-8 6L-12 24Q0 29 12 24L8 6Z',snow);
    oval(c,0,-10,28,25,black);oval(c,0,-8,26,22,skin);
    path(c,'M-25 0Q-32 -7 -38 -17L-28 -15Q-26 -33 -7 -35Q-7 -45 5 -44Q0 -41 0 -36Q23 -36 28 -15L38 -17Q36 -7 25 0L19 -15L12 -9L4 -20Q3 -13 -8 -8L-6 -19Q-13 -10 -20 -10Z',black,line);
    path(c,'M-16 -30Q-9 -36 -5 -34Q-10 -28 -10 -18Z M17 -27Q26 -23 24 -17Q15 -17 17 -27Z',snow);
    for(const s of [-1,1]){
      const x=s*11;
      oval(c,x*1.52,2,5,2,'#ff9d9c');
      if(t%3.7<.16)oval(c,x,-4,5,1,black);
      else {oval(c,x,-4,4.5,6,black);oval(c,x,-1,3.4,2.7,'#2287b5');oval(c,x-1,-6,1.8,1.8,snow)}
    }
    path(c,'M-3 3Q0 6 3 3',null,'#974d60',1.3);
    oval(c,0,16,12,6,snow);path(c,'M-14 16Q0 20 14 16Q10 31 -10 26Z','#589ac5',snow);
    for(const s of [-1,1])oval(c,s*12,20,4,4,skin);
    c.restore();
  }
  function mount(host) {
    const canvas=document.createElement('canvas');
    canvas.setAttribute('aria-hidden','true');
    canvas.style.cssText='display:block;width:100%;height:100%;pointer-events:none';
    host.append(canvas);
    const c=canvas.getContext('2d'), media=matchMedia('(prefers-reduced-motion: reduce)');
    let w,h,raf,last=0,t=0,start=30+90*Math.random(),until=0,paused=false,dead=false;
    const dust=Array.from({length:100},()=>[Math.random(),Math.random(),Math.random()]);
    function change(){
      if(t<until){
        if(media.matches||paused){until=0;start=t+30+Math.random()*90;draw()}
        return;
      }
      start=t;until=t+6+Math.random()*3;
      if(paused||media.matches){start=t-1.3;draw()}
    }
    function draw(){
      c.clearRect(0,0,w,h);
      for(const [a,b,r] of dust){
        const x=a*w+9*Math.sin(b*50+t*.36),y=((b*h-t*(2+8*r))%h+h)%h;
        oval(c,x,y,.35+r,.35+r,'rgba(166,228,255,'+(.07+.32*r*r)+')');
      }
      if(t>=start && !until)change();
      if(until && t>=until){start=t+30+90*Math.random();until=0}
      const phase=Math.max(0,Math.min(1,(t-start)/1.2,(until-t)/1.2));
      const morph=phase*phase*(3-2*phase), glow=Math.sin(morph*Math.PI);
      const size=Math.min(1.15,w/600,h/485);
      const u=t*.119-.55;
      const x=w/2+(w/2-124*size)*Math.sin(u);
      const y=h*(.192+.055*Math.sin(u*2+.5)+.019*Math.sin(t*.97));
      c.save();c.translate(x,y);c.scale(size,size);
      const light=c.createRadialGradient(0,0,1,0,0,112);
      light.addColorStop(0,'rgba(116,230,255,'+(.13+glow*.8)+')');light.addColorStop(1,'#4cdfff00');
      oval(c,0,0,112,112,light);
      c.save();c.globalAlpha=.92*(1-morph);
      const turn=Math.cos(u);
      const facing=(turn<0?-1:1)*(.24+.76*Math.tanh(6*Math.abs(turn)));
      c.scale(facing*(1-.4*morph),1-.4*morph);c.rotate(.115*Math.cos(u*2+.5));
      whale(c,t);c.restore();
      if(morph>0){c.save();c.globalAlpha=morph;c.scale(.42+.63*morph,.42+.63*morph);girl(c,t);c.restore()}
      for(let i=0;i<22;i++){
        const a=i*2.4+t*.8,r=(t*27+17*i)%92;
        c.globalAlpha=(1-r/92)*(.25+.74*glow);
        const bx=Math.cos(a)*r,by=Math.sin(a)*r-r*.4;
        c.beginPath();c.arc(bx,by,1+i%4,0,Math.PI*2);c.strokeStyle='#bdefff';c.stroke();
      }
      c.restore();
      const state=morph===1?'girl':morph>0?'changing':'orca';
      if(host.dataset.form!==state)host.dataset.form=state;
    }
    function frame(now){
      if(now-last>=32){if(last)t+=Math.min(.1,(now-last)/1000);last=now;draw()}
      raf=requestAnimationFrame(frame);
    }
    function sync(){
      cancelAnimationFrame(raf);last=0;
      if(dead||document.hidden||!w||!h)return;
      draw();
      if(!paused&&!media.matches)raf=requestAnimationFrame(frame);
    }
    const ro=new ResizeObserver(()=>{
      w=host.clientWidth;h=host.clientHeight;
      const scale=Math.min(devicePixelRatio,1.5,1920/Math.max(1,w));
      canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
      c.setTransform(scale,0,0,scale,0,0);sync();
    });
    ro.observe(host);document.addEventListener('visibilitychange',sync);media.addEventListener('change',sync);
    return {change,pause(value){paused=value;sync()},destroy(){
      dead=true;ro.disconnect();document.removeEventListener('visibilitychange',sync);
      media.removeEventListener('change',sync);cancelAnimationFrame(raf);canvas.remove();
    }};
  }
  return {logo,mount};
})();
