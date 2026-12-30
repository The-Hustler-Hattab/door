(function () {
	"use strict";
	const photos = [
		{src:"private-memories/garden-1.jpg", focusY:.2, title:"If I could stop time…",
		 alt:"Mary Ann holds Mohammed’s cheek as their foreheads touch, her floral fan raised.",
		 note:"Your hand on my cheek, your fan still in the air. I wish I could stay in that little second before the kiss."},
		{src:"private-memories/garden-2.jpg", focusY:.2, title:"Right here",
		 alt:"Mary Ann and Mohammed kiss in their red and floral robes.",
		 note:"I know how much you love this picture. I love it too, Mary Ann. I can almost feel your hand on the back of my neck."}
	];
	const messages = ["One more kiss?", "I missed you.", "Isa pa, mahal ko.", "Okay, just one more…", "Who am I kidding? I could do this forever."];
	// Each caption gets a quiet reading interval between the two fades.
	const fadeSeconds=.85;
	const captions=[
		{start:0, text:"If I could stop time…"},
		{start:4.2, text:"I know exactly when I would stop it."},
		{start:9.8, text:"Right here."},
		{start:13.8, text:"With you in my arms."},
		{start:18.2, text:"No distance."},
		{start:22, text:"No goodbyes."},
		{start:25.8, text:"Just us."}
	];
	// Center the photo dissolve on the pause before “Right here.”
	const kissCaptionAt=captions[2].start;
	const $ = id => document.getElementById(id);
	const min = Math.min, max = Math.max;
	const clamp = x => min(1,max(0,x));
	function ease(x) { x=clamp(x); return x*x*(3-2*x); }
	const ink="#452c38", red="#b22b47", gold="#f7bd65";
	const petalColors=["#f59aab","#ffaebe","#fff0e9","#ef799a","#ffcecf"];
	function ellipse(c,x,y,w,h,fill,angle=0) {
		c.beginPath(); c.ellipse(x,y,w,h,angle,0,2*Math.PI);
		c.fillStyle=fill; c.fill();
	}
	function pen(c,d,color=ink,width=2,fill=null) {
		const p=new Path2D(d);
		if(fill){ c.fillStyle=fill; c.fill(p); }
		c.strokeStyle=color; c.lineWidth=width; c.stroke(p);
	}
	function flower(c,x,y,r,color){
		for(let i=0;i<5;i++){
			const a=2*Math.PI*i/5;
			ellipse(c,x+r*.58*Math.cos(a),y+r*.58*Math.sin(a),r*.56,r*.35,color,a);
		}
		ellipse(c,x,y,r*.21,r*.21,"#e6a348");
	}

	// Cache the ink and blossom layers on resize, drawing moving petals separately.
	function landscape(canvas){
		const bg=document.createElement("canvas"), c=bg.getContext("2d");
		const w=bg.width=canvas.width, h=bg.height=canvas.height;
		const u=min(w/630,h/690), ground=h*.735, half=w/(2*u);
		let seed=721;
		const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
		const sky=c.createLinearGradient(0,0,0,h);
		sky.addColorStop(0,"#fad4cd");sky.addColorStop(.38,"#fff5e5");
		sky.addColorStop(.73,"#ffd2b2");sky.addColorStop(1,"#fff3dc");
		c.fillStyle=sky;c.fillRect(0,0,w,h);
		c.translate(w/2,ground); c.scale(u,u);c.lineJoin=c.lineCap="round";
		ellipse(c,142,-231,61,61,"#ff9a83");
		for(let i=0;i<9;i++)ellipse(c,rand()*2*half-half,-260+rand()*100,50+rand()*80,2+rand()*3,"#fff6e3a6");
		for(let i=0;i<3;i++){
			c.beginPath();c.moveTo(-half,0);
			for(let x=-half;x<half+15;x+=12)c.lineTo(x,-148+i*37+26*Math.sin(x/68+3*i)+12*Math.sin(x/31+i)+rand()*4);
			c.lineTo(half+15,0);c.fillStyle=["#d4a3ac","#b78896","#826a80"][i];c.fill();
		}
		c.fillStyle="#edbec0";c.fillRect(-half,-58,half*2,83);
		for(let i=0;i<145;i++)ellipse(c,rand()*2*half-half,rand()*66-56,rand()*25+3,rand()+.6,"#fff4e990");
		// A distant shrine gate, curved footbridge and reflected sun.
		c.save();c.translate(-145,-65);c.scale(.82,.82);
		pen(c,"M-32 7 L-28 -102 M32 7 L28 -102 M-45 -79 H45 M-51 -96 Q0 -91 51 -96","#af4b45",8);
		pen(c,"M-57 -105 Q0 -96 57 -105","#543642",6);
		pen(c,"M0 -97 V-80","#883540",9);c.restore();
		pen(c,"M54 -21 Q165 -109 300 -20","#743a50",10);
		pen(c,"M53 -42 Q165 -130 300 -41","#b43749",5);
		for(let i=0;i<=10;i++){
			const t=i/10,x=54+222*t+24*t*t,y=-21-176*t*(1-t);
			pen(c,'M'+x+' '+y+' v-26',"#9a3342",3);
		}
		c.beginPath();c.moveTo(-half,-48);c.quadraticCurveTo(0,44,half,-55);
		c.lineTo(half,h/u);c.lineTo(-half,h/u);c.fillStyle="#fff2dc";c.fill();
		for(let i=0;i<8;i++)ellipse(c,(i%2?28:-28),22+i*27,55+i*9,7+i*.8,"#ecd5c5");
		for(let i=0;i<190;i++){
			const x=(rand()-.5)*half*2;
			if(Math.abs(x)>80)ellipse(c,x,rand()*155+8,1+rand()*5,1+rand()*1.5,petalColors[i%5],rand()-.5);
		}
		for(const sign of [-1,1]){
			c.save();c.scale(sign,1);c.translate(min(half*.86,420),0);
			pen(c,"M-52 6 C-8 -15 -54 -82 -13 -155 Q16 -193 -16 -289 Q-47 -343 -94 -372 Q-43 -363 -14 -327 Q-41 -421 -84 -449 Q-34 -438 2 -378 L61 -454 Q34 -380 13 -332 C39 -238 48 -186 10 -126 Q-15 -60 46 7 Q12 -3 -52 6Z","#533344",3,"#653847");
			pen(c,"M-27 -21 Q-49 -90 -8 -149 M-4 -164 Q34 -212 3 -292 M-30 -6 L-14 -21","#aa6972",3);
			pen(c,"M0 -242 Q-45 -309 -122 -303 L-185 -330 M-66 -300 L-92 -353 M19 -200 Q73 -247 115 -235","#613845",8);
			for(let i=0;i<5;i++){
				const x=-20-34*i, y=-300-16*i;
				pen(c,'M'+x+' '+y+' q-12 -13 -40 -15',"#603242",3);
			}
			// Small hanging paper lanterns.
			pen(c,"M-139 -324 V-233 M-89 -303 V-200","#71465a",1.6);
			for(const [x,y] of [[-139,-228],[-89,-194]]){
				ellipse(c,x,y,13,18,"#c74c55");ellipse(c,x,y,8,17,"#ff8e6a");ellipse(c,x,y,4,16,"#ffcc86");
				c.fillStyle=ink;c.fillRect(x-7,y-19,14,4);c.fillRect(x-7,y+15,14,4);
				c.fillStyle=red;c.fillRect(x-1,y+19,2,14);
			}
			const clusters=[[0,-395,110],[70,-320,88],[-73,-373,66],[-142,-332,50],[70,-263,52],[-22,-315,54],[-194,-355,40]];
			for(const [x,y,r] of clusters){
				ellipse(c,x,y,r,r*.68,"#ed95ac");
				for(let i=0;i<115;i++){
					const a=rand()*Math.PI*2,d=r*Math.sqrt(rand());
					flower(c,x+Math.cos(a)*d,y+Math.sin(a)*d*.7,rand()*11+4,petalColors[Math.floor(rand()*5)]);
				}
			}
			for(let i=0;i<12;i++){
				const x=rand()*145-65;
				ellipse(c,x,rand()*24-16,rand()*18+12,rand()*19+15,i%2?"#535660":"#697164");
			}
			c.restore();
		}
		const blossoms=Array.from({length:36},(_,i)=>[
			i<23?rand()*98-49:(i%2?39:-40)+rand()*6,
			i<23?-111+rand()*10:-109+rand()*40,4+rand()*5,petalColors[i%5]
		]);
		return {bg,w,h,u,ground,blossoms};
	}
	function flowerDoor(c,art,open){
		c.save();c.scale(1.8*art.u,1.8*art.u);
		ellipse(c,0,1,52,6,"#d5aaa2");
		pen(c,"M-42 0 L-44 -112 L42 -106 L39 0 Z",ink,3,"#8f3545");
		pen(c,"M-34 0 L-36 -102 L34 -97 L31 0 Z",gold,1.8,"#fff5ce");
		// Swing the panel around its left edge, leaving the flowers on the frame.
		c.save();c.translate(-35,0);
		c.transform(1-.96*open,.13*open,0,1,0,0);
		pen(c,"M1 0 L-1 -102 L69 -97 L66 0 Z",gold,1.8,"#642d40");
		drawVectorHeart(c,35,-45,16,"#ffce71");
		c.restore();
		pen(c,"M-50 -112 Q-5 -105 50 -107",ink,5);
		for(const blossom of art.blossoms)flower(c,...blossom);
		c.restore();
	}

	function person(c,girl,x,y,scale,step,lean,kiss){
		c.save();c.translate(x,y);c.scale(girl?-scale:scale,scale);
		const dress=girl?"#332d40":"#ad273d";
		ellipse(c,0,1,23,3,"#65404032");
		for(const side of [-1,1]){
			const foot=side*(6+step*5);
			pen(c,"M"+side*5+" -19 L"+foot+" 0 h5",ink,3);
		}
		c.translate(0,-Math.abs(step)*2);
		pen(c,"M-10 -62 Q-26 -53 -28 -32 L-15 -28 L-18 -11 Q0 -6 18 -11 L15 -30 L27 -32 Q21 -54 10 -62Z",ink,2,dress);
		pen(c,"M-10 -61 L7 -42 M11 -61 L-8 -42",gold,2);
		if(girl)for(let i=0;i<13;i++)flower(c,Math.sin(i*2.4)*13,-14-i*2.8,2+(i%3),petalColors[i%5]);
		pen(c,"M-15 -41 H15 L16 -33 H-16Z",ink,1,girl?"#db6254":"#492c3d");
		pen(c,"M-14 -36 H14",gold,1);
		c.save();c.translate(5*lean,-77+3*lean);c.rotate((girl?-.15:.23)*lean);
		if(girl)ellipse(c,-16,-15,11,10,ink);
		ellipse(c,0,0,21.5,22.5,ink);ellipse(c,0,0,19.5,20.5,"#fffdf4");
		if(girl){
			pen(c,"M-18 7 Q-28 -17 -7 -21 Q12 -26 19 -9 Q0 -9 -7 -14 Q-10 2 -18 7",ink,1,ink);
			flower(c,-15,-15,6,"#f392a3");
		}else{
			pen(c,"M-18 -8 Q-1 -15 18 -9 M-12 -8 Q-15 4 -4 3 Q4 3 3 -9 M7 -9 Q8 4 14 3 Q20 2 19 -8",ink,2);
		}
		ellipse(c,-6,5,5,2.5,"#ffa1a4");ellipse(c,16,5,3,2,"#ffa1a4");
		if(lean>.55)pen(c,"M-6 -2 q3 3 6 0 M11 -2 q3 3 5 0",ink,1.6);
		else for(const ex of [-3,13])ellipse(c,ex,-2,1.5,2,ink);
		pen(c,kiss?"M13 7 q4 -2 7 0":"M3 9 q4 4 8 0",ink,1.6);
		c.restore();
		const handX=22+lean*27,handY=-31-lean*(girl?34:3);
		pen(c,'M11 -47 Q20 -35 '+handX+' '+handY,ink,8);
		pen(c,'M11 -47 Q20 -35 '+handX+' '+handY,dress,5);
		ellipse(c,handX,handY,4,4,ink);ellipse(c,handX,handY,3,3,"#fffdf4");
		if(girl){
			c.translate(-22,-33);c.rotate(-.67-lean*.48);
			pen(c,"M0 0 L-24 -26 Q0 -50 24 -26Z",ink,1.4,"#382b3e");
			for(let i=-3;i<=3;i++)pen(c,'M0 0 L'+i*7+' '+(-35+i*i),gold,.8);
			for(let i=-2;i<3;i++)flower(c,i*8,-28+i*i*1.4,4,i%2?"#dc5a71":"#ffd8e2");
		}
		c.restore();
	}

	window.gardenPhotos=photos;
	window.startGarden=function(canvas,ctx,sound,reduced,unlock,finish){
		const kissAt=kissCaptionAt-(reduced?0:.825);
		const root=$("garden"),title=$("gardenTitle"),line=$("gardenLine"),act=$("gardenAct");
		const actions=$("gardenActions"),heart=$("gardenHeart"),exit=$("gardenExit");
		const book=$("gardenBook"),reveal=$("gardenReveal"),verse=$("gardenVerse"),note=$("gardenNote");
		const one=$("firstMoment"),two=$("secondMoment"),help=$("gardenHelp");
		const events=new AbortController();
		const listen=(el,event,fn)=>el.addEventListener(event,fn,{signal:events.signal});
		let mode="",elapsed=0,previous=0,clock=0,art,holding=false,progress=0;
		let kissTime=0,kisses=0,active=true,auto=false,second=false,captionIndex=-1;
		root.hidden=false;
		for(const [i,im] of [one,two].entries()){
			im.alt=photos[i].alt;
			im.src=photos[i].src;
		}
		two.style.opacity=0;
		function enter(state){
			mode=state;elapsed=0;
			root.setAttribute("data-scene",mode);
			const reading=mode==="note", cinema=mode==="reveal";
			note.hidden=!reading;reveal.hidden=!(cinema||reading);
			reveal.setAttribute("aria-hidden",String(!cinema));
			title.hidden=reading||cinema;
			actions.hidden=reading;
			actions.inert=mode==="opening";
			heart.hidden=mode!=="heart";
			book.hidden=exit.hidden=mode!=="again";
			act.hidden=["approach","heart","embrace","reveal","exit"].includes(mode);
			help.textContent="";
			switch(mode){
			case "gate":
				$("chapterName").textContent="A secret garden";
				line.textContent="If I could stop time…";
				act.textContent="Open the door";sound.garden();
				break;
			case "meet":
				$("chapterName").textContent="Beneath the blossoms";
				line.textContent="Come a little closer, my love.";
				act.textContent="← Walk to Mohammed";
				help.textContent="Tap the path or press ←";
				break;
			case "heart":
				line.textContent="Stay here with me.";
				help.textContent="Hold the heart, or tap it once.";
				heart.focus({preventScroll:true});
				break;
			case "embrace":
				line.textContent="Just one more second…";
				break;
			case "reveal":
				sound.moment(kissAt);
				break;
			case "note":
				sound.openGardenNote();
				unlock();note.scrollTop=0;note.focus({preventScroll:true});
				break;
			case "again":
				sound.settle();
				$("chapterName").textContent="Two golden memories unlocked";
				line.textContent=messages[0];act.textContent="Kiss me ♥";
				help.textContent="Tap us for another kiss.";
				break;
			case "exit":
				line.textContent="For you, Mary Ann.";
				$("chapterName").textContent="One last door";
				break;
			}
			if(!act.hidden&&!actions.hidden&&!actions.inert)act.focus({preventScroll:true});
		}
		function interact(){
			if(!active||$("album").open)return;
			sound.start();
			if(mode==="gate"){sound.play("heart",.13);enter(reduced?"meet":"opening");}
			else if(mode==="meet")enter("approach");
			else if(mode==="heart")auto=true;
			else if(mode==="again"&&kissTime<=.1){
				kissTime=1.35;
				line.textContent=messages[++kisses%messages.length];
				sound.play("heart",.13,1+.04*(kisses%4));
			}
		}
		listen(act,"click",()=>{
			if(mode==="reveal"&&!act.hidden)enter("note");
			else interact();
		});
		listen(canvas,"click",interact);
		listen(heart,"pointerdown",e=>{
			if(e.button!==0)return;
			holding=true;
			if(heart.setPointerCapture)heart.setPointerCapture(e.pointerId);
		});
		listen(heart,"pointerup",()=>{holding=false;auto=true;});
		listen(heart,"pointercancel",()=>{holding=false;});
		listen(heart,"click",interact);
		listen(window,"blur",()=>{holding=false;});
		listen(window,"keydown",e=>{
			if(e.repeat||$("album").open||e.altKey||e.ctrlKey||e.metaKey)return;
			if(mode==="reveal")return; // Only the focused note button advances the photographs.
			if((mode==="meet"&&["ArrowLeft","KeyA"].includes(e.code))||
				(["Space","Enter"].includes(e.code)&&e.target.tagName!=="BUTTON"&&mode!=="note")){
				e.preventDefault();interact();
			}
		});
		listen($("backGarden"),"click",()=>enter("again"));
		listen(book,"click",()=>$("book").onclick());
		listen(exit,"click",()=>{if(mode==="again")enter("exit");});
		function updatePhotos(){
			if(!second&&elapsed>=kissAt){
				second=true;
				two.style.opacity=1;
			}
			if(captions[captionIndex+1]&&elapsed>=captions[captionIndex+1].start){
				captionIndex++;
				verse.textContent=captions[captionIndex].text;
			}
			const age=elapsed-captions[captionIndex].start;
			const next=captions[captionIndex+1];
			const remaining=next?next.start-elapsed:Infinity;
			const opacity=reduced?1:ease(min(age,remaining)/fadeSeconds);
			if(verse.style.opacity!==String(opacity))verse.style.opacity=String(opacity);
			if(!next&&age>=1.6&&act.hidden){
				act.textContent="A note for you →";
				act.hidden=false;
				act.focus({preventScroll:true});
			}
		}
		function update(dt){
			elapsed+=dt;
			if(!reduced&&mode!=="embrace")clock+=dt;
			if(mode==="opening"&&elapsed>=1.5)enter("meet");
			if(mode==="approach"&&elapsed>(reduced?.05:1.8))enter("heart");
			if(mode==="heart"){
				if(holding||auto)progress=clamp(progress+dt/(reduced?.15:1.5));
				heart.style.setProperty("--fill",100*progress+"%");
				if(progress>=1)enter("embrace");
			}
			if(mode==="embrace"&&elapsed>(reduced?.08:1.3))enter("reveal");
			if(mode==="reveal"&&act.hidden)updatePhotos();
			kissTime=max(0,kissTime-dt);
			if(mode==="exit"&&elapsed>(reduced?.12:1.35)){
				active=false;events.abort();root.hidden=true;finish();
			}
		}
		function paint(){
			if(!canvas.width||!canvas.height||mode==="note"||(mode==="reveal"&&elapsed>1.15))return;
			const opening=mode==="opening", door=mode==="gate"||mode==="exit";
			if(!art||art.w!==canvas.width||art.h!==canvas.height)art=landscape(canvas);
			const {bg,w,h,u,ground}=art;
			ctx.save();
			const approaching=mode==="meet"||opening?0:mode==="approach"?ease(elapsed/1.8):1;
			const together=mode==="heart"?ease(progress):mode==="again"?1:mode==="embrace"||mode==="reveal"?1:0;
			const repeatKiss=reduced?Number(kissTime>0):Math.sin(kissTime/1.35*Math.PI);
			const kiss=mode==="again"?repeatKiss:mode==="embrace"?ease(elapsed/1.1):mode==="reveal"?1:0;
			const scale=min(h/482,w/365)*(1+.26*together);
			const light=opening?ease(elapsed/.8)*(1-ease((elapsed-.8)/.7)):0;
			const zoom=opening?1+light*.13:1+(.09*approaching+.12*together)*(reduced||door?0:1);
			ctx.translate(w/2,ground);ctx.scale(zoom,zoom);ctx.drawImage(bg,-w/2,-ground);
			ctx.lineCap=ctx.lineJoin="round";
			if(door||opening){
				ctx.save();
				if(opening)ctx.globalAlpha=1-ease((elapsed-.56)/.42);
				flowerDoor(ctx,art,opening?ease(elapsed/.78):0);
				ctx.restore();
			}
			if(!door){
				if(opening)ctx.globalAlpha=ease((elapsed-.72)/.74);
				const gap=scale*(35-6*together-5*kiss);
				const step=mode==="approach"?Math.sin(elapsed*15):0;
				person(ctx,false,-gap,0,scale,0,together,kiss>.5);
				person(ctx,true,gap+(1-approaching)*min(w*.28,145*u),0,scale*.94,step,together,kiss>.5);
				if(mode==="heart")heart.style.top=(ground-120*scale*zoom)*100/h+"%";
				if(mode==="again"||mode==="embrace"){
					drawVectorHeart(ctx,0,-121*scale,(12+kiss*4)*scale,red);
					if(!reduced&&mode==="again"&&kissTime>0){
						const t=1-kissTime/1.35;
						drawVectorHeart(ctx,10*Math.sin(t*5)*scale,(-129-t*44)*scale,9*scale,red,Math.sin(t*Math.PI));
					}
				}
			}
			ctx.globalAlpha=1;
			if(!reduced){
				for(let i=0;i<54;i++){
					const y=((i*.618+clock*(.033+.001*(i%20)))%1)*h-ground;
					const x=(i*.3763%1-.5)*w+Math.sin(clock*1.2+i)*18*u;
					ellipse(ctx,x,y,(3+i%4)*u,2.6*u,petalColors[i%5],clock+i);
				}
			}
			ctx.restore();
			if(opening){
				const glow=ctx.createRadialGradient(w/2,ground-90*u,0,w/2,ground-90*u,Math.hypot(w,h)*.72);
				glow.addColorStop(0,"#fffdf3");glow.addColorStop(1,"#ffe5cc40");
				ctx.save();ctx.globalAlpha=light;ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);ctx.restore();
			}
			if(mode==="exit"&&!reduced){
				ctx.fillStyle="rgba(255,252,246,"+ease(elapsed/1.3)+")";ctx.fillRect(0,0,w,h);
			}
		}
		function frame(now){
			const dt=previous?min(.08,(now-previous)/1000):0;previous=now;
			if(!document.hidden&&!$("album").open){
				update(dt);
				if(!active)return;
				paint();
			}
			requestAnimationFrame(frame);
		}
		enter("gate");paint();requestAnimationFrame(frame);
	};
})();
