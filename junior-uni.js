/**
 * ============================================================================
 * RECHENWERK 3D — JUNIOR UNI WUPPERTAL (Schwebebahn-Halt: Loher Brücke)
 * 0. Echte 3D-Schwebebahnfahrt (Blender: Wupper, Gerüst, Station & Junior Uni)
 * 1. Dame (8x8) inkl. Admin-Befehlen
 * 2. Dame lernen (Interaktiver 4-Schritte-Kurs)
 * 3. Komplexe Junior-Uni-Experimente für Klasse 5–10 (Canvas-Simulationen!):
 *    - Chemie-Labor: Büretten-Titration, pH-Kurve, c=n/V & Stöchiometrie
 *    - Physik & Technik: Mini-Schwebebahn, Ohmsches Gesetz & Bremsweg
 *    - Optik & Informatik: Ray-Tracing-Optikbank, Strahlteiler, Snellius & Logikgatter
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
    function el(id) { return document.getElementById(id); }

    function getGrade() {
        if (typeof window.getActiveAccountGrade === 'function') return Number(window.getActiveAccountGrade()) || 6;
        return 6;
    }
    function gradeToTier(g) {
        if (g <= 6) return '5-6';
        if (g <= 8) return '7-8';
        return '9-10';
    }

    let mounted = false;
    let activeTab = 'ride';
    let manualTier = null; // null = synced to account grade
    function activeTier() { return manualTier || gradeToTier(getGrade()); }

    // ========================================================================
    // 0. 3D SCHWEBEBAHNFAHRT ZUR JUNIOR UNI (Three.js + Blender GLB)
    // ========================================================================
    const RIDE = {
        init: false, running: false, rafId: null, lastTs: 0,
        scene: null, camera: null, renderer: null,
        train: null, wupperMesh: null,
        x: -118, speed: 0, camMode: 'chase', // chase | cab | overview
        gas: false, brake: false, arrived: false, bellCd: 0
    };

    function decodeBase64(b64) {
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return bytes.buffer;
    }

    function initRide3D() {
        if (RIDE.init) return;
        const vp = el('ju-ride-viewport');
        if (!vp || typeof THREE === 'undefined') return;
        RIDE.init = true;

        const w = vp.clientWidth || 840;
        const h = vp.clientHeight || 350;
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x93c5fd);
        scene.fog = new THREE.FogExp2(0xbfdbfe, 0.0042);
        RIDE.scene = scene;

        const camera = new THREE.PerspectiveCamera(56, w / h, 0.3, 480);
        RIDE.camera = camera;

        const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
        renderer.setSize(w, h);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.outputEncoding = THREE.sRGBEncoding;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.06;
        vp.insertBefore(renderer.domElement, vp.firstChild);
        RIDE.renderer = renderer;

        // Sky lighting
        scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x3f6212, 0.92));
        const sun = new THREE.DirectionalLight(0xfffbeb, 1.15);
        sun.position.set(45, 72, 48);
        scene.add(sun);

        // Clouds
        const clMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
        for (let i = 0; i < 16; i++) {
            const c = new THREE.Mesh(new THREE.SphereGeometry(5 + (i % 3) * 2.2, 8, 6), clMat);
            c.scale.set(2.2, 0.55, 1.2);
            c.position.set(-140 + i * 16, 36 + (i % 4) * 5, (i % 2 === 0 ? -1 : 1) * (24 + (i % 3) * 14));
            scene.add(c);
        }

        // Load Blender junior-uni-3d.glb (Track + Wupper + Station Loher Brücke + Junior Uni!)
        if (typeof THREE.GLTFLoader === 'function' && window.JUNIOR_UNI_3D_GLB_BASE64) {
            const loader = new THREE.GLTFLoader();
            try {
                loader.parse(decodeBase64(window.JUNIOR_UNI_3D_GLB_BASE64), '', (gltf) => {
                    gltf.scene.traverse((o) => {
                        if (o.isMesh) {
                            if (o.name.indexOf('Wupper_Water') !== -1) {
                                o.material = o.material.clone();
                                o.material.transparent = true;
                                o.material.opacity = 0.92;
                                RIDE.wupperMesh = o;
                            }
                        }
                    });
                    scene.add(gltf.scene);
                });
            } catch (e) { console.warn('JU3D load err', e); }

            // Load Blender Schwebebahn Gen15 train suspended directly under rail (Three.js y = 9.0)
            if (window.SCHWEBEBAHN_GLB_BASE64) {
                try {
                    loader.parse(decodeBase64(window.SCHWEBEBAHN_GLB_BASE64), '', (gltf) => {
                        const grp = new THREE.Group();
                        const model = gltf.scene;
                        model.scale.setScalar(1.12);
                        grp.add(model);
                        grp.position.set(RIDE.x, 9.0, 0);
                        RIDE.train = grp;
                        scene.add(grp);
                    });
                } catch (e) { console.warn('SB load err', e); }
            }
        }
    }

    function updateRideHud() {
        const dist = Math.max(0, Math.round(18 - RIDE.x));
        if (el('ju-ride-speed')) el('ju-ride-speed').textContent = `${Math.round(Math.abs(RIDE.speed) * 3.6)} km/h`;
        if (el('ju-ride-dist')) el('ju-ride-dist').textContent = RIDE.arrived ? '✅ Loher Brücke erreicht!' : `Loher Brücke: ${dist} m`;
        if (el('ju-ride-cam')) {
            const lbl = { chase: '🎥 Außen', cab: '🪟 Führerstand', overview: '🏫 Panorama' };
            el('ju-ride-cam').textContent = lbl[RIDE.camMode] || '🎥 Kamera';
        }
        const arrBox = el('ju-ride-arrived');
        if (arrBox) arrBox.classList.toggle('hidden', !RIDE.arrived);
    }

    function stepRide(ts) {
        if (!RIDE.running) return;
        const dt = Math.min(0.05, Math.max(0.001, (ts - (RIDE.lastTs || ts)) / 1000));
        RIDE.lastTs = ts;
        if (RIDE.bellCd > 0) RIDE.bellCd -= dt;

        // Physics along X-axis (-132 to +26, station at x = 18)
        if (RIDE.gas) RIDE.speed = Math.min(18.5, RIDE.speed + 11.5 * dt);
        else if (RIDE.brake) RIDE.speed = Math.max(-6, RIDE.speed - 16 * dt);
        else RIDE.speed *= Math.pow(0.45, dt);

        RIDE.x = Math.max(-132, Math.min(28, RIDE.x + RIDE.speed * dt));
        if (RIDE.x >= 28 || RIDE.x <= -132) RIDE.speed = 0;

        if (!RIDE.arrived && RIDE.x >= 11 && RIDE.x <= 25) {
            RIDE.arrived = true;
            award(60, 'Mit der 3D-Schwebebahn zur Junior Uni gefahren!');
            sfx('success');
        }

        if (RIDE.train) {
            RIDE.train.position.set(RIDE.x, 9.0, 0);
            // Subtle authentic suspension sway over the Wupper
            RIDE.train.rotation.x = Math.sin(ts * 0.0028) * 0.018 * (0.25 + Math.abs(RIDE.speed) / 18);
        }
        if (RIDE.wupperMesh && RIDE.wupperMesh.material && RIDE.wupperMesh.material.color) {
            const shift = 0.04 * Math.sin(ts * 0.0015);
            RIDE.wupperMesh.material.color.setHSL(0.55 + shift * 0.1, 0.9, 0.42 + shift);
        }

        if (RIDE.camera) {
            if (RIDE.camMode === 'cab') {
                RIDE.camera.position.set(RIDE.x + 5.6, 7.6, 0.0);
                RIDE.camera.lookAt(RIDE.x + 28, 7.1, 3.2);
            } else if (RIDE.camMode === 'overview') {
                RIDE.camera.position.set(-14, 21, -28);
                RIDE.camera.lookAt(18, 9.5, 10);
            } else {
                RIDE.camera.position.set(RIDE.x - 16, 12.6, -16);
                RIDE.camera.lookAt(RIDE.x + 12, 8.2, 4.5);
            }
        }
        if (RIDE.renderer && RIDE.scene && RIDE.camera) {
            RIDE.renderer.render(RIDE.scene, RIDE.camera);
        }
        updateRideHud();
        RIDE.rafId = requestAnimationFrame(stepRide);
    }

    function startRideLoop() {
        initRide3D();
        if (!RIDE.running) {
            RIDE.running = true; RIDE.lastTs = 0;
            RIDE.rafId = requestAnimationFrame(stepRide);
        }
    }
    function stopRideLoop() {
        RIDE.running = false;
        if (RIDE.rafId) { cancelAnimationFrame(RIDE.rafId); RIDE.rafId = null; }
        RIDE.gas = RIDE.brake = false;
    }

    window.juRideSetCtrl = function (k, down) { RIDE[k] = !!down; };
    window.juRideToggleCam = function () {
        const order = ['chase', 'cab', 'overview'];
        RIDE.camMode = order[(order.indexOf(RIDE.camMode) + 1) % order.length];
        sfx('click'); updateRideHud();
    };
    window.juRideBell = function () {
        if (RIDE.bellCd > 0) return;
        RIDE.bellCd = 0.5;
        try {
            const ac = new (window.AudioContext || window.webkitAudioContext)();
            const o = ac.createOscillator(), g = ac.createGain();
            o.type = 'triangle'; o.frequency.value = 1120;
            g.gain.setValueAtTime(0.08, ac.currentTime);
            g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.35);
            o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.36);
        } catch (e) {}
    };
    window.juRideSkipToStation = function () {
        RIDE.x = 18; RIDE.speed = 0; RIDE.arrived = true;
        RIDE.camMode = 'overview';
        award(40, 'Station Loher Brücke erreicht!');
        sfx('success');
        updateRideHud();
    };
    window.juRideRestart = function () {
        RIDE.x = -118; RIDE.speed = 0; RIDE.arrived = false; RIDE.camMode = 'chase';
        updateRideHud();
    };
    window.JuRideInput = {
        onKeyDown: (code, repeat) => {
            if (code === 'KeyW' || code === 'ArrowUp' || code === 'ArrowRight' || code === 'KeyD') RIDE.gas = true;
            if (code === 'KeyS' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'KeyA') RIDE.brake = true;
            if (code === 'KeyC' && !repeat) window.juRideToggleCam();
            if (code === 'KeyH' && !repeat) window.juRideBell();
        },
        onKeyUp: (code) => {
            if (code === 'KeyW' || code === 'ArrowUp' || code === 'ArrowRight' || code === 'KeyD') RIDE.gas = false;
            if (code === 'KeyS' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'KeyA') RIDE.brake = false;
        }
    };

    // ========================================================================
    // 1. 8×8 DAME + ADMIN COMMANDS
    // ========================================================================
    const DAME = {
        board: [], turn: 'w', sel: null, validTargets: [], mustChainFrom: null,
        aiDiff: 'normal', status: 'Du bist am Zug (Weiß)! Ziehe diagonal nach vorne.',
        extraTurnsLeft: 0, tool: null,
        cheats: { doubleTurn: false, shield: false, freezeAi: false, weakAi: false },
        aiBusy: false, gameOver: false
    };

    function initDameBoard() {
        DAME.board = Array.from({ length: 8 }, () => Array(8).fill(null));
        for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2 === 1) DAME.board[r][c] = { c: 'b', k: false };
        for (let r = 5; r < 8; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2 === 1) DAME.board[r][c] = { c: 'w', k: false };
        DAME.turn = 'w'; DAME.sel = null; DAME.validTargets = []; DAME.mustChainFrom = null;
        DAME.extraTurnsLeft = 0; DAME.tool = null; DAME.aiBusy = false; DAME.gameOver = false;
        DAME.status = 'Du bist am Zug (Weiß)! Tippe auf einen deiner Steine.';
    }
    function inB(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }
    function getPieceMoves(r, c, color, onlyCaps) {
        const p = DAME.board[r][c]; if (!p || p.c !== color) return [];
        const moves = [];
        const dirs = p.k ? [[-1, -1], [-1, 1], [1, -1], [1, 1]] : (color === 'w' ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]]);
        for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
            if (!p.k) {
                const mr = r + dr, mc = c + dc, lr = r + dr * 2, lc = c + dc * 2;
                if (inB(lr, lc) && DAME.board[mr][mc] && DAME.board[mr][mc].c !== color && !DAME.board[lr][lc] && !(color === 'b' && DAME.cheats.shield)) {
                    moves.push({ r: lr, c: lc, cap: [{ r: mr, c: mc }] });
                }
            } else {
                let rr = r + dr, cc = c + dc, enemy = null;
                while (inB(rr, cc)) {
                    const cell = DAME.board[rr][cc];
                    if (cell) {
                        if (cell.c === color || enemy || (color === 'b' && DAME.cheats.shield)) break;
                        enemy = { r: rr, c: cc };
                    } else if (enemy) moves.push({ r: rr, c: cc, cap: [enemy] });
                    rr += dr; cc += dc;
                }
            }
        }
        if (onlyCaps || moves.length > 0) return moves;
        for (const [dr, dc] of dirs) {
            if (!p.k) {
                const nr = r + dr, nc = c + dc;
                if (inB(nr, nc) && !DAME.board[nr][nc]) moves.push({ r: nr, c: nc, cap: [] });
            } else {
                let rr = r + dr, cc = c + dc;
                while (inB(rr, cc) && !DAME.board[rr][cc]) { moves.push({ r: rr, c: cc, cap: [] }); rr += dr; cc += dc; }
            }
        }
        return moves;
    }
    function getAllMoves(color) {
        const all = []; let hasCap = false;
        for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
            const p = DAME.board[r][c]; if (!p || p.c !== color) continue;
            getPieceMoves(r, c, color, false).forEach((m) => { if (m.cap.length) hasCap = true; all.push({ fr: r, fc: c, ...m }); });
        }
        return hasCap ? all.filter((m) => m.cap.length > 0) : all;
    }
    function countPieces() {
        let w = 0, b = 0;
        for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (DAME.board[r][c]) (DAME.board[r][c].c === 'w' ? w++ : b++);
        return { w, b };
    }
    function checkDameEnd() {
        const cnt = countPieces();
        if (cnt.b === 0) { DAME.gameOver = true; DAME.status = '🏆 SIEG in der Junior Uni!'; award(150, 'Dame-Sieg!'); sfx('success'); return true; }
        if (cnt.w === 0) { DAME.gameOver = true; DAME.status = '😢 Der Bot hat gewonnen.'; sfx('error'); return true; }
        if (getAllMoves(DAME.turn).length === 0) {
            DAME.gameOver = true;
            if (DAME.turn === 'b') { DAME.status = '🏆 Gegner blockiert – SIEG!'; award(150, 'Dame-Sieg!'); sfx('success'); }
            else { DAME.status = '😢 Keine Züge mehr!'; sfx('error'); }
            return true;
        }
        return false;
    }
    function executeDameMove(fr, fc, target) {
        const p = DAME.board[fr][fc];
        DAME.board[fr][fc] = null; DAME.board[target.r][target.c] = p;
        let cap = false;
        if (target.cap && target.cap.length) { cap = true; target.cap.forEach((cp) => { DAME.board[cp.r][cp.c] = null; }); }
        let promo = false;
        if (!p.k && ((p.c === 'w' && target.r === 0) || (p.c === 'b' && target.r === 7))) { p.k = true; promo = true; }
        sfx(cap ? 'success' : 'click');
        if (cap && !promo) {
            const chain = getPieceMoves(target.r, target.c, p.c, true);
            if (chain.length > 0) {
                if (p.c === 'w') {
                    DAME.mustChainFrom = { r: target.r, c: target.c }; DAME.sel = DAME.mustChainFrom;
                    DAME.validTargets = chain; DAME.status = '⚡ Mehrfachsprung! Weiter schlagen!';
                    renderDameBoard(); return;
                } else {
                    const nextC = chain[Math.floor(Math.random() * chain.length)];
                    setTimeout(() => executeDameMove(target.r, target.c, nextC), 320);
                    renderDameBoard(); return;
                }
            }
        }
        DAME.mustChainFrom = null; DAME.sel = null; DAME.validTargets = [];
        if (p.c === 'w') {
            if (promo) award(40, 'Dame gekrönt!'); if (cap) award(20, 'Stein geschlagen!');
            if (DAME.cheats.doubleTurn && DAME.extraTurnsLeft === 0) { DAME.extraTurnsLeft = 1; DAME.status = '⚡ Doppelzug aktiv!'; checkDameEnd(); renderDameBoard(); return; }
            DAME.extraTurnsLeft = 0;
            if (DAME.cheats.freezeAi) { DAME.status = '❄️ KI eingefroren – du bist dran!'; checkDameEnd(); renderDameBoard(); return; }
            DAME.turn = 'b';
            if (!checkDameEnd()) { DAME.status = '🤖 KI überlegt...'; DAME.aiBusy = true; setTimeout(runDameAI, 440); }
        } else {
            DAME.turn = 'w'; DAME.aiBusy = false;
            if (!checkDameEnd()) DAME.status = 'Du bist am Zug (Weiß)!';
        }
        renderDameBoard();
    }
    function runDameAI() {
        if (DAME.gameOver || DAME.turn !== 'b') { DAME.aiBusy = false; return; }
        const moves = getAllMoves('b'); if (!moves.length) { checkDameEnd(); renderDameBoard(); DAME.aiBusy = false; return; }
        const pick = (DAME.cheats.weakAi || DAME.aiDiff === 'leicht')
            ? moves[Math.floor(Math.random() * moves.length)]
            : moves.slice().sort((a, b) => (b.cap.length * 10 + (b.r === 7 ? 5 : 0) + (b.r - b.fr) * 0.4 + Math.random() * (DAME.aiDiff === 'profi' ? 0.5 : 2.5)) - (a.cap.length * 10 + (a.r === 7 ? 5 : 0) + (a.r - a.fr) * 0.4))[0];
        DAME.aiBusy = false; executeDameMove(pick.fr, pick.fc, pick);
    }
    window.dameSquareClick = function (r, c) {
        if (DAME.tool === 'place_queen' && (r + c) % 2 === 1 && !DAME.board[r][c]) {
            DAME.board[r][c] = { c: 'w', k: true }; DAME.tool = null; DAME.status = '➕ Extra-Dame gesetzt!'; sfx('success'); renderDameBoard(); return;
        }
        if (DAME.tool === 'zap' && DAME.board[r][c] && DAME.board[r][c].c === 'b') {
            DAME.board[r][c] = null; DAME.tool = null; DAME.status = '💥 Stein weggeblitzt!'; sfx('success'); checkDameEnd(); renderDameBoard(); return;
        }
        if (DAME.gameOver || DAME.aiBusy || DAME.turn !== 'w') return;
        const tgt = DAME.validTargets.find((t) => t.r === r && t.c === c);
        if (tgt && DAME.sel) { executeDameMove(DAME.sel.r, DAME.sel.c, tgt); return; }
        if (DAME.mustChainFrom) { DAME.status = '⚡ Bitte weiter schlagen!'; renderDameBoard(); return; }
        const p = DAME.board[r][c];
        if (p && p.c === 'w') {
            const forced = getAllMoves('w').some((m) => m.cap.length > 0);
            DAME.sel = { r, c }; DAME.validTargets = getPieceMoves(r, c, 'w', forced);
            DAME.status = forced && !DAME.validTargets.length ? '⚠️ Schlagzwang!' : `${p.k ? '👑 Dame' : 'Stein'} gewählt.`;
            renderDameBoard();
        }
    };
    function renderDameBoard() {
        const boardEl = el('dame-board'); if (!boardEl) return;
        const cnt = countPieces();
        if (el('dame-count-w')) el('dame-count-w').textContent = cnt.w;
        if (el('dame-count-b')) el('dame-count-b').textContent = cnt.b;
        if (el('dame-status')) el('dame-status').textContent = DAME.status;
        let html = '';
        for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
            const isDark = (r + c) % 2 === 1;
            const p = DAME.board[r][c];
            const isSel = DAME.sel && DAME.sel.r === r && DAME.sel.c === c;
            const isTgt = DAME.validTargets.find((t) => t.r === r && t.c === c);
            let bg = isDark ? 'bg-amber-900/90' : 'bg-amber-100/90';
            if (isSel) bg = 'bg-sky-600'; else if (isTgt) bg = isTgt.cap.length ? 'bg-rose-500/85' : 'bg-emerald-500/85';
            let inner = p
                ? `<span class="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full border-2 shadow-md font-extrabold text-sm ${p.c === 'w' ? 'bg-gradient-to-br from-slate-50 to-amber-200 border-amber-500 text-amber-800' : 'bg-gradient-to-br from-slate-700 to-slate-950 border-slate-400 text-amber-300'}">${p.k ? '👑' : ''}</span>`
                : (isTgt ? `<span class="w-3.5 h-3.5 rounded-full bg-white/85 shadow"></span>` : '');
            html += `<button type="button" onclick="dameSquareClick(${r},${c})" class="w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center border border-black/15 cursor-pointer ${bg}">${inner}</button>`;
        }
        boardEl.innerHTML = html;
        const map = { doubleTurn: 'dm-adm-dbl', shield: 'dm-adm-shd', freezeAi: 'dm-adm-frz', weakAi: 'dm-adm-wk' };
        Object.keys(map).forEach((k) => {
            const sp = el(map[k]); if (!sp) return;
            sp.textContent = DAME.cheats[k] ? 'AN' : 'AUS';
            sp.className = DAME.cheats[k] ? 'px-1.5 py-0.5 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-bold' : 'px-1.5 py-0.5 rounded-full bg-slate-900 text-slate-400 text-[10px] font-bold';
        });
    }
    window.toggleDameAdminPanel = function () { const p = el('dame-admin-panel'); if (p) p.classList.toggle('hidden'); };
    window.dameAdminToggle = function (k) { if (k in DAME.cheats) { DAME.cheats[k] = !DAME.cheats[k]; sfx('click'); renderDameBoard(); } };
    window.dameAdminCrownAll = function () { for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (DAME.board[r][c] && DAME.board[r][c].c === 'w') DAME.board[r][c].k = true; DAME.status = '👑 Alle deine Steine sind Damen!'; sfx('success'); renderDameBoard(); };
    window.dameAdminTool = function (t) { DAME.tool = t; DAME.status = t === 'place_queen' ? '➕ Freies dunkles Feld wählen!' : '💥 Gegner-Stein wählen!'; renderDameBoard(); };
    window.dameAdminResetCheats = function () { Object.keys(DAME.cheats).forEach((k) => { DAME.cheats[k] = false; }); DAME.tool = null; DAME.extraTurnsLeft = 0; DAME.status = '🧹 Cheats AUS.'; renderDameBoard(); };
    window.setDameDifficulty = function (d) {
        DAME.aiDiff = d;
        ['leicht', 'normal', 'profi'].forEach((k) => { const b = el(`dm-diff-${k}`); if (b) b.className = k === d ? 'px-2 py-0.5 text-[11px] font-bold bg-amber-500 text-slate-950 border border-yellow-200 cursor-pointer' : 'px-2 py-0.5 text-[11px] font-bold bg-slate-800 text-slate-200 border border-slate-600 cursor-pointer'; });
    };
    window.resetDameGame = function () { initDameBoard(); renderDameBoard(); };

    // ========================================================================
    // 2. DAME LERNEN (4 Lektionen)
    // ========================================================================
    const LEARN_LESSONS = [
        { title: '1. Diagonal ziehen', desc: 'Steine ziehen schräg über dunkle Felder nach vorne.', board: [[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0],[0,1,0,0,0],[0,0,0,0,0]], steps: [{ from: [3, 1], to: [2, 2], cap: null }] },
        { title: '2. Überspringen & Schlagen', desc: 'Springe über einen gegnerischen Stein und schlage ihn!', board: [[0,0,0,0,0],[0,0,0,0,0],[0,0,2,0,0],[0,1,0,0,0],[0,0,0,0,0]], steps: [{ from: [3, 1], to: [1, 3], cap: [2, 2] }] },
        { title: '3. Mehrfachsprung', desc: 'Zwei Steine in einem Zug schlagen!', board: [[0,0,0,0,0],[0,2,0,0,0],[0,0,0,0,0],[0,2,0,0,0],[1,0,0,0,0]], steps: [{ from: [4, 0], to: [2, 2], cap: [3, 1] }, { from: [2, 2], to: [0, 0], cap: [1, 1] }] },
        { title: '4. Krönung zur Dame!', desc: 'Erreiche oben, werde 👑 Dame und ziehe weit zurück!', board: [[0,0,0,0,0],[0,0,1,0,0],[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0]], steps: [{ from: [1, 2], to: [0, 3], cap: null, promote: true }, { from: [0, 3], to: [3, 0], cap: null }] }
    ];
    const LEARN = { idx: 0, step: 0, board: [], sel: null, done: [false, false, false, false], graduated: false };
    function loadLesson(i) { LEARN.idx = i; LEARN.step = 0; LEARN.sel = null; LEARN.board = LEARN_LESSONS[i].board.map((r) => r.slice()); renderLearnUI(); }
    window.dameLearnSelect = function (i) { loadLesson(i); };
    window.dameLearnClick = function (r, c) {
        const ls = LEARN_LESSONS[LEARN.idx], st = ls.steps[LEARN.step]; if (!st) return;
        if (!LEARN.sel) { if (r === st.from[0] && c === st.from[1]) { LEARN.sel = [r, c]; renderLearnUI(); } return; }
        if (r === st.to[0] && c === st.to[1]) {
            const val = LEARN.board[st.from[0]][st.from[1]];
            LEARN.board[st.from[0]][st.from[1]] = 0; LEARN.board[st.to[0]][st.to[1]] = st.promote ? 3 : val;
            if (st.cap) LEARN.board[st.cap[0]][st.cap[1]] = 0;
            LEARN.sel = null; LEARN.step++; sfx('success');
            if (LEARN.step >= ls.steps.length) {
                LEARN.done[LEARN.idx] = true;
                if (LEARN.done.every(Boolean) && !LEARN.graduated) { LEARN.graduated = true; award(100, 'Dame-Diplom Junior Uni!'); }
            }
            renderLearnUI();
        } else { LEARN.sel = (r === st.from[0] && c === st.from[1]) ? [r, c] : null; renderLearnUI(); }
    };
    function renderLearnUI() {
        const box = el('dame-learn-container'); if (!box) return;
        const ls = LEARN_LESSONS[LEARN.idx], st = ls.steps[LEARN.step];
        const tabs = LEARN_LESSONS.map((l, i) => `<button type="button" onclick="dameLearnSelect(${i})" class="px-2.5 py-1 text-[11px] font-bold cursor-pointer border ${i === LEARN.idx ? 'bg-sky-600 text-white border-sky-200' : (LEARN.done[i] ? 'bg-emerald-900/70 text-emerald-200 border-emerald-400/60' : 'bg-slate-800 text-slate-300 border-slate-600')}">${LEARN.done[i] ? '✅ ' : ''}${l.title}</button>`).join('');
        let grid = '';
        for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
            const val = LEARN.board[r][c];
            const isFrom = st && st.from[0] === r && st.from[1] === c && !LEARN.sel;
            const isTo = st && st.to[0] === r && st.to[1] === c && LEARN.sel;
            const isSel = LEARN.sel && LEARN.sel[0] === r && LEARN.sel[1] === c;
            let bg = (r + c) % 2 === 1 ? 'bg-amber-900/90' : 'bg-amber-200/85';
            if (isSel) bg = 'bg-sky-600'; else if (isTo) bg = 'bg-emerald-500'; else if (isFrom) bg = 'bg-amber-500/90';
            let inner = (val === 1 || val === 3) ? `<span class="w-9 h-9 rounded-full bg-slate-50 border-2 border-amber-500 text-amber-800 flex items-center justify-center font-bold shadow">${val === 3 ? '👑' : ''}</span>` : (val === 2 ? `<span class="w-9 h-9 rounded-full bg-slate-900 border-2 border-slate-400 shadow"></span>` : (isTo ? `<span class="w-4 h-4 rounded-full bg-white animate-pulse"></span>` : ''));
            grid += `<button type="button" onclick="dameLearnClick(${r},${c})" class="dame-learn-sq w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center border border-black/20 cursor-pointer ${bg}">${inner}</button>`;
        }
        box.innerHTML = `<div class="flex flex-wrap gap-1.5 mb-3">${tabs}</div><div class="grid grid-cols-1 md:grid-cols-2 gap-4 items-center"><div class="flex justify-center"><div class="inline-grid grid-cols-5 border-4 border-amber-700 rounded-lg overflow-hidden shadow-xl">${grid}</div></div><div class="bg-slate-950/80 border border-slate-700 rounded-xl p-4 space-y-3"><h3 class="text-base font-extrabold text-amber-300">${ls.title}</h3><p class="text-xs sm:text-sm text-slate-200">${ls.desc}</p>${LEARN.step >= ls.steps.length ? `<div class="p-3 rounded-xl bg-emerald-950/80 border border-emerald-400/60 text-emerald-200 text-xs font-bold">🎉 Geschafft! ${LEARN.idx < 3 ? `<button type="button" onclick="dameLearnSelect(${LEARN.idx + 1})" class="ml-2 px-3 py-1 bg-emerald-600 text-white border border-emerald-200 cursor-pointer">Weiter ➔</button>` : '🏆 Diplom erhalten!'}</div>` : `<div class="p-2.5 rounded-xl bg-sky-950/70 border border-sky-400/40 text-sky-200 text-xs font-mono">👉 ${LEARN.sel ? 'Tippe auf das grüne Zielfeld!' : 'Tippe zuerst deinen leuchtenden Stein!'}</div>`}</div></div>`;
    }

    // ========================================================================
    // 3. KOMPLEXE JUNIOR-UNI-EXPERIMENTE FÜR KLASSE 5–10 (Canvas-Labs!)
    // ========================================================================
    let expSub = 'chemie'; // chemie | physik | optik

    // --- A) CHEMIE: Büretten-Titration, pH-Kurve, Molarität & Stöchiometrie ---
    const CHEM = {
        ml: 0, // added NaOH (0.1 M) in mL
        curve: [], // [{ ml, ph }]
        eqVol: 14.0, // unknown HCl / H2SO4 equivalence point
        indicator: 'rotkohl', // rotkohl | btb | phenol
        acidConcGuess: '',
        stoich: [1, 2, 1, 2],
        userStoich: [1, 1, 1, 1],
        msg: '',
        drops: [],
        stirAngle: 0
    };
    function resetChem(tier) {
        CHEM.ml = 0; CHEM.curve = []; CHEM.drops = []; CHEM.msg = '';
        CHEM.eqVol = tier === '5-6' ? 10 : (tier === '7-8' ? 14 : 18);
        CHEM.curve.push({ ml: 0, ph: calcTitrationPh(0, tier) });
    }
    function calcTitrationPh(ml, tier) {
        const eq = CHEM.eqVol;
        if (tier === '9-10') {
            // Diprotic curve (H2SO4) with gentle plateau + steep jump at eq
            const diff = ml - eq;
            if (diff < -4) return Math.max(1.1, 1.4 + 0.08 * ml);
            if (diff < 0) return 1.4 + 0.08 * (eq - 4) + (4 + diff) * 0.48 + Math.exp(diff * 0.8) * 1.1;
            return Math.min(12.9, 7.0 + 4.9 / (1 + Math.exp(-diff * 1.35)) - (diff < 0.2 ? 0 : 0) + diff * 0.04);
        }
        const x = (ml - eq) / 1.15;
        return Math.max(1.2, Math.min(12.8, 7.0 + 5.6 * (x / (1 + Math.abs(x)))));
    }
    function chemColor(ph, ind) {
        if (ind === 'btb') return ph < 6 ? '#facc15' : (ph < 7.6 ? '#22c55e' : '#2563eb');
        if (ind === 'phenol') return ph < 8.2 ? '#e2e8f0' : '#ec4899';
        // Rotkohl
        if (ph <= 3.5) return '#ef4444'; if (ph <= 5.5) return '#ec4899';
        if (ph <= 7.8) return '#8b5cf6'; if (ph <= 9.5) return '#3b82f6';
        if (ph <= 11.2) return '#14b8a6'; return '#84cc16';
    }
    window.chemTitrate = function (dMl) {
        const tier = activeTier();
        CHEM.ml = Math.max(0, Math.min(28, Math.round((CHEM.ml + dMl) * 10) / 10));
        const ph = calcTitrationPh(CHEM.ml, tier);
        CHEM.curve.push({ ml: CHEM.ml, ph });
        if (CHEM.curve.length > 80) CHEM.curve.shift();
        for (let i = 0; i < (dMl > 1 ? 6 : 2); i++) CHEM.drops.push({ y: 98 + i * 10, vy: 210 });
        const tol = tier === '5-6' ? 0.5 : 0.25;
        if (Math.abs(ph - 7.0) <= tol) {
            CHEM.msg = `✅ ÄQUIVALENZPUNKT erreicht! V(NaOH) = ${CHEM.ml.toFixed(1)} mL • pH ${ph.toFixed(2)}`;
            award(tier === '5-6' ? 60 : (tier === '7-8' ? 95 : 120), 'Chemie-Titration bestanden!');
            sfx('success');
        } else {
            CHEM.msg = `Zugegeben: ${CHEM.ml.toFixed(1)} mL NaOH (0,1 mol/L) → pH ${ph.toFixed(2)}`;
            sfx('click');
        }
        drawChemCanvas();
        if (el('ju-chem-msg')) el('ju-chem-msg').textContent = CHEM.msg;
    };
    window.chemSetIndicator = function (ind) { CHEM.indicator = ind; drawChemCanvas(); };
    window.chemCheckConc = function () {
        const val = parseFloat((el('ju-chem-c-inp') && el('ju-chem-c-inp').value || '').replace(',', '.'));
        const expected = 0.1 * CHEM.eqVol / 20; // V(HCl)=20 mL, c(NaOH)=0.1 M
        if (!isNaN(val) && Math.abs(val - expected) <= 0.015) {
            CHEM.msg = `🏆 Exakt! c(HCl) = ${expected.toFixed(3)} mol/L!`;
            award(110, 'Molarität berechnet (Kl. 7–8)!'); sfx('success');
        } else {
            CHEM.msg = `❌ Noch nicht ganz. Formel: c(Säure) = (0,1 · ${CHEM.eqVol}) / 20 = ${expected.toFixed(3)} mol/L`; sfx('error');
        }
        if (el('ju-chem-msg')) el('ju-chem-msg').textContent = CHEM.msg;
    };
    window.chemStoichStep = function (i, d) {
        CHEM.userStoich[i] = Math.max(1, Math.min(5, CHEM.userStoich[i] + d));
        const sp = el(`ju-st-${i}`); if (sp) sp.textContent = CHEM.userStoich[i];
    };
    window.chemCheckStoich = function () {
        const ok = CHEM.userStoich.every((v, i) => v === CHEM.stoich[i]);
        if (ok) { CHEM.msg = '🏆 Richtig ausgeglichen: 1 H₂SO₄ + 2 NaOH → 1 Na₂SO₄ + 2 H₂O!'; award(130, 'Stöchiometrie gemeistert (Kl. 9–10)!'); sfx('success'); }
        else { CHEM.msg = '❌ Atome zählen! Links und rechts müssen gleich viele H, S, O und Na sein.'; sfx('error'); }
        if (el('ju-chem-msg')) el('ju-chem-msg').textContent = CHEM.msg;
    };
    window.chemResetAll = function () { resetChem(activeTier()); renderExpUI(); };

    function drawChemCanvas() {
        const cv = el('ju-chem-canvas'); if (!cv) return;
        const ctx = cv.getContext('2d'), w = cv.width, h = cv.height;
        const tier = activeTier();
        const ph = calcTitrationPh(CHEM.ml, tier);
        ctx.fillStyle = '#091220'; ctx.fillRect(0, 0, w, h);

        // Lab bench surface
        ctx.fillStyle = '#1e293b'; ctx.fillRect(0, h - 38, w, 38);
        ctx.fillStyle = '#334155'; ctx.fillRect(0, h - 38, w, 3);

        // Stand & Clamp
        ctx.fillStyle = '#64748b'; ctx.fillRect(58, 22, 8, h - 60); ctx.fillRect(42, h - 42, 160, 8);
        ctx.fillRect(62, 58, 72, 6);

        // Burette (filled with NaOH)
        const burH = 112;
        ctx.fillStyle = 'rgba(186,230,253,0.18)'; ctx.fillRect(132, 18, 22, burH);
        const fillPct = Math.max(0.05, 1 - CHEM.ml / 30);
        ctx.fillStyle = 'rgba(56,189,248,0.68)';
        ctx.fillRect(134, 18 + burH * (1 - fillPct), 18, burH * fillPct);
        ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2; ctx.strokeRect(132, 18, 22, burH);
        // Stopcock
        ctx.fillStyle = '#f59e0b'; ctx.fillRect(126, 130, 34, 8);
        ctx.fillStyle = '#94a3b8'; ctx.fillRect(140, 138, 6, 16);

        // Drops falling into Erlenmeyer flask
        ctx.fillStyle = '#38bdf8';
        CHEM.drops.forEach((d) => { ctx.beginPath(); ctx.arc(143, d.y, 4, 0, Math.PI * 2); ctx.fill(); });

        // Erlenmeyer flask
        const liqCol = chemColor(ph, CHEM.indicator);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(126, 175); ctx.lineTo(160, 175); ctx.lineTo(192, 245); ctx.lineTo(94, 245); ctx.closePath();
        ctx.fillStyle = 'rgba(226,232,240,0.12)'; ctx.fill();
        ctx.clip();
        ctx.fillStyle = liqCol;
        ctx.fillRect(90, 204 - Math.min(24, CHEM.ml * 0.7), 110, 60);
        // Spinning magnetic stir bar
        ctx.fillStyle = '#f8fafc';
        const sw = 10 + Math.abs(Math.sin(CHEM.stirAngle)) * 18;
        ctx.fillRect(143 - sw * 0.5, 238, sw, 5);
        ctx.restore();
        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(126, 175); ctx.lineTo(160, 175); ctx.lineTo(192, 245); ctx.lineTo(94, 245); ctx.closePath(); ctx.stroke();

        // Digital pH meter readout
        ctx.fillStyle = '#020617'; ctx.fillRect(216, 180, 108, 62);
        ctx.strokeStyle = '#8b5cf6'; ctx.lineWidth = 2; ctx.strokeRect(216, 180, 108, 62);
        ctx.fillStyle = '#a78bfa'; ctx.font = 'bold 10px monospace'; ctx.fillText('pH-METER', 226, 196);
        ctx.fillStyle = '#fef08a'; ctx.font = 'bold 22px monospace'; ctx.fillText(ph.toFixed(2), 226, 224);
        ctx.fillStyle = '#94a3b8'; ctx.font = '10px monospace'; ctx.fillText(`${CHEM.ml.toFixed(1)} mL`, 226, 237);

        // Live Titration Curve Graph (right side)
        const gx = 365, gy = 26, gw = 365, gh = 212;
        ctx.fillStyle = '#0f172a'; ctx.fillRect(gx, gy, gw, gh);
        ctx.strokeStyle = '#334155'; ctx.lineWidth = 1;
        for (let p = 0; p <= 14; p += 2) {
            const yy = gy + gh - (p / 14) * gh;
            ctx.beginPath(); ctx.moveTo(gx, yy); ctx.lineTo(gx + gw, yy); ctx.stroke();
            ctx.fillStyle = '#64748b'; ctx.font = '10px monospace'; ctx.fillText(String(p), gx - 18, yy + 3);
        }
        // Equivalence line (pH 7)
        ctx.strokeStyle = 'rgba(250,204,21,0.45)'; ctx.setLineDash([5, 5]);
        ctx.beginPath(); ctx.moveTo(gx, gy + gh * 0.5); ctx.lineTo(gx + gw, gy + gh * 0.5); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 11px monospace'; ctx.fillText('Titrationskurve: pH vs. V(NaOH in mL)', gx + 8, gy + 16);

        // Plotted curve
        if (CHEM.curve.length > 0) {
            ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3;
            ctx.beginPath();
            CHEM.curve.slice().sort((a, b) => a.ml - b.ml).forEach((pt, idx) => {
                const px = gx + (pt.ml / 28) * gw;
                const py = gy + gh - (pt.ph / 14) * gh;
                if (idx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            });
            ctx.stroke();
            const lastX = gx + (CHEM.ml / 28) * gw, lastY = gy + gh - (ph / 14) * gh;
            ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(lastX, lastY, 5.5, 0, Math.PI * 2); ctx.fill();
        }
    }

    // --- B) PHYSIK & TECHNIK: Schwebebahn Ohmsches Gesetz & Bremsweg ---
    const PHYS = {
        U: 12, R: 6, m: 2, brakeAt: 62, // brakeAt in meters (0..100m, station 78..88m)
        running: false, pos: 0, v: 0, temp: 22, msg: ''
    };
    window.physSet = function (k, v) { PHYS[k] = Number(v); if (el(`ju-ph-${k}`)) el(`ju-ph-${k}`).textContent = PHYS[k]; drawPhysCanvas(); };
    window.physRun = function () {
        PHYS.running = true; PHYS.pos = 0; PHYS.v = 0; PHYS.temp = 22; PHYS.msg = 'Testfahrt läuft...';
        const I = PHYS.U / PHYS.R, P = PHYS.U * I;
        if (el('ju-phys-msg')) el('ju-phys-msg').textContent = `Strom I = ${I.toFixed(2)} A • Leistung P = ${P.toFixed(1)} W`;
        const tick = () => {
            if (!PHYS.running) return;
            const dt = 0.04;
            const tier = activeTier();
            const iMax = tier === '5-6' ? 5.0 : (tier === '7-8' ? 3.5 : 4.0);
            if (I > iMax) {
                PHYS.temp = Math.min(130, PHYS.temp + 45 * dt);
                if (PHYS.temp >= 105) {
                    PHYS.running = false; PHYS.msg = `🔥 ÜBERHITZT! Strom I=${I.toFixed(2)}A > ${iMax}A. Mehr Widerstand R oder weniger Spannung U!`;
                    sfx('error'); if (el('ju-phys-msg')) el('ju-phys-msg').textContent = PHYS.msg; drawPhysCanvas(); return;
                }
            }
            const braking = PHYS.pos >= PHYS.brakeAt;
            const a = braking ? -3.2 / (0.6 + PHYS.m * 0.25) : (P * 0.14) / PHYS.m;
            PHYS.v = Math.max(0, Math.min(26, PHYS.v + a * dt));
            PHYS.pos += PHYS.v * dt * 1.15;
            drawPhysCanvas();
            if (braking && PHYS.v <= 0.15) {
                PHYS.running = false;
                const hit = PHYS.pos >= 76 && PHYS.pos <= 88;
                PHYS.msg = hit
                    ? `🏆 PUNKTLANDUNG bei ${PHYS.pos.toFixed(1)} m (Loher Brücke 76–88 m)!`
                    : `Gestoppt bei ${PHYS.pos.toFixed(1)} m (Zielzone: 76–88 m). Bremsweg s = v²/(2a)!`;
                if (hit) { award(tier === '9-10' ? 130 : (tier === '7-8' ? 95 : 70), 'Schwebebahn-Physik gelöst!'); sfx('success'); } else sfx('error');
                if (el('ju-phys-msg')) el('ju-phys-msg').textContent = PHYS.msg; return;
            }
            if (PHYS.pos >= 102) {
                PHYS.running = false; PHYS.msg = '⚠️ Durchgeschossen! Zu spät gebremst oder zu schnell.'; sfx('error');
                if (el('ju-phys-msg')) el('ju-phys-msg').textContent = PHYS.msg; return;
            }
            requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    };

    function drawPhysCanvas() {
        const cv = el('ju-phys-canvas'); if (!cv) return;
        const ctx = cv.getContext('2d'), w = cv.width, h = cv.height;
        const I = PHYS.U / PHYS.R, P = PHYS.U * I;
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#0c4a6e'); g.addColorStop(1, '#082f49');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

        // Wupper water
        ctx.fillStyle = '#0284c7'; ctx.fillRect(0, h - 42, w, 42);
        // Track girder (0..100 m mapped to x=30..w-30)
        const toX = (m) => 30 + (m / 100) * (w - 60);
        ctx.fillStyle = '#15803d'; ctx.fillRect(20, 68, w - 40, 14);
        // Target station zone 76..88m
        ctx.fillStyle = 'rgba(250,204,21,0.28)'; ctx.fillRect(toX(76), 56, toX(88) - toX(76), 88);
        ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2; ctx.strokeRect(toX(76), 56, toX(88) - toX(76), 88);
        ctx.fillStyle = '#fef08a'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center';
        ctx.fillText('LOHER BRÜCKE', (toX(76) + toX(88)) * 0.5, 48);
        // Brake marker
        ctx.strokeStyle = '#f43f5e'; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(toX(PHYS.brakeAt), 64); ctx.lineTo(toX(PHYS.brakeAt), 148); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#fda4af'; ctx.fillText(`Bremse ${PHYS.brakeAt}m`, toX(PHYS.brakeAt), 160);

        // Wagon
        const wx = toX(PHYS.pos);
        ctx.fillStyle = '#0ea5e9'; ctx.fillRect(wx - 22, 86, 44, 28);
        ctx.fillStyle = '#facc15'; ctx.fillRect(wx - 22, 102, 44, 5);
        ctx.fillStyle = '#0f172a'; ctx.fillRect(wx - 16, 91, 12, 9); ctx.fillRect(wx + 4, 91, 12, 9);
        ctx.fillStyle = '#e2e8f0'; ctx.fillRect(wx - 10, 79, 20, 7);

        // Gauges at bottom
        ctx.textAlign = 'left';
        const cards = [
            ['Spannung U', `${PHYS.U.toFixed(1)} V`, '#38bdf8'],
            ['Strom I = U/R', `${I.toFixed(2)} A`, I > 4 ? '#f43f5e' : '#34d399'],
            ['Leistung P = U·I', `${P.toFixed(1)} W`, '#facc15'],
            ['Tempo v', `${(PHYS.v * 3.6).toFixed(0)} km/h`, '#c084fc'],
            ['Motor-Temp.', `${PHYS.temp.toFixed(0)} °C`, PHYS.temp > 75 ? '#ef4444' : '#4ade80']
        ];
        cards.forEach(([lbl, val, col], idx) => {
            const cx = 24 + idx * 144, cy = h - 98;
            ctx.fillStyle = 'rgba(2,6,23,0.85)'; ctx.fillRect(cx, cy, 134, 48);
            ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.strokeRect(cx, cy, 134, 48);
            ctx.fillStyle = '#94a3b8'; ctx.font = '10px monospace'; ctx.fillText(lbl, cx + 8, cy + 16);
            ctx.fillStyle = col; ctx.font = 'bold 16px monospace'; ctx.fillText(val, cx + 8, cy + 38);
        });
    }

    // --- C) OPTIK & INFORMATIK: Ray-Tracing-Bank, Strahlteiler, Snellius & Logikgatter ---
    const OPT = {
        m1: 1, m2: 1, // mirror angles for 5-6 & 7-8
        alpha: 35, n2: 1.50, // Snellius for 9-10
        gates: { a: 0, b: 1, c: 0 }, // Boolean unlock: (a AND b) OR (NOT c)
        solved: false, msg: ''
    };
    window.optFlip = function (k) { OPT[k] = OPT[k] ? 0 : 1; OPT.solved = false; sfx('click'); drawOptCanvas(); };
    window.optSet = function (k, v) { OPT[k] = Number(v); OPT.solved = false; if (el(`ju-op-${k}`)) el(`ju-op-${k}`).textContent = v; drawOptCanvas(); };
    window.optGate = function (k) { OPT.gates[k] = OPT.gates[k] ? 0 : 1; sfx('click'); renderExpUI(); };

    function gateUnlocked() { return (OPT.gates.a && OPT.gates.b) || !OPT.gates.c; }

    function drawOptCanvas() {
        const cv = el('ju-opt-canvas'); if (!cv) return;
        const ctx = cv.getContext('2d'), w = cv.width, h = cv.height;
        const tier = activeTier();
        ctx.fillStyle = '#070f1d'; ctx.fillRect(0, 0, w, h);

        // Subtle optical table grid
        ctx.strokeStyle = 'rgba(51,65,85,0.4)'; ctx.lineWidth = 1;
        for (let x = 0; x < w; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
        for (let y = 0; y < h; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

        if (tier === '9-10') {
            const on = gateUnlocked();
            // Glass block (right half)
            ctx.fillStyle = 'rgba(56,189,248,0.22)'; ctx.fillRect(w * 0.5, 24, w * 0.5 - 24, h - 48);
            ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2; ctx.strokeRect(w * 0.5, 24, w * 0.5 - 24, h - 48);
            // Normal dashed line
            ctx.strokeStyle = 'rgba(226,232,240,0.45)'; ctx.setLineDash([5, 5]);
            ctx.beginPath(); ctx.moveTo(w * 0.5 - 120, h * 0.5); ctx.lineTo(w * 0.5 + 180, h * 0.5); ctx.stroke(); ctx.setLineDash([]);
            ctx.fillStyle = '#7dd3fc'; ctx.font = 'bold 11px monospace';
            ctx.fillText('Luft n₁ = 1.00', 22, 42);
            ctx.fillText(`Medium n₂ = ${OPT.n2.toFixed(2)}`, w * 0.5 + 12, 42);

            const radA = OPT.alpha * Math.PI / 180;
            const hitX = w * 0.5, hitY = h * 0.5;
            const sx = hitX - Math.cos(radA) * 210, sy = hitY - Math.sin(radA) * 210;
            // Sensor target in medium
            const tgtY = 224, tgtX = hitX + 210;
            ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(tgtX, tgtY, 16, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#0f172a'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center'; ctx.fillText('🎯', tgtX, tgtY + 4); ctx.textAlign = 'left';

            if (on) {
                const sinB = Math.sin(radA) / OPT.n2;
                const radB = Math.asin(Math.min(1, sinB));
                const ex = hitX + Math.cos(radB) * 240, ey = hitY + Math.sin(radB) * 240;
                ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 4; ctx.shadowColor = '#22c55e'; ctx.shadowBlur = 10;
                ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hitX, hitY); ctx.lineTo(ex, ey); ctx.stroke();
                ctx.shadowBlur = 0;
                const degB = radB * 180 / Math.PI;
                // Check distance from ray line to target (tgtX, tgtY)
                const dist = Math.abs((ey - hitY) * (tgtX - hitX) - (ex - hitX) * (tgtY - hitY)) / Math.hypot(ex - hitX, ey - hitY);
                const hit = dist < 18;
                ctx.fillStyle = hit ? '#4ade80' : '#fef08a'; ctx.font = 'bold 12px monospace';
                ctx.fillText(`α = ${OPT.alpha}°  →  β = ${degB.toFixed(1)}°  (sin α / sin β = ${OPT.n2.toFixed(2)})`, 22, h - 18);
                if (hit && !OPT.solved) { OPT.solved = true; award(130, 'Snellius-Brechung & Logikgatter gelöst!'); sfx('success'); }
            } else {
                ctx.fillStyle = '#f87171'; ctx.font = 'bold 13px monospace';
                ctx.fillText('🔒 Laser gesperrt! Schalte das Logikgatter (A∧B)∨¬C auf 1!', 22, h - 18);
            }
            return;
        }

        // Kl. 5-6 (Reflexion) & Kl. 7-8 (50/50 Strahlteiler!)
        const srcX = 50, srcY = 145;
        ctx.fillStyle = '#38bdf8'; ctx.fillRect(srcX - 18, srcY - 12, 32, 24);
        ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 10px monospace'; ctx.fillText('LASER', srcX - 18, srcY - 18);

        // Beam splitter or mirror 1 at (300, 145)
        const mx1 = 300, my1 = 145;
        const m1Up = OPT.m1 === 1;
        // Detector 1 (top)
        ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(300, 46, 15, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(620, 232, 15, 0, Math.PI * 2); ctx.fill();
        // Mirror 2 at (520, 145)
        const mx2 = 520, my2 = 145;
        ctx.strokeStyle = '#67e8f9'; ctx.lineWidth = 5;
        ctx.beginPath();
        if (m1Up) { ctx.moveTo(mx1 - 24, my1 + 24); ctx.lineTo(mx1 + 24, my1 - 24); }
        else { ctx.moveTo(mx1 - 24, my1 - 24); ctx.lineTo(mx1 + 24, my1 + 24); }
        ctx.stroke();

        ctx.beginPath();
        if (OPT.m2 === 1) { ctx.moveTo(mx2 - 24, my2 - 24); ctx.lineTo(mx2 + 24, my2 + 24); }
        else { ctx.moveTo(mx2 - 24, my2 + 24); ctx.lineTo(mx2 + 24, my2 - 24); }
        ctx.stroke();

        // Laser beam trace
        ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 4; ctx.shadowColor = '#4ade80'; ctx.shadowBlur = 10;
        ctx.beginPath(); ctx.moveTo(srcX + 14, srcY); ctx.lineTo(mx1, my1);
        let hit1 = false, hit2 = false;
        if (tier === '7-8') {
            // 50/50 beam splitter transmits horizontally AND reflects!
            ctx.moveTo(mx1, my1); ctx.lineTo(mx2, my2);
            if (OPT.m2 === 1) { ctx.lineTo(mx2, 232); ctx.lineTo(620, 232); hit2 = true; }
            else { ctx.lineTo(mx2, 28); }
            ctx.moveTo(mx1, my1);
            if (m1Up) { ctx.lineTo(300, 46); hit1 = true; } else { ctx.lineTo(300, 260); }
        } else {
            if (m1Up) { ctx.lineTo(300, 46); hit1 = true; }
            else { ctx.lineTo(300, 260); }
        }
        ctx.stroke(); ctx.shadowBlur = 0;
        const ok = tier === '7-8' ? (hit1 && hit2) : hit1;
        ctx.fillStyle = ok ? '#4ade80' : '#fef08a'; ctx.font = 'bold 12px monospace';
        ctx.fillText(ok ? '🌟 DETEKTOR(EN) GETROFFEN!' : (tier === '7-8' ? 'Ziel: Beide Detektoren über 50/50-Strahlteiler treffen!' : 'Ziel: Drehe den Spiegel so, dass der Strahl den Sensor trifft!'), 22, h - 16);
        if (ok && !OPT.solved) { OPT.solved = true; award(tier === '7-8' ? 95 : 60, 'Optikbank-Experiment gelöst!'); sfx('success'); }
    }

    // --- Canvas animation loop for Chemie drops / stir bar ---
    let chemAnimId = null;
    function tickChem() {
        const cv = el('ju-chem-canvas');
        if (!cv || expSub !== 'chemie' || activeTab !== 'experiments') { chemAnimId = null; return; }
        CHEM.stirAngle += 0.22;
        for (let i = CHEM.drops.length - 1; i >= 0; i--) {
            CHEM.drops[i].y += CHEM.drops[i].vy * 0.016;
            if (CHEM.drops[i].y > 218) CHEM.drops.splice(i, 1);
        }
        drawChemCanvas();
        chemAnimId = requestAnimationFrame(tickChem);
    }

    window.switchJuExp = function (sub) { expSub = sub; OPT.solved = false; renderExpUI(); };
    window.setJuTierOverride = function (t) { manualTier = t; resetChem(activeTier()); OPT.solved = false; renderExpUI(); };
    window.onAccountGradeChanged = function () {
        if (mounted && el('junior-uni-modal') && !el('junior-uni-modal').classList.contains('hidden') && activeTab === 'experiments') {
            manualTier = null; resetChem(activeTier()); renderExpUI();
        }
    };

    function renderExpUI() {
        const box = el('ju-exp-container'); if (!box) return;
        const tier = activeTier(), g = getGrade();
        const header = `
            <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div class="flex flex-wrap gap-1.5">
                    <button type="button" onclick="switchJuExp('chemie')" class="px-3 py-1.5 text-xs font-bold border cursor-pointer ${expSub === 'chemie' ? 'bg-purple-600 text-white border-purple-200' : 'bg-slate-800 text-slate-300 border-slate-600'}">🧪 Chemie (Titration)</button>
                    <button type="button" onclick="switchJuExp('physik')" class="px-3 py-1.5 text-xs font-bold border cursor-pointer ${expSub === 'physik' ? 'bg-sky-600 text-white border-sky-200' : 'bg-slate-800 text-slate-300 border-slate-600'}">⚡ Physik (Schwebebahn)</button>
                    <button type="button" onclick="switchJuExp('optik')" class="px-3 py-1.5 text-xs font-bold border cursor-pointer ${expSub === 'optik' ? 'bg-emerald-600 text-white border-emerald-200' : 'bg-slate-800 text-slate-300 border-slate-600'}">🔬 Optik &amp; Informatik</button>
                </div>
                <div class="flex items-center gap-1 text-[10px] font-mono">
                    <span class="text-slate-400">STUFE (Account Kl.${g}):</span>
                    ${['5-6', '7-8', '9-10'].map((t) => `<button type="button" onclick="setJuTierOverride('${t}')" class="px-2 py-0.5 border font-bold cursor-pointer ${tier === t ? 'bg-amber-500 text-slate-950 border-yellow-200' : 'bg-slate-800 text-slate-300 border-slate-600'}">Kl.${t}</button>`).join('')}
                </div>
            </div>
        `;
        if (expSub === 'chemie') {
            if (CHEM.curve.length === 0) resetChem(tier);
            box.innerHTML = header + `
                <div class="bg-slate-950/85 border border-purple-500/40 rounded-xl p-3 space-y-2.5">
                    <canvas id="ju-chem-canvas" width="760" height="270" class="w-full max-w-[760px] h-auto mx-auto block rounded-xl border border-purple-500/50 bg-slate-950"></canvas>
                    <div class="flex flex-wrap items-center justify-center gap-1.5">
                        <button type="button" onclick="chemTitrate(0.2)" class="px-2.5 py-1 text-xs font-bold bg-sky-600 text-white border border-sky-200 cursor-pointer">💧 +0,2 mL</button>
                        <button type="button" onclick="chemTitrate(1.0)" class="px-2.5 py-1 text-xs font-bold bg-sky-600 text-white border border-sky-200 cursor-pointer">➕ +1,0 mL</button>
                        <button type="button" onclick="chemTitrate(3.0)" class="px-2.5 py-1 text-xs font-bold bg-cyan-600 text-white border border-cyan-200 cursor-pointer">⏩ +3,0 mL</button>
                        <button type="button" onclick="chemSetIndicator('rotkohl')" class="px-2 py-1 text-[11px] font-bold bg-purple-800 text-purple-100 border border-purple-400 cursor-pointer">Rotkohl</button>
                        <button type="button" onclick="chemSetIndicator('btb')" class="px-2 py-1 text-[11px] font-bold bg-emerald-800 text-emerald-100 border border-emerald-400 cursor-pointer">BTB</button>
                        <button type="button" onclick="chemSetIndicator('phenol')" class="px-2 py-1 text-[11px] font-bold bg-pink-800 text-pink-100 border border-pink-400 cursor-pointer">Phenolphth.</button>
                        <button type="button" onclick="chemResetAll()" class="px-2.5 py-1 text-xs font-bold bg-slate-800 text-slate-200 border border-slate-600 cursor-pointer">🔄 Reset</button>
                    </div>
                    ${tier === '7-8' ? `<div class="p-2.5 rounded-xl bg-slate-900 border border-sky-500/40 flex flex-wrap items-center justify-center gap-2 text-xs font-mono"><span>Kl.7–8: Berechne c(HCl) für V(HCl)=20 mL, c(NaOH)=0,1 mol/L:</span><input id="ju-chem-c-inp" placeholder="z.B. 0.07" class="w-24 bg-slate-950 border border-slate-600 rounded px-2 py-1 text-white"><button type="button" onclick="chemCheckConc()" class="px-3 py-1 bg-emerald-600 text-white border border-emerald-200 font-bold cursor-pointer">Prüfen</button></div>` : ''}
                    ${tier === '9-10' ? `<div class="p-2.5 rounded-xl bg-slate-900 border border-amber-500/40 flex flex-wrap items-center justify-center gap-1.5 text-xs font-mono"><span>Kl.9–10 Ausgleichen:</span>${['H₂SO₄ +', 'NaOH →', 'Na₂SO₄ +', 'H₂O'].map((f, i) => `<button type="button" onclick="chemStoichStep(${i},-1)" class="px-1.5 py-0.5 bg-slate-800 border border-slate-600 text-white cursor-pointer">-</button><strong id="ju-st-${i}" class="text-amber-300">${CHEM.userStoich[i]}</strong><button type="button" onclick="chemStoichStep(${i},1)" class="px-1.5 py-0.5 bg-slate-800 border border-slate-600 text-white cursor-pointer">+</button><span>${f}</span>`).join('')}<button type="button" onclick="chemCheckStoich()" class="ml-2 px-3 py-1 bg-amber-500 text-slate-950 border border-yellow-200 font-bold cursor-pointer">Prüfen</button></div>` : ''}
                    <div id="ju-chem-msg" class="text-center text-xs font-mono text-amber-200 min-h-[1.2em]">${CHEM.msg}</div>
                </div>`;
            if (!chemAnimId) tickChem();
        } else if (expSub === 'physik') {
            box.innerHTML = header + `
                <div class="bg-slate-950/85 border border-sky-500/40 rounded-xl p-3 space-y-2.5">
                    <canvas id="ju-phys-canvas" width="760" height="270" class="w-full max-w-[760px] h-auto mx-auto block rounded-xl border border-sky-500/50 bg-slate-950"></canvas>
                    <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono text-slate-200">
                        <label class="bg-slate-900 p-2 rounded-lg border border-slate-700">Spannung U: <strong id="ju-ph-U" class="text-sky-300">${PHYS.U}</strong> V<input type="range" min="4" max="24" step="1" value="${PHYS.U}" oninput="physSet('U', this.value)" class="w-full"></label>
                        <label class="bg-slate-900 p-2 rounded-lg border border-slate-700">Widerstand R: <strong id="ju-ph-R" class="text-emerald-300">${PHYS.R}</strong> Ω<input type="range" min="2" max="12" step="1" value="${PHYS.R}" oninput="physSet('R', this.value)" class="w-full"></label>
                        <label class="bg-slate-900 p-2 rounded-lg border border-slate-700">Masse m: <strong id="ju-ph-m" class="text-purple-300">${PHYS.m}</strong> kg<input type="range" min="1" max="5" step="0.5" value="${PHYS.m}" oninput="physSet('m', this.value)" class="w-full"></label>
                        <label class="bg-slate-900 p-2 rounded-lg border border-slate-700">Bremspunkt: <strong id="ju-ph-brakeAt" class="text-rose-300">${PHYS.brakeAt}</strong> m<input type="range" min="25" max="80" step="1" value="${PHYS.brakeAt}" oninput="physSet('brakeAt', this.value)" class="w-full"></label>
                    </div>
                    <div class="flex flex-wrap items-center justify-center gap-3">
                        <button type="button" onclick="physRun()" class="px-5 py-2 bg-amber-500 text-slate-950 border border-yellow-200 text-xs font-extrabold cursor-pointer">▶ Testfahrt über die Wupper starten</button>
                        <span id="ju-phys-msg" class="text-xs font-mono text-emerald-300">${PHYS.msg || 'Tipp: Halte bei Kl. 7–8 den Strom I = U/R sicher & stoppe zwischen 76–88 m!'}</span>
                    </div>
                </div>`;
            drawPhysCanvas();
        } else {
            box.innerHTML = header + `
                <div class="bg-slate-950/85 border border-emerald-500/40 rounded-xl p-3 space-y-2.5">
                    <canvas id="ju-opt-canvas" width="760" height="270" class="w-full max-w-[760px] h-auto mx-auto block rounded-xl border border-emerald-500/50 bg-slate-950"></canvas>
                    ${tier === '9-10' ? `
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono">
                            <div class="bg-slate-900 p-2 rounded-lg border border-slate-700 space-y-1">
                                <label>Einfallswinkel α: <strong id="ju-op-alpha" class="text-emerald-300">${OPT.alpha}</strong>°<input type="range" min="10" max="65" value="${OPT.alpha}" oninput="optSet('alpha', this.value)" class="w-full"></label>
                                <label>Brechungsindex n₂: <strong id="ju-op-n2" class="text-sky-300">${OPT.n2}</strong><input type="range" min="1.1" max="2.4" step="0.05" value="${OPT.n2}" oninput="optSet('n2', this.value)" class="w-full"></label>
                            </div>
                            <div class="bg-slate-900 p-2 rounded-lg border border-indigo-500/50 flex flex-wrap items-center justify-center gap-1.5">
                                <span class="text-indigo-200 font-bold w-full text-center">Informatik-Schloss: (A ∧ B) ∨ ¬C = ${gateUnlocked() ? '1 ✅' : '0 🔒'}</span>
                                ${['a', 'b', 'c'].map((k) => `<button type="button" onclick="optGate('${k}')" class="px-2.5 py-1 border font-bold cursor-pointer ${OPT.gates[k] ? 'bg-emerald-600 text-white border-emerald-200' : 'bg-slate-800 text-slate-300 border-slate-600'}">${k.toUpperCase()} = ${OPT.gates[k]}</button>`).join('')}
                            </div>
                        </div>
                    ` : `
                        <div class="flex flex-wrap items-center justify-center gap-2">
                            <button type="button" onclick="optFlip('m1')" class="px-3 py-1.5 text-xs font-bold bg-cyan-600 text-white border border-cyan-200 cursor-pointer">🔄 ${tier === '7-8' ? 'Strahlteiler (50/50)' : 'Spiegel 1'} drehen</button>
                            ${tier === '7-8' ? `<button type="button" onclick="optFlip('m2')" class="px-3 py-1.5 text-xs font-bold bg-emerald-600 text-white border border-emerald-200 cursor-pointer">🔄 Spiegel 2 drehen</button>` : ''}
                        </div>
                    `}
                </div>`;
            drawOptCanvas();
        }
    }

    // ========================================================================
    // MODAL MOUNT & TABS
    // ========================================================================
    function mountJuniorUniModal() {
        if (mounted && el('junior-uni-modal')) return;
        const wrap = document.createElement('div');
        wrap.id = 'junior-uni-modal';
        wrap.className = 'hidden fixed inset-0 z-50 bg-slate-950/94 backdrop-blur-md flex items-center justify-center p-2 sm:p-4';
        wrap.innerHTML = `
            <div class="w-full max-w-5xl max-h-[95dvh] bg-slate-900 border-2 border-sky-400/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
                <div class="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-950 border-b border-sky-500/35">
                    <div class="flex items-center gap-2.5">
                        <span class="text-2xl">🏫</span>
                        <div>
                            <h2 class="text-sm sm:text-base font-extrabold text-white leading-tight">Junior Uni Wuppertal • Loher Brücke (3D)</h2>
                            <p class="text-[11px] font-mono text-sky-300">Am Brögel 31 • 3D-Schwebebahnfahrt, Dame (+ Admin) &amp; Experimente (Klasse 5–10)</p>
                        </div>
                    </div>
                    <button type="button" onclick="closeJuniorUniModal()" class="px-3 py-1.5 text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 cursor-pointer">✕ Zurück</button>
                </div>

                <div class="flex flex-wrap items-center gap-1.5 px-4 py-2 bg-slate-950/75 border-b border-slate-800">
                    <button type="button" id="ju-tab-ride" onclick="switchJuniorUniTab('ride')" class="px-3 py-1.5 text-xs font-bold cursor-pointer border bg-sky-500 text-slate-950 border-sky-200">🚝 3D-Fahrt</button>
                    <button type="button" id="ju-tab-dame" onclick="switchJuniorUniTab('dame')" class="px-3 py-1.5 text-xs font-bold cursor-pointer border bg-slate-800 text-slate-200 border-slate-600">♟️ Dame (+ Admin)</button>
                    <button type="button" id="ju-tab-learn" onclick="switchJuniorUniTab('learn')" class="px-3 py-1.5 text-xs font-bold cursor-pointer border bg-slate-800 text-slate-200 border-slate-600">📖 Dame lernen</button>
                    <button type="button" id="ju-tab-experiments" onclick="switchJuniorUniTab('experiments')" class="px-3 py-1.5 text-xs font-bold cursor-pointer border bg-slate-800 text-slate-200 border-slate-600">🧪 Experimente (Kl. 5–10)</button>
                </div>

                <div class="flex-1 overflow-y-auto p-3 sm:p-4">
                    <!-- TAB 0: 3D SCHWEBEBAHNFAHRT -->
                    <div id="ju-panel-ride" class="space-y-2.5">
                        <div class="relative rounded-2xl overflow-hidden border-2 border-sky-400/60 bg-slate-950 shadow-2xl">
                            <div id="ju-ride-viewport" class="w-full h-[320px] sm:h-[360px] relative"></div>
                            <div class="absolute top-2 left-2 flex flex-wrap gap-1.5 pointer-events-none z-10 font-mono text-xs">
                                <span id="ju-ride-speed" class="px-2.5 py-1 rounded-full bg-slate-950/85 border border-sky-400/60 text-sky-200 font-bold">0 km/h</span>
                                <span id="ju-ride-dist" class="px-2.5 py-1 rounded-full bg-slate-950/85 border border-emerald-400/60 text-emerald-200 font-bold">Loher Brücke: 136 m</span>
                            </div>
                            <div class="absolute top-2 right-2 flex gap-1.5 z-10">
                                <button type="button" id="ju-ride-cam" onclick="juRideToggleCam()" class="px-2.5 py-1 bg-slate-950/85 text-cyan-200 border border-cyan-400/60 text-[11px] font-bold cursor-pointer">🎥 Außen</button>
                                <button type="button" onclick="juRideBell()" class="px-2.5 py-1 bg-amber-600/85 text-white border border-amber-300/70 text-[11px] font-bold cursor-pointer">🔔 Klingel</button>
                                <button type="button" onclick="juRideSkipToStation()" class="px-2.5 py-1 bg-emerald-600/90 text-white border border-emerald-200 text-[11px] font-bold cursor-pointer">⏩ Direkt ankommen</button>
                            </div>
                            <div id="ju-ride-arrived" class="hidden absolute bottom-14 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-2 bg-slate-950/92 border-2 border-emerald-400 rounded-2xl px-4 py-2.5 shadow-2xl">
                                <span class="text-xs font-extrabold text-emerald-200">🏫 Loher Brücke erreicht!</span>
                                <button type="button" onclick="switchJuniorUniTab('experiments')" class="px-3 py-1 bg-purple-600 text-white border border-purple-200 text-xs font-extrabold cursor-pointer">🧪 Zu den Laboren</button>
                                <button type="button" onclick="switchJuniorUniTab('dame')" class="px-3 py-1 bg-amber-500 text-slate-950 border border-yellow-200 text-xs font-extrabold cursor-pointer">♟️ Dame spielen</button>
                            </div>
                            <div class="absolute bottom-2 left-2 right-2 flex items-center justify-between pointer-events-none z-10">
                                <button type="button" onclick="juRideRestart()" class="pointer-events-auto px-3 py-1.5 bg-slate-950/80 text-white border border-white/30 text-xs font-bold cursor-pointer">🔄 Neustart</button>
                                <div class="flex gap-1.5 pointer-events-auto">
                                    <button type="button" onpointerdown="juRideSetCtrl('brake', true)" onpointerup="juRideSetCtrl('brake', false)" onpointerleave="juRideSetCtrl('brake', false)" class="px-3.5 py-1.5 bg-rose-700/90 text-white border border-rose-300 text-xs font-extrabold cursor-pointer">🛑 Bremse</button>
                                    <button type="button" onpointerdown="juRideSetCtrl('gas', true)" onpointerup="juRideSetCtrl('gas', false)" onpointerleave="juRideSetCtrl('gas', false)" class="px-4 py-1.5 bg-emerald-600/95 text-white border border-emerald-200 text-xs font-extrabold cursor-pointer">⚡ Fahren (W / →)</button>
                                </div>
                            </div>
                        </div>
                        <p class="text-[11px] font-mono text-slate-300 text-center">Blender-3D-Szene: Wuppertaler Schwebebahn Gen15, Gerüst über der Wupper, Station <strong>Loher Brücke</strong> &amp; <strong>Junior Uni Wuppertal</strong>!</p>
                    </div>

                    <!-- TAB 1: DAME -->
                    <div id="ju-panel-dame" class="hidden flex flex-col lg:flex-row gap-4 items-start justify-center">
                        <div class="flex flex-col items-center gap-2 mx-auto">
                            <div class="flex flex-wrap items-center justify-center gap-1.5 font-mono text-xs">
                                <span class="px-2.5 py-0.5 rounded-full bg-amber-950 border border-amber-400/50 text-amber-200">⚪ Weiß: <strong id="dame-count-w">12</strong></span>
                                <span class="px-2.5 py-0.5 rounded-full bg-slate-800 border border-slate-500 text-slate-200">⚫ Schwarz: <strong id="dame-count-b">12</strong></span>
                                <button type="button" id="dm-diff-leicht" onclick="setDameDifficulty('leicht')" class="px-2 py-0.5 text-[11px] font-bold bg-slate-800 text-slate-200 border border-slate-600 cursor-pointer">Leicht</button>
                                <button type="button" id="dm-diff-normal" onclick="setDameDifficulty('normal')" class="px-2 py-0.5 text-[11px] font-bold bg-amber-500 text-slate-950 border border-yellow-200 cursor-pointer">Normal</button>
                                <button type="button" id="dm-diff-profi" onclick="setDameDifficulty('profi')" class="px-2 py-0.5 text-[11px] font-bold bg-slate-800 text-slate-200 border border-slate-600 cursor-pointer">Profi</button>
                            </div>
                            <div id="dame-board" class="grid grid-cols-8 border-4 border-amber-800 rounded-lg overflow-hidden shadow-2xl"></div>
                            <div id="dame-status" class="text-xs font-mono text-amber-200 text-center max-w-md bg-slate-950/75 px-3 py-1.5 rounded-xl border border-slate-700"></div>
                            <div class="flex flex-wrap gap-2">
                                <button type="button" onclick="resetDameGame()" class="px-3 py-1.5 text-xs font-bold bg-emerald-600 text-white border border-emerald-200 cursor-pointer">🔄 Neue Partie</button>
                                <button type="button" onclick="toggleDameAdminPanel()" class="px-3 py-1.5 text-xs font-bold bg-purple-600/85 text-white border border-purple-300 cursor-pointer">🛠️ Admin-Befehle</button>
                            </div>
                        </div>
                        <div id="dame-admin-panel" class="w-full lg:w-72 bg-slate-950 border-2 border-purple-500/75 rounded-xl p-3 space-y-1.5 shadow-xl">
                            <div class="flex items-center justify-between border-b border-purple-500/30 pb-1 mb-1">
                                <span class="text-xs font-mono font-extrabold text-purple-300">🛠️ DAME ADMIN-COMMANDS</span>
                                <button type="button" onclick="toggleDameAdminPanel()" class="text-slate-400 hover:text-white text-xs cursor-pointer">✕</button>
                            </div>
                            <button type="button" onclick="dameAdminCrownAll()" class="w-full px-2.5 py-1.5 bg-amber-600/30 border border-amber-400/60 text-amber-200 text-[11px] font-bold text-left cursor-pointer">👑 Alle Steine zu Damen</button>
                            <button type="button" onclick="dameAdminToggle('doubleTurn')" class="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-600 text-slate-200 text-[11px] font-bold flex items-center justify-between cursor-pointer"><span>⚡ Doppelzug</span><span id="dm-adm-dbl" class="px-1.5 py-0.5 rounded-full bg-slate-900 text-slate-400 text-[10px]">AUS</span></button>
                            <button type="button" onclick="dameAdminToggle('shield')" class="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-600 text-slate-200 text-[11px] font-bold flex items-center justify-between cursor-pointer"><span>🛡️ Unschlagbar-Schild</span><span id="dm-adm-shd" class="px-1.5 py-0.5 rounded-full bg-slate-900 text-slate-400 text-[10px]">AUS</span></button>
                            <button type="button" onclick="dameAdminToggle('freezeAi')" class="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-600 text-slate-200 text-[11px] font-bold flex items-center justify-between cursor-pointer"><span>❄️ KI einfrieren</span><span id="dm-adm-frz" class="px-1.5 py-0.5 rounded-full bg-slate-900 text-slate-400 text-[10px]">AUS</span></button>
                            <button type="button" onclick="dameAdminToggle('weakAi')" class="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-600 text-slate-200 text-[11px] font-bold flex items-center justify-between cursor-pointer"><span>🤖 KI verwirren</span><span id="dm-adm-wk" class="px-1.5 py-0.5 rounded-full bg-slate-900 text-slate-400 text-[10px]">AUS</span></button>
                            <button type="button" onclick="dameAdminTool('place_queen')" class="w-full px-2.5 py-1.5 bg-sky-600/30 border border-sky-400/60 text-sky-200 text-[11px] font-bold text-left cursor-pointer">➕ Extra-Dame setzen</button>
                            <button type="button" onclick="dameAdminTool('zap')" class="w-full px-2.5 py-1.5 bg-rose-600/30 border border-rose-400/60 text-rose-200 text-[11px] font-bold text-left cursor-pointer">💥 Gegner-Stein wegblitzen</button>
                            <button type="button" onclick="dameAdminResetCheats()" class="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-600 text-slate-300 text-[11px] font-bold cursor-pointer">🧹 Alle Cheats AUS</button>
                        </div>
                    </div>

                    <!-- TAB 2: DAME LERNEN -->
                    <div id="ju-panel-learn" class="hidden"><div id="dame-learn-container"></div></div>

                    <!-- TAB 3: EXPERIMENTE (Kl. 5-10) -->
                    <div id="ju-panel-experiments" class="hidden"><div id="ju-exp-container"></div></div>
                </div>
            </div>
        `;
        document.body.appendChild(wrap);
        mounted = true;
        initDameBoard();
        renderDameBoard();
        loadLesson(0);
    }

    window.switchJuniorUniTab = function (tab) {
        activeTab = tab;
        ['ride', 'dame', 'learn', 'experiments'].forEach((k) => {
            const p = el(`ju-panel-${k}`), b = el(`ju-tab-${k}`);
            if (p) p.classList.toggle('hidden', k !== tab);
            if (b) b.className = k === tab
                ? 'px-3 py-1.5 text-xs font-bold cursor-pointer border bg-sky-500 text-slate-950 border-sky-200'
                : 'px-3 py-1.5 text-xs font-bold cursor-pointer border bg-slate-800 text-slate-200 border-slate-600';
        });
        if (tab === 'ride') startRideLoop(); else stopRideLoop();
        if (tab === 'dame') renderDameBoard();
        if (tab === 'learn') renderLearnUI();
        if (tab === 'experiments') renderExpUI();
    };

    window.openJuniorUniModal = function (tab) {
        mountJuniorUniModal();
        const m = el('junior-uni-modal'); if (!m) return;
        m.classList.remove('hidden');
        window.switchJuniorUniTab(tab || 'ride');
    };

    window.closeJuniorUniModal = function () {
        stopRideLoop();
        const m = el('junior-uni-modal'); if (m) m.classList.add('hidden');
    };
})();
