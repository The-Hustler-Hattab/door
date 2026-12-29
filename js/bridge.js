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

	window.startBridge = function (onFinish, previousSound, origin = {x:.5, y:.75}) {
		const scene = document.querySelector("#bridge");
		const get = selector => scene.querySelector(selector);
		const canvas = get("canvas"), ctx = canvas.getContext("2d");
		const cities = [get(".west"), get(".east")];
		const gold = get(".gold"), paper = get(".paper"), hint = get(".hint");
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
		let lastTime, raf, sx, sy, unit, background, nextBurst = 0;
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
		get(".message").hidden = gold.hidden = paper.hidden = true;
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
				btn.setAttribute("aria-label", "Collect heart piece " + (pieces.length + 1) + " in " + cities[side].textContent);
				btn.innerHTML = '<svg viewBox="0 0 60 60" aria-hidden="true">' +
					'<g transform="' + (side ? 'translate(60 0) scale(-1 1)' : '') + '">' +
					'<path d="M40 16 C26 -4 1 16 16 34 L40 53 L34 37 L42 29 L34 23 Z" fill="#ff456b" stroke="#fff2be" stroke-width="3" stroke-linejoin="round"/>' +
					'<path d="M18 21 Q20 14 27 15" stroke="white" stroke-width="3" stroke-linecap="round" fill="none"/>' +
					'<path fill="#fff4b9" d="M46 4 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2Z"/></g></svg>';
				btn.firstChild.style.animationDelay = -pieces.length * .43 + "s";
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
			active = side;
			cities.forEach((city, i) => city.classList.toggle("active", i === side));
			const name = side ? "Mary Ann" : "Mohammed";
			const count = players[0].count + players[1].count;
			hint.textContent = name + "  ·  " + count + "/6  ·  Tap a heart piece or move with arrow keys";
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
				hint.textContent = "The bridge is complete. Meet in the middle ♥";
				phase = "walk";
				phaseTime = 0;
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
			p.stride += fraction * length / unit * .065;
			return fraction === 1;
		}

		function update(dt) {
			time += dt;
			phaseTime += dt;
			if (phase === "intro" && phaseTime >= 1.35) phase = "collect";
			const speed = 265 * unit * dt;
			for (const p of players) {
				const previous = Math.floor(p.built);
				p.built = Math.min(p.count, p.built + dt * 3.5);
				if (Math.floor(p.built) > previous) sound.play("wood", .11, .8);
			}
			if (phase === "collect") {
				const p = players[active];
				if (target) {
					walk(p, target.x - p.x, target.y - p.y, speed);
				} else {
					let dx = 0, dy = 0;
					for (const code of held) {
						dx += directions[code][0];
						dy += directions[code][1];
					}
					walk(p, dx * W / sx, dy * W / sy, speed);
					p.x = mirror(active, clamp(mirror(active, p.x), 25, shore-22));
					p.y = clamp(p.y, 392, 575);
				}
				const piece = pieces.find(item => item.side === active && !item.button.hidden &&
					Math.hypot((item.x - p.x)*sx, (item.y - p.y)*sy) < 31*unit);
				if (piece) collect(p, piece);
			} else if (phase === "walk" && phaseTime > .35) {
				let arrived = 0;
				players.forEach((p, side) => {
					const atShore = mirror(side, p.x) >= shore - .001;
					const goal = atShore ? W/2 - 20 * unit/sx : shore;
					if (walk(p, mirror(side, goal) - p.x, deck - p.y, speed * .68) && atShore) arrived++;
				});
				if (arrived === 2) {
					phase = "together";
					phaseTime = 0;
					get("header").hidden = true;
					get(".message").hidden = false;
					hint.hidden = true;
				}
			} else if (phase === "together") {
				if (phaseTime >= nextBurst && nextBurst < 4) {
					burst([210, 980, 370, 840][nextBurst], 165 + Math.random()*48, 64, 178);
					sound.play("firework", .11, .81 + .08 * nextBurst);
					nextBurst++;
				}
				if (phaseTime > (reduced ? .4 : 3)) {
					phase = "door";
					sound.play("heart", .17, 1.28);
					gold.hidden = false;
					gold.focus({preventScroll:true});
					hint.hidden = false;
					hint.textContent = "Open the golden door for a letter ♥";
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
					life: .55 + Math.random() * .62, color: ["#ff779e", "#ffdf81", "#fffbed"][i%3]});
			}
		}

		listen(gold, "click", () => {
			if (phase !== "door") return;
			phase = "letter";
			sound.start();
			sound.letter();
			cancelAnimationFrame(raf);
			const letter = window.bridgeLetter;
			get("h2").textContent = letter.greeting;
			get(".lines").replaceChildren(...letter.paragraphs.map(line => {
				const p = document.createElement("p");
				p.textContent = line;
				return p;
			}));
			get(".signature").textContent = letter.signature;
			gold.hidden = true;
			paper.hidden = false;
			paper.scrollTop = 0;
			get("article").tabIndex = -1;
			get("article").focus({preventScroll:true});
		});
		listen(get(".finish"), "click", () => {
			if (phase !== "letter") return;
			phase = "ending";
			events.abort();
			sound.ending(document.getElementById("end_sound"));
			scene.inert = true;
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
			// Let the couple reappear briefly, then dissolve into the final greeting.
			if (typeof scene.animate !== "function") {
				finish();
				return;
			}
			const veil = !reduced && paper.animate([{opacity:1},{opacity:0}],
				{duration:720, easing:"ease-in-out", fill:"forwards"});
			const dissolve = scene.animate([{opacity:1},{opacity:0}], {
				delay: reduced ? 0 : 1050, duration: reduced ? 180 : 1450, easing:"ease-in-out"
			});
			dissolve.finished.then(finish, finish).then(() => { if (veil) veil.cancel(); });
		});

		function resize() {
			const dpr = Math.min(window.devicePixelRatio || 1, 2);
			canvas.width = Math.round(canvas.clientWidth * dpr);
			canvas.height = Math.round(canvas.clientHeight * dpr);
			sx = canvas.width / W;
			sy = canvas.height / H;
			unit = Math.min(sy, sx * 1.5, Math.sqrt(sx * sy));
			background = document.createElement("canvas");
			background.width = canvas.width;
			background.height = canvas.height;
			const bg = background.getContext("2d");
			bg.scale(sx, sy);
			paintCoast(bg, unit/sx, unit/sy);
			draw();
		}
		function draw() {
			ctx.drawImage(background, 0, 0);
			ctx.save();
			ctx.scale(sx, sy);
			const clock = reduced ? 0 : time;
			for (let i = 0; i < 45; i++) {
				const x = 600 + Math.sin(i*37.6) * (18+i*4) + Math.sin(clock*1.6+i)*12;
				ctx.fillStyle = "rgba(255,219,154," + (.28+.15*Math.sin(i+clock*2)) + ")";
				ctx.fillRect(x-16, 360+i*6.9, 12+(i*17)%40, 2);
			}
			players.forEach((p, side) => {
				ctx.save();
				if (side) { ctx.translate(W,0); ctx.scale(-1,1); }
				for (let i=0; i<p.built; i++) {
					const f = reduced ? 1 : Math.min(1, p.built-i);
					ctx.save();
					ctx.translate(shore+i*span, deck + 54*(1-f));
					ctx.globalAlpha = f;
					paintSpan(ctx, i);
					ctx.restore();
				}
				ctx.restore();
			});
			ctx.restore();
			players.forEach((p, side) => {
				ctx.save();
				ctx.translate(p.x*sx, p.y*sy);
				ctx.scale(unit, unit);
				if (phase === "collect" && active === side) {
					oval(ctx, 0, 0, 35 + Math.sin(clock*4)*3, 10, "#ffde8b");
					oval(ctx, 0, 0, 29 + Math.sin(clock*4)*3, 7, "#9e5066");
				}
				paintPlayer(ctx, side, p.facing, reduced ? 0 : Math.sin(p.stride));
				ctx.restore();
			});
			for (const s of sparks) {
				ctx.globalAlpha = Math.min(1, s.life*2);
				ctx.strokeStyle = s.color;
				ctx.lineWidth = 3*unit;
				ctx.beginPath();
				ctx.moveTo(s.x*sx, s.y*sy);
				ctx.lineTo(s.x*sx - s.vx*.08*unit, s.y*sy - s.vy*.08*unit);
				ctx.stroke();
			}
			ctx.globalAlpha = 1;
		}
		function frame(now) {
			const dt = lastTime ? Math.min(.05, (now-lastTime)/1000) : 0;
			lastTime = now;
			update(dt);
			draw();
			raf = requestAnimationFrame(frame);
		}
		listen(window, "resize", resize);
		resize();
		raf = requestAnimationFrame(frame);
	};

	function oval(c,x,y,w,h,color) {
		c.fillStyle = color;
		c.beginPath();
		c.ellipse(x,y,w,h,0,0,Math.PI*2);
		c.fill();
	}
	function shape(c, path, color, width) {
		const p = new Path2D(path);
		if (width) {
			c.strokeStyle = color;
			c.lineWidth = width;
			c.stroke(p);
		} else {
			c.fillStyle = color;
			c.fill(p);
		}
	}
	function gradient(c, top, bottom, colors) {
		const g = c.createLinearGradient(0,top,0,bottom);
		colors.forEach((color,i) => g.addColorStop(i/(colors.length-1),color));
		return g;
	}

	// Paint the distant scenery only when the viewport changes.
	function paintCoast(c, ux, uy) {
		c.fillStyle = gradient(c,0,357,["#211b45","#573569","#bc597f","#fd8d79","#ffcf91"]);
		c.fillRect(0,0,W,360);
		for (let i=1; i<128; i++) {
			const x = i*439%W, y = i*i*109%265;
			const r = i%8 === 1 ? 2 : 1;
			oval(c,x,y,ux*r,uy*r,"#fff4ce9c");
			if (r === 2) {
				c.fillRect(x-.6, y-5,1.2,10);
				c.fillRect(x-5, y-.6,10,1.2);
			}
		}
		c.save();
		c.translate(600,293);
		c.scale(ux,uy);
		const halo = c.createRadialGradient(0,0,54,0,0,178);
		halo.addColorStop(0,"#ffdc87a6");
		halo.addColorStop(1,"#ffc77b00");
		oval(c,0,0,178,178,halo);
		oval(c,0,0,61,61,"#fff3bb");
		c.restore();
		for (let i=0; i<16; i++) {
			oval(c,(i*197)%1200,248+i*7,38+i%4*22,1+i%3,"#fff0c556");
		}
		shape(c,"M0 248 Q90 219 198 272 T373 307 L455 343 L583 358 H0Z M678 357 Q745 353 823 293 T970 268 Q1057 174 1200 241 V360Z","#b25774");
		shape(c,"M0 270 Q157 241 266 303 T487 360 H0Z M763 357 Q864 331 930 304 T1035 293 Q1143 225 1200 278 V360Z","#763d68");
		c.fillStyle = gradient(c,355,H,["#f9a37c","#b25778","#613a72","#241c48","#181433"]);
		c.fillRect(0,355,W,H-355);
		for (let i=0;i<225;i++) {
			c.fillStyle = i%3 ? "#ffc69742" : "#401c503d";
			c.fillRect(i*181%1200,356+i*i*71%300,10+i*37%61,1+i%3);
		}
		// Keep the skyline and palms in proportion on narrow screens.
		c.save();
		const skylineScale = Math.max(.46, Math.min(1, uy));
		c.translate(0, 360*(1-skylineScale));
		c.scale(1, skylineScale);
		// Downtown and a yellow suspension bridge.
		for (const [x,w,h] of [[0,38,103],[40,29,136],[73,39,90],[114,47,169],[167,28,120],[197,25,82],[226,32,111],[261,36,74],[301,34,45]]) {
			c.fillStyle = "#3e2855";
			c.fillRect(x,360-h,w,h);
			c.fillRect(x+w*.25,351-h,w*.5,12);
			c.fillRect(x+w*.5,328-h,2,32);
			c.fillStyle = "#61345e";
			c.fillRect(x,360-h,w*.28,h);
			c.fillStyle = "#ffcb84";
			for (let a=6;a<w-2;a+=8)
				for (let b=10;b<h;b+=12)
					if ((a*b+x)%11<4) c.fillRect(x+a,360-h+b,3,5);
		}
		shape(c,"M0 330 L368 344 M50 364 V266 M253 364 V280","#633755",12);
		shape(c,"M0 329 L368 343 M50 363 V265 M253 363 V279 M0 309 Q27 304 50 265 Q154 380 253 279 Q299 342 368 343","#faba62",6);
		for (let i=1;i<15;i++) {
			const u = i/15, y = 265 + 230*u - 216*u*u;
			c.fillStyle = "#faba62";
			c.fillRect(50+203*u, y, 2, 66+8*u-(y-265));
		}

		// Manila Bay at sunset, with waterfront towers behind the palms.
		for (const [x,w,h] of [[873,24,48],[900,29,81],[933,28,115],[964,32,97],[998,34,142],[1035,30,165],[1068,31,119],[1103,30,92],[1137,42,121],[1182,20,95]]) {
			c.fillStyle = "#55325e";
			c.fillRect(x,354-h,w,h);
			c.fillStyle = "#89506c";
			c.fillRect(x,354-h,w*.3,h);
			for (let y=362-h;y<326;y+=10) {
				c.fillStyle = (y+x)%7 < 3 ? "#ffbc84" : "#bd6982";
				c.fillRect(x+4,y,w-8,2);
			}
		}
		shape(c,"M830 353 L866 353 L860 358 H837Z M847 348 L847 309 Q829 336 831 348Z","#844361");
		shape(c,"M850 349 L850 316 L864 349Z","#fff2bb");
		shape(c,"M866 375 Q959 308 1038 322 Q1119 288 1200 307 V390Z","#412453");
		for (const [x,y,k] of [[1165,201,1.0],[965,259,.56],[1105,250,.74]]) {
			c.save();
			c.translate(x,y);
			c.scale(k,k);
			shape(c,"M-3 0 Q-18 87 -63 178 H-39 Q-6 104 4 0Z","#2b2047");
			for (const a of [-1.05,-.53,.07,.75,1.3,2.33,2.9,3.7]) {
				c.save();
				c.rotate(a);
				shape(c,"M0 0 Q52 -52 101 4 Q75 -10 61 -6 L47 -15 L50 -6 Q15 -9 0 0","#2b2047");
				c.restore();
			}
			c.restore();
		}
		c.restore();
		for (let side=0;side<2;side++) {
			c.save();
			if (side) { c.translate(W,0); c.scale(-1,1); }
			shape(c,"M0 385 H306 Q334 393 340 440 V551 Q338 618 258 627 H0Z","#251942");
			shape(c,"M0 400 H302 Q344 404 340 490 L337 562 Q319 608 224 609 H0Z","#934058");
			shape(c,"M0 367 Q238 348 304 377 Q355 412 339 529 Q330 595 218 594 H0Z",gradient(c,356,601,["#e98672","#af536b","#6f3861"]));
			for (let i=0; i<55; i++) {
				const x = i*127%308, y=381+i*73%199;
				oval(c,x,y,3+i%7,1+i%2,"#ffbc9555");
			}
			for (let i=0;i<50;i++) {
				const x=i*73%284, y=357+i*31%19;
				oval(c,x,y,12,5+i%11,"#4e2956");
				oval(c,x-5,y-5,6,4,i%3 ? "#a34868" : "#ffac77");
			}
			c.restore();
		}
	}

	function paintSpan(c,i) {
		c.fillStyle = "#4a2949";
		c.fillRect(0,-8,span+1,28);
		c.fillRect(2,9,10,37);
		for (let n=0;n<5;n++) {
			c.fillStyle = n%2 ? "#eda04f" : "#ffd183";
			c.fillRect(n*span/5,-11,span/5-1,23);
		}
		c.fillStyle = "#ffc875";
		c.fillRect(0,-44,5,36);
		shape(c,"M3 -41 Q46 -24 87 -41","#fed17a",2.4);
		oval(c,3,-44,5,5,"#fffbbe");
		if (i === picks.length-1) oval(c,span,-41,4,4,"#fffbbe");
	}

	function paintPlayer(c, side, facing, step) {
		const ink = "#251933", scarf = side ? "#ff517b" : "#51dbdb";
		oval(c,0,1,24,6,"#31133866");
		c.scale(facing,1);
		oval(c,-7,-4-5*step,7,5,ink);
		oval(c,8,-4+5*step,7,5,ink);
		c.translate(0,-Math.abs(step)*4);
		oval(c,0,-19,14,17,ink);
		shape(c,"M-8 -29 Q-22 -19 -34 -26 L-28 -21 L-34 -15 Q-14 -12 -5 -24Z",scarf);
		oval(c,0,-28,16,5,scarf);
		oval(c,0,-46,22,21,ink);
		oval(c,4,-45,16,14,"#fff1dc");
		oval(c,0,-46,2.4,3.8,ink);
		oval(c,13,-46,2.4,3.8,ink);
		oval(c,-5,-40,3.5,2,"#ffa199");
		shape(c,"M4 -41 Q7 -37 10 -41",ink,1.6);
		if (side) {
			for (let i=0;i<5;i++) oval(c,-14+Math.cos(i*1.26)*6,-60+Math.sin(i*1.26)*6,5,5,scarf);
			oval(c,-14,-60,4,4,"#ffdf71");
		} else {
			shape(c,"M-19 -54 Q-22 -68 -5 -73 L-8 -66 L9 -70 L4 -61Z",ink);
		}
	}
})();
