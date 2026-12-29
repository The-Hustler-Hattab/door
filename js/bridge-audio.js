// One context from the first user gesture through the letter. Playback is optional.
(function () {
	"use strict";
	let muted = false;

	window.bridgeAudio = function (button, track = "music") {
		const Context = window.AudioContext || window.webkitAudioContext;
		const buffers = {};
		const events = new AbortController();
		let ctx, bus, music, closed = false, reading = false;

		function label() {
			const off = muted || !ctx || ctx.state !== "running";
			button.textContent = off ? "♪ Sound on" : "♪ Mute";
			button.setAttribute("aria-label", off ? "Turn sound on" : "Mute sound");
		}
		function adjust(gain, level, seconds) {
			gain.gain.setTargetAtTime(level, ctx.currentTime, seconds);
		}
		function play(name, volume, rate = 1, loop = false) {
			if (!buffers[name] || closed || (!loop && (muted || document.hidden))) return;
			const source = ctx.createBufferSource();
			const gain = ctx.createGain();
			source.buffer = buffers[name];
			source.playbackRate.value = rate;
			source.loop = loop;
			gain.gain.value = volume;
			source.connect(gain);
			gain.connect(bus);
			source.start();
			return {gain, source};
		}
		function changeMusic() {
			if (closed || !buffers[track] || music?.name === track) return;
			if (music) {
				adjust(music.gain, 0, .12);
				music.source.stop(ctx.currentTime + .75);
			}
			music = play(track, 0, 1, true);
			music.name = track;
			adjust(music.gain, reading ? .14 : .33, .18);
		}
		async function load(name, data) {
			try {
				const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
				buffers[name] = await ctx.decodeAudioData(bytes.buffer);
				if (name === track) changeMusic();
			} catch (_) {
				// An unsupported clip must never block the game.
			}
		}
		function start() {
			if (muted || closed || !Context || !window.bridgeClips) return;
			try {
				if (!ctx) {
					ctx = new Context();
					bus = ctx.createGain();
					bus.connect(ctx.destination);
					ctx.onstatechange = label;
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
			letter() {
				reading = true;
				if (music) adjust(music.gain, .14, .35);
				play("letter", .32);
			},
			close() {
				if (closed) return;
				closed = true;
				events.abort();
				if (!ctx) return;
				ctx.onstatechange = null;
				if (bus) adjust(bus, 0, .025);
				window.setTimeout(() => ctx.close().catch(() => {}), 160);
			}
		};
	};
})();
