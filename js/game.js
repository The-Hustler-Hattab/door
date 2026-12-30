Math.TAU = Math.PI*2;

///// LOAD IMAGES /////

var assetsCallback;
var onLoadAssets = function(callback){
	assetsCallback = callback;
	if(assetsLeft==0) assetsCallback();
};
var assetsLeft = 0;
var onAssetLoaded = function(){
	assetsLeft--;
	if(assetsLeft==0) assetsCallback();
};
var images = {};
function addAsset(name,src){
	assetsLeft++;
	images[name] = new Image();
	images[name].onload = onAssetLoaded;
	images[name].src = src;
}
function addSound(name,src){
	assetsLeft++;
	createjs.Sound.addEventListener("fileload", onAssetLoaded);
	createjs.Sound.registerSound({src:src, id:name});
}

//////////////

function Level(config,isIntro){

	var self = this;
	self.isIntro = isIntro;
	self.config = config;

	self.circles = config.circles;
	self.player = new Peep(config.player,self);
	self.keyConfigs = config.keys ? config.keys : [config.key];
	self.keys = [];
	for(var k=0;k<self.keyConfigs.length;k++){
		self.keys.push(new DoorKey(self.keyConfigs[k], self, k));
	}
	self.key = self.keys[0];
	self.door = new Door(config.door, self);
	self.clock = new Clock(config.countdown, self, config.antiBacktrack);

	self.canvas = config.canvas;
	self.ctx = self.canvas.getContext('2d');
	self.width = self.canvas.width;

	if(self.isIntro){
		self.height = self.canvas.height;
	}else{
		self.height = self.canvas.height - 80;
	}

	self.pathCanvas = document.createElement("canvas");
	self.pathCanvas.width = self.width;
	self.pathCanvas.height = self.height;
	self.pathContext = self.pathCanvas.getContext('2d');
	self.DRAW_PATH = false;

	self.keysCollected = 0;
	self.keyCollected = false;
	self.isMultiKey = self.keys.length > 1;
	self.pulses = [];
	self.update = function(){
		
		self.player.update();
		for(var i=0;i<self.keys.length;i++){
			self.keys[i].update();
		}

		// Update pickup pulse rings
		for(var i=self.pulses.length-1;i>=0;i--){
			self.pulses[i].r += 2.2;
			self.pulses[i].alpha -= 0.06;
			if(self.pulses[i].alpha<=0){
				self.pulses.splice(i,1);
			}
		}

		var output = self.door.update();
		if(self.isIntro){
			STAGE = 1;
		}else{
			if(output=="END_LEVEL"){
				self.ctx.clearRect(0,self.height,self.canvas.width,80);
			}else{
				self.clock.update();
			}
			self.recordFrame();
		}

	};

	self.drawPathLastPoint = null;
	self.draw = function(){

		var ctx = self.ctx;

		// BIGGER EVERYTHING
		if(self.isIntro){
			ctx.save();
			var introScale = 1.5;
			ctx.scale(introScale,introScale);
			ctx.translate(-self.width/2,-self.height/2);
			ctx.translate((self.width/2)/introScale,(self.height/2)/introScale);
		}

		// Clear
		if(self.isIntro){
			ctx.clearRect(self.player.x-100,self.player.y-100,200,200);
			ctx.clearRect(self.key.x-100,self.key.y-100,200,200);
			ctx.clearRect(self.door.x-100,self.door.y-100,200,200);
		}else{
			ctx.fillStyle = "#fff";
			ctx.fillRect(0,0,self.width,self.height);
		}

		// Subtle guide track for multi-key levels (only during active play)
		if(self.isMultiKey && !self.DRAW_PATH && hasGuidePath(config)){
			ctx.save();
			traceGuidePath(ctx, config);
			ctx.setLineDash([5, 6]);
			ctx.strokeStyle = "rgba(204, 39, 39, 0.24)";
			ctx.lineWidth = 3;
			ctx.lineCap = "round";
			ctx.lineJoin = "round";
			ctx.stroke();
			ctx.restore();
		}

		// Draw shadows
		var objects = [self.player, self.door];
		for(var i=0;i<self.keys.length;i++){
			objects.push(self.keys[i]);
		}
		for(var i=0;i<objects.length;i++){
			objects[i].drawShadow(ctx);
		}

		// Draw active key beacon & pickup rings on multi-key levels
		if(self.isMultiKey && !self.DRAW_PATH){
			if(!self.keyCollected && self.keys[self.keysCollected]){
				var activeKey = self.keys[self.keysCollected];
				var pulse = (Math.sin(activeKey.hover*1.6)+1)/2;
				ctx.save();
				ctx.beginPath();
				ctx.arc(activeKey.x, activeKey.y, 12 + pulse*8, 0, Math.TAU, false);
				ctx.strokeStyle = "rgba(204, 39, 39, " + (0.55 - pulse*0.35).toFixed(2) + ")";
				ctx.lineWidth = 2;
				ctx.stroke();
				ctx.restore();
			}
			for(var i=0;i<self.pulses.length;i++){
				var p = self.pulses[i];
				ctx.save();
				ctx.beginPath();
				ctx.arc(p.x, p.y, p.r, 0, Math.TAU, false);
				ctx.strokeStyle = "rgba(204, 39, 39, " + p.alpha.toFixed(2) + ")";
				ctx.lineWidth = 2.5;
				ctx.stroke();
				ctx.restore();
			}
		}

		// Draw circles
		ctx.fillStyle = '#333';
		for(var i=0;i<self.circles.length;i++){
			var c = self.circles[i];
			if(c.invisible) continue;
			ctx.beginPath();
			ctx.arc(c.x, c.y, c.radius, 0, Math.TAU, false);
			ctx.fill();
		}

		// Draw Peep, Key(s), Door in depth
		objects.sort(function(a,b){ return a.y - b.y; });
		for(var i=0;i<objects.length;i++){
			objects[i].draw(ctx);
		}

		// Draw path?
		if(self.DRAW_PATH){
			ctx.drawImage(self.pathCanvas,0,0);

			if(!self.drawPathLastPoint){
				self.drawPathLastPoint = {
					x: self.player.x-0.1,
					y: self.player.y
				};
			}

			var pctx = self.pathContext;
			pctx.beginPath();
			pctx.strokeStyle = "#cc2727";
			pctx.lineWidth = 10;
			pctx.lineCap = "round";
			pctx.lineJoin = "round";
			pctx.moveTo(self.drawPathLastPoint.x, self.drawPathLastPoint.y);
			pctx.lineTo(self.player.x, self.player.y);
			pctx.stroke();
	
			self.drawPathLastPoint = {
				x: self.player.x,
				y: self.player.y
			};

		}

		// CLOCK + tiny key progress dots for multi-key levels
		if(self.isIntro){
		}else{
			ctx.clearRect(0,self.height,self.canvas.width,80);
			if(!self.NO_CLOCK){
				self.clock.draw(ctx);
				if(self.isMultiKey){
					var total = self.keys.length;
					var spacing = 14;
					var startX = self.width/2 - ((total-1)*spacing)/2;
					for(var i=0;i<total;i++){
						ctx.beginPath();
						ctx.arc(startX + i*spacing, self.height+74, 3.2, 0, Math.TAU, false);
						ctx.fillStyle = (i < self.keysCollected) ? "#cc2727" : "rgba(255,255,255,0.28)";
						ctx.fill();
					}
				}
			}
		}

		// BIGGER EVERYTHING
		if(self.isIntro){
			ctx.restore();
		}

	};

	self.frames = [];
	self.recordFrame = function(){
		
		var frame = {
			player:{
				x: self.player.x,
				y: self.player.y,
				sway: self.player.sway,
				bounce: self.player.bounce,
				frame: self.player.frame,
				direction: self.player.direction
			},
			key:{
				hover: self.key ? self.key.hover : 0
			},
			keysHover: self.keys.map(function(k){ return k.hover; }),
			door:{
				frame: self.door.frame
			},
			keyCollected: self.keyCollected,
			keysCollected: self.keysCollected
		};

		self.frames.push(frame);

	}

	var lastKeysCollected = 0;
	self.playbackFrame = function(frameIndex){

		var frame = self.frames[frameIndex];

		self.player.x = frame.player.x;
		self.player.y = frame.player.y;
		self.player.sway = frame.player.sway;
		self.player.bounce = frame.player.bounce;
		self.player.frame = frame.player.frame;
		self.player.direction = frame.player.direction;

		if(frame.keysHover){
			for(var i=0;i<self.keys.length;i++){
				self.keys[i].hover = frame.keysHover[i] || 0;
			}
		}else if(self.key){
			self.key.hover = frame.key.hover;
		}
		self.door.frame = frame.door.frame;

		self.keysCollected = frame.keysCollected || 0;
		self.keyCollected = frame.keyCollected;
		if(self.keysCollected > lastKeysCollected && STAGE==3){
			createjs.Sound.play("unlock");
		}
		lastKeysCollected = self.keysCollected;

		self.NO_CLOCK = true;
		self.draw();

	}

	self.clear = function(){
		var ctx = self.ctx;
		ctx.clearRect(0,0,self.canvas.width,self.canvas.height);
	}

	self.onlyPath = function(){
		self.clear();
		self.ctx.drawImage(self.pathCanvas,0,0);
	}

}

//////////////

function Clock(countdown,level,antiBacktrack){

	var self = this;
	self.level = level;
	self.framePerTick = 30/countdown;
	self.antiBacktrack = Boolean(antiBacktrack);

	var enterSide = null;
	var exitSide = null;

	self.update = function(){

		// Subtle anti-backtrack timer boost (used by the heart level)
		if(self.antiBacktrack){
			if(level.keyCollected){
				if(!exitSide && Math.abs(level.player.x-150)>30){
					exitSide = (level.player.x<150) ? "left" : "right";
				}
			}else{
				if(!enterSide && level.player.y<150){
					enterSide = (level.player.x<150) ? "left" : "right";
				}
			}
			if(exitSide && enterSide){
				if(exitSide == enterSide){
					self.frame += self.framePerTick*1.8;
				}
			}
		}

		// Normal update

		self.frame += self.framePerTick;
		if(self.frame>=30){
			createjs.Sound.play("error");
			reset();
		}

	};

	self.frame = 0;
	self.draw = function(ctx){

		ctx.save();
		ctx.translate(level.width/2,level.height+40);

		var f = Math.floor(self.frame);
		var sw = 82;
		var sh = 82;
		var sx = (f*sw) % images.clock.width;
		var sy = sh*Math.floor((f*sw)/images.clock.width);
		ctx.drawImage(images.clock, sx,sy,sw,sh, -30,-30,60,60);
		ctx.restore();

	};

}

function DoorKey(config,level,index){

	var self = this;
	self.level = level;
	self.index = index || 0;

	self.x = config.x;
	self.y = config.y;

	self.hover = self.index * 0.6;
	self.update = function(){

		if(level.keyCollected) return;
		if(self.index !== level.keysCollected) return;

		self.hover += 0.09;

		var dx = self.x-level.player.x;
		var dy = self.y-level.player.y;
		var distance = Math.sqrt(dx*dx/4 + dy*dy);
		var pickupRadius = level.isMultiKey ? 10 : 5;
		if(distance<pickupRadius){
			level.keysCollected++;
			if(level.isMultiKey){
				level.pulses.push({x:self.x, y:self.y, r:6, alpha:0.85});
			}
			if(level.keysCollected >= level.keys.length){
				level.keyCollected = true;
			}

			createjs.Sound.play("unlock");

		}

	};

	self.draw = function(ctx){

		if(self.index < level.keysCollected) return;

		var isActive = (self.index === level.keysCollected);
		if(!isActive){
			// Subtle preview marker for upcoming sequential keys
			ctx.save();
			ctx.translate(self.x, self.y);
			ctx.beginPath();
			ctx.arc(0, 0, 4.5, 0, Math.TAU, false);
			ctx.fillStyle = "rgba(204, 39, 39, 0.25)";
			ctx.fill();
			ctx.strokeStyle = "rgba(204, 39, 39, 0.45)";
			ctx.lineWidth = 1.5;
			ctx.stroke();
			ctx.restore();
			return;
		}

		ctx.save();
		ctx.translate(self.x, self.y-20-Math.sin(self.hover)*5);
		ctx.scale(0.7,0.7);
		ctx.drawImage(images.key,-23,-14,47,28);
		ctx.restore();

	};
	self.drawShadow = function(ctx){

		if(self.index !== level.keysCollected) return;

		ctx.save();
		ctx.translate(self.x,self.y);
		ctx.scale(0.7,0.7);

		var scale = 1-Math.sin(self.hover)*0.5;
		ctx.scale(1*scale,0.3*scale);
		ctx.beginPath();
		ctx.arc(0, 0, 15, 0, Math.TAU, false);
		ctx.fillStyle = 'rgba(100,100,100,0.4)';
		ctx.fill();
		ctx.restore();

	};

}

function Door(config,level){

	var self = this;
	self.level = level;

	self.x = config.x;
	self.y = config.y;

	self.update = function(){

		if(level.keyCollected && self.frame<10){
			self.frame += 0.5;
		}

		if(level.keyCollected){
			var dx = self.x-level.player.x;
			var dy = self.y-level.player.y;
			var distance = Math.sqrt(dx*dx/25 + dy*dy);
			if(distance<6){
				if(level.isIntro){
					
					document.getElementById("whole_container").style.top = "-100%";

					createjs.Sound.play("ding");

					CURRENT_LEVEL = 0;
					var lvl = new Level(LEVEL_CONFIG[CURRENT_LEVEL]);
					levelObjects[CURRENT_LEVEL] = lvl;
					window.level = null;
					setTimeout(function(){
						window.level = lvl;
					},1200);

					return "END_LEVEL";
				}else{
					next();
					return "END_LEVEL";
				}
			}
		}

	};

	self.frame = 0;
	self.draw = function(ctx){

		ctx.save();
		ctx.translate(self.x,self.y);
		ctx.scale(0.7,0.7);

		var f = Math.floor(self.frame);
		var sw = 68;
		var sh = 96;
		var sx = (f*sw) % images.door.width;
		var sy = sh*Math.floor((f*sw)/images.door.width);
		var dx = -34;
		var dy = -91;
		ctx.drawImage(images.door, sx,sy,sw,sh, dx,dy,sw,sh);
		ctx.restore();

	};
	self.drawShadow = function(ctx){

		ctx.save();
		ctx.translate(self.x,self.y);
		ctx.scale(0.7,0.7);
		ctx.scale(1,0.2);
		ctx.beginPath();
		ctx.arc(0, 0, 30, 0, Math.TAU, false);
		ctx.fillStyle = 'rgba(100,100,100,0.4)';
		ctx.fill();
		ctx.restore();

	};

}

//////////////

function Peep(config,level){

	var self = this;
	self.level = level;

	self.x = config.x;
	self.y = config.y;
	self.vel = {x:0,y:0};
	self.frame = 0;
	self.direction = 1;

	self.update = function(input = Key){

		// Keyboard

		var dx = 0;
		var dy = 0;

		if(input.left) dx-=1;
		if(input.right) dx+=1;
		if(input.up) dy-=1;
		if(input.down) dy+=1;

		var dd = Math.sqrt(dx*dx+dy*dy);
		if(dd>0){
			self.vel.x += (dx/dd) * 2;
			self.vel.y += (dy/dd) * 2;
		}

		if(input.left) self.direction=-1;
		if(input.right) self.direction=1;

		if(input.left || input.right || input.up || input.down){
			//if(self.frame==0) bounce=0.8;
			self.frame++;
			if(self.frame>9) self.frame=1;
		}else{
			if(self.frame>0) self.bounce=0.8;
			self.frame = 0;
		}

		// Velocity

		self.x += self.vel.x;
		self.y += self.vel.y;
		self.vel.x *= 0.7;
		self.vel.y *= 0.7;

		// Dealing with colliding into border
		if(self.x<0) self.x=0;
		if(self.y<0) self.y=0;
		if(self.x>level.width) self.x=level.width;
		if(self.y>level.height) self.y=level.height;

		// Dealing with collision of circles
		// Hit a circle? Figure out how deep, then add that vector away from the circle.

		for(var i=0;i<level.circles.length;i++){

			var circle = level.circles[i];

			// Hit circle?
			var dx = self.x-circle.x;
			var dy = self.y-circle.y;
			var distance = Math.sqrt(dx*dx + dy*dy);
			var overlap = (circle.radius+5) - distance;
			if(overlap>0){
				
				// Yes, I've been hit, by "overlap" pixels.
				// Push me back
				var ux = dx/distance;
				var uy = dy/distance;
				var pushX = ux*overlap;
				var pushY = uy*overlap;
				self.x += pushX;
				self.y += pushY;

			}

		}

		// Bouncy & Sway
		self.sway += swayVel;
		swayVel += ((-self.vel.x*0.08)-self.sway)*0.2;
		swayVel *= 0.9;
		self.bounce += bounceVel;
		bounceVel += (1-self.bounce)*0.2;
		bounceVel *= 0.9;

	};

	self.bounce = 1;
	var bounceVel = 0;
	self.sway = 0;
	var swayVel = 0;
	var bouncy = [0.00, 0.25, 1.00, 0.90, 0.00, 0.00, 0.25, 1.00, 0.90, 0.00];
	self.draw = function(ctx, costume){
		
		var x = self.x;
		var y = self.y;

		// DRAW GOOFY BOUNCY DUDE //
		
		y += -6*bouncy[self.frame];

		if(!costume && (self.frame==4 || self.frame==9) && (STAGE !== 5 || finaleAudio.enabled())){
			createjs.Sound.play("step",{volume:0.5});
		}

		ctx.save();
		ctx.translate(x,y);
		ctx.scale(0.5,0.5);

		ctx.rotate(self.sway);
		ctx.scale(self.direction,1);///anim.stretch, anim.stretch);
		ctx.scale(1/self.bounce, self.bounce);
		//ctx.rotate(anim.rotate*0.15);
		ctx.drawImage(images.peep,-25,-100,50,100);
		if (costume) costume(ctx);
		ctx.restore();

	};

	self.drawShadow = function(ctx){

		var x = self.x;
		var y = self.y;

		ctx.save();
		ctx.translate(x,y);
		ctx.scale(0.5,0.5);

		var scale = (3-bouncy[self.frame])/3;
		ctx.scale(1*scale,0.3*scale);
		ctx.beginPath();
		ctx.arc(0, 0, 20, 0, Math.TAU, false);
		ctx.fillStyle = 'rgba(100,100,100,0.4)';
		ctx.fill();
		ctx.restore();

	};

}

//// UPDATE & RENDER ////

window.requestAnimFrame = window.requestAnimationFrame ||
	window.webkitRequestAnimationFrame ||
	window.mozRequestAnimationFrame ||
	function(callback){ window.setTimeout(callback, 1000/60); };

window.onload = function(){

	addAsset("peep","assets/peep.png");
	addAsset("key","assets/key.png");
	addAsset("door","assets/door.png");
	addAsset("clock","assets/clock.png");

	createjs.Sound.alternateExtensions = ["ogg"];
	addSound("ding","audio/ding.mp3");
	addSound("rewind","audio/rewind.mp3");
	addSound("jazz","audio/jazz.mp3");
	addSound("step","audio/step.mp3");
	addSound("unlock","audio/unlock.mp3");
	addSound("error","audio/error.mp3");

	onLoadAssets(function(){

		window.setTimeout(function(){
			document.getElementById("loading").style.display = "none";
		},300);

		if (window.memoryMenu && new URLSearchParams(window.location.search).has("memories")) {
			window.memoryMenu();
			document.getElementById("replay_button").onclick = () => window.location.reload();
		} else {
			window.level = new Level(window.INTRO_LEVEL,true);
		}

		//////////

		var frameDirty = false;
		function update(){

			if(STAGE==0 || STAGE==1){
				if(level){
					level.update();
					frameDirty = true;
				}
			}else if(STAGE==2||STAGE==3){
				frameDirty = true;
			}else if(STAGE==5 && finaleLevel){
				finaleLevel.update();
				frameDirty = true;
			}

			if(STAGE==3 && !window.HAS_PLAYED_JAZZ){

				var framesLeft = (rewindLevel.frames.length - rewindFrame);
				for(var i=CURRENT_LEVEL+1;i<levelObjects.length;i++){
					if(levelObjects[i]) framesLeft += levelObjects[i].frames.length;
				}
				if(framesLeft<135){
					window.HAS_PLAYED_JAZZ = true;
					window.revealJazz = createjs.Sound.play("jazz");
				}

			}

		}
		function render(){

			if(STAGE==0 || STAGE==1){

				if(level){
					level.draw();
				}

				frameDirty = false;

			}else if(STAGE==2){

				rewindLevel.playbackFrame(rewindFrame);
				rewindFrame--;
				if(rewindFrame<0){
					CURRENT_LEVEL--;
					if(CURRENT_LEVEL>=0){
						startRewind();
					}else{
						STAGE = 3;
						CURRENT_LEVEL = 0;
						startPlayback();

						document.getElementById("rewind_text").style.display = 'none';
						document.getElementById("replay_text").style.display = "block";

					}
				}

			}else if(STAGE==3){

				rewindLevel.playbackFrame(rewindFrame);
				rewindFrame++;
				if(rewindFrame>=rewindLevel.frames.length){
					CURRENT_LEVEL++;
					if(CURRENT_LEVEL<levelObjects.length){
						startPlayback();
					}else{

						document.getElementById("replay_text").style.display = "none";
						iHeartYou();
						STAGE = 4;

					}
				}

				frameDirty = false;

			}else if(STAGE==5 && finaleLevel){

				finaleLevel.draw();
				frameDirty = false;

			}

		}

		setInterval(update,1000/30);
		(function animloop(){
			requestAnimFrame(animloop);
			if(frameDirty) render();
		})();

	});

};

var STAGE = 0;
// 0 - Intro
// 1 - Play levels in order
// 2 - Rewind levels
// 3 - Replay levels with path
// 4 - I HEART YOU
// 5 - Bonus finale level (collect glowing hearts)
// 6 - Final Valentine end screen
// 7 - Bridge, optional memory walk, and letter, managed by startBridge

function next(){
	CURRENT_LEVEL++;
	if(CURRENT_LEVEL<LEVEL_CONFIG.length){

		createjs.Sound.play("ding");

		var lvl = new Level(LEVEL_CONFIG[CURRENT_LEVEL]);
		levelObjects[CURRENT_LEVEL] = lvl;
		window.level = null;
		setTimeout(function(){
			window.level = lvl;
		},500);

	}else{
		level = null;
		STAGE = 2;
		CURRENT_LEVEL = levelObjects.length - 1;
		startRewind();

		var totalFrames = 0;
		for(var i=0;i<levelObjects.length;i++){
			totalFrames += levelObjects[i].frames.length;
		}
		var totalRewindTime = totalFrames/60;
		var extraTime = 6600 - totalRewindTime*1000;
		if(extraTime<0){
			createjs.Sound.play("rewind");
		}else{
			createjs.Sound.play("rewind","none",0,extraTime);
		}

		document.getElementById("rewind_text").style.display = 'block';

	}
}

var heartsInterval = null;
var finaleHeartsInterval = null;
var finaleBtnTimer = null;
var finaleLevel = null;
var finaleAudio = null;

function spawnFloatingHeart(layerId){
	var layer = document.getElementById(layerId || "hearts_layer");
	if(!layer) return;
	var heart = document.createElement("div");
	heart.className = "floating_heart";
	heart.textContent = "\u2665";
	heart.style.left = (4 + Math.random()*92).toFixed(1) + "%";
	heart.style.fontSize = (14 + Math.random()*22).toFixed(0) + "px";
	var duration = 5 + Math.random()*4;
	heart.style.animationDuration = duration.toFixed(2) + "s";
	layer.appendChild(heart);
	setTimeout(function(){
		if(heart.parentNode) heart.parentNode.removeChild(heart);
	}, duration*1000 + 200);
}

function startHearts(layerId){
	stopHearts(layerId);
	var targetId = layerId || "hearts_layer";
	for(var i=0;i<6;i++){
		setTimeout(function(){ spawnFloatingHeart(targetId); }, i*220);
	}
	var id = setInterval(function(){ spawnFloatingHeart(targetId); }, 650);
	if(targetId === "finale_hearts_layer"){
		finaleHeartsInterval = id;
	}else{
		heartsInterval = id;
	}
}

function stopHearts(layerId){
	if(!layerId || layerId === "hearts_layer"){
		if(heartsInterval){
			clearInterval(heartsInterval);
			heartsInterval = null;
		}
		var l1 = document.getElementById("hearts_layer");
		if(l1) l1.innerHTML = "";
	}
	if(!layerId || layerId === "finale_hearts_layer"){
		if(finaleHeartsInterval){
			clearInterval(finaleHeartsInterval);
			finaleHeartsInterval = null;
		}
		var l2 = document.getElementById("finale_hearts_layer");
		if(l2) l2.innerHTML = "";
	}
}

function iHeartYou(){
	
	for(var i=0; i<levelObjects.length; i++) {
		levelObjects[i].onlyPath();
	}

	document.getElementById("rewind_text").style.display = "none";
	document.getElementById("replay_text").style.display = "none";
	document.getElementById("canvas_container").classList.add("reveal_mode");
	document.getElementById("screen_two").style.background = "#0e0a0c";
	startHearts("hearts_layer");
	
	var vtext = document.getElementById("valentines_text");
	vtext.style.display = "block";
	vtext.style.letterSpacing = "0px";
	if(window.location.hash){
		vtext.textContent = encryptString(decodeURIComponent(window.location.hash).substring(1));
	}else{
		vtext.textContent = "for you, Mary Ann Mejia \u2665";
	}

	setTimeout(function(){
		vtext.style.letterSpacing = "2px";
	},10);

	// Let her enjoy I ♥ U, then invite her through one more door.
	var fbtn = document.getElementById("finale_button");
	fbtn.style.display = "none";
	finaleBtnTimer = setTimeout(function(){
		fbtn.style.display = "inline-block";
	}, 2600);

}

function startFinale(){
	if (STAGE === 5 || STAGE === 7) return;
	if (window.revealJazz) {
		window.revealJazz.stop();
		window.revealJazz = null;
	}
	finaleAudio = window.bridgeAudio(document.getElementById("finale_sound"), "seven");
	// Start during the "one more door" click, before the screen transition.
	finaleAudio.start();
	if(finaleBtnTimer){ clearTimeout(finaleBtnTimer); finaleBtnTimer = null; }
	stopHearts("hearts_layer");
	if (finaleAudio.enabled()) createjs.Sound.play("ding");

	finaleLevel = new FinaleLevel(document.getElementById("canvas_finale"));
	finaleLevel.draw();
	STAGE = 5;
	startHearts("finale_hearts_layer");
	document.getElementById("whole_container").style.top = "-200%";
}

function finishFinale(direct = false){
	if (STAGE !== 5) return;
	if (finaleAudio.enabled()) createjs.Sound.play("ding");
	// Calculate the door's position before entering the responsive bridge scene.
	var bounds = finaleLevel.canvas.getBoundingClientRect();
	var origin = {
		x: (bounds.left + bounds.width * .5) / window.innerWidth,
		y: (bounds.top + bounds.height * .75) / window.innerHeight
	};
	stopHearts("finale_hearts_layer");
	document.getElementById("finale_sound").hidden = true;
	STAGE = 7;
	var container = document.getElementById("whole_container");
	container.inert = true;
	Key.left = Key.right = Key.up = Key.down = false;
	startBridge(function(){
		// Position the Valentine behind the still-opaque bridge before fading it out.
		container.classList.add("at-ending");
		container.style.top = "-300%";
		return function(){
			STAGE = 6;
			container.inert = false;
			document.getElementById("replay_button").focus({preventScroll:true});
		};
	}, finaleAudio, origin, direct);
}

function replayGame(){
	if (STAGE !== 6) return;
	if (finaleAudio) finaleAudio.close();
	finaleAudio = null;
	document.getElementById("end_sound").hidden = true;
	document.getElementById("whole_container").classList.remove("at-ending");
	if(finaleBtnTimer){ clearTimeout(finaleBtnTimer); finaleBtnTimer = null; }
	stopHearts();
	finaleLevel = null;

	document.getElementById("canvas_container").classList.remove("reveal_mode");
	document.getElementById("screen_two").style.background = "#333";
	document.getElementById("valentines_text").style.display = "none";
	document.getElementById("finale_button").style.display = "none";
	document.getElementById("rewind_text").style.display = "none";
	document.getElementById("replay_text").style.display = "none";

	for(var i=0;i<levelObjects.length;i++){
		if(levelObjects[i]) levelObjects[i].clear();
	}
	levelObjects = [];
	window.HAS_PLAYED_JAZZ = false;
	STAGE = 1;
	CURRENT_LEVEL = 0;

	document.getElementById("whole_container").style.top = "-100%";
	var lvl = new Level(LEVEL_CONFIG[CURRENT_LEVEL]);
	levelObjects[CURRENT_LEVEL] = lvl;
	window.level = null;
	setTimeout(function(){
		window.level = lvl;
	},900);
}

// Retry after a device interrupts audio. Taps use canvas coordinates at any scale.
window.addEventListener("keydown", function(event){
	if (STAGE === 5 && /^(Arrow(Up|Down|Left|Right)|Key[WASD])$/.test(event.code)) finaleAudio.start();
});
document.getElementById("canvas_finale").addEventListener("click", function(event){
	if (STAGE !== 5 || !finaleLevel) return;
	finaleAudio.start();
	var rect = this.getBoundingClientRect();
	var x = (event.clientX - rect.left) * this.width / rect.width;
	var y = (event.clientY - rect.top) * this.height / rect.height;
	if (finaleLevel.doorUnlocked && Math.abs(x - 450) < 55 && y > 255) {
		finaleLevel.target = finaleLevel.door;
	} else {
		finaleLevel.target = finaleLevel.hearts.find(function(h){
			return !h.collected && Math.hypot(x-h.x,y-h.y) < 58;
		});
	}
});

var finaleButton = document.getElementById("finale_button");
if(finaleButton){
	finaleButton.onclick = startFinale;
}

var replayButton = document.getElementById("replay_button");
if(replayButton){
	replayButton.onclick = replayGame;
}

///////////////////////////////////////////////////////////////////
// Bonus Full-Width Finale Level for Mary Ann Mejia

function drawVectorHeart(ctx, x, y, size, fill, alpha){
	ctx.save();
	ctx.translate(x, y);
	ctx.scale(size, size);
	if(alpha !== undefined) ctx.globalAlpha = alpha;
	ctx.beginPath();
	ctx.moveTo(0, 0.35);
	ctx.bezierCurveTo(-0.55, -0.1, -1.0, -0.55, -0.5, -0.9);
	ctx.bezierCurveTo(-0.2, -1.1, 0, -0.82, 0, -0.62);
	ctx.bezierCurveTo(0, -0.82, 0.2, -1.1, 0.5, -0.9);
	ctx.bezierCurveTo(1.0, -0.55, 0.55, -0.1, 0, 0.35);
	ctx.closePath();
	ctx.fillStyle = fill;
	ctx.fill();
	ctx.restore();
}

function FinaleLevel(canvas){
	var self = this;
	self.canvas = canvas;
	self.ctx = canvas.getContext("2d");
	self.width = canvas.width;
	self.height = canvas.height;
	self.circles = [];

	self.player = new Peep({ x: 450, y: 382 }, self);
	self.time = 0;
	self.finished = false;

	self.trailCanvas = document.createElement("canvas");
	self.trailCanvas.width = self.width;
	self.trailCanvas.height = self.height;
	self.trailCtx = self.trailCanvas.getContext("2d");
	self.lastTrail = { x: self.player.x, y: self.player.y };

	self.hearts = [
		{ x: 155, y: 305, collected: false, phase: 0.0 },
		{ x: 115, y: 195, collected: false, phase: 0.9 },
		{ x: 225, y:  95, collected: false, phase: 1.8 },
		{ x: 450, y:  72, collected: false, phase: 2.7 },
		{ x: 675, y:  95, collected: false, phase: 3.6 },
		{ x: 785, y: 195, collected: false, phase: 4.5 },
		{ x: 745, y: 305, collected: false, phase: 5.4 }
	];

	self.words = [
		{ text: "Happy",       line: 0, alpha: 0, revealOffset: 10 },
		{ text: "Valentine's", line: 0, alpha: 0, revealOffset: 10 },
		{ text: "Day,",        line: 0, alpha: 0, revealOffset: 10 },
		{ text: "Mary",        line: 1, alpha: 0, revealOffset: 10 },
		{ text: "Ann",         line: 1, alpha: 0, revealOffset: 10 },
		{ text: "Mejia",       line: 1, alpha: 0, revealOffset: 10 },
		{ text: "\u2665",      line: 1, alpha: 0, revealOffset: 10 }
	];

	self.collectedCount = 0;
	self.doorUnlocked = false;
	self.door = { x: 450, y: 368, frame: 0, scale: 0 };
	self.particles = [];
	self.ripples = [];

	self.updateHint = function(){
		var hint = document.getElementById("finale_hint");
		if(!hint) return;
		if(self.doorUnlocked){
			hint.textContent = "step through the door \u2665";
			hint.classList.add("ready");
		}else{
			hint.textContent = "collect the glowing hearts (" + self.collectedCount + " / " + self.hearts.length + ")";
			hint.classList.remove("ready");
		}
	};
	self.updateHint();

	self.spawnBurst = function(x, y){
		self.ripples.push({ x: x, y: y, r: 10, alpha: 0.85 });
		for(var i=0;i<10;i++){
			var angle = (Math.TAU / 10) * i + (Math.random() - 0.5) * 0.3;
			var speed = 1.6 + Math.random() * 2.2;
			self.particles.push({
				x: x,
				y: y,
				vx: Math.cos(angle) * speed,
				vy: Math.sin(angle) * speed - 0.6,
				size: 4 + Math.random() * 4,
				alpha: 1
			});
		}
	};

	self.update = function(){
		if(self.finished) return;
		self.time += 0.08;
		if (Key.left || Key.right || Key.up || Key.down) self.target = null;
		if (self.target) {
			var tx = self.target.x - self.player.x;
			var ty = self.target.y - self.player.y;
			var distance = Math.hypot(tx,ty);
			var step = Math.min(1, 8 / (distance || 1));
			self.player.vel.x = tx * step;
			self.player.vel.y = ty * step;
			self.player.direction = tx < 0 ? -1 : 1;
			if (distance <= 8) self.target = null;
		}
		self.player.update();

		// Keep Peep comfortably inside the rounded card
		if(self.player.x < 28) self.player.x = 28;
		if(self.player.x > self.width - 28) self.player.x = self.width - 28;
		if(self.player.y < 52) self.player.y = 52;
		if(self.player.y > self.height - 18) self.player.y = self.height - 18;

		// Soft rose ribbon trail behind Peep
		var dxT = self.player.x - self.lastTrail.x;
		var dyT = self.player.y - self.lastTrail.y;
		if(dxT*dxT + dyT*dyT > 2){
			self.trailCtx.beginPath();
			self.trailCtx.strokeStyle = "rgba(204, 39, 39, 0.14)";
			self.trailCtx.lineWidth = 7;
			self.trailCtx.lineCap = "round";
			self.trailCtx.lineJoin = "round";
			self.trailCtx.moveTo(self.lastTrail.x, self.lastTrail.y);
			self.trailCtx.lineTo(self.player.x, self.player.y);
			self.trailCtx.stroke();
			self.lastTrail.x = self.player.x;
			self.lastTrail.y = self.player.y;
		}

		// Collect glowing hearts
		for(var i=0;i<self.hearts.length;i++){
			var h = self.hearts[i];
			if(h.collected) continue;
			var dx = h.x - self.player.x;
			var dy = (h.y + 8) - self.player.y;
			if(Math.sqrt(dx*dx + dy*dy) < 30){
				h.collected = true;
				self.spawnBurst(h.x, h.y);
				self.collectedCount++;
				if (finaleAudio.enabled()) createjs.Sound.play("unlock");
				if(self.collectedCount >= self.hearts.length){
					self.doorUnlocked = true;
				}
				self.updateHint();
			}
		}

		// Animate revealed words smoothly
		for(var i=0;i<self.words.length;i++){
			if(i < self.collectedCount){
				self.words[i].alpha = Math.min(1, self.words[i].alpha + 0.08);
				self.words[i].revealOffset *= 0.82;
			}
		}

		// Update ripples & petal bursts
		for(var i=self.ripples.length-1;i>=0;i--){
			self.ripples[i].r += 2.6;
			self.ripples[i].alpha -= 0.045;
			if(self.ripples[i].alpha <= 0) self.ripples.splice(i, 1);
		}
		for(var i=self.particles.length-1;i>=0;i--){
			var p = self.particles[i];
			p.x += p.vx;
			p.y += p.vy;
			p.vx *= 0.94;
			p.vy *= 0.94;
			p.alpha -= 0.035;
			if(p.alpha <= 0) self.particles.splice(i, 1);
		}

		// Unlock & open the final door once all hearts are gathered
		if(self.doorUnlocked){
			self.door.scale += (1 - self.door.scale) * 0.14;
			if(self.door.frame < 9.5 && self.door.scale > 0.7){
				self.door.frame = Math.min(10, self.door.frame + 0.45);
			}
			var ddx = self.door.x - self.player.x;
			var ddy = self.door.y - self.player.y;
			if(self.door.scale > 0.8 && Math.abs(ddx) < 28 && Math.abs(ddy) < 24){
				self.finished = true;
				self.draw();
				finishFinale();
			}
		}
	};

	self.drawMessage = function(ctx){
		var line0 = self.words.filter(function(w){ return w.line === 0; });
		var line1 = self.words.filter(function(w){ return w.line === 1; });

		function renderLine(words, y, fontSize, color, gap){
			ctx.save();
			ctx.font = "300 " + fontSize + "px Helvetica, Arial, sans-serif";
			ctx.textAlign = "center";
			ctx.textBaseline = "middle";

			var widths = words.map(function(w){ return ctx.measureText(w.text).width; });
			var totalW = widths.reduce(function(a,b){ return a + b; }, 0) + gap * (words.length - 1);
			var cursorX = self.width / 2 - totalW / 2;

			for(var i=0;i<words.length;i++){
				var w = words[i];
				var cx = cursorX + widths[i] / 2;
				// Soft underline placeholder for uncollected words
				if(w.alpha < 0.95){
					ctx.save();
					ctx.strokeStyle = "rgba(204, 39, 39, " + (0.16 * (1 - w.alpha)).toFixed(3) + ")";
					ctx.lineWidth = 2;
					ctx.beginPath();
					ctx.moveTo(cursorX + 2, y + fontSize * 0.42);
					ctx.lineTo(cursorX + widths[i] - 2, y + fontSize * 0.42);
					ctx.stroke();
					ctx.restore();
				}
				if(w.alpha > 0.01){
					ctx.save();
					ctx.globalAlpha = w.alpha;
					ctx.fillStyle = color;
					ctx.fillText(w.text, cx, y + w.revealOffset);
					ctx.restore();
				}
				cursorX += widths[i] + gap;
			}
			ctx.restore();
		}

		renderLine(line0, 174, 34, "#444", 12);
		renderLine(line1, 228, 48, "#cc2727", 14);
	};

	self.draw = function(){
		var ctx = self.ctx;

		// Soft ivory-blush backdrop
		var grad = ctx.createRadialGradient(self.width/2, self.height/2, 40, self.width/2, self.height/2, 480);
		grad.addColorStop(0, "#ffffff");
		grad.addColorStop(1, "#fff1f4");
		ctx.fillStyle = grad;
		ctx.fillRect(0, 0, self.width, self.height);

		// Subtle dotted constellation arch connecting the 7 hearts
		ctx.save();
		ctx.beginPath();
		ctx.setLineDash([4, 9]);
		ctx.strokeStyle = "rgba(204, 39, 39, 0.14)";
		ctx.lineWidth = 2;
		ctx.moveTo(self.hearts[0].x, self.hearts[0].y);
		for(var i=1;i<self.hearts.length;i++){
			ctx.lineTo(self.hearts[i].x, self.hearts[i].y);
		}
		ctx.stroke();
		ctx.restore();

		// Delicate rose ribbon trail
		ctx.drawImage(self.trailCanvas, 0, 0);

		// Emerging message in the center
		self.drawMessage(ctx);

		// Ripple rings
		for(var i=0;i<self.ripples.length;i++){
			var r = self.ripples[i];
			ctx.save();
			ctx.beginPath();
			ctx.arc(r.x, r.y, r.r, 0, Math.TAU, false);
			ctx.strokeStyle = "rgba(204, 39, 39, " + r.alpha.toFixed(2) + ")";
			ctx.lineWidth = 2.5;
			ctx.stroke();
			ctx.restore();
		}

		// Mini heart petal bursts
		for(var i=0;i<self.particles.length;i++){
			var p = self.particles[i];
			drawVectorHeart(ctx, p.x, p.y, p.size, "#e03a52", p.alpha);
		}

		// Final glowing door (when unlocked)
		if(self.doorUnlocked && self.door.scale > 0.02){
			ctx.save();
			ctx.translate(self.door.x, self.door.y);
			var pulse = (Math.sin(self.time * 1.4) + 1) / 2;
			var glow = ctx.createRadialGradient(0, -34, 6, 0, -34, 52 + pulse * 14);
			glow.addColorStop(0, "rgba(224, 58, 82, 0.32)");
			glow.addColorStop(1, "rgba(224, 58, 82, 0)");
			ctx.fillStyle = glow;
			ctx.beginPath();
			ctx.arc(0, -34, 66, 0, Math.TAU, false);
			ctx.fill();

			ctx.scale(self.door.scale * 0.9, self.door.scale * 0.9);
			// Shadow
			ctx.save();
			ctx.scale(1, 0.22);
			ctx.beginPath();
			ctx.arc(0, 0, 32, 0, Math.TAU, false);
			ctx.fillStyle = "rgba(100,100,100,0.28)";
			ctx.fill();
			ctx.restore();

			var f = Math.floor(self.door.frame);
			var sw = 68, sh = 96;
			var sx = (f * sw) % images.door.width;
			var sy = sh * Math.floor((f * sw) / images.door.width);
			ctx.drawImage(images.door, sx, sy, sw, sh, -34, -91, sw, sh);
			ctx.restore();
		}

		// Glowing uncollected hearts
		for(var i=0;i<self.hearts.length;i++){
			var h = self.hearts[i];
			if(h.collected) continue;
			var bob = Math.sin(self.time + h.phase) * 5;
			var pulse = (Math.sin(self.time * 1.2 + h.phase) + 1) / 2;

			// Ground shadow
			ctx.save();
			ctx.translate(h.x, h.y + 16);
			ctx.scale(1 - pulse * 0.15, 0.32);
			ctx.beginPath();
			ctx.arc(0, 0, 12, 0, Math.TAU, false);
			ctx.fillStyle = "rgba(140, 60, 75, 0.18)";
			ctx.fill();
			ctx.restore();

			// Soft glowing halo
			ctx.save();
			var hg = ctx.createRadialGradient(h.x, h.y + bob - 4, 2, h.x, h.y + bob - 4, 24 + pulse * 10);
			hg.addColorStop(0, "rgba(224, 58, 82, 0.38)");
			hg.addColorStop(1, "rgba(224, 58, 82, 0)");
			ctx.fillStyle = hg;
			ctx.beginPath();
			ctx.arc(h.x, h.y + bob - 4, 34, 0, Math.TAU, false);
			ctx.fill();
			ctx.restore();

			// Heart body
			drawVectorHeart(ctx, h.x, h.y + bob + 2, 16 + pulse * 1.8, "#d62d47", 1);
			// Tiny specular highlight
			ctx.save();
			ctx.fillStyle = "rgba(255,255,255,0.6)";
			ctx.beginPath();
			ctx.arc(h.x - 5, h.y + bob - 8, 2.5, 0, Math.TAU, false);
			ctx.fill();
			ctx.restore();
		}

		// Peep shadow & Peep
		self.player.drawShadow(ctx);
		self.player.draw(ctx);
	};
}

var rewindFrame = 0;
var rewindLevel = null;
function startRewind(){
	rewindLevel = levelObjects[CURRENT_LEVEL];
	rewindFrame = rewindLevel.frames.length-1;
}
function startPlayback(){
	rewindLevel = levelObjects[CURRENT_LEVEL];
	rewindLevel.DRAW_PATH = true;
	rewindFrame = 0;
}

var levelObjects = [];
var CURRENT_LEVEL = 0;
function reset(){
	var lvl = new Level(LEVEL_CONFIG[CURRENT_LEVEL]);
	levelObjects[CURRENT_LEVEL] = lvl;
	if(window.level) window.level.clear();
	window.level = null;
	setTimeout(function(){
		window.level = lvl;
	},500);
}

///////////////////////////////////////////////////////////////////

// Simple XOR encryption (key = 1)
// The only purpose is to obscure it in the hash

function encryptString(string){
	var result = "";
	for(var i=0;i<string.length;i++){
		result += String.fromCharCode(string.charCodeAt(i)^1);
	}
	return result;
}
function decryptString(string){
	return encryptString(string); // it's XOR, duh
}


///////////////////////////////////////////////////////////////////


var introCanvas = document.getElementById("canvas_intro");
introCanvas.width = window.innerWidth;
introCanvas.height = window.innerHeight;
var cx = window.innerWidth/2;
var cy = window.innerHeight/2;

window.INTRO_LEVEL = {

	canvas:document.getElementById("canvas_intro"),
	player:{ x:cx-150, y:cy-30 },
	door:{ x:cx+150, y:cy-30 },
	key:{ x:cx, y:cy+125 },
	circles: [
		{x:cx,y:cy,radius:120,invisible:true}
	]

};

window.LEVEL_CONFIG = [

	// I
	{
		player:{ x:150, y:175 },
		door:{ x:150, y:75 },
		key:{ x:150, y:275 },
		circles: [
			{x:0,y:150,radius:100},
			{x:300,y:150,radius:100}
		],
		countdown:90
	},

	// HEART
	{
		player:{ x:150, y:250 },
		door:{ x:150, y:249 },
		key:{ x:150, y:75 },
		circles: [
			{x:100,y:100,radius:50},
			{x:200,y:100,radius:50},
			{x:150,y:100,radius:10,invisible:true},
			{x:0,y:300,radius:145},
			{x:300,y:300,radius:145}
		],
		antiBacktrack: true,
		countdown: 200
	},

	// U
	{
		player:{ x:30, y:75 },
		door:{ x:270, y:75 },
		key:{ x:150, y:270 },
		circles: [
			{x:150,y:150,radius:115}
		],
		countdown: 130
	}

];

///////////////////////////////////////////////////////////////////
// Procedural level slots, blueprints & responsive scaling

function drawBlueprintKey(ctx, x, y, small){
	ctx.save();
	ctx.translate(x, y);
	var s = small ? 0.65 : 1;
	ctx.scale(s, s);
	ctx.strokeStyle = "#fff";
	ctx.lineWidth = small ? 2.2 : 1.8;
	// Key ring
	ctx.beginPath();
	ctx.arc(-6, 0, 5.5, 0, Math.TAU, false);
	ctx.stroke();
	// Shaft & teeth
	ctx.beginPath();
	ctx.moveTo(-0.5, 0);
	ctx.lineTo(11, 0);
	ctx.moveTo(6, 0);
	ctx.lineTo(6, 4.5);
	ctx.moveTo(10, 0);
	ctx.lineTo(10, 4.5);
	ctx.stroke();
	ctx.restore();
}

function drawBlueprintDoor(ctx, x, y){
	ctx.save();
	ctx.translate(x, y);
	ctx.strokeStyle = "#fff";
	ctx.lineWidth = 1.8;
	ctx.strokeRect(-16, -48, 32, 48);
	ctx.restore();
}

function drawBlueprintPeep(ctx, x, y){
	ctx.save();
	ctx.translate(x, y);
	ctx.strokeStyle = "#fff";
	ctx.lineWidth = 1.8;
	// Head
	ctx.beginPath();
	ctx.arc(0, -28, 9, 0, Math.TAU, false);
	ctx.stroke();
	// Body & legs
	ctx.beginPath();
	ctx.moveTo(-4, -19);
	ctx.lineTo(-4, -2);
	ctx.moveTo(4, -19);
	ctx.lineTo(4, -2);
	ctx.moveTo(-4, -2);
	ctx.lineTo(4, -2);
	ctx.stroke();
	ctx.restore();
}

function hasGuidePath(config){
	return (config.guideCurves && config.guideCurves.length>1) ||
		(config.guidePath && config.guidePath.length>1);
}

function traceGuidePath(ctx, config){
	ctx.beginPath();
	if(config.guideCurves && config.guideCurves.length>1){
		ctx.moveTo(config.guideCurves[0].x, config.guideCurves[0].y);
		for(var i=1;i<config.guideCurves.length;i++){
			var seg = config.guideCurves[i];
			ctx.bezierCurveTo(seg.cp1x, seg.cp1y, seg.cp2x, seg.cp2y, seg.x, seg.y);
		}
	}else if(config.guidePath && config.guidePath.length>1){
		ctx.moveTo(config.guidePath[0].x, config.guidePath[0].y);
		for(var i=1;i<config.guidePath.length;i++){
			ctx.lineTo(config.guidePath[i].x, config.guidePath[i].y);
		}
	}
}

function renderBlueprint(canvas, config){
	var ctx = canvas.getContext("2d");
	var w = canvas.width;
	var h = canvas.height;

	ctx.fillStyle = "#3d3d3d";
	ctx.fillRect(0, 0, w, h);

	ctx.save();
	ctx.beginPath();
	ctx.rect(0, 0, w, h);
	ctx.clip();

	// Circle outlines
	ctx.strokeStyle = "#fff";
	ctx.lineWidth = 1.6;
	for(var i=0;i<config.circles.length;i++){
		var c = config.circles[i];
		if(c.invisible) continue;
		ctx.beginPath();
		ctx.arc(c.x, c.y, c.radius, 0, Math.TAU, false);
		ctx.stroke();
	}

	// Optional dashed guide track (for multi-key levels)
	if(hasGuidePath(config)){
		ctx.save();
		traceGuidePath(ctx, config);
		ctx.setLineDash([4, 5]);
		ctx.strokeStyle = "rgba(255,255,255,0.32)";
		ctx.lineWidth = 1.6;
		ctx.stroke();
		ctx.restore();
	}

	drawBlueprintDoor(ctx, config.door.x, config.door.y);
	drawBlueprintPeep(ctx, config.player.x, config.player.y);

	var keyList = config.keys ? config.keys : [config.key];
	for(var i=0;i<keyList.length;i++){
		drawBlueprintKey(ctx, keyList[i].x, keyList[i].y, keyList.length > 1);
	}

	ctx.restore();
}

function buildLevelSlots(){
	var levelsRow = document.getElementById("levels_row");
	var container = document.getElementById("canvas_container");
	levelsRow.innerHTML = "";

	var levelWidth = 300;
	var gap = 20;
	var totalWidth = LEVEL_CONFIG.length * levelWidth + Math.max(0, LEVEL_CONFIG.length - 1) * gap;
	container.style.width = totalWidth + "px";

	for(var i=0;i<LEVEL_CONFIG.length;i++){
		var cfg = LEVEL_CONFIG[i];
		var slot = document.createElement("div");
		slot.className = "level_slot";

		var blueprint = document.createElement("canvas");
		blueprint.className = "blueprint_canvas";
		blueprint.width = 300;
		blueprint.height = 300;
		renderBlueprint(blueprint, cfg);

		var revealFrame = document.createElement("div");
		revealFrame.className = "reveal_frame";

		var playCanvas = document.createElement("canvas");
		playCanvas.className = "play_canvas";
		playCanvas.id = "canvas_" + (i + 1);
		playCanvas.width = 300;
		playCanvas.height = 380;
		cfg.canvas = playCanvas;

		slot.appendChild(blueprint);
		slot.appendChild(revealFrame);
		slot.appendChild(playCanvas);
		levelsRow.appendChild(slot);
	}
}

function updateContainerScale(){
	var container = document.getElementById("canvas_container");
	var totalWidth = parseFloat(container.style.width) || 940;
	var availW = window.innerWidth - 40;
	var availH = window.innerHeight - 40;
	var scale = Math.min(1, availW / totalWidth, availH / 380);
	container.style.transform = "scale(" + scale.toFixed(4) + ")";

	var fContainer = document.getElementById("finale_container");
	if(fContainer){
		var fScale = Math.min(1, (window.innerWidth - 40) / 900, (window.innerHeight - 40) / 490);
		fContainer.style.transform = "scale(" + fScale.toFixed(4) + ")";
	}
}

buildLevelSlots();
updateContainerScale();
window.addEventListener("resize", updateContainerScale, false);

