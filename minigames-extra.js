/**
 * ============================================================================
 * RECHENWERK 3D — EXTRA MINISPIELE (Pausenhof & PZ)
 * 1. Ping Pong (CFG-Pausenhof Tischtennisplatten)
 * 2. Fischball (PZ & Pausenhof Arcade-Ballspiel)
 * ============================================================================
 */
(function () {
    'use strict';

    function award(pts, reason) {
        if (pts > 0 && typeof window.awardExternalPoints === 'function') {
            window.awardExternalPoints(pts, reason);
        }
    }
    function sfx(type) {
        if (typeof window.playExternalSound === 'function') {
            window.playExternalSound(type);
        }
    }
    function el(id) {
        return document.getElementById(id);
    }

    // ========================================================================
    // 1. PING PONG (Tischtennis am CFG-Pausenhof)
    // ========================================================================
    const PP = {
        modalMounted: false,
        running: false,
        rafId: null,
        lastTs: 0,
        canvas: null,
        ctx: null,
        w: 820,
        h: 440,
        difficulty: 'mittel', // leicht | mittel | profi
        pScore: 0,
        aiScore: 0,
        rally: 0,
        bestRally: 0,
        matchOver: false,
        winner: '',
        serveDelay: 0.7,
        playerY: 220,
        playerVy: 0,
        aiY: 220,
        paddleH: 76,
        paddleW: 13,
        ball: { x: 410, y: 220, vx: 320, vy: 95, r: 9, spin: 0 },
        trail: [],
        sparks: [],
        keys: { up: false, down: false },
        pointerActive: false
    };

    const PP_CFG = {
        leicht: { aiSpeed: 215, ballBase: 320, reactErr: 34, label: 'Leicht' },
        mittel: { aiSpeed: 295, ballBase: 390, reactErr: 18, label: 'Mittel' },
        profi: { aiSpeed: 395, ballBase: 460, reactErr: 6, label: 'Profi' }
    };

    function mountPingPongModal() {
        if (PP.modalMounted && el('pingpong-modal')) return;
        const wrap = document.createElement('div');
        wrap.id = 'pingpong-modal';
        wrap.className = 'hidden fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-md flex items-center justify-center p-2 sm:p-4';
        wrap.innerHTML = `
            <div class="w-full max-w-4xl max-h-[94dvh] bg-slate-900 border-2 border-emerald-400/75 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
                <div class="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-950 border-b border-emerald-500/30">
                    <div class="flex items-center gap-2.5">
                        <span class="text-2xl">🏓</span>
                        <div>
                            <h2 class="text-sm sm:text-base font-extrabold text-white leading-tight">CFG-Pausenhof • Ping Pong (Tischtennis)</h2>
                            <p class="text-[11px] font-mono text-emerald-300">Zuerst auf 7 Punkte! Maus/Touch ziehen oder W/S / ↑/↓</p>
                        </div>
                    </div>
                    <div class="flex items-center gap-1.5">
                        <button type="button" id="pp-diff-leicht" onclick="setPingPongDifficulty('leicht')" class="px-2.5 py-1 text-[11px] font-bold bg-slate-800 text-slate-200 border border-slate-600 cursor-pointer">Leicht</button>
                        <button type="button" id="pp-diff-mittel" onclick="setPingPongDifficulty('mittel')" class="px-2.5 py-1 text-[11px] font-bold bg-emerald-600 text-white border border-emerald-300 cursor-pointer">Mittel</button>
                        <button type="button" id="pp-diff-profi" onclick="setPingPongDifficulty('profi')" class="px-2.5 py-1 text-[11px] font-bold bg-slate-800 text-slate-200 border border-slate-600 cursor-pointer">Profi</button>
                        <button type="button" onclick="resetPingPongGame()" class="px-2.5 py-1 text-[11px] font-bold bg-sky-600/80 text-white border border-sky-300/70 cursor-pointer">🔄 Neu</button>
                        <button type="button" onclick="closePingPongModal()" class="px-3 py-1 text-[11px] font-bold bg-slate-800 text-slate-200 border border-slate-600 cursor-pointer">✕</button>
                    </div>
                </div>
                <div class="flex flex-wrap items-center justify-center gap-2 px-4 py-1.5 bg-slate-950/70 border-b border-slate-800 font-mono text-xs">
                    <span class="px-2.5 py-0.5 rounded-full bg-emerald-950 border border-emerald-400/50 text-emerald-200">DU (Dotter): <strong id="pp-score-p" class="text-white">0</strong></span>
                    <span class="px-2.5 py-0.5 rounded-full bg-rose-950 border border-rose-400/50 text-rose-200">CFG-Bot: <strong id="pp-score-ai" class="text-white">0</strong></span>
                    <span class="px-2.5 py-0.5 rounded-full bg-amber-950 border border-amber-400/50 text-amber-200">Ballwechsel: <strong id="pp-rally" class="text-white">0</strong></span>
                    <span class="px-2.5 py-0.5 rounded-full bg-sky-950 border border-sky-400/50 text-sky-200">Rekord: <strong id="pp-best" class="text-white">0</strong></span>
                </div>
                <div class="relative p-2 sm:p-3 bg-slate-900 flex-1 flex items-center justify-center overflow-auto">
                    <canvas id="pingpong-canvas" width="820" height="440" class="w-full max-w-[820px] h-auto rounded-xl border-2 border-emerald-500/60 bg-slate-950 shadow-2xl cursor-ns-resize"></canvas>
                    <div id="pp-overlay" class="hidden absolute inset-4 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm rounded-xl">
                        <div class="bg-slate-900 border-2 border-amber-400 rounded-2xl p-5 text-center max-w-sm shadow-2xl">
                            <div id="pp-overlay-title" class="text-2xl font-extrabold text-amber-300 mb-1">Sieg!</div>
                            <p id="pp-overlay-sub" class="text-xs font-mono text-slate-300 mb-4"></p>
                            <button type="button" onclick="resetPingPongGame()" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-200 text-sm font-extrabold cursor-pointer">🔄 Revanche spielen</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(wrap);
        PP.modalMounted = true;
        PP.canvas = el('pingpong-canvas');
        PP.ctx = PP.canvas.getContext('2d');

        const moveFromEvent = (ev) => {
            if (!PP.canvas) return;
            const rect = PP.canvas.getBoundingClientRect();
            const scaleY = PP.h / rect.height;
            const y = (ev.clientY - rect.top) * scaleY;
            const target = Math.max(PP.paddleH * 0.5 + 16, Math.min(PP.h - PP.paddleH * 0.5 - 16, y));
            PP.playerVy = (target - PP.playerY) * 18;
            PP.playerY = target;
        };
        PP.canvas.addEventListener('pointerdown', (ev) => {
            PP.pointerActive = true;
            moveFromEvent(ev);
        });
        PP.canvas.addEventListener('pointermove', (ev) => {
            if (PP.pointerActive || ev.pointerType === 'mouse') moveFromEvent(ev);
        });
        window.addEventListener('pointerup', () => { PP.pointerActive = false; });
    }

    function ppResetBall(toRight) {
        const cfg = PP_CFG[PP.difficulty];
        PP.ball.x = PP.w * 0.5;
        PP.ball.y = PP.h * 0.5;
        const dir = toRight ? 1 : -1;
        const ang = (Math.random() - 0.5) * 0.6;
        PP.ball.vx = Math.cos(ang) * cfg.ballBase * dir;
        PP.ball.vy = Math.sin(ang) * cfg.ballBase;
        PP.ball.spin = 0;
        PP.trail = [];
        PP.serveDelay = 0.65;
        PP.rally = 0;
        updatePPHud();
    }

    function ppSpawnSparks(x, y, color, count) {
        for (let i = 0; i < count; i++) {
            const a = Math.random() * Math.PI * 2;
            const spd = 60 + Math.random() * 170;
            PP.sparks.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, life: 0.32, color });
        }
    }

    function updatePPHud() {
        const sp = el('pp-score-p'), sa = el('pp-score-ai'), rl = el('pp-rally'), br = el('pp-best');
        if (sp) sp.textContent = PP.pScore;
        if (sa) sa.textContent = PP.aiScore;
        if (rl) rl.textContent = PP.rally;
        if (br) br.textContent = PP.bestRally;
    }

    function stepPP(ts) {
        if (!PP.running) return;
        const dt = Math.min(0.035, Math.max(0.001, (ts - (PP.lastTs || ts)) / 1000));
        PP.lastTs = ts;

        const padHalf = PP.paddleH * 0.5;
        if (PP.keys.up) { PP.playerVy = -420; PP.playerY -= 420 * dt; }
        else if (PP.keys.down) { PP.playerVy = 420; PP.playerY += 420 * dt; }
        else if (!PP.pointerActive) { PP.playerVy *= 0.85; }
        PP.playerY = Math.max(padHalf + 16, Math.min(PP.h - padHalf - 16, PP.playerY));

        const cfg = PP_CFG[PP.difficulty];
        if (!PP.matchOver) {
            const targetAiY = PP.ball.vx > 0
                ? PP.ball.y + Math.sin(ts * 0.003) * cfg.reactErr
                : PP.h * 0.5;
            const diff = targetAiY - PP.aiY;
            const step = Math.sign(diff) * Math.min(Math.abs(diff), cfg.aiSpeed * dt);
            PP.aiY = Math.max(padHalf + 16, Math.min(PP.h - padHalf - 16, PP.aiY + step));

            if (PP.serveDelay > 0) {
                PP.serveDelay -= dt;
            } else {
                const b = PP.ball;
                b.vy += b.spin * dt * 95;
                b.spin *= 0.992;
                b.x += b.vx * dt;
                b.y += b.vy * dt;

                PP.trail.push({ x: b.x, y: b.y });
                if (PP.trail.length > 14) PP.trail.shift();

                if (b.y - b.r < 16) { b.y = 16 + b.r; b.vy = Math.abs(b.vy); ppSpawnSparks(b.x, b.y, '#e2e8f0', 4); }
                if (b.y + b.r > PP.h - 16) { b.y = PP.h - 16 - b.r; b.vy = -Math.abs(b.vy); ppSpawnSparks(b.x, b.y, '#e2e8f0', 4); }

                const pLeft = 36, pRight = 36 + PP.paddleW;
                if (b.vx < 0 && b.x - b.r <= pRight && b.x + b.r >= pLeft && Math.abs(b.y - PP.playerY) <= padHalf + b.r) {
                    const rel = (b.y - PP.playerY) / padHalf;
                    const speed = Math.min(720, Math.hypot(b.vx, b.vy) * 1.06 + 14);
                    b.vx = Math.abs(Math.cos(rel * 0.72) * speed);
                    b.vy = Math.sin(rel * 0.72) * speed + PP.playerVy * 0.14;
                    b.spin = Math.max(-2.5, Math.min(2.5, PP.playerVy * 0.004));
                    b.x = pRight + b.r + 1;
                    PP.rally++;
                    if (PP.rally > PP.bestRally) PP.bestRally = PP.rally;
                    ppSpawnSparks(b.x, b.y, '#34d399', 8);
                    sfx('click');
                    updatePPHud();
                }

                const aLeft = PP.w - 36 - PP.paddleW, aRight = PP.w - 36;
                if (b.vx > 0 && b.x + b.r >= aLeft && b.x - b.r <= aRight && Math.abs(b.y - PP.aiY) <= padHalf + b.r) {
                    const rel = (b.y - PP.aiY) / padHalf;
                    const speed = Math.min(720, Math.hypot(b.vx, b.vy) * 1.05 + 10);
                    b.vx = -Math.abs(Math.cos(rel * 0.68) * speed);
                    b.vy = Math.sin(rel * 0.68) * speed;
                    b.spin = rel * 0.8;
                    b.x = aLeft - b.r - 1;
                    PP.rally++;
                    if (PP.rally > PP.bestRally) PP.bestRally = PP.rally;
                    ppSpawnSparks(b.x, b.y, '#fb7185', 8);
                    sfx('click');
                    updatePPHud();
                }

                if (b.x < -16) {
                    PP.aiScore++;
                    sfx('error');
                    if (PP.aiScore >= 7) {
                        PP.matchOver = true;
                        PP.winner = 'CFG-Bot';
                        showPPOverlay('Knapp verloren!', `Endstand ${PP.pScore} : ${PP.aiScore} • Bester Ballwechsel: ${PP.bestRally}`);
                    } else {
                        ppResetBall(true);
                    }
                    updatePPHud();
                } else if (b.x > PP.w + 16) {
                    PP.pScore++;
                    award(25 + PP.rally * 3, 'Punkt im Ping Pong!');
                    sfx('success');
                    if (PP.pScore >= 7) {
                        PP.matchOver = true;
                        PP.winner = 'Du';
                        const bonus = PP.difficulty === 'profi' ? 180 : (PP.difficulty === 'mittel' ? 120 : 80);
                        award(bonus, `Ping-Pong-Match gewonnen (${PP_CFG[PP.difficulty].label})!`);
                        showPPOverlay('🏆 Champion am CFG-Pausenhof!', `Endstand ${PP.pScore} : ${PP.aiScore} • +${bonus} Sieg-Punkte!`);
                    } else {
                        ppResetBall(false);
                    }
                    updatePPHud();
                }
            }
        }

        for (let i = PP.sparks.length - 1; i >= 0; i--) {
            const s = PP.sparks[i];
            s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
            if (s.life <= 0) PP.sparks.splice(i, 1);
        }

        drawPP();
        PP.rafId = requestAnimationFrame(stepPP);
    }

    function showPPOverlay(title, sub) {
        const ov = el('pp-overlay');
        if (!ov) return;
        el('pp-overlay-title').textContent = title;
        el('pp-overlay-sub').textContent = sub;
        ov.classList.remove('hidden');
    }

    function drawPP() {
        const ctx = PP.ctx;
        if (!ctx) return;
        const w = PP.w, h = PP.h;

        // Schulhof-Rahmen
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, w, h);

        // Grüne/Blaue CFG-Tischtennisplatte (outdoor Wetterfest)
        const grad = ctx.createLinearGradient(0, 16, 0, h - 16);
        grad.addColorStop(0, '#0f766e');
        grad.addColorStop(0.5, '#0d9488');
        grad.addColorStop(1, '#115e59');
        ctx.fillStyle = grad;
        ctx.fillRect(16, 16, w - 32, h - 32);

        // Weiße Linien + Netz
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 4;
        ctx.strokeRect(18, 18, w - 36, h - 36);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(18, h * 0.5);
        ctx.lineTo(w - 18, h * 0.5);
        ctx.stroke();

        // Netz in der Mitte
        ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
        ctx.fillRect(w * 0.5 - 4, 8, 8, h - 16);
        ctx.strokeStyle = '#e2e8f0';
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(w * 0.5, 10);
        ctx.lineTo(w * 0.5, h - 10);
        ctx.stroke();
        ctx.setLineDash([]);

        // Dezentes Punktstand-Wasserzeichen auf der Platte
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.font = 'bold 92px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(PP.pScore), w * 0.27, h * 0.58);
        ctx.fillText(String(PP.aiScore), w * 0.73, h * 0.58);

        // Ball-Trail
        PP.trail.forEach((pt, idx) => {
            const a = (idx + 1) / PP.trail.length * 0.42;
            ctx.fillStyle = `rgba(254, 240, 138, ${a})`;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, PP.ball.r * (0.4 + 0.6 * (idx / PP.trail.length)), 0, Math.PI * 2);
            ctx.fill();
        });

        // Spieler-Schläger (Gold/Emerald)
        ctx.fillStyle = '#34d399';
        ctx.strokeStyle = '#ecfdf5';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(36, PP.playerY - PP.paddleH * 0.5, PP.paddleW, PP.paddleH, 6);
        ctx.fill();
        ctx.stroke();

        // Bot-Schläger (Rot)
        ctx.fillStyle = '#f43f5e';
        ctx.strokeStyle = '#ffe4e6';
        ctx.beginPath();
        ctx.roundRect(w - 36 - PP.paddleW, PP.aiY - PP.paddleH * 0.5, PP.paddleW, PP.paddleH, 6);
        ctx.fill();
        ctx.stroke();

        // Tischtennis-Ball
        const b = PP.ball;
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Partikel
        PP.sparks.forEach((s) => {
            ctx.fillStyle = s.color;
            ctx.globalAlpha = Math.max(0, s.life / 0.32);
            ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
        });
        ctx.globalAlpha = 1;

        if (PP.serveDelay > 0 && !PP.matchOver) {
            ctx.fillStyle = 'rgba(255,255,255,0.85)';
            ctx.font = 'bold 16px monospace';
            ctx.fillText('AUFSCHLAG...', w * 0.5, 48);
        }
    }

    window.setPingPongDifficulty = function (lvl) {
        if (!PP_CFG[lvl]) return;
        PP.difficulty = lvl;
        ['leicht', 'mittel', 'profi'].forEach((k) => {
            const btn = el(`pp-diff-${k}`);
            if (!btn) return;
            btn.className = k === lvl
                ? 'px-2.5 py-1 text-[11px] font-bold bg-emerald-600 text-white border border-emerald-300 cursor-pointer'
                : 'px-2.5 py-1 text-[11px] font-bold bg-slate-800 text-slate-200 border border-slate-600 cursor-pointer';
        });
        window.resetPingPongGame();
    };

    window.resetPingPongGame = function () {
        PP.pScore = 0;
        PP.aiScore = 0;
        PP.rally = 0;
        PP.matchOver = false;
        PP.playerY = PP.h * 0.5;
        PP.aiY = PP.h * 0.5;
        const ov = el('pp-overlay');
        if (ov) ov.classList.add('hidden');
        ppResetBall(true);
        updatePPHud();
    };

    window.openPingPongModal = function () {
        mountPingPongModal();
        const m = el('pingpong-modal');
        if (!m) return;
        m.classList.remove('hidden');
        window.resetPingPongGame();
        if (!PP.running) {
            PP.running = true;
            PP.lastTs = 0;
            PP.rafId = requestAnimationFrame(stepPP);
        }
    };

    window.closePingPongModal = function () {
        const m = el('pingpong-modal');
        if (m) m.classList.add('hidden');
        PP.running = false;
        if (PP.rafId) { cancelAnimationFrame(PP.rafId); PP.rafId = null; }
        PP.keys.up = PP.keys.down = false;
    };

    window.PingPongInput = {
        onKeyDown: (code) => {
            if (code === 'KeyW' || code === 'ArrowUp') PP.keys.up = true;
            if (code === 'KeyS' || code === 'ArrowDown') PP.keys.down = true;
            if (code === 'KeyR') window.resetPingPongGame();
        },
        onKeyUp: (code) => {
            if (code === 'KeyW' || code === 'ArrowUp') PP.keys.up = false;
            if (code === 'KeyS' || code === 'ArrowDown') PP.keys.down = false;
        }
    };

    // ========================================================================
    // 2. FISCHBALL (Arcade-Zielspiel im PZ & auf dem Pausenhof)
    // ========================================================================
    const FB = {
        modalMounted: false,
        running: false,
        rafId: null,
        lastTs: 0,
        canvas: null,
        ctx: null,
        w: 840,
        h: 460,
        mode: 'timed', // timed | free
        score: 0,
        highScore: 0,
        combo: 0,
        timeLeft: 45,
        gameOver: false,
        aimAngle: -0.78, // rad
        power: 0.72,
        dragging: false,
        dragStart: null,
        balls: [],
        targets: [],
        particles: [],
        popups: [],
        cooldown: 0,
        megaTimer: 0,
        keys: { left: false, right: false }
    };

    try {
        FB.highScore = parseInt(localStorage.getItem('rechenwerk_fischball_hi') || '0', 10) || 0;
    } catch (e) {}

    function mountFischballModal() {
        if (FB.modalMounted && el('fischball-modal')) return;
        const wrap = document.createElement('div');
        wrap.id = 'fischball-modal';
        wrap.className = 'hidden fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-md flex items-center justify-center p-2 sm:p-4';
        wrap.innerHTML = `
            <div class="w-full max-w-4xl max-h-[94dvh] bg-slate-900 border-2 border-cyan-400/75 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
                <div class="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-950 border-b border-cyan-500/30">
                    <div class="flex items-center gap-2.5">
                        <span class="text-2xl">🐟</span>
                        <div>
                            <h2 class="text-sm sm:text-base font-extrabold text-white leading-tight">Fischball • PZ &amp; Pausenhof-Arena</h2>
                            <p class="text-[11px] font-mono text-cyan-300">Ziehen &amp; loslassen (oder ←/→ + Leertaste) • Triff Ringe &amp; goldene Wupper-Fische!</p>
                        </div>
                    </div>
                    <div class="flex items-center gap-1.5">
                        <button type="button" id="fb-mode-timed" onclick="setFischballMode('timed')" class="px-2.5 py-1 text-[11px] font-bold bg-cyan-600 text-white border border-cyan-300 cursor-pointer">⏱️ 45s Arcade</button>
                        <button type="button" id="fb-mode-free" onclick="setFischballMode('free')" class="px-2.5 py-1 text-[11px] font-bold bg-slate-800 text-slate-200 border border-slate-600 cursor-pointer">♾️ Frei</button>
                        <button type="button" onclick="resetFischballGame()" class="px-2.5 py-1 text-[11px] font-bold bg-emerald-600/80 text-white border border-emerald-300/70 cursor-pointer">🔄 Neu</button>
                        <button type="button" onclick="closeFischballModal()" class="px-3 py-1 text-[11px] font-bold bg-slate-800 text-slate-200 border border-slate-600 cursor-pointer">✕</button>
                    </div>
                </div>
                <div class="flex flex-wrap items-center justify-center gap-2 px-4 py-1.5 bg-slate-950/70 border-b border-slate-800 font-mono text-xs">
                    <span class="px-2.5 py-0.5 rounded-full bg-cyan-950 border border-cyan-400/50 text-cyan-200">PUNKTE: <strong id="fb-score" class="text-white">0</strong></span>
                    <span class="px-2.5 py-0.5 rounded-full bg-amber-950 border border-amber-400/50 text-amber-200">COMBO: <strong id="fb-combo" class="text-white">x1</strong></span>
                    <span class="px-2.5 py-0.5 rounded-full bg-sky-950 border border-sky-400/50 text-sky-200">ZEIT: <strong id="fb-time" class="text-white">45s</strong></span>
                    <span class="px-2.5 py-0.5 rounded-full bg-purple-950 border border-purple-400/50 text-purple-200">HIGHSCORE: <strong id="fb-hi" class="text-white">${FB.highScore}</strong></span>
                </div>
                <div class="relative p-2 sm:p-3 bg-slate-900 flex-1 flex items-center justify-center overflow-auto">
                    <canvas id="fischball-canvas" width="840" height="460" class="w-full max-w-[840px] h-auto rounded-xl border-2 border-cyan-500/60 bg-slate-950 shadow-2xl cursor-crosshair"></canvas>
                    <div id="fb-overlay" class="hidden absolute inset-4 flex items-center justify-center bg-slate-950/78 backdrop-blur-sm rounded-xl">
                        <div class="bg-slate-900 border-2 border-cyan-400 rounded-2xl p-5 text-center max-w-sm shadow-2xl">
                            <div class="text-2xl font-extrabold text-cyan-300 mb-1">🌊 Starke Runde!</div>
                            <p id="fb-overlay-sub" class="text-xs font-mono text-slate-200 mb-4"></p>
                            <button type="button" onclick="resetFischballGame()" class="px-5 py-2 bg-cyan-600 hover:bg-cyan-500 text-white border border-cyan-200 text-sm font-extrabold cursor-pointer">🐟 Nochmal spielen</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(wrap);
        FB.modalMounted = true;
        FB.canvas = el('fischball-canvas');
        FB.ctx = FB.canvas.getContext('2d');

        const toCanvas = (ev) => {
            const rect = FB.canvas.getBoundingClientRect();
            return { x: (ev.clientX - rect.left) * (FB.w / rect.width), y: (ev.clientY - rect.top) * (FB.h / rect.height) };
        };
        FB.canvas.addEventListener('pointerdown', (ev) => {
            if (FB.gameOver) return;
            FB.dragging = true;
            const p = toCanvas(ev);
            FB.dragStart = { x: 110, y: FB.h - 62 };
            const dx = p.x - FB.dragStart.x, dy = p.y - FB.dragStart.y;
            FB.aimAngle = Math.max(-1.42, Math.min(-0.18, Math.atan2(dy, Math.max(25, dx))));
            FB.power = Math.max(0.35, Math.min(1.0, Math.hypot(dx, dy) / 360));
        });
        FB.canvas.addEventListener('pointermove', (ev) => {
            if (!FB.dragging) return;
            const p = toCanvas(ev);
            const dx = p.x - 110, dy = p.y - (FB.h - 62);
            FB.aimAngle = Math.max(-1.42, Math.min(-0.18, Math.atan2(dy, Math.max(25, dx))));
            FB.power = Math.max(0.35, Math.min(1.0, Math.hypot(dx, dy) / 360));
        });
        window.addEventListener('pointerup', () => {
            if (FB.dragging) {
                FB.dragging = false;
                launchFischball();
            }
        });
    }

    function spawnFBTargets() {
        FB.targets = [
            { kind: 'ring', x: 520, y: 205, baseY: 205, amp: 70, spd: 1.4, phase: 0.2, r: 34, pts: 30, hitCd: 0, color: '#38bdf8' },
            { kind: 'fish', x: 675, y: 150, baseY: 150, amp: 85, spd: 1.9, phase: 1.7, r: 24, pts: 50, hitCd: 0, color: '#fb923c' },
            { kind: 'goldfish', x: 750, y: 270, baseY: 270, amp: 95, spd: 2.35, phase: 3.1, r: 21, pts: 90, hitCd: 0, color: '#facc15' },
            { kind: 'bubble', x: 400, y: 130, baseY: 130, amp: 55, spd: 1.1, phase: 2.4, r: 22, pts: 20, hitCd: 0, color: '#c084fc' }
        ];
    }

    function launchFischball() {
        if (FB.gameOver || FB.cooldown > 0) return;
        const spd = 480 + FB.power * 460;
        const isMega = FB.megaTimer > 0;
        FB.balls.push({
            x: 110 + Math.cos(FB.aimAngle) * 34,
            y: FB.h - 62 + Math.sin(FB.aimAngle) * 34,
            vx: Math.cos(FB.aimAngle) * spd,
            vy: Math.sin(FB.aimAngle) * spd,
            r: isMega ? 18 : 12,
            mega: isMega,
            hits: 0,
            life: 4.5
        });
        FB.cooldown = 0.24;
        sfx('click');
    }

    function fbBurst(x, y, col, n) {
        for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2;
            const s = 60 + Math.random() * 190;
            FB.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: 0.5, col });
        }
    }

    function updateFBHud() {
        if (el('fb-score')) el('fb-score').textContent = FB.score;
        if (el('fb-combo')) el('fb-combo').textContent = `x${Math.max(1, FB.combo)}`;
        if (el('fb-time')) el('fb-time').textContent = FB.mode === 'free' ? '∞' : `${Math.max(0, Math.ceil(FB.timeLeft))}s`;
        if (el('fb-hi')) el('fb-hi').textContent = FB.highScore;
    }

    function stepFB(ts) {
        if (!FB.running) return;
        const dt = Math.min(0.035, Math.max(0.001, (ts - (FB.lastTs || ts)) / 1000));
        FB.lastTs = ts;

        if (FB.keys.left) FB.aimAngle = Math.max(-1.42, FB.aimAngle - 1.5 * dt);
        if (FB.keys.right) FB.aimAngle = Math.min(-0.18, FB.aimAngle + 1.5 * dt);
        if (FB.cooldown > 0) FB.cooldown -= dt;
        if (FB.megaTimer > 0) FB.megaTimer -= dt;

        if (!FB.gameOver && FB.mode === 'timed') {
            FB.timeLeft -= dt;
            if (FB.timeLeft <= 0) {
                FB.timeLeft = 0;
                FB.gameOver = true;
                if (FB.score > FB.highScore) {
                    FB.highScore = FB.score;
                    try { localStorage.setItem('rechenwerk_fischball_hi', String(FB.highScore)); } catch (e) {}
                }
                const reward = Math.max(30, Math.round(FB.score * 0.45));
                award(reward, 'Fischball-Runde beendet!');
                const ov = el('fb-overlay');
                if (ov) {
                    el('fb-overlay-sub').textContent = `Score: ${FB.score} Pkt. • Rekord: ${FB.highScore} • +${reward} Rechenwerk-Punkte!`;
                    ov.classList.remove('hidden');
                }
                sfx('success');
            }
        }

        const tSec = ts * 0.001;
        FB.targets.forEach((tg) => {
            tg.y = tg.baseY + Math.sin(tSec * tg.spd + tg.phase) * tg.amp;
            if (tg.hitCd > 0) tg.hitCd -= dt;
        });

        for (let i = FB.balls.length - 1; i >= 0; i--) {
            const b = FB.balls[i];
            b.vy += 650 * dt;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.life -= dt;
            if (b.y + b.r > FB.h - 24) {
                b.y = FB.h - 24 - b.r;
                b.vy = -Math.abs(b.vy) * 0.62;
                b.vx *= 0.85;
            }
            if (b.x + b.r > FB.w - 10) {
                b.x = FB.w - 10 - b.r;
                b.vx = -Math.abs(b.vx) * 0.72;
            }
            FB.targets.forEach((tg) => {
                if (tg.hitCd > 0) return;
                if (Math.hypot(b.x - tg.x, b.y - tg.y) <= b.r + tg.r) {
                    tg.hitCd = 0.42;
                    b.hits++;
                    FB.combo = Math.min(8, FB.combo + 1);
                    let pts = tg.pts * FB.combo * (b.mega ? 2 : 1);
                    let txt = `+${pts}`;
                    if (tg.kind === 'bubble') {
                        FB.megaTimer = 7.0;
                        if (FB.mode === 'timed') FB.timeLeft += 5;
                        txt = `⚡ MEGA & +5s!`;
                    }
                    FB.score += pts;
                    if (FB.score > FB.highScore) FB.highScore = FB.score;
                    fbBurst(tg.x, tg.y, tg.color, 12);
                    FB.popups.push({ x: tg.x, y: tg.y - 14, text: txt, col: tg.color, life: 0.9 });
                    sfx('success');
                }
            });
            if (b.life <= 0 || b.x < -40 || b.y > FB.h + 40) {
                if (b.hits === 0) FB.combo = 0;
                FB.balls.splice(i, 1);
            }
        }

        for (let i = FB.particles.length - 1; i >= 0; i--) {
            const p = FB.particles[i];
            p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 320 * dt; p.life -= dt;
            if (p.life <= 0) FB.particles.splice(i, 1);
        }
        for (let i = FB.popups.length - 1; i >= 0; i--) {
            const pp = FB.popups[i];
            pp.y -= 42 * dt; pp.life -= dt;
            if (pp.life <= 0) FB.popups.splice(i, 1);
        }

        drawFB(tSec);
        updateFBHud();
        FB.rafId = requestAnimationFrame(stepFB);
    }

    function drawFB(tSec) {
        const ctx = FB.ctx;
        if (!ctx) return;
        const w = FB.w, h = FB.h;
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#082f49');
        g.addColorStop(0.55, '#0369a1');
        g.addColorStop(1, '#0c4a6e');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        // Sanfte Wasser-Blasen im Hintergrund
        ctx.fillStyle = 'rgba(186, 230, 253, 0.11)';
        for (let i = 0; i < 14; i++) {
            const bx = (i * 73 + Math.sin(tSec + i) * 18) % w;
            const by = h - ((tSec * (24 + (i % 4) * 9) + i * 47) % h);
            ctx.beginPath(); ctx.arc(bx, by, 5 + (i % 5) * 3, 0, Math.PI * 2); ctx.fill();
        }

        // Pool-Boden
        ctx.fillStyle = '#0e7490';
        ctx.fillRect(0, h - 24, w, 24);
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(0, h - 24, w, 3);

        // Ziel-Flugbahn Vorschau (gestrichelt)
        const spd = 480 + FB.power * 460;
        let px = 110 + Math.cos(FB.aimAngle) * 34;
        let py = h - 62 + Math.sin(FB.aimAngle) * 34;
        let pvx = Math.cos(FB.aimAngle) * spd, pvy = Math.sin(FB.aimAngle) * spd;
        ctx.fillStyle = FB.megaTimer > 0 ? 'rgba(250,204,21,0.75)' : 'rgba(224,242,254,0.58)';
        for (let s = 0; s < 14; s++) {
            pvy += 650 * 0.045; px += pvx * 0.045; py += pvy * 0.045;
            ctx.beginPath(); ctx.arc(px, py, 3.2, 0, Math.PI * 2); ctx.fill();
        }

        // Dotter-Werfer
        ctx.save();
        ctx.translate(110, h - 62);
        ctx.fillStyle = '#92400e';
        ctx.beginPath(); ctx.arc(0, 12, 24, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(0, -10, 9, 0, Math.PI * 2); ctx.fill();
        ctx.rotate(FB.aimAngle);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(0, -7, 36, 14);
        ctx.restore();

        // Ziele (Ringe, Fische, Goldfisch, Power-Blase)
        FB.targets.forEach((tg) => {
            ctx.save();
            ctx.translate(tg.x, tg.y);
            ctx.globalAlpha = tg.hitCd > 0 ? 0.35 : 1;
            if (tg.kind === 'ring') {
                ctx.strokeStyle = tg.color; ctx.lineWidth = 8;
                ctx.beginPath(); ctx.arc(0, 0, tg.r, 0, Math.PI * 2); ctx.stroke();
                ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.arc(0, 0, tg.r * 0.55, 0, Math.PI * 2); ctx.stroke();
            } else if (tg.kind === 'fish' || tg.kind === 'goldfish') {
                ctx.fillStyle = tg.color;
                ctx.beginPath(); ctx.ellipse(0, 0, tg.r * 1.15, tg.r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
                ctx.beginPath(); ctx.moveTo(tg.r * 0.9, 0); ctx.lineTo(tg.r * 1.7, -tg.r * 0.6); ctx.lineTo(tg.r * 1.7, tg.r * 0.6); ctx.closePath(); ctx.fill();
                ctx.fillStyle = '#0f172a';
                ctx.beginPath(); ctx.arc(-tg.r * 0.45, -3, 3.5, 0, Math.PI * 2); ctx.fill();
            } else {
                ctx.fillStyle = 'rgba(192,132,252,0.35)';
                ctx.strokeStyle = '#e9d5ff'; ctx.lineWidth = 3;
                ctx.beginPath(); ctx.arc(0, 0, tg.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center';
                ctx.fillText('⚡+5s', 0, 4);
            }
            ctx.restore();
        });

        // Fliegende Fischbälle
        FB.balls.forEach((b) => {
            ctx.fillStyle = b.mega ? '#facc15' : '#38bdf8';
            ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
            ctx.fillStyle = '#0f172a';
            ctx.font = `${b.mega ? 16 : 12}px sans-serif`; ctx.textAlign = 'center';
            ctx.fillText('🐟', b.x, b.y + 4);
        });

        FB.particles.forEach((p) => {
            ctx.fillStyle = p.col; ctx.globalAlpha = Math.max(0, p.life / 0.5);
            ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
        });
        ctx.globalAlpha = 1;
        FB.popups.forEach((pp) => {
            ctx.fillStyle = pp.col; ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center';
            ctx.fillText(pp.text, pp.x, pp.y);
        });

        if (FB.megaTimer > 0) {
            ctx.fillStyle = '#fef08a'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center';
            ctx.fillText(`⚡ MEGA-FISCHBALL (×2) • ${FB.megaTimer.toFixed(1)}s`, w * 0.5, 28);
        }
    }

    window.setFischballMode = function (mode) {
        FB.mode = mode === 'free' ? 'free' : 'timed';
        el('fb-mode-timed').className = FB.mode === 'timed'
            ? 'px-2.5 py-1 text-[11px] font-bold bg-cyan-600 text-white border border-cyan-300 cursor-pointer'
            : 'px-2.5 py-1 text-[11px] font-bold bg-slate-800 text-slate-200 border border-slate-600 cursor-pointer';
        el('fb-mode-free').className = FB.mode === 'free'
            ? 'px-2.5 py-1 text-[11px] font-bold bg-cyan-600 text-white border border-cyan-300 cursor-pointer'
            : 'px-2.5 py-1 text-[11px] font-bold bg-slate-800 text-slate-200 border border-slate-600 cursor-pointer';
        window.resetFischballGame();
    };

    window.resetFischballGame = function () {
        FB.score = 0; FB.combo = 0; FB.timeLeft = 45; FB.gameOver = false;
        FB.balls = []; FB.particles = []; FB.popups = []; FB.megaTimer = 0;
        spawnFBTargets();
        const ov = el('fb-overlay'); if (ov) ov.classList.add('hidden');
        updateFBHud();
    };

    window.openFischballModal = function () {
        mountFischballModal();
        const m = el('fischball-modal'); if (!m) return;
        m.classList.remove('hidden');
        window.resetFischballGame();
        if (!FB.running) {
            FB.running = true; FB.lastTs = 0;
            FB.rafId = requestAnimationFrame(stepFB);
        }
    };

    window.closeFischballModal = function () {
        const m = el('fischball-modal'); if (m) m.classList.add('hidden');
        FB.running = false;
        if (FB.rafId) { cancelAnimationFrame(FB.rafId); FB.rafId = null; }
        FB.keys.left = FB.keys.right = false;
    };

    window.FischballInput = {
        onKeyDown: (code, repeat) => {
            if (code === 'ArrowLeft' || code === 'KeyA') FB.keys.left = true;
            if (code === 'ArrowRight' || code === 'KeyD') FB.keys.right = true;
            if (code === 'Space' && !repeat) launchFischball();
            if (code === 'ArrowUp' || code === 'KeyW') FB.power = Math.min(1, FB.power + 0.06);
            if (code === 'ArrowDown' || code === 'KeyS') FB.power = Math.max(0.35, FB.power - 0.06);
            if (code === 'KeyR') window.resetFischballGame();
        },
        onKeyUp: (code) => {
            if (code === 'ArrowLeft' || code === 'KeyA') FB.keys.left = false;
            if (code === 'ArrowRight' || code === 'KeyD') FB.keys.right = false;
        }
    };
})();
