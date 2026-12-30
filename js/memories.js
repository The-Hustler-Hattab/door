(function () {
	"use strict";
	const keepsakes = window.memoryAlbum;
	if (!Array.isArray(keepsakes) || !keepsakes.length) return;

	const byId=id=>document.getElementById(id);
	const album=byId("album"), page=byId("page"), shelf=byId("shelf"), last=keepsakes.length;
	let photo=0, walk=null;
	const pages = keepsakes.slice();
	const snapshot = -1;
	const unlockKey = "door.garden.open.v1";
	function showPage(i) {
		photo=i;
		const end = i === snapshot;
		const item = end ? {
			title: "Our next memory",
			note: "I’m saving this spot for the next time I get to put my arm around you. Until then, I made us a little picture of our own.",
			alt: "Our two little characters holding hands beneath a red heart."
		} : pages[i];
		byId("print").hidden=end;
		byId("snapshot").hidden=!end;
		if(end)walk.snapshot(byId("snapshot"));
		else byId("print").src=item.src;
		byId("print").alt=item.alt;
		byId("caption").textContent=item.title;
		byId("counter").textContent=end?"To be continued":i>=last?"♥ Secret garden ♥":"Memory "+String(i+1).padStart(2,'0')+" / "+last;
		byId("note").textContent=item.note;
		byId("browse").hidden=end;
		byId("prevPhoto").disabled=i===0;
		byId("nextPhoto").disabled=i===pages.length-1;
		byId('carry').hidden=!walk || i>=last;
		byId('carry').textContent=end?"Open the flower door →":"Keep walking →";
		shelf.hidden=true;page.hidden=false;
		if(!album.open)album.showModal();
		album.scrollTop=0;
		if(walk){walk.pause();if(!end && i<last)walk.mark(i);}
	}
	function openShelf(){
		if(walk)walk.pause();
		shelf.hidden=false;page.hidden=true;
		if(!album.open)album.showModal();
		album.scrollTop=0;
	}
	function thumbnail(item,i){
		const b=document.createElement('button'),im=document.createElement('img');
		im.src=item.src;im.alt=item.alt;
		if(i>=last)b.className="goldMoment";
		im.style.objectPosition="50% "+(100*(item.focusY ?? .5))+"%";
		b.append(im,item.title);
		b.onclick=()=>showPage(i);
		byId('thumbs').append(b);
	}
	keepsakes.forEach(thumbnail);
	function unlockGarden() {
		if (pages.length !== last) return;
		for (const item of window.gardenPhotos) {
			thumbnail(item, pages.length);
			pages.push(item);
		}
		try { localStorage.setItem(unlockKey,"yes"); } catch (_) { /* Session only. */ }
	}
	try {
		if (localStorage.getItem(unlockKey) === "yes") unlockGarden();
	} catch (_) { /* Storage can be blocked in private browsing. */ }
	window.visitSecretGarden = function(ctx, canvas, sound, reduced, finish) {
		window.startGarden(canvas, ctx, sound, reduced, unlockGarden, finish);
	};
	byId("leftPic").src=keepsakes[7%last].src;
	byId("rightPic").src=keepsakes[8%last].src;
	byId("centerPic").src=keepsakes[0].src;
	byId('openBook').onclick=byId('book').onclick=byId('allPhotos').onclick=openShelf;
	byId('prevPhoto').onclick=()=>showPage(photo-1);
	byId('nextPhoto').onclick=()=>showPage(photo+1);
	byId('closeBook').onclick=()=>album.close();
	byId('carry').onclick=()=>{
		album.close();
		if(photo===snapshot)walk.finish();
		else walk.resumeAt(photo+1);
	};
	album.addEventListener('keydown',e=>{
		if(page.hidden||photo===snapshot)return;
		if(e.key==='ArrowLeft'&&photo>0)showPage(photo-1);
		if(e.key==='ArrowRight'&&photo<pages.length-1)showPage(photo+1);
	});

	window.beginMemoryWalk = function(ctx,canvas,sound,reduced,finish,tools){
		const {oval,stroke,accessory,clamp}=tools;
		const trail=byId('trail'),book=byId('book'),action=byId('activate');
		const group=new AbortController(), listen=(node,key,fn)=>node.addEventListener(key,fn,{signal:group.signal});
		const actors=[0,1].map(()=>new Peep({x:0,y:0},{circles:[]}));
		const pics = keepsakes.map(item => {
			const image = new Image();
			image.src = item.src;
			return image;
		});
		const seen=new Set();
		// Position and camera are measured in photo intervals, independent of viewport width.
		let pos=0,target=0,cam=0,dir=1,lastFrame=0,clock=0,key=0,live=true,openOnArrival=false,view;
		let stride=0;
		trail.hidden=false;
		const clampStop=n=>clamp(n,0,last), atRest=()=>Math.abs(target-pos)<.001;
		const verbs=keepsakes.map(m=>m.action).concat("Take our photo");
		function ui(){
			const end=target===last;
			byId("which").textContent=end?"One more frame":"Memory "+String(target+1).padStart(2,"0")+" / "+last;
			byId("stopName").textContent=end?"Our next memory":keepsakes[target].title;
			book.querySelector('span').textContent=seen.size+"/"+last;
			action.textContent=atRest()?verbs[target]:"Walking…";
			action.disabled=!atRest();
			byId("backStep").disabled=target===0;
			byId("nextStep").disabled=end;
			byId("tips").textContent=end?"A little something for you, Mary Ann":"Tap a photo or walk with ← and →";
		}
		function go(n,open=false){
			n=clampStop(n);
			if(n!==pos&&!reduced)sound.start();
			if(n!==pos)dir=n>pos?1:-1;
			target=n;openOnArrival=open;
			if(reduced)cam=pos=target;
			ui();if(atRest()&&open)reveal();
		}
		function reveal(){
			if(!atRest()||album.open)return;
			key=0;openOnArrival=false;
			sound.start();sound.play("heart",.13,1+target*.02);
			showPage(target===last?snapshot:target);
		}
		// One nine-frame cycle per photo, with the two walkers a quarter cycle apart.
		function advanceStride(distance){
			// Keep the first and last footfalls clear of the photo's opening chime.
			const before=Math.floor(stride*4+.5);
			stride+=distance;
			const step=Math.floor(stride*4+.5);
			if(step!==before&&sound.enabled()){
				createjs.Sound.play("step",{volume:step%2 ? .4 : .32});
			}
		}
		function pair(c,x,y,scale,walking){
			c.save();c.translate(x,y);c.scale(scale,scale);
			actors.forEach((a,i)=>{
				c.save();c.translate(i?22:-22,0);
				a.direction=walking?dir:(i?-1:1);
				a.frame=walking?1+Math.floor(((stride+i*.25)%1)*9):0;
				a.drawShadow(c);a.draw(c,p=>accessory(p,i,!walking));
				c.restore();
			});
			stroke(c,"M-22 -21 L0 -13 L22 -21","#302926",2.2);
			if(!walking)drawVectorHeart(c,0,-66,10+Math.sin(clock*3),"#be243f");
			c.restore();
		}
		walk={
			pause(){key=0;openOnArrival=false},
			resumeAt(n){if(Math.abs(n-pos)>1){cam=pos=n-1}go(n)},
			mark(i){seen.add(i);ui()},
			snapshot(card){
				card.width=800;card.height=720;
				const c=card.getContext('2d');c.fillStyle="#fff6e7";c.fillRect(0,0,800,720);
				c.save();c.translate(400,170);c.scale(1.2,1.2);
				stroke(c,"M0 0 C-162 -124 -162 124 0 0 C162 -124 162 124 0 0","#c22d46",5);
				c.restore();
				pair(c,400,546,3.8,false);
				c.fillStyle="#913046";c.textAlign="center";c.font="54px Keepsake, Georgia";c.fillText("Mohammed & Mary Ann",400,641);
			},
			finish(){
				live=false;
				group.abort();
				byId('backStep').onclick=byId('nextStep').onclick=action.onclick=null;
				trail.hidden=true;
				walk=null;
				window.visitSecretGarden(ctx,canvas,sound,reduced,finish);
			}
		};
		byId('backStep').onclick=()=>go(target-1);
		byId('nextStep').onclick=()=>go(target+1);
		action.onclick=reveal;
		listen(window,"keydown",e=>{
				if(album.open||e.ctrlKey||e.metaKey||e.altKey)return;
				const k=({ArrowLeft:-1,KeyA:-1,ArrowRight:1,KeyD:1})[e.code];
				if(k){
					e.preventDefault();
					if(!e.repeat){key=k;go(target+k)}
				}else if((e.code==="Space"||e.code==="Enter")&&!e.repeat&&e.target.tagName!=="BUTTON"){
					e.preventDefault();reveal();
				}
		});
		listen(window,'keyup',()=>{key=0});
		listen(window,'blur',()=>{key=0});
		listen(canvas,"click",e=>{
				if(!view||album.open)return;
				const rect=canvas.getBoundingClientRect(),x=(e.clientX-rect.left)*canvas.width/rect.width;
				const i=clampStop(Math.round(cam+(x-view.mid)/view.gap));
				if(i===target||Math.abs(x-view.mid-(i-cam)*view.gap)<view.card*.63)go(i,true);
				else go(target+(x<view.mid?-1:1));
		});
		function paint(){
			const w=canvas.width,h=canvas.height;
			if(!w||!h)return;
			const mid=w*.5,u=Math.min(w/560,h/750),ground=h*.765;
			const card=Math.min(w*.53,h*.31),gap=Math.min(w*.8,Math.max(card*1.9,w*.345)),cy=h*.43;
			view={mid,gap,card};
			const progress=cam/last, blend=(a,b)=>'rgb('+a.map((v,i)=>Math.round(v+(b[i]-v)*progress)).join(',')+')';
			const sky=ctx.createLinearGradient(0,0,0,h);
			sky.addColorStop(0,blend([255,252,242],[236,194,189]));
			sky.addColorStop(.67,blend([249,245,229],[255,231,184]));
			sky.addColorStop(1,'#fff9ef');
			ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
			oval(ctx,w*.77,h*(.27+.27*progress),45*u,45*u,'#fff4c5');
			ctx.lineJoin=ctx.lineCap='round';
			// The background moves more slowly than the photos.
			for(let j=0;j<2;j++){
				const y=ground-u*(j?42:88);
				ctx.beginPath();ctx.moveTo(0,ground);
				for(let x=0;x<=w+10;x+=8)ctx.lineTo(x,y+u*(32*Math.sin(x/u*.008+cam*(.6+j)+j*4)+14*Math.sin(x/u*.02+cam)));
				ctx.lineTo(w,ground);ctx.fillStyle=j?'#d5d8bb':'#e6e5cc';ctx.fill();
			}
			for(let k=-1;k<=last;k++){
				let x=mid+(k+.5-cam*.66)*gap;
				if(x<-100*u||x>w+100*u)continue;
				ctx.save();ctx.translate(x,ground);ctx.scale(u*(k%2?.75:1),u*(k%2?.75:1));
				oval(ctx,0,-166,58,90,'#a3b294');
				oval(ctx,-21,-163,46,75,'#b5c199');
				stroke(ctx,"M-3 0 Q2 -91 0 -210 M0 -97 L-30 -143 M0 -128 L28 -166 M0 -164 L-20 -188","#76795d",3);
				ctx.restore()
			}
			ctx.fillStyle="#fffaf0";ctx.fillRect(0,ground,w,h-ground);
			ctx.beginPath();ctx.moveTo(0,ground);ctx.lineTo(w,ground);ctx.strokeStyle="#6c604b";ctx.lineWidth=u*2;ctx.stroke();
			for(let k=-3;k<last*8+5;k++){
				let x=mid+(k/8+.07-cam)*gap;
				if(x<0||x>w||Math.abs(x-mid)<80*u)continue;
				ctx.save();ctx.translate(x,ground);ctx.scale(u,u);
				stroke(ctx,'M0 0 Q-2 -14 -6 -16 M0 0 Q0 -8 8 -12','#657553',1.6);
				if(k%3)drawVectorHeart(ctx,-6,-16,6,k%2?"#d06a60":"#fff7df");ctx.restore()
			}
			for(let i=0;i<=last;i++){
				const x=mid+(i-cam)*gap;
				if(x<-card||x>w+card)continue;
				const active=Math.abs(i-cam)<.51;
				ctx.save();ctx.translate(x,cy);
				ctx.rotate((i%2?1:-1)*(active?.037:.095));
				const s=card*(active?1:.82);
				ctx.shadowColor="#55372230";ctx.shadowBlur=15*u;ctx.shadowOffsetY=6*u;
				ctx.fillStyle='white';ctx.fillRect(-s*.5,-s*.56,s,s*1.12);
				ctx.shadowColor="transparent";ctx.fillStyle="#f3e8da";ctx.fillRect(-s*.45,-s*.51,s*.9,s*.86);
				if(i===last){ctx.strokeStyle="#ab6c6c";ctx.lineWidth=2*u;ctx.setLineDash([6*u,6*u]);ctx.strokeRect(-s*.4,-s*.46,s*.8,s*.76);drawVectorHeart(ctx,0,-s*.04,s*.16,"#c83552")}
				else if(pics[i].naturalWidth){
					const im=pics[i],iw=im.naturalWidth,ih=im.naturalHeight;
					const scale=Math.max(s*.9/iw,s*.86/ih);
					ctx.drawImage(im,(iw-s*.9/scale)/2,(ih-s*.86/scale)*(keepsakes[i].focusY ?? .5),s*.9/scale,s*.86/scale,-s*.45,-s*.51,s*.9,s*.86);
				}
				if(seen.has(i))drawVectorHeart(ctx,0,s*.485,s*.08,'#bf354d');
				else {ctx.fillStyle="#825553";ctx.font="italic "+(s*.114)+"px Georgia";ctx.textAlign="center";ctx.fillText(i===last?"?":String(i+1).padStart(2,'0'),0,s*.505)}
				ctx.fillStyle="#edcf9edb";ctx.rotate(-.085);ctx.fillRect(-s*.17,-s*.6,s*.34,s*.105);
				ctx.restore();
			}
			pair(ctx,mid+(pos-cam)*gap,ground,Math.min(h/545,w/318),!atRest());
		}
		function frame(now){
			if(!live)return;
			let dt=lastFrame?Math.min(.05,(now-lastFrame)/1000):0;lastFrame=now;
			if(!album.open){
				if(!reduced)clock+=dt;
				if(!atRest()){
					const distance=Math.min(Math.abs(target-pos),dt*1.04);
					pos+=Math.sign(target-pos)*distance;
					advanceStride(distance);
					if(atRest()){
						pos=target;ui();
						if(openOnArrival)reveal();
						else if(key&&!reduced)go(target+key);
					}
				}
				cam+=(pos-cam)*(1-Math.exp(-dt*7));
				paint();
			}
			requestAnimationFrame(frame);
		}
		ui();paint();action.focus({preventScroll:true});requestAnimationFrame(frame);
	};

	// Keep the original intro by default. The preview menu is available at index.html?memories.
	window.memoryMenu = function() {
		const container=byId('whole_container');
		const menu=byId('opening');
		const viewport=document.createElement('meta');
		viewport.name='viewport';
		viewport.content='width=device-width, initial-scale=1';
		document.head.append(viewport);
		STAGE=4;
		menu.hidden=false;
		container.inert=true;
		function launch(which) {
			if(menu.hidden)return;
			menu.hidden=true;
			container.inert=false;
			viewport.remove();
			updateContainerScale();
			startFinale();
			if(which!=='seven')finishFinale(which==='garden'?'garden':which==='walk');
		}
		byId('gardenPreview').onclick=()=>launch('garden');
		byId('preview_seven').onclick=()=>launch('seven');
		byId('preview_bridge').onclick=()=>launch('bridge');
		byId('goWalk').disabled=false;
		byId('goWalk').onclick=()=>launch('walk');
		byId('goWalk').focus({preventScroll:true});
	};
})();
