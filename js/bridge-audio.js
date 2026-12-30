// One context from the first user gesture through the Valentine. Playback is optional.
(function () {
	"use strict";
	let muted = false;

	window.bridgeAudio = function (button, track = "music") {
		const Context = window.AudioContext || window.webkitAudioContext;
		const buffers = {};
		const events = new AbortController();
		let ctx, bus, music, cue, closed = false, reading = false;
		let pulse, pulseStart;
		let viewingPhotos = false, photoPulse;
		const failed = new Set();

		function label() {
			const off = muted || !ctx || ctx.state !== "running";
			button.textContent = off ? "♪ Sound on" : "♪ Mute";
			button.setAttribute("aria-label", off ? "Turn sound on" : "Mute sound");
		}
		function adjust(gain, level, seconds) {
			gain.gain.setTargetAtTime(level, ctx.currentTime, seconds);
		}
		function play(name, volume, rate = 1, loop = false, offset = 0, loopEnd = 0) {
			if (!buffers[name] || closed || (!loop && name !== "ending" && (muted || document.hidden))) return;
			const source = ctx.createBufferSource();
			const gain = ctx.createGain();
			source.buffer = buffers[name];
			source.playbackRate.value = rate;
			source.loop = loop;
			if (loopEnd) {
				source.loopStart = offset;
				source.loopEnd = loopEnd;
			}
			gain.gain.value = volume;
			source.connect(gain);
			gain.connect(bus);
			source.start(0, offset);
			return {gain, source};
		}
		function syncPulse() {
			if (!pulse || closed || document.hidden || ctx.state !== "running") return;
			const heart = document.getElementById("end_hearts");
			const beat = heart.getAnimations?.().find(a => a.animationName === "heartbeat");
			if (beat) beat.currentTime = (ctx.currentTime - pulseStart) * 1000;
		}
		function startPulse() {
			if (closed || !buffers.heartbeat) return;
			// A quiet-to-quiet second of the garden recording, with peaks at 160 and 410 ms.
			if (viewingPhotos && !photoPulse) {
				photoPulse = play("heartbeat", 0, 1, true, .85, 1.85);
				adjust(photoPulse.gain, .32, .18);
			}
			if (pulse || track !== "ending") return;
			pulseStart = ctx.currentTime;
			pulse = play("heartbeat", .24, 1, true, .85, 1.85);
			pulse.gain.gain.setTargetAtTime(.12, pulseStart + 5.5, 1.6);
			requestAnimationFrame(syncPulse);
		}
		function fadePhotoPulse() {
			viewingPhotos = false;
			if (!photoPulse) return;
			adjust(photoPulse.gain, 0, .25);
			photoPulse.source.stop(ctx.currentTime + 1.5);
			photoPulse = null;
		}
		function fadeOut(seconds) {
			if (!music) return;
			adjust(music.gain, 0, seconds / 4);
			music.source.stop(ctx.currentTime + seconds);
			music = null;
		}
		function changeMusic() {
			if (closed || music?.name === track) return;
			// Keep the current score until the next track has decoded.
			if (!buffers[track]) {
				if (track === "ending" && failed.has(track)) fadeOut(4);
				return;
			}
			const ending = track === "ending";
			const next = play(track, 0, 1, !ending);
			fadeOut(ending ? 2.4 : 1.9);
			music = next;
			music.name = track;
			adjust(music.gain, ending ? .28 : (reading ? .20 : .38), ending ? .10 : .32);
		}
		async function load(name, data) {
			try {
				const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
				buffers[name] = await ctx.decodeAudioData(bytes.buffer);
				if (name === track) changeMusic();
				if (name === "heartbeat") startPulse();
			} catch (_) {
				// An unsupported clip must never block the game.
				failed.add(name);
				if (name === track) changeMusic();
			}
		}
		function start() {
			if (muted || closed || !Context || !window.bridgeClips) return;
			try {
				if (!ctx) {
					ctx = new Context();
					bus = ctx.createGain();
					bus.connect(ctx.destination);
					ctx.onstatechange = () => { label(); syncPulse(); };
					volume();
					for (const [name, data] of Object.entries(window.bridgeClips)) load(name, data);
					label();
				}
				if (ctx.state !== "running") ctx.resume().then(label, label);
			} catch (_) {
				button.hidden = true;
			}
		}
		function volume() {
			if (bus && !closed) adjust(bus, muted || document.hidden ? 0 : 1, .012);
			syncPulse();
		}
		function toggle() {
			muted = ctx?.state === "running" && !muted;
			start();
			volume();
			label();
		}
		function bind(next) {
			button = next;
			button.hidden = !Context || !window.bridgeClips;
			if (button.hidden) return;
			button.addEventListener("click", toggle, {signal:events.signal});
			label();
		}
		bind(button);
		document.addEventListener("visibilitychange", volume, {signal:events.signal});
		return {
			start, play,
			enabled() { return !muted && !document.hidden; },
			bridge(next) {
				bind(next);
				track = "music";
				changeMusic();
			},
			reunion(reduced) {
				// Let the bridge loop keep its place underneath the one-shot cue.
				if (music && buffers.infinity) adjust(music.gain, .055, reduced ? .05 : .37);
			},
			infinity() {
				cue = play("infinity", .44);
				if (!cue) {
					if (music) adjust(music.gain, .38, .25);
					return null;
				}
				const started = ctx.currentTime;
				return () => ctx.currentTime - started;
			},
			settle() {
				reading = false;
				if (music) adjust(music.gain, .36, 1.3);
			},
			garden() {
				track = "garden";
				changeMusic();
			},
			moment(kissAt) {
				// Cue the violin entrance at the switch to the second photo,
				// independent of how much time was spent exploring the garden.
				if (buffers.garden && !closed) {
					fadeOut(.9);
					const violinEntrance = 14.85;
					music = play("garden", 0, 1, true, Math.max(0, violinEntrance - kissAt));
					music.name = "garden";
					adjust(music.gain, .44, .65);
				}
				viewingPhotos = true;
				startPulse();
			},
			openGardenNote() {
				fadePhotoPulse();
				reading = true;
				if (music) adjust(music.gain, .20, .4);
			},
			letter() {
				reading = true;
				if (cue) adjust(cue.gain, 0, .2);
				if (music) adjust(music.gain, .20, .5);
				play("letter", .32);
			},
			ending(next) {
				fadePhotoPulse();
				bind(next);
				track = "ending";
				start();
				changeMusic();
				startPulse();
			},
			close() {
				if (closed) return;
				fadePhotoPulse();
				closed = true;
				events.abort();
				if (!ctx) return;
				ctx.onstatechange = null;
				if (bus) adjust(bus, 0, .10);
				if (pulse) pulse.source.stop(ctx.currentTime + .55);
				window.setTimeout(() => ctx.close().catch(() => {}), 600);
			}
		};
	};
})();
