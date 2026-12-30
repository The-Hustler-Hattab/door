(function () {
	"use strict";

	// Coordinates use a 1200 x 680 postcard. Mirror each shore about the center.
	const W = 1200, H = 680, shore = 340, deck = 485;
	const picks = [[72, 416], [266, 424], [164, 560]];
	const span = (W / 2 - shore) / picks.length;
	const mirror = (side, x) => side ? W - x : x;
	const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
	const directions = {
		ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
		KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1]
	};

	window.startBridge = function (onFinish, previousSound, origin = {x:.5, y:.75}, direct = false) {
		const scene = document.querySelector("#bridge");
		const get = selector => scene.querySelector(selector);
		const canvas = get("canvas"), ctx = canvas.getContext("2d");
		const cities = [get(".west"), get(".east")];
		const envelope = get(".bridge-letter"), paper = get(".paper"), hint = get(".hint");
		const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		const events = new AbortController();
		const listen = (node, event, fn) => node.addEventListener(event, fn, {signal: events.signal});
		const sound = previousSound || window.bridgeAudio(get(".sound"));
		if (previousSound) previousSound.bridge(get(".sound"));
		const held = new Set();
		const players = [0, 1].map(side => ({
			x: mirror(side, 175), y: deck, count: 0, built: 0, stride: 0, facing: side ? -1 : 1
		}));
		let active = 0, target = null, phase = reduced ? "collect" : "intro", phaseTime = 0, time = 0;
		let lastTime, sx, sy, unit, skylineScale, background;
		let cueTime = null;
		let physicsTime = 0;
		let lastStep = -Infinity;
		const world = {width:W, height:H, circles:[]};
		for (const p of players) p.actor = new Peep(p, world);
		const sparks = [], pieces = [];

		// Keep the original game's layout viewport unchanged outside this chapter.
		let viewport;
		if (!document.querySelector('meta[name="viewport"]')) {
			viewport = document.createElement("meta");
			viewport.name = "viewport";
			viewport.content = "width=device-width, initial-scale=1";
			document.head.append(viewport);
		}
		scene.hidden = false;
		scene.style.setProperty("--door-x", (100*origin.x) + "%");
		scene.style.setProperty("--door-y", (100*origin.y) + "%");
		scene.classList.add("arriving");
		get("header").hidden = false;
		cities.forEach(city => city.hidden = false);
		hint.hidden = false;
		get(".message").hidden = envelope.hidden = paper.hidden = true;
		get(".pieces").hidden = false;
		get(".pieces").replaceChildren();
		get(".progress").replaceChildren();
		for (const side of [0, 1]) {
			for (const [x, y] of picks) {
				const piece = { x: mirror(side, x), y, side, button: document.createElement("button") };
				const btn = piece.button;
				btn.type = "button";
				btn.className = "piece";
				btn.style.left = 100 * piece.x / W + "%";
				btn.style.top = 100 * piece.y / H + "%";
				btn.setAttribute("aria-label", "Collect heart " + (pieces.length + 1) + " in " + cities[side].textContent);
				btn.style.animationDelay = -pieces.length * .43 + "s";
				listen(btn, "click", () => {
					if (phase !== "collect" || btn.hidden) return;
					sound.start();
					select(side);
					target = piece;
				});
				get(".pieces").append(btn);
				get(".progress").append(document.createElement("i"));
				pieces.push(piece);
			}
		}

		function select(side) {
			if (side !== active) players[active].actor.vel = {x:0, y:0};
			active = side;
			cities.forEach((city, i) => city.classList.toggle("active", i === side));
			const name = side ? "Mary Ann" : "Mohammed";
			const count = players[0].count + players[1].count;
			hint.textContent = name + "  ·  " + count + "/6  ·  Tap a heart or use the arrow keys";
		}
		select(0);

		function release() { held.clear(); }
		listen(window, "blur", release);
		listen(window, "keydown", e => {
			if (phase !== "collect" || !Object.hasOwn(directions, e.code) || e.ctrlKey || e.altKey || e.metaKey) return;
			e.preventDefault();
			sound.start();
			target = null;
			held.add(e.code);
		});
		listen(window, "keyup", e => held.delete(e.code));

		function collect(p, piece) {
			piece.button.hidden = true;
			sound.play("heart", .17, .78 + .07 * (players[0].count + players[1].count));
			burst(piece.x, piece.y, 12, 66);
			p.count++;
			get(".progress").children[players[0].count + players[1].count - 1].className = "lit";
			if (target === piece) target = null;
			if (p.count < picks.length) {
				select(active);
			} else if (players[1-active].count < picks.length) {
				release();
				target = null;
				select(1-active);
			} else {
				cities.forEach(city => city.classList.remove("active"));
				release();
				target = null;
				hint.textContent = "The bridge is complete ♥";
				phase = "built";
				phaseTime = 0;
			}
		}

		// The costumed sprites skip Peep's draw-time sounds. Use actual movement
		// so a held key at the edge, a resize or a repeated frame stays silent.
		function footstep(volume) {
			// Both travelers can land at once during the crossing.
			if (time-lastStep < .15 || !sound.enabled()) return;
			lastStep = time;
			createjs.Sound.play("step", {volume});
		}
		function stride(p, distance, audible) {
			// Frame 4 is the first landing in each nine-frame walking cycle.
			const before = p.stride;
			p.stride += distance * .065 * 2.8;
			if (audible && Math.floor((before+6)/9) < Math.floor((p.stride+6)/9)) {
				footstep(phase==="walk" ? .4 : .5);
			}
		}

		// Travel in screen space to keep diagonals and speed consistent after rotation.
		function walk(p, dx, dy, distance) {
			const length = Math.hypot(dx * sx, dy * sy);
			if (!length) return true;
			const fraction = Math.min(1, distance / length);
			p.x += dx * fraction;
			p.y += dy * fraction;
			if (Math.abs(dx) > .01) p.facing = Math.sign(dx);
			stride(p, fraction * length / unit, !reduced);
			return fraction === 1;
		}

		function movePlayer() {
			const p = players[active], a = p.actor;
			let dx = 0, dy = 0;
			if (target) {
				dx = target.x-p.x;
				dy = target.y-p.y;
				const step = Math.min(1, 9 / (Math.hypot(dx,dy) || 1));
				a.vel.x = dx*step;
				a.vel.y = dy*step;
			} else {
				for (const code of held) {
					dx += directions[code][0];
					dy += directions[code][1];
				}
			}
			// Use the same acceleration and friction as the first two chapters.
			a.x = p.x;
			a.y = p.y;
			a.update(target ? {} : {left:dx<0, right:dx>0, up:dy<0, down:dy>0});
			const x = mirror(active, clamp(mirror(active,a.x), 25, shore-22));
			const y = clamp(a.y,392,575);
			if (!dx && Math.abs(a.vel.x)<.1) a.vel.x = 0;
			if (!dy && Math.abs(a.vel.y)<.1) a.vel.y = 0;
			const dist = Math.hypot(x-p.x,y-p.y);
			if (Math.abs(x-p.x)>.1) p.facing = Math.sign(x-p.x);
			stride(p, dist, dx!==0 || dy!==0);
			p.x=x; p.y=y;
			const piece = pieces.find(item => item.side===active && !item.button.hidden &&
				Math.hypot(item.x-p.x,item.y-p.y)<28);
			if (piece) {
				a.vel.x = a.vel.y = 0;
				collect(p,piece);
			}
		}

		function advance(next) {
			phase = next;
			phaseTime = 0;
		}
		function doorTravel(seconds) {
			return smooth((seconds-.35)/1.1);
		}
		function update(dt) {
			time += dt;
			phaseTime += dt;
			// Keep the strokes with the piano on slow displays. Silent play uses frame time.
			if (phase==="infinity" && cueTime) phaseTime = Math.max(phaseTime, cueTime());
			if (phase==="intro" && phaseTime>=1.25) advance("collect");
			for (const p of players) {
				const previous = Math.floor(p.built);
				p.built = Math.min(p.count, p.built + dt * 3.5);
				if (Math.floor(p.built)>previous) sound.play("wood", .11, .8);
			}
			if (phase==="collect") {
				physicsTime += dt;
				while (physicsTime>=1/30 && phase==="collect") {
					physicsTime -= 1/30;
					movePlayer();
				}
			} else if (phase==="built" && phaseTime>.45) {
				get("header").hidden = true;
				advance("walk");
				hint.textContent = "Meet in the middle ♥";
			} else if (phase==="walk") {
				let arrived = 0;
				players.forEach((p, side) => {
					const atShore = mirror(side, p.x)>=shore-.001;
					const goal = atShore ? W/2 - 21*unit/sx : shore;
					const speed = reduced ? Infinity : 238*unit*dt;
					if (walk(p,mirror(side,goal)-p.x,deck-p.y,speed) && atShore) arrived++;
				});
				if (arrived===2) {
					advance("together");
					sound.reunion(reduced);
					hint.hidden = true;
					cities.forEach(city => city.hidden = true);
				}
			} else if (phase==="together" && phaseTime>(reduced ? .1 : 1.25)) {
				advance("infinity");
				cueTime = sound.infinity();
			} else if (phase==="infinity" && phaseTime>(reduced ? .1 : 2.9)) {
				advance("message");
				if (!cueTime) sound.play("heart", .14, 1.18);
				sound.settle();
				get(".message").hidden = false;
			} else if (phase==="message" && phaseTime>(reduced ? .3 : 3.9)) {
				advance("envelope");
				envelope.hidden = false;
				envelope.focus({preventScroll:true});
			} else if (phase==="door" && phaseTime>(reduced ? .05 : .75)) {
				paper.hidden = true;
				paper.classList.remove("closing");
				sound.play("heart", .15);
				advance("enter");
			} else if (phase==="enter") {
				if (!reduced) {
					const before = doorTravel(phaseTime-dt)*15, now = doorTravel(phaseTime)*15;
					if ((before<3 && now>=3) || (before<8 && now>=8)) footstep(.35);
				}
				if (phaseTime>(reduced ? .15 : 1.7)) {
					if (window.beginMemoryWalk) startMemories();
					else finishGame();
				}
			}
			for (let i = sparks.length - 1; i >= 0; i--) {
				const s = sparks[i];
				s.x += s.vx * dt * unit/sx;
				s.y += s.vy * dt * unit/sy;
				s.vy += dt * 105;
				s.life -= dt;
				if (s.life <= 0) sparks.splice(i, 1);
			}
		}

		function burst(x, y, n, speed) {
			if (reduced) return;
			for (let i = 0; i < n; i++) {
				const a = i * Math.PI * 2 / n;
				const r = speed * (.55 + Math.random() * .45);
				sparks.push({x, y, vx: Math.cos(a)*r, vy: Math.sin(a)*r - 35,
					life: .55 + Math.random() * .62, color: ["#e73d53", "#b61d32", "#f78596"][i%3]});
			}
		}

		function startMemories() {
			phase = "memories";
			scene.classList.remove("arriving");
			scene.classList.add("inWalk");
			for (const selector of ["header", ".message", ".west", ".east", ".hint", ".pieces"]) {
				get(selector).hidden = true;
			}
			if (direct === "garden" && window.visitSecretGarden) {
				window.visitSecretGarden(ctx, canvas, sound, reduced, finishGame);
			} else {
				window.beginMemoryWalk(ctx, canvas, sound, reduced, finishGame, {oval, stroke, accessory, clamp});
			}
		}

		listen(envelope, "click", () => {
			if (phase !== "envelope") return;
			advance("letter");
			sound.start();
			sound.letter();
			const letter = window.bridgeLetter;
			get("h2").textContent = letter.greeting;
			get(".lines").replaceChildren(...letter.paragraphs.map(line => {
				const p = document.createElement("p");
				p.textContent = line;
				return p;
			}));
			get(".signature").textContent = letter.signature;
			envelope.hidden = true;
			paper.inert = false;
			paper.hidden = false;
			paper.scrollTop = 0;
			get("article").tabIndex = -1;
			get("article").focus({preventScroll:true});
		});
		listen(get(".finish"), "click", () => {
			if (phase !== "letter") return;
			advance("door");
			sound.start();
			sound.settle();
			paper.inert = true;
			paper.classList.add("closing");
		});

		function finishGame() {
			phase = "ending";
			events.abort();
			sound.ending(document.getElementById("end_sound"));
			scene.classList.remove("inWalk");
			scene.inert = true;
			get(".message").hidden = true;
			hint.hidden = true;
			const showEnd = onFinish();
			const finish = () => {
				scene.hidden = true;
				scene.inert = false;
				scene.classList.remove("arriving");
				paper.hidden = true;
				if (viewport) viewport.remove();
				hint.hidden = false;
				showEnd();
			};
			// Fade the last visible frame directly into the Valentine.
			if (typeof scene.animate !== "function") {
				finish();
				return;
			}
			const dissolve = scene.animate([{opacity:1},{opacity:0}], {
				duration: reduced ? 180 : 1150, easing:"ease-in-out"
			});
			dissolve.finished.then(finish, finish);
		}

		function resize() {
			const dpr = Math.min(window.devicePixelRatio || 1, 2);
			canvas.width = Math.round(canvas.clientWidth * dpr);
			canvas.height = Math.round(canvas.clientHeight * dpr);
			sx = canvas.width / W;
			sy = canvas.height / H;
			unit = Math.min(sy * 1.26, sx * 2, Math.sqrt(sx * sy) * 1.14);
			// Avoid stretching the skyline into towers on a tall phone.
			skylineScale = clamp(Math.pow(sx/sy,.7), .4, 1);
			scene.style.setProperty("--city-top", (50 - 30*skylineScale) + "%");
			background = document.createElement("canvas");
			background.width = canvas.width;
			background.height = canvas.height;
			const bg = background.getContext("2d");
			bg.scale(sx, sy);
			paintCoast(bg,skylineScale);
			if (phase !== "memories") draw();
		}
		function draw() {
			const clock = reduced ? 0 : time;
			const reunion = ["together","infinity","message","envelope","letter","door","enter"].includes(phase);
			const fade = !reunion ? 0 : phase==="together" && !reduced ? smooth(phaseTime/1.25) : 1;
			ctx.fillStyle="#fff";
			ctx.fillRect(0,0,canvas.width,canvas.height);
			if (fade<1) {
				ctx.save();
				ctx.globalAlpha=1-fade;
				ctx.drawImage(background,0,0);
				ctx.scale(sx,sy);
				for (let i=0;i<4;i++) {
					ctx.save();
					ctx.translate(385 + (i%2)*125 + 9*Math.sin(clock+i),535+i*22);
					stroke(ctx,"M0 0 q9 9 18 0 q9 9 18 0 q9 9 18 0 m80 0 q9 9 18 0 q9 9 18 0","#a4a4a4",2);
					ctx.restore();
				}
				players.forEach((p,side)=>{
					ctx.save();
					if(side) {ctx.translate(W,0);ctx.scale(-1,1);}
					const built = p.built;
					for (let i=0;i<built;i++) {
						ctx.save();
						ctx.translate(shore+i*span,deck);
						ctx.scale(1,skylineScale);
						paintSpan(ctx, reduced ? 1 : Math.min(1,built-i));
						ctx.restore();
					}
					ctx.restore();
				});
				ctx.restore();
			}
			const center = canvas.width/2, feet = deck*sy;
			const entering = phase==="enter" && !reduced;
			const travel = entering ? doorTravel(phaseTime) : 0;
			const doorY = .894*canvas.height;
			if (phase==="door" || phase==="enter") {
				const amount = entering ? 1 : reduced ? 1 : smooth(phaseTime/.6);
				drawDoor(ctx,center,doorY,Math.min(unit,canvas.height*.00165)*amount,
					entering ? Math.min(10,Math.floor(phaseTime*19)) : 0);
			}
			if (reunion && phase!=="together") {
				// The first note sounds at 0.13 s and the high note lands at 2.65 s.
				const progress = phase==="infinity" && !reduced ? smooth((phaseTime-.13)/2.52) : 1;
				drawInfinity(ctx,center,feet,unit,progress,clock);
			}
			if (reunion) {
				const reach=phase==="together" ? (reduced ? 1 : smooth(phaseTime/.65)) : 1;
				const gap=21*unit*(1-travel*.6), y=feet+(doorY-feet)*travel;
				ctx.save();
				ctx.globalAlpha=1-smooth((travel-.45)/.55);
				ctx.strokeStyle="#191919"; ctx.lineWidth=2.3*unit; ctx.lineCap="round";
				ctx.beginPath();
				for(const sign of [-1,1]) {
					ctx.moveTo(center+sign*gap,y-21*unit);
					ctx.lineTo(center+sign*gap*(1-reach),y-13*unit);
				}
				ctx.stroke();
				ctx.restore();
				if (phase==="together" || (phase==="infinity" && phaseTime<.7 && !reduced)) {
					const alpha = phase==="together" ? reach : 1-smooth((phaseTime-.13)/.57);
					drawVectorHeart(ctx,center,feet-78*unit,14*unit,"#ce2437",alpha);
				}
			}
			players.forEach((p,side)=>{
				const x = reunion ? center+(side?1:-1)*21*unit*(1-travel*.6) : p.x*sx;
				const y = reunion ? feet+(doorY-feet)*travel : p.y*sy;
				ctx.save();
				ctx.translate(x,y);
				ctx.scale(unit,unit);
				ctx.globalAlpha=1-smooth((travel-.45)/.55);
				if (phase==="collect" && active===side) {
					oval(ctx,0,1,22+Math.sin(clock*4)*2,5,"#f9cbd0");
				}
				const a=p.actor;
				// Draw with Peep's own sprite and bounce, in local coordinates.
				a.x=a.y=0;
				a.direction = reunion ? (side ? -1 : 1) : p.facing;
				const walking = phase==="walk" || entering ||
					(phase==="collect" && active===side && (target || held.size));
				a.frame = reduced || !walking ? 0 : 1+Math.floor((entering ? travel*15 : p.stride)%9);
				if (phase!=="collect" || reduced || active!==side) {a.sway=0;a.bounce=1;}
				a.drawShadow(ctx);
				a.draw(ctx,c=>accessory(c,side,reunion));
				ctx.restore();
			});
			for(const s of sparks) {
				ctx.globalAlpha=Math.min(1,s.life*2);
				drawVectorHeart(ctx,s.x*sx,s.y*sy,4*unit,s.color);
			}
			ctx.globalAlpha=1;
		}
		function frame(now) {
			const dt = lastTime ? Math.min(.05, (now-lastTime)/1000) : 0;
			lastTime = now;
			update(dt);
			if (phase === "memories" || phase === "ending") return;
			if (phase !== "letter") draw();
			requestAnimationFrame(frame);
		}
		listen(window, "resize", resize);
		resize();
		if (direct && window.beginMemoryWalk) startMemories();
		else requestAnimationFrame(frame);
	};

	function smooth(value) {
		const t = clamp(value,0,1);
		return t*t*(3-2*t);
	}
	function oval(c,x,y,w,h,color) {
		c.fillStyle=color;
		c.beginPath();
		c.ellipse(x,y,w,h,0,0,Math.PI*2);
		c.fill();
	}
	function stroke(c,data,color="#282828",width=3) {
		c.lineCap=c.lineJoin="round";
		c.lineWidth=width;
		c.strokeStyle=color;
		c.stroke(new Path2D(data));
	}
	function accessory(c,side,blush) {
		if (blush) {
			oval(c,11,-64,6,3,"#f8a7ac");
			oval(c,-10,-64,6,3,"#f8a7ac");
		}
		c.save();
		c.translate(side ? -14 : 0,side ? -92 : -42);
		c.rotate(side ? -.36 : .06);
		const bow=new Path2D("M0 0 Q-16 -14 -12 0 Q-16 13 0 1 Q16 13 12 -1 Q16 -13 0 0Z");
		c.fillStyle=side?"#dd233a":"#427aa1";
		c.fill(bow);
		c.lineWidth=1.4;
		c.strokeStyle="#222";
		c.stroke(bow);
		oval(c,0,0,2.9,3,side?"#a5112b":"#245272");
		c.restore();
	}
	function paintCoast(c,scale) {
		// A few pen strokes for each place. Leave the center clear for the crossing.
		c.lineJoin=c.lineCap="round";
		c.fillStyle="#fafafa";
		for (let side=0;side<2;side++) {
			c.save();
			if (side) { c.translate(W,0); c.scale(-1,1); }
			c.fill(new Path2D("M0 368 Q165 360 305 367 Q347 369 340 485 L339 565 Q336 605 298 607 L0 609Z"));
			stroke(c,"M-8 368 Q165 360 305 367 Q347 369 340 485 L339 565 Q336 605 298 607 L-8 609","#383838",3.2);
			stroke(c,"M1 340 Q153 344 311 340 M42 347 l113 1 m29 0 l46 -1","#929292",2);
			c.restore();
		}
		c.translate(0,340*(1-scale));
		c.scale(1,scale);
		// Pittsburgh skyline and suspension bridge.
		stroke(c,"M0 318 H24 V245 H51 V314 H59 V229 H83 V280 H98 V189 H131 V272 H148 V235 H168 V304 H181 V259 H213 V313 H241 V289 H264 V330 M114 189 L113 168 M106 201 L106 261 M121 212 V257 M66 239 V273 M191 266 V299","#a9a9a9",2.8);
		stroke(c,"M-4 316 Q33 305 59 259 Q134 363 224 262 Q259 313 303 327 M0 329 Q160 326 304 330 M56 340 L58 255 L64 254 L64 340 M221 340 V259 H228 L229 341","#3a3a3a",3.4);
		for (let i=1;i<11;i++) {
			const t=i/11;
			const x=60+163*t, y=260+205*t*(1-t);
			stroke(c,"M"+x+" "+y+" V328","#626262",1.8);
		}
		// Manila Bay, a sail, waterfront buildings and two palms.
		stroke(c,"M932 339 V300 H958 V246 H979 V294 H990 V214 H1022 V264 H1039 V202 H1065 V303 H1079 V256 H1113 V283 H1139 V234 H1171 V315 H1200 M1046 210 V272 M1055 210 V272 M997 228 H1015 M997 237 H1015 M997 246 H1015 M967 260 V294 M1085 267 V306","#aaa",2.7);
		stroke(c,"M859 332 h55 l-9 9 h-36Z M887 326 V278 Q874 300 865 326Z M894 326 V293 L909 326Z","#4a4a4a",2.8);
		for (const [x,y,k] of [[1141,210,1],[1081,270,.56]]) {
			c.save();
			c.translate(x,y); c.scale(k,k);
			stroke(c,"M-6 130 Q12 57 0 0 Q23 51 1 130 M0 0 Q-44 -47 -65 6 Q-29 -14 0 0 Q-42 -10 -50 43 Q-18 5 0 0 Q43 -14 53 41 Q27 10 0 0 Q27 -44 74 -6 Q29 -17 0 0 Q-3 -44 -45 -53 Q-6 -52 0 0","#333",3);
			c.restore();
		}
	}
	function paintSpan(c,f) {
		c.save();
		c.beginPath();
		c.rect(-2,-50,span*f+3,112);
		c.clip();
		stroke(c,"M0 -5 Q40 -8 88 -5 M0 5 Q46 7 88 5 M1 5 L2 44 M5 6 L5 43 M0 -5 L0 -36 Q36 -18 87 -36 M87 -36 V-5","#333",2.8);
		for(let x=11;x<span;x+=15) stroke(c,"M"+x+" -5 l-1 10","#999",1.5);
		c.restore();
	}
	function drawDoor(c,x,y,scale,frame) {
		if (scale<=0) return;
		c.save();
		c.translate(x,y);
		c.scale(scale,scale);
		oval(c,0,0,35,5,"#ddd");
		const offset=frame*68;
		c.drawImage(images.door,offset%images.door.width,Math.floor(offset/images.door.width)*96,68,96,-34,-91,68,96);
		if (frame===0) drawVectorHeart(c,0,-40,13,"#cf2638");
		c.restore();
	}
	// The two loops are independent of the route taken on each shore.
	function drawInfinity(c,x,feet,unit,progress,clock) {
		const y=feet*.683;
		const w=Math.min(x*.74,unit*209);
		const h=Math.min(w*.38,feet*.157);
		const pulse=1+.024*Math.sin(clock*3.1)*smooth((progress-.85)/.15);
		const trace=clamp((progress-.17)/.83,0,1);
		c.save();
		c.lineCap=c.lineJoin="round";
		c.shadowColor="#e321424d";
		c.shadowBlur=unit*(7+2*Math.sin(clock*3));
		c.strokeStyle="#ce2038";
		c.lineWidth=Math.max(2.6*unit, h*.07);
		for (const sign of [-1,1]) {
			if (progress<.42) {
				const startX=x+sign*unit*21, startY=feet-21*unit;
				const from=smooth((progress-.16)/.26), to=smooth(progress/.17);
				c.beginPath();
				for(let i=0;i<=40;i++) {
					const u=from+(to-from)*i/40;
					c.lineTo(startX+(x-startX)*u+sign*unit*24*Math.sin(u*Math.PI),startY+(y-startY)*u);
				}
				c.stroke();
			}
			c.beginPath();
			for(let i=0;i<=160;i++) {
				const t=trace*i*Math.PI/160;
				c.lineTo(x+sign*w*pulse*Math.sin(t),y-h*pulse*Math.sin(2*t));
			}
			c.stroke();
			if(trace>0 && trace<1) oval(c,x+sign*w*Math.sin(trace*Math.PI),y-h*Math.sin(2*trace*Math.PI),4*unit,4*unit,"#d7273d");
		}
		if (trace>.91) drawVectorHeart(c,x,feet-73*unit,12*unit*pulse,"#d7273d",smooth((trace-.91)/.09));
		c.restore();
	}
})();
