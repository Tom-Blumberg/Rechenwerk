/* ==========================================================================
   CFG Schulhof-Basketball (Streetball-Minispiel)
   Eigenständiges, offline/file://-kompatibles Modul für Rechenwerk 3D
   ========================================================================== */
(() => {
    'use strict';

    const W = 900;
    const H = 500;
    const FLOOR_Y = 438;
    const BALL_R = 16;
    const GRAVITY = 860;
    const MIN_SPEED = 320;
    const MAX_SPEED = 980;
    const RIM_CENTER_X = 746;
    const RIM_BASE_Y = 198;
    const RIM_HALF = 34; // 68px Öffnung vs 32px Ball-Durchmesser = fair & knackig
    const RIM_PIN_R = 4.5;
    const BOARD_X = 786;
    const BOARD_W = 12;
    const BOARD_TOP = 112;
    const BOARD_BOTTOM = 228;
    const THREE_PT_LINE_X = 195;
    const HIGHSCORE_KEY = 'cfg_basketball_highscore';
    const ARCADE_DURATION = 60;

    const SPOTS = [
        { name: 'Nahwurf', x: 380, pts: 2, defaultAngle: 56 },
        { name: 'Freiwurf', x: 295, pts: 2, defaultAngle: 53 },
        { name: 'Mitteldistanz', x: 215, pts: 2, defaultAngle: 51 },
        { name: 'Dreier-Linie', x: 138, pts: 3, defaultAngle: 49 }
    ];

    /* ---------- Audio (Web Audio API, kein SoundFX.playClick!) ---------- */
    const BasketballSFX = {
        ctx: null,
        ensureCtx() {
            try {
                if (typeof gameState !== 'undefined' && gameState.soundEnabled === false) return null;
                if (!this.ctx) {
                    const AC = window.AudioContext || window.webkitAudioContext;
                    if (!AC) return null;
                    this.ctx = new AC();
                }
                if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
                return this.ctx;
            } catch (e) {
                return null;
            }
        },
        noiseBuffer(ctx, dur) {
            const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
            const buf = ctx.createBuffer(1, len, ctx.sampleRate);
            const data = buf.getChannelData(0);
            for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1);
            return buf;
        },
        playShoot() {
            const ctx = this.ensureCtx();
            if (!ctx) return;
            const now = ctx.currentTime;
            const src = ctx.createBufferSource();
            src.buffer = this.noiseBuffer(ctx, 0.14);
            const filter = ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(520, now);
            filter.frequency.exponentialRampToValueAtTime(1400, now + 0.12);
            filter.Q.value = 1.6;
            const gain = ctx.createGain();
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.11, now + 0.03);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
            src.connect(filter).connect(gain).connect(ctx.destination);
            src.start(now);
            src.stop(now + 0.15);
        },
        playBounce(strength = 0.7) {
            const ctx = this.ensureCtx();
            if (!ctx) return;
            const vol = Math.min(0.22, Math.max(0.02, strength * 0.18));
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(155, now);
            osc.frequency.exponentialRampToValueAtTime(52, now + 0.11);
            const gain = ctx.createGain();
            gain.gain.setValueAtTime(vol, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
            osc.connect(gain).connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.13);
        },
        playRim(strength = 0.7) {
            const ctx = this.ensureCtx();
            if (!ctx) return;
            const vol = Math.min(0.22, Math.max(0.03, strength * 0.16));
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(390, now);
            osc.frequency.exponentialRampToValueAtTime(195, now + 0.09);
            const gain = ctx.createGain();
            gain.gain.setValueAtTime(vol, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
            osc.connect(gain).connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.11);
        },
        playBoard() {
            const ctx = this.ensureCtx();
            if (!ctx) return;
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            osc.type = 'square';
            osc.frequency.setValueAtTime(140, now);
            osc.frequency.exponentialRampToValueAtTime(68, now + 0.08);
            const filter = ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 380;
            const gain = ctx.createGain();
            gain.gain.setValueAtTime(0.12, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
            osc.connect(filter).connect(gain).connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.1);
        },
        playSwish(isGold, streak) {
            const ctx = this.ensureCtx();
            if (!ctx) return;
            const now = ctx.currentTime;
            // Seidiges Netz-Rauschen
            const src = ctx.createBufferSource();
            src.buffer = this.noiseBuffer(ctx, 0.24);
            const filter = ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(2600, now);
            filter.frequency.exponentialRampToValueAtTime(1100, now + 0.22);
            filter.Q.value = 1.2;
            const ng = ctx.createGain();
            ng.gain.setValueAtTime(0.001, now);
            ng.gain.linearRampToValueAtTime(0.16, now + 0.04);
            ng.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
            src.connect(filter).connect(ng).connect(ctx.destination);
            src.start(now);
            src.stop(now + 0.25);

            // Aufsteigender Dur-Dreiklang
            const pitchMult = 1 + Math.min(streak, 6) * 0.06 + (isGold ? 0.15 : 0);
            const notes = [523.25, 659.25, 783.99, isGold ? 1046.5 : 0].filter(Boolean);
            notes.forEach((f, i) => {
                const t = now + i * 0.06;
                const osc = ctx.createOscillator();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(f * pitchMult, t);
                const g = ctx.createGain();
                g.gain.setValueAtTime(0.001, t);
                g.gain.linearRampToValueAtTime(0.12, t + 0.015);
                g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
                osc.connect(g).connect(ctx.destination);
                osc.start(t);
                osc.stop(t + 0.24);
            });
        },
        playBuzzer() {
            const ctx = this.ensureCtx();
            if (!ctx) return;
            const now = ctx.currentTime;
            [185, 192].forEach((freq) => {
                const osc = ctx.createOscillator();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(freq, now);
                const filter = ctx.createBiquadFilter();
                filter.type = 'lowpass';
                filter.frequency.value = 650;
                const g = ctx.createGain();
                g.gain.setValueAtTime(0.08, now);
                g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
                osc.connect(filter).connect(g).connect(ctx.destination);
                osc.start(now);
                osc.stop(now + 0.75);
            });
        }
    };

    /* ---------- Spielzustand ---------- */
    let canvas = null;
    let ctx = null;
    let rafId = null;
    let lastFrameTime = 0;
    let modalOpen = false;
    let elapsedTime = 0;

    function loadHighscore() {
        try {
            return parseInt(localStorage.getItem(HIGHSCORE_KEY) || '0', 10) || 0;
        } catch (e) {
            return 0;
        }
    }
    function saveHighscore(v) {
        try {
            localStorage.setItem(HIGHSCORE_KEY, String(v));
        } catch (e) {}
    }

    const state = {
        mode: 'arcade', // 'arcade' | 'free'
        score: 0,
        highscore: loadHighscore(),
        timeLeft: ARCADE_DURATION,
        gameOver: false,
        streak: 0,
        bestStreak: 0,
        shots: 0,
        makes: 0,
        swishes: 0,
        spotIdx: 0,
        movingHoopManual: false,
        hoopPhase: 0,
        hoopY: RIM_BASE_Y,
        netWave: 0,
        netWaveVel: 0,
        netOffsetX: 0,
        angleDeg: SPOTS[0].defaultAngle,
        power: 0.6,
        charging: false,
        chargeDir: 1,
        dragging: false,
        dragStartX: 0,
        dragStartY: 0,
        dragCurX: 0,
        dragCurY: 0,
        dragVx: 0,
        dragVy: 0,
        dragValid: false,
        isGoldShot: false,
        speechText: '',
        speechTimer: 0,
        otterJumpTimer: 0,
        otterThrowTimer: 0,
        otterMood: 'ready', // 'ready' | 'happy' | 'miss'
        flashTimer: 0,
        bannerText: '',
        bannerColor: '#fbbf24',
        bannerTimer: 0,
        particles: [],
        bonusBalls: [],
        autoBotTimer: 0,
        admin: {
            panelOpen: false,
            magnet: false,
            megaHoop: false,
            alwaysGold: false,
            alwaysFire: false,
            freezeTime: false,
            lowGravity: false,
            autoBot: false
        },
        snowflakes: [],
        trail: [],
        clouds: [
            { x: 110, y: 62, s: 1.0, spd: 8 },
            { x: 420, y: 46, s: 1.25, spd: 6 },
            { x: 740, y: 72, s: 0.85, spd: 10 }
        ],
        ball: {
            x: 400,
            y: FLOOR_Y - 78,
            vx: 0,
            vy: 0,
            rot: 0,
            vrot: 0,
            inFlight: false,
            scored: false,
            touchedRim: false,
            touchedBoard: false,
            touchedFloor: false,
            flightTime: 0,
            resetTimer: 0,
            isGold: false
        }
    };

    for (let i = 0; i < 36; i++) {
        state.snowflakes.push({
            x: Math.random() * W,
            y: Math.random() * FLOOR_Y,
            r: 1.5 + Math.random() * 2.4,
            spd: 22 + Math.random() * 28,
            drift: Math.random() * Math.PI * 2
        });
    }

    function getSeason() {
        try {
            if (typeof currentSeason !== 'undefined' && currentSeason) return currentSeason;
            if (window.currentSeason) return window.currentSeason;
        } catch (e) {}
        return 'summer';
    }

    function getGravity() {
        return state.admin.lowGravity ? 430 : GRAVITY;
    }

    function getRimHalf() {
        return state.admin.megaHoop ? 62 : RIM_HALF;
    }

    function getRimCenterX() {
        return state.admin.megaHoop ? (BOARD_X - 68) : RIM_CENTER_X;
    }

    function isOnFire() {
        return state.admin.alwaysFire || state.streak >= 3;
    }

    function computePerfectShotVelocity(targetX, targetY) {
        const start = getLaunchPos();
        const g = getGravity();
        const dx = targetX - start.x;
        const distFrac = Math.max(0, Math.min(1, (dx - 320) / 300));
        const t = (0.94 + distFrac * 0.22) * Math.sqrt(GRAVITY / g);
        const speedMult = isHoopMoving() ? (state.streak >= 5 ? 2.1 : 1.45) : 0;
        const predictedY = isHoopMoving()
            ? (RIM_BASE_Y + Math.sin(state.hoopPhase + t * speedMult) * 34)
            : targetY;
        const vx = (targetX - start.x) / t;
        const vy = (predictedY - start.y - 0.5 * g * t * t) / t;
        return { vx, vy };
    }

    function isHoopMoving() {
        return state.movingHoopManual || state.streak >= 3;
    }

    function getCurrentSpot() {
        return SPOTS[state.spotIdx % SPOTS.length];
    }

    function getLaunchPos() {
        const spot = getCurrentSpot();
        return { x: spot.x + 22, y: FLOOR_Y - 78 };
    }

    function getPowerVelocity(angleDeg, power) {
        const rad = (angleDeg * Math.PI) / 180;
        const speed = MIN_SPEED + power * (MAX_SPEED - MIN_SPEED);
        return {
            vx: Math.cos(rad) * speed,
            vy: -Math.sin(rad) * speed
        };
    }

    function resetBallToSpot() {
        const pos = getLaunchPos();
        state.isGoldShot = state.admin.alwaysGold || (state.shots > 0 && (state.shots + 1) % 4 === 0);
        state.ball.x = pos.x;
        state.ball.y = pos.y;
        state.ball.vx = 0;
        state.ball.vy = 0;
        state.ball.vrot = 0;
        state.ball.inFlight = false;
        state.ball.scored = false;
        state.ball.touchedRim = false;
        state.ball.touchedBoard = false;
        state.ball.touchedFloor = false;
        state.ball.flightTime = 0;
        state.ball.resetTimer = 0;
        state.ball.isGold = state.isGoldShot;
        state.trail = [];
        state.charging = false;
        state.dragging = false;
        state.dragValid = false;
        state.autoBotTimer = 0;
        updateHUD();
    }

    function fireBall(vx, vy) {
        if (state.ball.inFlight || state.gameOver) return;
        const pos = getLaunchPos();
        state.shots += 1;
        state.ball.x = pos.x;
        state.ball.y = pos.y;
        state.ball.vx = vx;
        state.ball.vy = vy;
        state.ball.vrot = -6.5; // realistischer Backspin
        state.ball.inFlight = true;
        state.ball.scored = false;
        state.ball.touchedRim = false;
        state.ball.touchedBoard = false;
        state.ball.touchedFloor = false;
        state.ball.flightTime = 0;
        state.ball.resetTimer = 0;
        state.ball.isGold = state.isGoldShot;
        state.trail = [];
        state.otterThrowTimer = 0.35;
        state.charging = false;
        state.dragging = false;
        state.dragValid = false;
        BasketballSFX.playShoot();
        updateHUD();
    }

    function spawnParticles(x, y, count, palette, speedMult = 1) {
        for (let i = 0; i < count; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = (55 + Math.random() * 195) * speedMult;
            state.particles.push({
                x,
                y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd - 65,
                size: 3 + Math.random() * 4.5,
                color: palette[i % palette.length],
                life: 0.45 + Math.random() * 0.45,
                maxLife: 0.9
            });
        }
    }

    function handleScore() {
        const b = state.ball;
        b.scored = true;
        b.resetTimer = 0.92;
        state.makes += 1;
        state.streak += 1;
        if (state.streak > state.bestStreak) state.bestStreak = state.streak;

        const spot = getCurrentSpot();
        const isSwish = !b.touchedRim && !b.touchedBoard;
        const isBank = !b.touchedRim && b.touchedBoard;
        const onFire = isOnFire();

        let pts = spot.pts;
        if (isSwish) {
            pts += 1;
            state.swishes += 1;
            if (state.mode === 'arcade') state.timeLeft = Math.min(99, state.timeLeft + 2);
        }
        if (onFire) pts += 1;
        if (b.isGold) pts *= 2;

        state.score += pts;
        if (state.mode === 'arcade' && state.score > state.highscore) {
            state.highscore = state.score;
            saveHighscore(state.highscore);
        }

        // Netz-Schwingung
        state.netWave = 1.0;
        state.netWaveVel = 2.6;
        state.netOffsetX = Math.max(-12, Math.min(12, b.vx * 0.035));

        // Effekte & Banner
        state.otterMood = 'happy';
        state.otterJumpTimer = 0.65;
        state.flashTimer = 0.25;

        let label = spot.pts === 3 ? 'DREIER!' : 'TREFFER!';
        let color = '#34d399';
        if (b.isGold) {
            label = `GOLD-BALL! +${pts}`;
            color = '#facc15';
        } else if (isSwish) {
            label = state.mode === 'arcade' ? `SWISH! +${pts} (+2s)` : `SWISH! +${pts}`;
            color = '#38bdf8';
        } else if (isBank) {
            label = `BANK-SHOT! +${pts}`;
            color = '#fbbf24';
        } else if (onFire) {
            label = `ON FIRE! +${pts}`;
            color = '#fb923c';
        } else {
            label = `${label} +${pts}`;
        }

        state.bannerText = label;
        state.bannerColor = color;
        state.bannerTimer = 1.25;
        state.speechText = isSwish ? 'SWISH! 🔥' : (onFire ? 'ON FIRE!' : (b.isGold ? 'GOLD! ×2' : 'DRIN! 🏀'));
        state.speechTimer = 1.5;

        const confetti = b.isGold
            ? ['#fde047', '#facc15', '#ffffff', '#fb923c']
            : (isSwish
                ? ['#38bdf8', '#34d399', '#fde047', '#ffffff']
                : ['#fb923c', '#34d399', '#fde047']);
        spawnParticles(getRimCenterX(), state.hoopY + 20, b.isGold ? 34 : (isSwish ? 28 : 18), confetti, b.isGold ? 1.25 : 1.0);
        BasketballSFX.playSwish(b.isGold, state.streak);

        // Hauptspiel-Punkte gutschreiben
        try {
            if (typeof window.awardExternalPoints === 'function') {
                window.awardExternalPoints(pts * 5, `Basketball ${isSwish ? 'Swish' : 'Treffer'}`);
            }
        } catch (e) {}

        // Nächster Wurf-Spot wird nach Reset gesetzt
        state.pendingNextSpot = true;
        updateHUD();
    }

    function finishArcadeGame() {
        state.gameOver = true;
        state.charging = false;
        state.dragging = false;
        state.dragValid = false;
        if (state.score > state.highscore) {
            state.highscore = state.score;
            saveHighscore(state.highscore);
        }
        BasketballSFX.playBuzzer();
        const ov = document.getElementById('bball-gameover-overlay');
        const stats = document.getElementById('bball-gameover-stats');
        if (stats) {
            const pct = state.shots > 0 ? Math.round((state.makes / state.shots) * 100) : 0;
            stats.innerHTML =
                `<div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">` +
                `<div class="bg-slate-800/90 border border-orange-400/40 rounded-xl p-2"><div class="text-[10px] font-mono text-slate-400">PUNKTE</div><div class="text-xl font-extrabold text-amber-300">${state.score}</div></div>` +
                `<div class="bg-slate-800/90 border border-emerald-400/40 rounded-xl p-2"><div class="text-[10px] font-mono text-slate-400">TREFFER</div><div class="text-xl font-extrabold text-emerald-300">${state.makes}/${state.shots} (${pct}%)</div></div>` +
                `<div class="bg-slate-800/90 border border-sky-400/40 rounded-xl p-2"><div class="text-[10px] font-mono text-slate-400">SWISHES</div><div class="text-xl font-extrabold text-sky-300">${state.swishes}</div></div>` +
                `<div class="bg-slate-800/90 border border-purple-400/40 rounded-xl p-2"><div class="text-[10px] font-mono text-slate-400">BESTE SERIE</div><div class="text-xl font-extrabold text-purple-300">${state.bestStreak}</div></div>` +
                `</div>` +
                `<div class="mt-2 text-xs font-mono text-amber-200">🏆 Rekord: <strong class="text-white">${state.highscore}</strong> Punkte</div>`;
        }
        if (ov) ov.classList.remove('hidden');
        updateHUD();
    }

    /* ---------- Physik ---------- */
    function resolvePinCollision(pinX, pinY) {
        const b = state.ball;
        const dx = b.x - pinX;
        const dy = b.y - pinY;
        const dist = Math.hypot(dx, dy);
        const minDist = BALL_R + RIM_PIN_R;
        if (dist < minDist && dist > 0.0001) {
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = minDist - dist;
            b.x += nx * overlap;
            b.y += ny * overlap;
            const vn = b.vx * nx + b.vy * ny;
            if (vn < 0) {
                const rest = 0.66;
                b.vx -= (1 + rest) * vn * nx;
                b.vy -= (1 + rest) * vn * ny;
                // Leichter Spin-Einfluss beim Ringtreffer
                b.vx += -ny * b.vrot * 1.4;
                b.touchedRim = true;
                if (Math.abs(vn) > 70) {
                    BasketballSFX.playRim(Math.abs(vn) / 400);
                    spawnParticles(pinX, pinY, 5, ['#fdba74', '#ffffff'], 0.45);
                }
            }
        }
    }

    function updatePhysics(dt) {
        elapsedTime += dt;

        // Wolken & Schnee
        state.clouds.forEach((c) => {
            c.x += c.spd * dt;
            if (c.x > W + 90) c.x = -90;
        });
        if (getSeason() === 'winter') {
            state.snowflakes.forEach((f) => {
                f.y += f.spd * dt;
                f.x += Math.sin(elapsedTime * 1.2 + f.drift) * 14 * dt;
                if (f.y > FLOOR_Y) {
                    f.y = -6;
                    f.x = Math.random() * W;
                }
            });
        }

        // Korb-Bewegung
        if (isHoopMoving() && !state.gameOver) {
            state.hoopPhase += dt * (state.streak >= 5 ? 2.1 : 1.45);
            state.hoopY = RIM_BASE_Y + Math.sin(state.hoopPhase) * 34;
        } else {
            state.hoopY += (RIM_BASE_Y - state.hoopY) * Math.min(1, dt * 6);
        }

        // Netz-Federschwingung
        const netSpring = -state.netWave * 38 - state.netWaveVel * 6.5;
        state.netWaveVel += netSpring * dt;
        state.netWave += state.netWaveVel * dt;
        state.netOffsetX *= Math.pow(0.08, dt);

        // Timer
        if (state.mode === 'arcade' && !state.gameOver && !state.admin.freezeTime) {
            state.timeLeft = Math.max(0, state.timeLeft - dt);
            if (state.timeLeft <= 0) {
                finishArcadeGame();
            }
        }

        // Auto-Swish Bot
        if (state.admin.autoBot && !state.ball.inFlight && !state.gameOver) {
            state.autoBotTimer += dt;
            if (state.autoBotTimer >= 0.38) {
                state.autoBotTimer = 0;
                const pv = computePerfectShotVelocity(getRimCenterX(), state.hoopY);
                fireBall(pv.vx, pv.vy);
            }
        }

        // Power-Laden (Leertaste / Button)
        if (state.charging && !state.ball.inFlight && !state.gameOver) {
            state.power += state.chargeDir * dt * 0.92;
            if (state.power >= 1) {
                state.power = 1;
                state.chargeDir = -1;
            } else if (state.power <= 0.25) {
                state.power = 0.25;
                state.chargeDir = 1;
            }
            updatePowerBarUI();
        }

        // Banner / Speech / Otter-Animationen
        if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);
        if (state.speechTimer > 0) state.speechTimer = Math.max(0, state.speechTimer - dt);
        if (state.otterJumpTimer > 0) state.otterJumpTimer = Math.max(0, state.otterJumpTimer - dt);
        if (state.otterThrowTimer > 0) state.otterThrowTimer = Math.max(0, state.otterThrowTimer - dt);
        if (state.flashTimer > 0) state.flashTimer = Math.max(0, state.flashTimer - dt);

        // Partikel
        for (let i = state.particles.length - 1; i >= 0; i--) {
            const p = state.particles[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += 420 * dt;
            p.life -= dt;
            if (p.life <= 0) state.particles.splice(i, 1);
        }

        // Bonus-Bälle (Multi-Ball Regen)
        const activeG = getGravity();
        const rimCX = getRimCenterX();
        const rimH = getRimHalf();
        const rimL = rimCX - rimH;
        const rimR = rimCX + rimH;
        for (let i = state.bonusBalls.length - 1; i >= 0; i--) {
            const bb = state.bonusBalls[i];
            if (bb.delay > 0) {
                bb.delay -= dt;
                if (bb.delay <= 0) {
                    const pos = getLaunchPos();
                    bb.x = pos.x;
                    bb.y = pos.y;
                    BasketballSFX.playShoot();
                }
                continue;
            }
            bb.life += dt;
            const bSteps = 2;
            const bsdt = dt / bSteps;
            for (let s = 0; s < bSteps; s++) {
                const prevY = bb.y;
                bb.vy += activeG * bsdt;
                if (state.admin.magnet && !bb.scored && bb.x > 420 && bb.y < state.hoopY + 28) {
                    bb.vx += (rimCX - bb.x) * 8.5 * bsdt;
                    bb.vy += (state.hoopY - 6 - bb.y) * 5.2 * bsdt;
                }
                bb.x += bb.vx * bsdt;
                bb.y += bb.vy * bsdt;
                bb.rot += bb.vrot * bsdt;

                const boardShift = state.hoopY - RIM_BASE_Y;
                if (bb.x + BALL_R > BOARD_X && bb.x - BALL_R < BOARD_X + BOARD_W && bb.y > BOARD_TOP + boardShift - 8 && bb.y < BOARD_BOTTOM + boardShift + 8 && bb.vx > 0) {
                    bb.x = BOARD_X - BALL_R;
                    bb.vx = -bb.vx * 0.72;
                }
                if (!bb.scored && bb.vy > 0 && prevY <= state.hoopY + 2 && bb.y > state.hoopY + 2 && bb.x > rimL + 2 && bb.x < rimR - 2) {
                    bb.scored = true;
                    const pts = bb.isGold ? 4 : 2;
                    state.score += pts;
                    state.makes += 1;
                    state.swishes += 1;
                    if (state.mode === 'arcade' && state.score > state.highscore) {
                        state.highscore = state.score;
                        saveHighscore(state.highscore);
                    }
                    state.netWave = 0.9;
                    state.netWaveVel = 2.4;
                    spawnParticles(rimCX, state.hoopY + 18, 16, ['#fde047', '#facc15', '#38bdf8', '#ffffff'], 0.95);
                    BasketballSFX.playSwish(bb.isGold, state.streak + 1);
                    try {
                        if (typeof window.awardExternalPoints === 'function') {
                            window.awardExternalPoints(pts * 5, 'Multi-Ball Treffer');
                        }
                    } catch (e) {}
                    updateHUD();
                }
                if (bb.y + BALL_R > FLOOR_Y) {
                    bb.y = FLOOR_Y - BALL_R;
                    bb.vy = -bb.vy * 0.58;
                    bb.vx *= 0.85;
                    bb.bounced = true;
                }
            }
            if (bb.life > 2.6 || bb.x < -BALL_R * 2 || bb.x > W + BALL_R * 2 || (bb.bounced && bb.life > 1.8)) {
                state.bonusBalls.splice(i, 1);
            }
        }

        // Ball-Flugphysik mit Substeps
        const b = state.ball;
        if (!b.inFlight) {
            const pos = getLaunchPos();
            b.x = pos.x;
            b.y = pos.y - (state.otterJumpTimer > 0 ? Math.sin(state.otterJumpTimer * Math.PI * 1.5) * 20 : 0);
            return;
        }

        b.flightTime += dt;
        const substeps = 4;
        const sdt = dt / substeps;
        const rimLeft = rimL;
        const rimRight = rimR;

        for (let s = 0; s < substeps; s++) {
            const prevY = b.y;
            b.vy += activeG * sdt;
            if (state.admin.magnet && !b.scored && b.x > 420 && b.y < state.hoopY + 28) {
                b.vx += (rimCX - b.x) * 9.5 * sdt;
                b.vy += (state.hoopY - 6 - b.y) * 5.8 * sdt;
            }
            b.vx *= 1 - 0.03 * sdt;
            b.x += b.vx * sdt;
            b.y += b.vy * sdt;
            b.rot += b.vrot * sdt;

            // Backboard-Kollision
            const boardShift = state.hoopY - RIM_BASE_Y;
            const bTop = BOARD_TOP + boardShift;
            const bBot = BOARD_BOTTOM + boardShift;
            if (b.x + BALL_R > BOARD_X && b.x - BALL_R < BOARD_X + BOARD_W && b.y > bTop - 8 && b.y < bBot + 8) {
                if (b.vx > 0 && b.x < BOARD_X + BOARD_W * 0.6) {
                    b.x = BOARD_X - BALL_R;
                    b.vx = -b.vx * 0.74;
                    b.touchedBoard = true;
                    BasketballSFX.playBoard();
                    spawnParticles(BOARD_X, b.y, 4, ['#e2e8f0', '#fdba74'], 0.35);
                } else if (b.vx < 0 && b.x > BOARD_X + BOARD_W * 0.4) {
                    b.x = BOARD_X + BOARD_W + BALL_R;
                    b.vx = -b.vx * 0.6;
                }
            }

            // Ring-Pins
            resolvePinCollision(rimLeft, state.hoopY);
            resolvePinCollision(rimRight, state.hoopY);

            // Korb-Erkennung
            if (!b.scored && b.vy > 0 && prevY <= state.hoopY + 2 && b.y > state.hoopY + 2) {
                if (b.x > rimLeft + 4 && b.x < rimRight - 4) {
                    handleScore();
                }
            }

            // Boden-Kollision
            if (b.y + BALL_R > FLOOR_Y) {
                b.y = FLOOR_Y - BALL_R;
                if (Math.abs(b.vy) > 90) {
                    BasketballSFX.playBounce(Math.abs(b.vy) / 520);
                }
                b.vy = -b.vy * 0.62;
                b.vx *= 0.84;
                b.vrot = b.vx / BALL_R;
                if (!b.touchedFloor) {
                    b.touchedFloor = true;
                    if (!b.scored && b.resetTimer <= 0) {
                        b.resetTimer = 0.78;
                    }
                }
            }

            // Spielfeld-Ränder
            if (b.x < -BALL_R * 2 || b.x > W + BALL_R * 2) {
                if (!b.scored && b.resetTimer <= 0) b.resetTimer = 0.25;
            }
        }

        // Schweif
        state.trail.push({ x: b.x, y: b.y, gold: b.isGold, fire: isOnFire() });
        if (state.trail.length > 16) state.trail.shift();

        if (b.isGold || isOnFire()) {
            if (Math.random() < 0.55) {
                state.particles.push({
                    x: b.x + (Math.random() - 0.5) * 14,
                    y: b.y + (Math.random() - 0.5) * 14,
                    vx: (Math.random() - 0.5) * 28,
                    vy: -15 - Math.random() * 25,
                    size: b.isGold ? 3.8 : 4.6,
                    color: b.isGold ? '#fde047' : (Math.random() < 0.5 ? '#fb923c' : '#ef4444'),
                    life: 0.28,
                    maxLife: 0.28
                });
            }
        }

        // Ball-Reset Timer / Failsafe
        if (b.resetTimer > 0) {
            b.resetTimer -= dt;
            if (b.resetTimer <= 0) {
                if (state.pendingNextSpot) {
                    state.pendingNextSpot = false;
                    state.spotIdx = (state.spotIdx + 1) % SPOTS.length;
                    state.angleDeg = getCurrentSpot().defaultAngle;
                } else if (!b.scored) {
                    state.streak = 0;
                    state.otterMood = 'miss';
                    state.speechText = 'Fast! Nochmal! 💪';
                    state.speechTimer = 1.1;
                }
                resetBallToSpot();
            }
        } else if (b.flightTime > 3.6) {
            if (!b.scored) state.streak = 0;
            resetBallToSpot();
        }
    }

    /* ---------- Zeichnen ---------- */
    function drawBackground() {
        const season = getSeason();
        const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
        if (season === 'winter') {
            sky.addColorStop(0, '#334155');
            sky.addColorStop(0.6, '#94a3b8');
            sky.addColorStop(1, '#dbeafe');
        } else if (season === 'autumn') {
            sky.addColorStop(0, '#1e3a5f');
            sky.addColorStop(0.65, '#60a5fa');
            sky.addColorStop(1, '#fed7aa');
        } else if (season === 'spring') {
            sky.addColorStop(0, '#0284c7');
            sky.addColorStop(0.7, '#7dd3fc');
            sky.addColorStop(1, '#dcfce7');
        } else {
            sky.addColorStop(0, '#0369a1');
            sky.addColorStop(0.62, '#38bdf8');
            sky.addColorStop(1, '#fef9c3');
        }
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, FLOOR_Y);

        // Sonne
        if (season !== 'winter') {
            ctx.save();
            const sunGrad = ctx.createRadialGradient(135, 78, 8, 135, 78, 56);
            sunGrad.addColorStop(0, 'rgba(254, 249, 195, 0.98)');
            sunGrad.addColorStop(0.5, 'rgba(250, 204, 21, 0.35)');
            sunGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
            ctx.fillStyle = sunGrad;
            ctx.beginPath();
            ctx.arc(135, 78, 56, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        // Wolken
        ctx.fillStyle = season === 'winter' ? 'rgba(241, 245, 249, 0.65)' : 'rgba(255, 255, 255, 0.85)';
        state.clouds.forEach((c) => {
            ctx.save();
            ctx.translate(c.x, c.y);
            ctx.scale(c.s, c.s);
            ctx.beginPath();
            ctx.arc(0, 0, 18, 0, Math.PI * 2);
            ctx.arc(20, -6, 22, 0, Math.PI * 2);
            ctx.arc(44, 0, 17, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });

        // CFG Schulgebäude-Silhouette im Hintergrund
        const bX = 92, bY = 212, bW = 590, bH = 175;
        ctx.fillStyle = season === 'winter' ? '#cbd5e1' : '#e2e8f0';
        ctx.fillRect(bX, bY, bW, bH);
        ctx.fillStyle = '#334155';
        ctx.fillRect(bX - 6, bY - 8, bW + 12, 10);

        // Fensterbänder
        for (let row = 0; row < 3; row++) {
            const wy = bY + 26 + row * 44;
            for (let col = 0; col < 10; col++) {
                ctx.fillStyle = (col + row) % 5 === 0 ? '#bae6fd' : '#38bdf8';
                ctx.globalAlpha = 0.55;
                ctx.fillRect(bX + 24 + col * 55, wy, 40, 24);
            }
        }
        ctx.globalAlpha = 1;

        // Bunte CFG-Stützen (gelb / rot / blau wie am echten Eingang)
        const pillars = [
            { x: bX + 165, c: '#eab308' },
            { x: bX + 265, c: '#ef4444' },
            { x: bX + 355, c: '#3b82f6' },
            { x: bX + 455, c: '#10b981' }
        ];
        pillars.forEach((p) => {
            ctx.fillStyle = p.c;
            ctx.fillRect(p.x, bY + 2, 12, bH - 2);
        });

        // Gelbes Vordach & Schild
        ctx.fillStyle = '#facc15';
        ctx.fillRect(bX + 195, bY + 112, 230, 12);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(bX + 170, bY + 74, 280, 28);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.strokeRect(bX + 170, bY + 74, 280, 28);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('CARL-FUHLROTT-GYMNASIUM', bX + 310, bY + 92);

        // Bäume links & rechts
        const leafColor = season === 'autumn' ? '#ea580c' : (season === 'winter' ? '#94a3b8' : (season === 'spring' ? '#4ade80' : '#16a34a'));
        const drawTree = (tx, ty, s) => {
            ctx.fillStyle = '#78350f';
            ctx.fillRect(tx - 6 * s, ty - 42 * s, 12 * s, 48 * s);
            ctx.fillStyle = leafColor;
            ctx.beginPath();
            ctx.arc(tx, ty - 62 * s, 28 * s, 0, Math.PI * 2);
            ctx.arc(tx - 18 * s, ty - 50 * s, 20 * s, 0, Math.PI * 2);
            ctx.arc(tx + 18 * s, ty - 50 * s, 20 * s, 0, Math.PI * 2);
            ctx.fill();
        };
        drawTree(48, 386, 1.0);
        drawTree(718, 386, 0.95);
        drawTree(855, 388, 1.1);

        // Orange-weiße Kleeblatt-Sitzstufen (Pausenhof-Signatur!)
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.ellipse(540, 392, 42, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(540, 385, 34, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Asphalt-Pausenhof / Streetball-Feld
        const courtGrad = ctx.createLinearGradient(0, 386, 0, H);
        courtGrad.addColorStop(0, '#475569');
        courtGrad.addColorStop(0.55, '#334155');
        courtGrad.addColorStop(1, '#1e293b');
        ctx.fillStyle = courtGrad;
        ctx.fillRect(0, 386, W, H - 386);

        // Streetball-Linien
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.78)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(28, FLOOR_Y);
        ctx.lineTo(W - 28, FLOOR_Y);
        ctx.stroke();

        // 3er-Linien-Markierung
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(THREE_PT_LINE_X, 392);
        ctx.lineTo(THREE_PT_LINE_X, FLOOR_Y + 24);
        ctx.stroke();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.9)';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'right';
        ctx.fillText('← 3 PKT', THREE_PT_LINE_X - 8, 412);
        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(248, 250, 252, 0.7)';
        ctx.fillText('2 PKT →', THREE_PT_LINE_X + 8, 412);

        // Freiwurf-Spot Markierungen
        SPOTS.forEach((sp, i) => {
            const active = i === state.spotIdx;
            ctx.fillStyle = active ? (sp.pts === 3 ? '#38bdf8' : '#fb923c') : 'rgba(255,255,255,0.22)';
            ctx.beginPath();
            ctx.ellipse(sp.x, FLOOR_Y + 4, active ? 22 : 12, active ? 6 : 4, 0, 0, Math.PI * 2);
            ctx.fill();
        });

        // Schnee im Winter
        if (season === 'winter') {
            ctx.fillStyle = 'rgba(255,255,255,0.72)';
            state.snowflakes.forEach((f) => {
                ctx.beginPath();
                ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
                ctx.fill();
            });
        }
    }

    function drawDotter() {
        const spot = getCurrentSpot();
        const jumpOffset = state.otterJumpTimer > 0 ? Math.sin(state.otterJumpTimer * Math.PI * 1.5) * 26 : 0;
        const ox = spot.x;
        const oy = FLOOR_Y - jumpOffset;

        ctx.save();
        // Bodenschatten
        ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
        ctx.beginPath();
        ctx.ellipse(ox, FLOOR_Y + 4, 24 - jumpOffset * 0.25, 7, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.translate(ox, oy);

        // Schwanz
        ctx.fillStyle = '#7c4d25';
        ctx.beginPath();
        ctx.ellipse(-22, -16, 16, 7, -0.35, 0, Math.PI * 2);
        ctx.fill();

        // Körper
        ctx.fillStyle = '#8b5a2b';
        ctx.strokeStyle = '#4a2c11';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, -34, 20, 30, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Bauch
        ctx.fillStyle = '#e6ccb2';
        ctx.beginPath();
        ctx.ellipse(6, -32, 12, 21, 0, 0, Math.PI * 2);
        ctx.fill();

        // Blauer Schal
        ctx.fillStyle = '#0ea5e9';
        ctx.beginPath();
        ctx.ellipse(0, -56, 17, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(-10, -55, 8, 16);

        // Füße
        ctx.fillStyle = '#5c3a21';
        ctx.beginPath();
        ctx.ellipse(-8, -4, 9, 5, 0, 0, Math.PI * 2);
        ctx.ellipse(10, -4, 9, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Kopf
        ctx.fillStyle = '#8b5a2b';
        ctx.beginPath();
        ctx.arc(2, -74, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Ohren
        ctx.beginPath();
        ctx.arc(-12, -84, 5.5, 0, Math.PI * 2);
        ctx.arc(14, -84, 5.5, 0, Math.PI * 2);
        ctx.fill();

        // Schnauze & Nase
        ctx.fillStyle = '#f5e6d3';
        ctx.beginPath();
        ctx.ellipse(11, -70, 9, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.ellipse(16, -72, 3.5, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Auge
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(8, -77, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(9, -78, 1.0, 0, Math.PI * 2);
        ctx.fill();

        // Spiegelei-Hut
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(1, -90, 14, 5.5, -0.05, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(1, -92, 6.5, 0, Math.PI * 2);
        ctx.fill();

        // Wurfarm
        const armAngle = state.otterThrowTimer > 0 ? -1.1 : (state.ball.inFlight ? -0.75 : -0.35);
        ctx.save();
        ctx.translate(10, -48);
        ctx.rotate(armAngle);
        ctx.fillStyle = '#7c4d25';
        ctx.beginPath();
        ctx.roundRect(-4, -5, 22, 10, 5);
        ctx.fill();
        ctx.restore();

        // Sprechblase (kompakt über Dotter, damit CFG-Schild frei bleibt)
        if (state.speechTimer > 0 && state.speechText) {
            ctx.save();
            ctx.translate(4, -110);
            ctx.font = 'bold 13px sans-serif';
            const tw = ctx.measureText(state.speechText).width + 20;
            ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
            ctx.strokeStyle = '#fb923c';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(-tw / 2, -16, tw, 26, 12);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#0f172a';
            ctx.textAlign = 'center';
            ctx.fillText(state.speechText, 0, 1);
            ctx.restore();
        }

        ctx.restore();
    }

    function drawHoopBack() {
        const boardShift = state.hoopY - RIM_BASE_Y;
        const bTop = BOARD_TOP + boardShift;
        const rimCX = getRimCenterX();
        const rimH = getRimHalf();
        const rimLeft = rimCX - rimH;
        const rimRight = rimCX + rimH;

        // Sichtbarer Magnet-Ring wenn Cheat aktiv
        if (state.admin.magnet) {
            ctx.save();
            const pulse = 1 + Math.sin(elapsedTime * 6) * 0.08;
            ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
            ctx.lineWidth = 3;
            ctx.setLineDash([7, 6]);
            ctx.beginPath();
            ctx.ellipse(rimCX, state.hoopY + 4, (rimH + 26) * pulse, 28 * pulse, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        // Mast
        ctx.fillStyle = '#64748b';
        ctx.fillRect(BOARD_X + 26, bTop + 55, 16, FLOOR_Y - (bTop + 55) + 4);
        ctx.fillStyle = '#475569';
        ctx.fillRect(BOARD_X + 10, bTop + 72, 22, 12);

        // Brett (weiß + roter/oranger Rahmen + Zielrechteck)
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(BOARD_X, bTop, BOARD_W, BOARD_BOTTOM - BOARD_TOP, 3);
        ctx.fill();
        ctx.stroke();

        // Zielmarkierung seitlich
        ctx.fillStyle = '#f97316';
        ctx.fillRect(BOARD_X - 2, state.hoopY - 40, 4, 42);

        // Halterung zwischen Brett und Ring
        ctx.fillStyle = '#9a3412';
        ctx.fillRect(rimRight - 2, state.hoopY - 4, BOARD_X - rimRight + 4, 8);

        // Hintere Hälfte des Rings
        ctx.strokeStyle = '#c2410c';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(rimLeft, state.hoopY);
        ctx.lineTo(rimRight, state.hoopY);
        ctx.stroke();
    }

    function drawHoopFrontAndNet() {
        const rimCX = getRimCenterX();
        const rimH = getRimHalf();
        const rimLeft = rimCX - rimH;
        const rimRight = rimCX + rimH;
        const hy = state.hoopY;
        const wave = state.netWave;
        const swayX = state.netOffsetX;

        const netDepth = 52 + wave * 12;
        const botLeft = rimLeft + 11 + swayX;
        const botRight = rimRight - 11 + swayX;
        const midY = hy + netDepth * 0.52;
        const botY = hy + netDepth;

        // Netz-Fäden (weißes Rautenmuster)
        ctx.save();
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.92)';
        ctx.lineWidth = 2.1;
        const cols = 5;
        for (let i = 0; i <= cols; i++) {
            const t = i / cols;
            const tx = rimLeft + (rimRight - rimLeft) * t;
            const mx = rimLeft + 5 + swayX * 0.6 + (rimRight - rimLeft - 10) * t;
            const bx = botLeft + (botRight - botLeft) * t;
            ctx.beginPath();
            ctx.moveTo(tx, hy + 2);
            ctx.lineTo(mx, midY);
            ctx.lineTo(bx, botY);
            ctx.stroke();

            if (i < cols) {
                const ntx = rimLeft + (rimRight - rimLeft) * ((i + 1) / cols);
                const nmx = rimLeft + 5 + swayX * 0.6 + (rimRight - rimLeft - 10) * ((i + 1) / cols);
                const nbx = botLeft + (botRight - botLeft) * ((i + 1) / cols);
                ctx.beginPath();
                ctx.moveTo(tx, hy + 2);
                ctx.lineTo(nmx, midY);
                ctx.lineTo(bx, botY);
                ctx.moveTo(ntx, hy + 2);
                ctx.lineTo(mx, midY);
                ctx.lineTo(nbx, botY);
                ctx.stroke();
            }
        }
        ctx.restore();

        // Vorderer oranger Ring (über Ball gezeichnet, damit der Ball durchfällt!)
        ctx.strokeStyle = isOnFire() ? '#facc15' : (state.admin.megaHoop ? '#c084fc' : '#f97316');
        ctx.lineWidth = 6.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(rimLeft, hy);
        ctx.lineTo(rimRight, hy);
        ctx.stroke();

        // Glanz auf Ring
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(rimLeft + 4, hy - 1.5);
        ctx.lineTo(rimRight - 4, hy - 1.5);
        ctx.stroke();
    }

    function drawAimPreview() {
        if (state.ball.inFlight || state.gameOver) return;
        const pos = getLaunchPos();
        let vx = 0, vy = 0;
        let showArc = false;

        if (state.dragging && state.dragValid) {
            vx = state.dragVx;
            vy = state.dragVy;
            showArc = true;
        } else {
            const pv = getPowerVelocity(state.angleDeg, state.power);
            vx = pv.vx;
            vy = pv.vy;
            showArc = true;
        }

        if (!showArc) return;

        // Schleuder-Pfeil bei Drag
        if (state.dragging && state.dragValid) {
            ctx.save();
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
            ctx.lineWidth = 3;
            ctx.setLineDash([6, 5]);
            ctx.beginPath();
            ctx.moveTo(state.dragStartX, state.dragStartY);
            ctx.lineTo(state.dragCurX, state.dragCurY);
            ctx.stroke();
            ctx.restore();
        }

        // Gestrichelte Parabel-Vorschau (erste ~0,65s, wird transparenter, mit feiner dunkler Kontur)
        ctx.save();
        const g = getGravity();
        const dots = state.charging || state.dragging ? 16 : 9;
        const stepT = 0.046 * Math.sqrt(GRAVITY / g);
        for (let i = 1; i <= dots; i++) {
            const t = i * stepT;
            const px = pos.x + vx * t;
            const py = pos.y + vy * t + 0.5 * g * t * t;
            if (py > FLOOR_Y) break;
            const alpha = (1 - i / (dots + 2)) * (state.charging || state.dragging ? 0.95 : 0.68);
            const r = state.charging || state.dragging ? 4.4 : 3.4;
            ctx.fillStyle = state.isGoldShot
                ? `rgba(250, 204, 21, ${alpha})`
                : `rgba(255, 255, 255, ${alpha})`;
            ctx.strokeStyle = `rgba(15, 23, 42, ${alpha * 0.72})`;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(px, py, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }
        ctx.restore();
    }

    function drawSingleBallMesh(x, y, rot, isGold) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);

        // Kugel-Füllung
        const grad = ctx.createRadialGradient(-5, -5, 2, 0, 0, BALL_R);
        if (isGold) {
            grad.addColorStop(0, '#fef9c3');
            grad.addColorStop(0.55, '#facc15');
            grad.addColorStop(1, '#a16207');
        } else {
            grad.addColorStop(0, '#fdba74');
            grad.addColorStop(0.55, '#f97316');
            grad.addColorStop(1, '#9a3412');
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, BALL_R, 0, Math.PI * 2);
        ctx.fill();

        // Nahtlinien
        ctx.strokeStyle = isGold ? '#713f12' : '#431407';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, BALL_R, 0, Math.PI * 2);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(-BALL_R, 0);
        ctx.lineTo(BALL_R, 0);
        ctx.moveTo(0, -BALL_R);
        ctx.lineTo(0, BALL_R);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(-BALL_R * 0.9, 0, BALL_R * 0.78, -0.75, 0.75);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(BALL_R * 0.9, 0, BALL_R * 0.78, Math.PI - 0.75, Math.PI + 0.75);
        ctx.stroke();

        ctx.restore();
    }

    function drawBall() {
        const b = state.ball;

        // Bonus-Bälle (Multi-Ball Regen)
        state.bonusBalls.forEach((bb) => {
            if (bb.delay > 0) return;
            drawSingleBallMesh(bb.x, bb.y, bb.rot, bb.isGold);
        });

        // Schweif
        state.trail.forEach((tr, idx) => {
            const alpha = (idx / state.trail.length) * (tr.fire || tr.gold ? 0.48 : 0.25);
            const r = BALL_R * (0.35 + (idx / state.trail.length) * 0.6);
            ctx.fillStyle = tr.gold
                ? `rgba(250, 204, 21, ${alpha})`
                : (tr.fire ? `rgba(249, 115, 22, ${alpha})` : `rgba(251, 146, 60, ${alpha})`);
            ctx.beginPath();
            ctx.arc(tr.x, tr.y, r, 0, Math.PI * 2);
            ctx.fill();
        });

        // Bodenschatten des Balls
        const heightRatio = Math.max(0, Math.min(1, (FLOOR_Y - b.y) / 300));
        ctx.fillStyle = `rgba(15, 23, 42, ${0.35 * (1 - heightRatio * 0.65)})`;
        ctx.beginPath();
        ctx.ellipse(b.x, FLOOR_Y + 3, BALL_R * (1 - heightRatio * 0.4), 5, 0, 0, Math.PI * 2);
        ctx.fill();

        drawSingleBallMesh(b.x, b.y, b.rot, b.isGold);
    }

    function drawParticlesAndBanner() {
        state.particles.forEach((p) => {
            ctx.save();
            ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });

        if (state.flashTimer > 0) {
            ctx.fillStyle = `rgba(250, 204, 21, ${state.flashTimer * 0.35})`;
            ctx.fillRect(0, 0, W, H);
        }

        if (state.bannerTimer > 0 && state.bannerText) {
            const alpha = Math.min(1, state.bannerTimer * 1.4);
            const rise = (1.25 - state.bannerTimer) * 24;
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.font = '900 32px sans-serif';
            ctx.textAlign = 'center';
            ctx.lineWidth = 6;
            ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
            ctx.strokeText(state.bannerText, W / 2, 118 - rise);
            ctx.fillStyle = state.bannerColor;
            ctx.fillText(state.bannerText, W / 2, 118 - rise);
            ctx.restore();
        }

        // Gold-Ball Hinweis oben rechts im Canvas
        if (state.isGoldShot && !state.gameOver) {
            ctx.save();
            ctx.fillStyle = 'rgba(66, 32, 6, 0.85)';
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(W - 196, 16, 180, 30, 15);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#fef08a';
            ctx.font = 'bold 12px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('🌟 GOLD-BALL: 2× PKT!', W - 106, 35);
            ctx.restore();
        }
    }

    function render() {
        if (!ctx) return;
        drawBackground();
        drawHoopBack();
        drawDotter();
        drawAimPreview();
        drawBall();
        drawHoopFrontAndNet();
        drawParticlesAndBanner();
    }

    function loop(now) {
        if (!modalOpen) return;
        if (!lastFrameTime) lastFrameTime = now;
        const dt = Math.min(0.033, Math.max(0.001, (now - lastFrameTime) / 1000));
        lastFrameTime = now;
        updatePhysics(dt);
        render();
        // Zeit-HUD in Arcade flüssig aktualisieren
        if (state.mode === 'arcade' && !state.gameOver) {
            const tEl = document.getElementById('bball-hud-time');
            if (tEl) tEl.textContent = state.admin.freezeTime ? `❄️ ${Math.ceil(state.timeLeft)}s` : `${Math.ceil(state.timeLeft)}s`;
        }
        rafId = requestAnimationFrame(loop);
    }

    /* ---------- HUD & Controls ---------- */
    function updatePowerBarUI() {
        const bar = document.getElementById('bball-power-bar');
        const label = document.getElementById('bball-angle-label');
        if (bar) bar.style.width = `${Math.round(state.power * 100)}%`;
        if (label) label.textContent = `${Math.round(state.angleDeg)}°`;
    }

    const CHEAT_LABELS = {
        magnet: '🧲 Magnet',
        megaHoop: '⭕ Mega-Korb',
        alwaysGold: '🌟 Gold-Ball',
        alwaysFire: '🔥 On Fire',
        freezeTime: '❄️ Zeit-Stop',
        lowGravity: '🌙 Mond-Grav.',
        autoBot: '🤖 Auto-Bot'
    };

    function updateAdminUI() {
        const activeBadges = [];
        Object.keys(CHEAT_LABELS).forEach((key) => {
            const on = !!state.admin[key];
            const badge = document.getElementById(`bball-cheat-state-${key}`);
            if (badge) {
                badge.textContent = on ? 'AN' : 'AUS';
                badge.classList.toggle('bg-emerald-500', on);
                badge.classList.toggle('text-slate-950', on);
                badge.classList.toggle('bg-slate-950', !on);
                badge.classList.toggle('text-slate-400', !on);
            }
            if (on) {
                activeBadges.push(`<span class="px-2 py-0.5 rounded-full bg-purple-900/90 border border-purple-400/75 text-purple-100 font-mono text-[10px] font-bold">${CHEAT_LABELS[key]}</span>`);
            }
        });
        const bar = document.getElementById('bball-active-cheats');
        if (bar) {
            if (activeBadges.length > 0) {
                bar.innerHTML = `<span class="text-[10px] font-mono text-purple-300 font-bold">AKTIVE CHEATS:</span>` + activeBadges.join('');
                bar.classList.remove('hidden');
            } else {
                bar.innerHTML = '';
                bar.classList.add('hidden');
            }
        }
    }

    function updateHUD() {
        const spot = getCurrentSpot();
        const sEl = document.getElementById('bball-hud-score');
        const tEl = document.getElementById('bball-hud-time');
        const stEl = document.getElementById('bball-hud-streak');
        const swEl = document.getElementById('bball-hud-swishes');
        const hiEl = document.getElementById('bball-hud-highscore');
        const spEl = document.getElementById('bball-hud-spot');
        if (sEl) sEl.textContent = String(state.score);
        if (tEl) tEl.textContent = state.mode === 'arcade' ? (state.admin.freezeTime ? `❄️ ${Math.ceil(state.timeLeft)}s` : `${Math.ceil(state.timeLeft)}s`) : '∞';
        if (stEl) stEl.textContent = isOnFire() ? `🔥 ${state.streak}` : String(state.streak);
        if (swEl) swEl.textContent = String(state.swishes);
        if (hiEl) hiEl.textContent = String(state.highscore);
        if (spEl) spEl.textContent = `${spot.name} (${spot.pts} Pkt.)`;

        const btnArcade = document.getElementById('bball-mode-arcade');
        const btnFree = document.getElementById('bball-mode-free');
        if (btnArcade && btnFree) {
            btnArcade.classList.toggle('bg-orange-600', state.mode === 'arcade');
            btnArcade.classList.toggle('text-white', state.mode === 'arcade');
            btnArcade.classList.toggle('border-orange-300', state.mode === 'arcade');
            btnArcade.classList.toggle('bg-slate-800', state.mode !== 'arcade');
            btnArcade.classList.toggle('text-slate-300', state.mode !== 'arcade');

            btnFree.classList.toggle('bg-sky-600', state.mode === 'free');
            btnFree.classList.toggle('text-white', state.mode === 'free');
            btnFree.classList.toggle('border-sky-300', state.mode === 'free');
            btnFree.classList.toggle('bg-slate-800', state.mode !== 'free');
            btnFree.classList.toggle('text-slate-300', state.mode !== 'free');
        }

        const btnMove = document.getElementById('bball-move-toggle');
        if (btnMove) {
            btnMove.textContent = state.movingHoopManual ? '🎯 Korb bewegt: AN' : '🎯 Korb bewegt: AUTO';
        }
        updatePowerBarUI();
        updateAdminUI();
    }

    function canvasPointerPos(evt) {
        const rect = canvas.getBoundingClientRect();
        return {
            x: ((evt.clientX - rect.left) / rect.width) * W,
            y: ((evt.clientY - rect.top) / rect.height) * H
        };
    }

    function bindCanvasEvents() {
        if (!canvas || canvas.dataset.bballBound === '1') return;
        canvas.dataset.bballBound = '1';

        canvas.addEventListener('pointerdown', (e) => {
            if (state.ball.inFlight || state.gameOver) return;
            const pt = canvasPointerPos(e);
            state.dragging = true;
            state.dragStartX = pt.x;
            state.dragStartY = pt.y;
            state.dragCurX = pt.x;
            state.dragCurY = pt.y;
            state.dragValid = false;
            try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
        });

        canvas.addEventListener('pointermove', (e) => {
            if (!state.dragging) return;
            const pt = canvasPointerPos(e);
            state.dragCurX = pt.x;
            state.dragCurY = pt.y;
            const rawDx = state.dragStartX - pt.x;
            const rawDy = state.dragStartY - pt.y;
            const dist = Math.hypot(rawDx, rawDy);
            if (dist >= 16) {
                // Intuitiv: Ziehen nach links-unten = klassische Schleuder.
                // Falls User stattdessen nach rechts-oben zieht, automatisch spiegeln.
                const dirX = rawDx < -12 && rawDy > 12 ? -rawDx : rawDx;
                const dirY = rawDx < -12 && rawDy > 12 ? -rawDy : rawDy;
                const power = Math.min(1, Math.max(0.25, dist / 210));
                const speed = MIN_SPEED + power * (MAX_SPEED - MIN_SPEED);
                const mag = Math.hypot(dirX, dirY) || 1;
                let vx = (dirX / mag) * speed;
                let vy = (dirY / mag) * speed;
                if (vx < 110) vx = 110;
                if (vy > -180) vy = -180;
                state.dragVx = vx;
                state.dragVy = vy;
                state.dragValid = true;
                state.power = power;
                state.angleDeg = Math.max(35, Math.min(72, Math.round((Math.atan2(-vy, vx) * 180) / Math.PI)));
                updatePowerBarUI();
            } else {
                state.dragValid = false;
            }
        });

        const endDrag = () => {
            if (!state.dragging) return;
            const valid = state.dragValid;
            const vx = state.dragVx;
            const vy = state.dragVy;
            state.dragging = false;
            state.dragValid = false;
            if (valid && !state.ball.inFlight && !state.gameOver) {
                fireBall(vx, vy);
            }
        };

        canvas.addEventListener('pointerup', endDrag);
        canvas.addEventListener('pointercancel', endDrag);
    }

    function ensureCanvasReady() {
        canvas = document.getElementById('basketball-canvas');
        if (!canvas) return false;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = W * dpr;
        canvas.height = H * dpr;
        ctx = canvas.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        bindCanvasEvents();
        return true;
    }

    /* ---------- Öffentliche API ---------- */
    window.resetBasketballGame = function() {
        state.score = 0;
        state.timeLeft = ARCADE_DURATION;
        state.gameOver = false;
        state.streak = 0;
        state.bestStreak = 0;
        state.shots = 0;
        state.makes = 0;
        state.swishes = 0;
        state.spotIdx = 0;
        state.angleDeg = SPOTS[0].defaultAngle;
        state.power = 0.56;
        state.pendingNextSpot = false;
        state.bannerTimer = 0;
        state.speechText = 'Los geht\'s! 🏀';
        state.speechTimer = 1.4;
        state.particles = [];
        state.bonusBalls = [];
        state.autoBotTimer = 0;
        state.hoopY = RIM_BASE_Y;
        state.netWave = 0;
        state.netWaveVel = 0;
        const ov = document.getElementById('bball-gameover-overlay');
        if (ov) ov.classList.add('hidden');
        resetBallToSpot();
        updateHUD();
        render();
    };

    window.setBasketballMode = function(mode) {
        state.mode = mode === 'free' ? 'free' : 'arcade';
        window.resetBasketballGame();
    };

    window.toggleBasketballMovingHoop = function() {
        state.movingHoopManual = !state.movingHoopManual;
        updateHUD();
    };

    window.adjustBasketballAngle = function(delta) {
        state.angleDeg = Math.max(35, Math.min(72, state.angleDeg + delta));
        updatePowerBarUI();
    };

    window.startBasketballPowerCharge = function() {
        if (state.ball.inFlight || state.gameOver || state.charging) return;
        state.charging = true;
        state.chargeDir = 1;
        state.power = Math.max(0.25, Math.min(0.42, state.power));
        updatePowerBarUI();
    };

    window.releaseBasketballPowerCharge = function() {
        if (!state.charging) return;
        state.charging = false;
        if (!state.ball.inFlight && !state.gameOver) {
            const pv = getPowerVelocity(state.angleDeg, state.power);
            fireBall(pv.vx, pv.vy);
        }
    };

    window.openBasketballModal = function() {
        const modal = document.getElementById('basketball-modal');
        if (!modal) return;
        modal.classList.remove('hidden');
        modalOpen = true;
        ensureCanvasReady();
        window.resetBasketballGame();
        lastFrameTime = 0;
        if (rafId) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(loop);
    };

    window.closeBasketballModal = function() {
        const modal = document.getElementById('basketball-modal');
        if (modal) modal.classList.add('hidden');
        modalOpen = false;
        state.charging = false;
        state.dragging = false;
        state.bonusBalls = [];
        if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = null;
        }
    };

    /* ---------- Admin-Panel API ---------- */
    window.toggleBasketballAdminPanel = function() {
        const panel = document.getElementById('bball-admin-panel');
        if (!panel) return;
        state.admin.panelOpen = !state.admin.panelOpen;
        panel.classList.toggle('hidden', !state.admin.panelOpen);
        updateAdminUI();
    };

    window.bballToggleCheat = function(key) {
        if (!Object.prototype.hasOwnProperty.call(state.admin, key)) return;
        state.admin[key] = !state.admin[key];
        if (key === 'alwaysGold' && !state.ball.inFlight) {
            state.isGoldShot = state.admin.alwaysGold || (state.shots > 0 && (state.shots + 1) % 4 === 0);
            state.ball.isGold = state.isGoldShot;
        }
        state.speechText = `${CHEAT_LABELS[key] || key}: ${state.admin[key] ? 'AN!' : 'AUS'}`;
        state.speechTimer = 1.2;
        updateHUD();
    };

    window.bballAdminPerfectShot = function() {
        if (state.gameOver) window.resetBasketballGame();
        if (state.ball.inFlight) resetBallToSpot();
        const pv = computePerfectShotVelocity(getRimCenterX(), state.hoopY);
        state.speechText = 'Admin-Swish! 🎯';
        state.speechTimer = 1.2;
        fireBall(pv.vx, pv.vy);
    };

    window.bballAdminMultiBall = function() {
        if (state.gameOver) window.resetBasketballGame();
        const rimCX = getRimCenterX();
        const pos = getLaunchPos();
        for (let i = 0; i < 5; i++) {
            const spread = (i - 2) * 8;
            const pv = computePerfectShotVelocity(rimCX + spread, state.hoopY);
            state.bonusBalls.push({
                x: pos.x,
                y: pos.y,
                vx: pv.vx,
                vy: pv.vy,
                rot: 0,
                vrot: -6 - i * 0.5,
                delay: i * 0.14,
                life: 0,
                scored: false,
                bounced: false,
                isGold: true
            });
        }
        state.bannerText = '5× MULTI-BALL REGEN!';
        state.bannerColor = '#facc15';
        state.bannerTimer = 1.2;
        state.speechText = 'BOOM! 🏀×5';
        state.speechTimer = 1.5;
    };

    window.bballAdminAddScore = function(pts = 50) {
        const add = Number(pts) || 50;
        state.score += add;
        if (state.mode === 'arcade' && state.score > state.highscore) {
            state.highscore = state.score;
            saveHighscore(state.highscore);
        }
        state.bannerText = `+${add} ADMIN-PKT!`;
        state.bannerColor = '#c084fc';
        state.bannerTimer = 1.25;
        spawnParticles(getRimCenterX(), state.hoopY + 12, 26, ['#c084fc', '#facc15', '#38bdf8', '#ffffff'], 1.1);
        BasketballSFX.playSwish(true, 4);
        try {
            if (typeof window.awardExternalPoints === 'function') {
                window.awardExternalPoints(add * 10, 'Basketball Admin-Bonus');
            }
        } catch (e) {}
        updateHUD();
    };

    window.bballAdminAddTime = function(sec = 30) {
        const add = Number(sec) || 30;
        if (state.mode !== 'arcade') state.mode = 'arcade';
        state.timeLeft = Math.min(999, state.timeLeft + add);
        if (state.gameOver) {
            state.gameOver = false;
            const ov = document.getElementById('bball-gameover-overlay');
            if (ov) ov.classList.add('hidden');
            resetBallToSpot();
        }
        state.bannerText = `+${add} SEKUNDEN!`;
        state.bannerColor = '#34d399';
        state.bannerTimer = 1.1;
        updateHUD();
    };

    window.bballAdminResetCheats = function() {
        Object.keys(CHEAT_LABELS).forEach((k) => {
            state.admin[k] = false;
        });
        state.bonusBalls = [];
        if (!state.ball.inFlight) {
            state.isGoldShot = (state.shots > 0 && (state.shots + 1) % 4 === 0);
            state.ball.isGold = state.isGoldShot;
        }
        state.speechText = 'Alle Cheats AUS';
        state.speechTimer = 1.1;
        updateHUD();
    };

    window.BasketballInput = {
        onKeyDown(code, isRepeat) {
            if (!modalOpen) return;
            if (code === 'Space' && !isRepeat) {
                window.startBasketballPowerCharge();
            } else if (code === 'ArrowUp' || code === 'KeyW') {
                window.adjustBasketballAngle(2);
            } else if (code === 'ArrowDown' || code === 'KeyS') {
                window.adjustBasketballAngle(-2);
            } else if (code === 'KeyR' && !isRepeat) {
                window.resetBasketballGame();
            }
        },
        onKeyUp(code) {
            if (!modalOpen) return;
            if (code === 'Space') {
                window.releaseBasketballPowerCharge();
            }
        }
    };
})();
