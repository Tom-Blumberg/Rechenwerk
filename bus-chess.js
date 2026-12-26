/**
 * ============================================================================
 * WSW 3D-BUSFAHRSPIEL (Linie 630 → Umstieg Parkstraße → Linie 646 → Forsthaus)
 * + 4 Schüler-Minispiele an den Haltestellen
 * + FORSTHAUS SCHACHSPIEL mit Gegner-Ladder (Starpfish 910 / Stockfish 19)
 *   & Satoru Gojo (Infinity, Blau, Rot, Hohl-Lila)
 * ============================================================================
 */

(function () {
    'use strict';

    function awardPoints(pts, reason) {
        if (typeof window.awardExternalPoints === 'function') {
            window.awardExternalPoints(pts, reason);
        }
    }
    function playSfx(type) {
        if (typeof window.playExternalSound === 'function') {
            window.playExternalSound(type);
        }
    }
    function el(id) {
        return document.getElementById(id);
    }

    // ========================================================================
    // TEIL A: WSW 3D-BUSFAHRSPIEL + HALTESTELLEN & 4 SCHÜLER-MINISPIELE
    // ========================================================================
    const STOP_SPACING = 80;
    const BUS_STOPS = [
        { name: 'Schulzentrum Süd (CFG)', short: 'CFG Süd', line: '630', type: 'start', landmark: 'cfg', desc: 'Start am Bussteig 7! Fahre mit WASD / Pfeiltasten oder ⛽ Gas über die Bergische Straße – oder springe per Perlschnur.' },
        { name: 'Taunusweg', short: 'Taunusweg', line: '630', type: 'info', landmark: 'hills', fact: 'Wusstest du? Der Küllenhahn liegt auf über 280 Metern Höhe – eine der höchsten Stellen rund um das CFG Wuppertal!', bonusPts: 25 },
        { name: 'Hahnerberg', short: 'Hahnerberg', line: '630', type: 'math_blitz', landmark: 'hills', desc: 'Kurzer Halt am Hahnerberg! Teste dein Kopfrechnen im 30-Sekunden-Sprint.' },
        { name: 'Station Natur und Umwelt', short: 'Natur & Umwelt', line: '630', type: 'quiz', landmark: 'forest', desc: 'Hier am berühmten Wuppertaler Umweltbildungszentrum wartet ein Natur- & Wuppertal-Quiz auf dich!' },
        { name: 'Friedenshain', short: 'Friedenshain', line: '630', type: 'info', landmark: 'forest', fact: 'Der Friedenshain verbindet Küllenhahn mit dem Stadtteil Cronenberg und bietet tolle Weitblicke ins Bergische Land.', bonusPts: 25 },
        { name: 'Am Freudenberg', short: 'Freudenberg', line: '630', type: 'info', landmark: 'hills', fact: 'Gleich nebenan liegt der Campus Freudenberg der Bergischen Universität Wuppertal!', bonusPts: 25 },
        { name: 'Kapellen', short: 'Kapellen', line: '630', type: 'info', landmark: 'hills', fact: 'Von hier fährst du weiter bergauf Richtung Lichtscheid – Wuppertals windigster Hochebene.', bonusPts: 25 },
        { name: 'Lichtscheid Wasserturm', short: 'Lichtscheid', line: '630', type: 'memory', landmark: 'watertower', desc: 'Der riesige Wasserturm Lichtscheid ist schon von Weitem sichtbar! Knacke hier das Mathe-Memory.' },
        { name: 'Parkstraße', short: 'Parkstraße', line: 'both', type: 'transfer', landmark: 'transfer', desc: 'Umsteigehaltestelle! Linie 630 fährt weiter nach Ronsdorf – für das Forsthaus MUSST du hier in die Linie 646 umsteigen!' },
        { name: 'Toelleturm', short: 'Toelleturm', line: '646', type: 'sequences', landmark: 'toelleturm', desc: 'Der historische Aussichtsturm an den Barmer Anlagen! Löse hier die Turm-Zahlenfolgen.' },
        { name: 'Ehrenfriedhof', short: 'Ehrenfriedhof', line: '646', type: 'info', landmark: 'forest', fact: 'Du bist fast da! Die Bäume werden dichter – gleich erreichst du mit der Linie 646 die Haltestelle Forsthaus.', bonusPts: 25 },
        { name: 'Forsthaus', short: 'Forsthaus', line: '646', type: 'chess', landmark: 'forsthaus', desc: 'Endziel erreicht! Im Forsthaus erwartet dich das Schachspiel mit Gojo, Dotter, Starpfish 910 & Stockfish 19!' }
    ];

    const busState = {
        stopIdx: 0,
        line: '630',
        completed: {},
        driving: false,
        announceTimer: null,
        // Minigame: Kopfrechen-Blitz
        blitzTimer: null, blitzLeft: 30, blitzScore: 0, blitzStreak: 0, blitzActive: false, blitzCurrent: null,
        // Minigame: Natur & Wuppertal Quiz
        quizIdx: 0, quizScore: 0, quizDone: false,
        // Minigame: Mathe-Memory
        memCards: [], memFlipped: [], memMatched: 0, memMoves: 0, memLock: false,
        // Minigame: Zahlenfolgen
        seqIdx: 0, seqSolved: 0, seqDone: false
    };

    const NATURE_QUIZ = [
        { q: 'Welche besondere Bahn schwebt hoch über der Wupper durch Wuppertal?', opts: ['U-Bahn', 'Schwebebahn', 'Zahnradbahn', 'Seilbahn'], a: 1, info: 'Seit 1901 fährt die weltberühmte Wuppertaler Schwebebahn!' },
        { q: 'Wie viele Beine haben Insekten wie Honigbienen oder Marienkäfer?', opts: ['4 Beine', '6 Beine', '8 Beine', '10 Beine'], a: 1, info: 'Insekten haben genau 6 Beine (Spinnen dagegen 8!).' },
        { q: 'Welche Buslinie musst du an der Parkstraße nehmen, um zum Forsthaus zu fahren?', opts: ['Linie 630', 'Linie 646', 'Linie 601', 'ICE 12'], a: 1, info: 'Genau! An der Parkstraße heißt es umsteigen von der 630 in die 646.' },
        { q: 'Was wandeln Bäume mit ihren Blättern im Sonnenlicht in Sauerstoff um?', opts: ['Sand', 'Kohlendioxid (CO₂)', 'Salz', 'Eisen'], a: 1, info: 'Durch Fotosynthese machen Bäume aus CO₂ und Wasser frischen Sauerstoff!' },
        { q: 'Welches kleine Tier bestäubt am CFG-Schulgarten besonders fleißig Obstbäume?', opts: ['Biene & Hummel', 'Hecht', 'Maulwurf', 'Uhu'], a: 0, info: 'Ohne Bienen und Hummeln gäbe es viel weniger Äpfel, Birnen und Beeren.' },
        { q: 'Welcher große Wald liegt direkt südlich vom CFG Wuppertal?', opts: ['Schwarzwald', 'Staatsforst Burgholz', 'Bayerischer Wald', 'Harz'], a: 1, info: 'Das Arboretum Burgholz hat über 130 Baumarten aus aller Welt!' }
    ];

    const SEQUENCES_PUZZLES = [
        { seq: '2,  4,  8,  16,  ?', ans: 32, opts: [24, 30, 32, 36], hint: 'Jede Zahl wird verdoppelt (× 2)!' },
        { seq: '5,  11,  17,  23,  ?', ans: 29, opts: [27, 28, 29, 31], hint: 'Immer +6 dazu zählen.' },
        { seq: '1,  4,  9,  16,  ?', ans: 25, opts: [20, 24, 25, 30], hint: 'Das sind Quadratzahlen: 1×1, 2×2, 3×3, 4×4, 5×5!' },
        { seq: '100,  90,  81,  73,  ?', ans: 66, opts: [64, 65, 66, 68], hint: 'Erst −10, dann −9, dann −8, jetzt −7!' }
    ];

    // ------------------------------------------------------------------------
    // Three.js 3D-Busfahrspiel Engine
    // ------------------------------------------------------------------------
    const Bus3D = {
        initialized: false,
        running: false,
        rafId: null,
        lastTs: 0,
        scene: null,
        camera: null,
        renderer: null,
        resizeObs: null,
        busRoot: null,
        stripeMats: [],
        camMode: 'chase', // 'chase' | 'cockpit'
        // Physik
        x: 1.8,
        z: 0,
        speed: 0, // m/s (max 22 ≈ 79 km/h)
        steerVel: 0,
        controls: { gas: false, brake: false, left: false, right: false },
        // Autopilot für Perlschnur / Vor- & Zurück-Buttons
        autoTargetZ: null,
        autoTargetIdx: null,
        // Welt-Elemente
        coins: [],
        coinCount: 0,
        traffic: [],
        barrier630: null,
        skyDome: null,
        transferWarningCooldown: 0,
        honkCooldown: 0,
        honkOsc: null
    };

    function createRoadBadge(line1, line2, bg, border, txt) {
        const c = document.createElement('canvas');
        c.width = 512; c.height = 192;
        const ctx = c.getContext('2d');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 192);
        ctx.strokeStyle = border; ctx.lineWidth = 10; ctx.strokeRect(6, 6, 500, 180);
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 42px Inter, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(line1, 256, 86, 468);
        if (line2) {
            ctx.fillStyle = txt; ctx.font = 'bold 28px monospace';
            ctx.fillText(line2, 256, 142, 468);
        }
        const tex = new THREE.CanvasTexture(c);
        tex.needsUpdate = true;
        return tex;
    }

    function applyBusLineColor() {
        const is646 = busState.line === '646';
        const col = is646 ? 0xf59e0b : 0x0284c7;
        Bus3D.stripeMats.forEach((m) => {
            m.color.setHex(col);
            m.needsUpdate = true;
        });
        if (Bus3D.barrier630) {
            Bus3D.barrier630.visible = (busState.line === '630');
        }
    }

    function buildProceduralBusFallback() {
        const g = new THREE.Group();
        const body = new THREE.Mesh(
            new THREE.BoxGeometry(2.55, 2.55, 9.6),
            new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
        );
        body.position.y = 1.65;
        body.castShadow = true;
        g.add(body);
        const stripeMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3 });
        Bus3D.stripeMats.push(stripeMat);
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.60, 0.62, 9.66), stripeMat);
        stripe.position.y = 1.02;
        g.add(stripe);
        const wins = new THREE.Mesh(
            new THREE.BoxGeometry(2.60, 1.0, 8.8),
            new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.5 })
        );
        wins.position.y = 2.12;
        g.add(wins);
        const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
        for (const wz of [-3.0, 3.0]) {
            for (const wx of [-1.24, 1.24]) {
                const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.34, 14), wheelMat);
                wh.rotation.z = Math.PI / 2;
                wh.position.set(wx, 0.5, wz);
                g.add(wh);
            }
        }
        return g;
    }

    function loadBlenderBusIntoBus3D() {
        if (typeof THREE.GLTFLoader !== 'function' || !window.BUSBAHNHOF_GLB_BASE64) return;
        try {
            const loader = new THREE.GLTFLoader();
            const bin = atob(window.BUSBAHNHOF_GLB_BASE64);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            loader.parse(bytes.buffer, '', (gltf) => {
                const busNode = gltf.scene.getObjectByName('WSW_Bus');
                if (!busNode || !Bus3D.busRoot) return;
                busNode.parent && busNode.parent.remove(busNode);
                busNode.position.set(0, 0, 0);
                // Blender front (-X) → Three.js forward (-Z) via rotation.y = -PI/2!
                busNode.rotation.set(0, -Math.PI / 2, 0);
                Bus3D.stripeMats = [];
                busNode.traverse((o) => {
                    if (o.isMesh) {
                        o.castShadow = true;
                        o.receiveShadow = true;
                        if (o.material && (o.name.indexOf('BusStripeBlue') !== -1 || o.name.indexOf('BusRoofPodRear') !== -1)) {
                            o.material = o.material.clone();
                            Bus3D.stripeMats.push(o.material);
                        }
                    }
                });
                while (Bus3D.busRoot.children.length > 0) {
                    Bus3D.busRoot.remove(Bus3D.busRoot.children[0]);
                }
                Bus3D.busRoot.add(busNode);
                applyBusLineColor();
            });
        } catch (e) {
            console.warn('Bus3D Blender-Bus Fallback aktiv:', e);
        }
    }

    function createBusSkyTexture() {
        const c = document.createElement('canvas');
        c.width = 512; c.height = 256;
        const ctx = c.getContext('2d');
        const g = ctx.createLinearGradient(0, 0, 0, 256);
        g.addColorStop(0.0, '#0369a1');
        g.addColorStop(0.32, '#0284c7');
        g.addColorStop(0.55, '#38bdf8');
        g.addColorStop(0.76, '#bae6fd');
        g.addColorStop(0.92, '#e0f2fe');
        g.addColorStop(1.0, '#dbeafe');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 512, 256);
        // Sanfter Sonnenschein am Horizont
        const sun = ctx.createRadialGradient(350, 148, 8, 350, 148, 120);
        sun.addColorStop(0.0, 'rgba(255,251,235,0.95)');
        sun.addColorStop(0.25, 'rgba(254,243,199,0.45)');
        sun.addColorStop(1.0, 'rgba(254,243,199,0.0)');
        ctx.fillStyle = sun;
        ctx.fillRect(0, 0, 512, 256);
        const tex = new THREE.CanvasTexture(c);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    }

    function createAsphaltTexture(repeatY) {
        const c = document.createElement('canvas');
        c.width = 512; c.height = 512;
        const ctx = c.getContext('2d');
        // Grund-Asphalt
        ctx.fillStyle = '#2d333b';
        ctx.fillRect(0, 0, 512, 512);
        // Reifenspuren in den 3 Fahrspuren
        ctx.fillStyle = 'rgba(17,24,39,0.28)';
        for (const lx of [92, 132, 236, 276, 380, 420]) {
            ctx.fillRect(lx - 10, 0, 20, 512);
        }
        // Feines Asphalt-Korn
        for (let i = 0; i < 6500; i++) {
            const x = Math.random() * 512;
            const y = Math.random() * 512;
            const v = 30 + Math.floor(Math.random() * 48);
            ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
            ctx.fillRect(x, y, 2, 2);
        }
        // Leichte Teerflicken / Ausbesserungen
        ctx.fillStyle = 'rgba(15,23,42,0.22)';
        ctx.fillRect(45, 110, 32, 68);
        ctx.fillRect(390, 310, 28, 54);
        // Weiße feste Seitenlinien (Schulter)
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(14, 0, 10, 512);
        ctx.fillRect(488, 0, 10, 512);
        // Gestrichelte weiße Fahrspur-Trennungen
        ctx.fillStyle = '#f8fafc';
        for (const mx of [174, 332]) {
            for (let y = 0; y < 512; y += 128) {
                ctx.fillRect(mx, y + 18, 7, 74);
            }
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(1, repeatY);
        tex.anisotropy = 8;
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    }

    function createSidewalkTexture(repeatY) {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#9ca3af';
        ctx.fillRect(0, 0, 256, 256);
        const bw = 32, bh = 32;
        for (let r = 0; r < 8; r++) {
            for (let col = 0; col < 8; col++) {
                const off = (r % 2) * (bw / 2);
                const tone = 148 + ((r * 17 + col * 31) % 28);
                ctx.fillStyle = `rgb(${tone},${tone - 2},${tone - 5})`;
                ctx.fillRect((col * bw + off) % 256 + 1, r * bh + 1, bw - 2, bh - 2);
            }
        }
        ctx.fillStyle = '#64748b';
        ctx.fillRect(0, 0, 256, 4);
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(1, repeatY);
        tex.anisotropy = 4;
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    }

    function createBergischGrassTexture(repeatX, repeatY) {
        const c = document.createElement('canvas');
        c.width = 512; c.height = 512;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#2d5a27';
        ctx.fillRect(0, 0, 512, 512);
        // Natürliche Wiesen-Flecken & Moos
        const shades = ['#244a20', '#35682d', '#3e7430', '#4a7c32', '#2b5425'];
        for (let i = 0; i < 1600; i++) {
            ctx.fillStyle = shades[i % shades.length];
            const x = Math.random() * 512;
            const y = Math.random() * 512;
            const r = 4 + Math.random() * 14;
            ctx.globalAlpha = 0.28;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        }
        // Feine Grashalme & kleine Wildblumen
        ctx.globalAlpha = 0.7;
        for (let i = 0; i < 220; i++) {
            ctx.fillStyle = i % 3 === 0 ? '#fef08a' : (i % 3 === 1 ? '#f8fafc' : '#86efac');
            ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
        }
        ctx.globalAlpha = 1.0;
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(repeatX, repeatY);
        tex.anisotropy = 4;
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    }

    function initBus3D() {
        if (Bus3D.initialized) return;
        const vp = el('bus-3d-viewport');
        if (!vp || typeof THREE === 'undefined') return;

        Bus3D.initialized = true;
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x93c5fd);
        scene.fog = new THREE.FogExp2(0xc7e2f7, 0.0038);
        Bus3D.scene = scene;

        const w = vp.clientWidth || 880;
        const h = vp.clientHeight || 280;
        const camera = new THREE.PerspectiveCamera(58, w / h, 0.2, 480);
        Bus3D.camera = camera;

        const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
        renderer.setSize(w, h);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.outputEncoding = THREE.sRGBEncoding;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.06;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        vp.insertBefore(renderer.domElement, vp.firstChild);
        Bus3D.renderer = renderer;

        // Sky-Dome (folgt dem Bus in stepBus3D für nahtlosen Horizont!)
        const skyDome = new THREE.Mesh(
            new THREE.SphereGeometry(340, 24, 16),
            new THREE.MeshBasicMaterial({ map: createBusSkyTexture(), side: THREE.BackSide, fog: false })
        );
        scene.add(skyDome);
        Bus3D.skyDome = skyDome;

        // Warmes Bergisches Sonnenlicht + Himmel-/Wiesen-Umgebungslicht
        const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x2e5a27, 0.85);
        scene.add(hemi);
        const sun = new THREE.DirectionalLight(0xfff7ed, 1.1);
        sun.position.set(55, 85, 40);
        sun.castShadow = true;
        scene.add(sun);

        const maxZ = BUS_STOPS.length * STOP_SPACING + 90;
        const totalLen = maxZ + 80;
        const midZ = -maxZ * 0.45;

        // 18 weiße Wolken über dem Bergischen Land
        const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, transparent: true, opacity: 0.88, fog: false });
        for (let i = 0; i < 18; i++) {
            const cg = new THREE.Group();
            const sideOff = (i % 2 === 0 ? -1 : 1) * (18 + (i * 19) % 75);
            cg.position.set(sideOff, 42 + (i % 4) * 5.2, 40 - i * ((maxZ + 60) / 18));
            for (let p = 0; p < 4; p++) {
                const puff = new THREE.Mesh(new THREE.SphereGeometry(4.2 + (p % 2) * 1.8, 10, 8), cloudMat);
                puff.scale.set(1.6, 0.55, 1.0);
                puff.position.set((p - 1.5) * 4.4, (p % 2) * 0.9, (p % 2 - 0.5) * 1.6);
                cg.add(puff);
            }
            scene.add(cg);
        }

        // Bergisches Grasland mit prozeduraler Wiesen-Textur
        const ground = new THREE.Mesh(
            new THREE.PlaneGeometry(380, maxZ + 220),
            new THREE.MeshStandardMaterial({ map: createBergischGrassTexture(28, 72), roughness: 0.96 })
        );
        ground.rotation.x = -Math.PI / 2;
        ground.position.set(0, -0.05, midZ);
        ground.receiveShadow = true;
        scene.add(ground);

        // Realistische Asphalt-Straße mit Körnung, Reifenspuren & Markierungen
        const road = new THREE.Mesh(
            new THREE.PlaneGeometry(11.4, totalLen),
            new THREE.MeshStandardMaterial({ map: createAsphaltTexture(Math.round(totalLen / 18)), roughness: 0.84 })
        );
        road.rotation.x = -Math.PI / 2;
        road.position.set(0, 0.0, midZ);
        road.receiveShadow = true;
        scene.add(road);

        // Gepflasterte Gehwege & Granit-Bordsteine
        const walkTex = createSidewalkTexture(Math.round(totalLen / 5.5));
        const walkMat = new THREE.MeshStandardMaterial({ map: walkTex, roughness: 0.88 });
        const curbMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.82 });
        for (const sx of [-6.95, 6.95]) {
            const walk = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.18, totalLen), walkMat);
            walk.position.set(sx, 0.09, midZ);
            walk.receiveShadow = true;
            scene.add(walk);
            const curb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, totalLen), curbMat);
            curb.position.set(sx > 0 ? 5.72 : -5.72, 0.11, midZ);
            scene.add(curb);
        }

        // Silberne Metall-Leitplanken an Überlandabschnitten
        const railMetalMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.65, roughness: 0.35 });
        const railPostMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5, roughness: 0.5 });
        for (let z = -30; z >= -maxZ + 60; z -= 80) {
            const segIdx = Math.round(-z / 80);
            if (segIdx % 2 === 1) continue;
            for (const side of [-1, 1]) {
                const beam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 34), railMetalMat);
                beam.position.set(side * 8.35, 0.68, z - 28);
                scene.add(beam);
                for (let pz = z - 44; pz <= z - 12; pz += 6) {
                    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.82, 0.12), railPostMat);
                    post.position.set(side * 8.35, 0.41, pz);
                    scene.add(post);
                }
            }
        }

        // Realistische mehrteilige Bäume (Fichten/Tannen & Laubbäume) + Büsche + Bergische Hügel + Fachwerkhäuser
        const hillMats = [
            new THREE.MeshStandardMaterial({ color: 0x1e4620, roughness: 0.96 }),
            new THREE.MeshStandardMaterial({ color: 0x2d5a27, roughness: 0.96 }),
            new THREE.MeshStandardMaterial({ color: 0x365314, roughness: 0.96 })
        ];
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.92 });
        const pineMats = [
            new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.88 }),
            new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.86 }),
            new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.84 })
        ];
        const leafMats = [
            new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 }),
            new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.82 }),
            new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.86 })
        ];
        const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.4 });
        const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
        const whiteWallMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.82 });
        const timberMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.85 });
        const slateRoofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 });
        const shutterMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.6 });
        const winGlowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
        const chimneyMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.88 });

        const addRealisticPine = (tx, tz, sc = 1.0) => {
            const g = new THREE.Group();
            g.position.set(tx, 0, tz);
            g.scale.setScalar(sc);
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 2.2, 8), trunkMat);
            trunk.position.y = 1.1;
            trunk.castShadow = true;
            g.add(trunk);
            const tiers = [[2.1, 2.8, 2.6], [1.7, 2.5, 4.1], [1.3, 2.2, 5.4], [0.85, 1.9, 6.6]];
            tiers.forEach(([r, h, y], idx) => {
                const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), pineMats[idx % pineMats.length]);
                cone.position.y = y;
                cone.rotation.y = idx * 0.55;
                cone.castShadow = true;
                g.add(cone);
            });
            scene.add(g);
        };

        const addRealisticDeciduousTree = (tx, tz, sc = 1.0) => {
            const g = new THREE.Group();
            g.position.set(tx, 0, tz);
            g.scale.setScalar(sc);
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 3.0, 8), trunkMat);
            trunk.position.y = 1.5;
            trunk.castShadow = true;
            g.add(trunk);
            const puffs = [
                [0, 4.2, 0, 1.85], [-1.1, 3.8, 0.6, 1.35], [1.15, 3.9, -0.5, 1.4],
                [0.4, 4.8, 0.85, 1.25], [-0.55, 4.9, -0.8, 1.2], [0.0, 5.3, 0.0, 1.1]
            ];
            puffs.forEach(([px, py, pz, pr], idx) => {
                const cluster = new THREE.Mesh(new THREE.IcosahedronGeometry(pr, 1), leafMats[idx % leafMats.length]);
                cluster.position.set(px, py, pz);
                cluster.castShadow = true;
                g.add(cluster);
            });
            scene.add(g);
        };

        const addBush = (bx, bz, sc = 1.0) => {
            const bg = new THREE.Group();
            bg.position.set(bx, 0, bz);
            bg.scale.setScalar(sc);
            for (const [ox, oy, oz, r] of [[0, 0.48, 0, 0.68], [0.48, 0.38, 0.18, 0.5], [-0.45, 0.36, -0.15, 0.48]]) {
                const s = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), leafMats[Math.abs(Math.round(bx + ox)) % leafMats.length]);
                s.position.set(ox, oy, oz);
                bg.add(s);
            }
            scene.add(bg);
        };

        const addBergischHouse = (hx, hz, w, h, d, rotY = 0) => {
            const hg = new THREE.Group();
            hg.position.set(hx, 0, hz);
            hg.rotation.y = rotY;
            const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), whiteWallMat);
            body.position.y = h * 0.5;
            body.castShadow = true;
            body.receiveShadow = true;
            hg.add(body);
            // Schiefer-Satteldach
            const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, 3.0, 4), slateRoofMat);
            roof.position.y = h + 1.5;
            roof.rotation.y = Math.PI * 0.25;
            hg.add(roof);
            // Schornstein
            const chim = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.8, 0.65), chimneyMat);
            chim.position.set(w * 0.22, h + 1.9, -d * 0.15);
            hg.add(chim);
            // Fachwerk-Balken
            for (const by of [h * 0.33, h * 0.66, h - 0.14]) {
                const bar = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.2, d + 0.1), timberMat);
                bar.position.y = by;
                hg.add(bar);
            }
            for (const bx of [-w * 0.48, 0, w * 0.48]) {
                const vert = new THREE.Mesh(new THREE.BoxGeometry(0.2, h, d + 0.1), timberMat);
                vert.position.set(bx, h * 0.5, 0);
                hg.add(vert);
            }
            // Fenster mit grünen bergischen Schlagläden
            for (const fx of [-w * 0.28, w * 0.28]) {
                for (const fy of [h * 0.28, h * 0.62]) {
                    const shut = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.12, 0.08), shutterMat);
                    shut.position.set(fx, fy, d * 0.5 + 0.03);
                    hg.add(shut);
                    const win = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.98, 0.12), winGlowMat);
                    win.position.set(fx, fy, d * 0.5 + 0.06);
                    hg.add(win);
                }
            }
            scene.add(hg);
        };

        // Bäume, Büsche, Fachwerkhäuser, Hügel & Laternen entlang der gesamten 630→646 Strecke
        for (let z = 14; z >= -maxZ + 32; z -= 14) {
            const stopNear = Math.abs((-z) % STOP_SPACING) < 10;
            const prog = -z / maxZ; // 0 = CFG, 1 = Forsthaus
            const forestHeavy = prog > 0.58; // Lichtscheid / Toelleturm / Forsthaus dichter Nadelwald!
            for (const side of [-1, 1]) {
                const hash = Math.abs(Math.sin(z * 0.17 + side * 2.3));
                const tx = side * (10.2 + hash * 6.5);
                if (stopNear && side === 1 && Math.abs(tx) < 13) {
                    // Bush behind shelter instead of blocking sign
                    addBush(side * 12.2, z + 3, 1.0);
                } else if (forestHeavy || hash > 0.52) {
                    addRealisticPine(tx, z, 0.85 + (hash * 0.55));
                } else {
                    addRealisticDeciduousTree(tx, z, 0.88 + (hash * 0.35));
                }
                // Zweite Baumreihe weiter draußen für echten Waldeffekt
                if (forestHeavy || Math.abs(z) % 28 === 0) {
                    addRealisticPine(side * (19.5 + hash * 9), z - 5, 1.05 + hash * 0.5);
                }
                // Niedrige Sträucher am Straßenrand
                if (!stopNear && Math.abs(z) % 28 === 14) {
                    addBush(side * 9.0, z + 4, 0.9 + hash * 0.3);
                }

                // Bergische Fachwerkhäuser in den Wohngebieten (Taunusweg, Hahnerberg, Kapellen, Parkstraße)
                const houseZone = (z < -65 && z > -210) || (z < -430 && z > -530) || (z < -605 && z > -675);
                if (houseZone && !stopNear && Math.abs(z) % 42 === 0) {
                    const hx = side * 17.5;
                    const rotY = side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
                    addBergischHouse(hx, z, 7.2 + (hash * 2.2), 5.6 + (hash * 1.4), 5.4, rotY);
                }

                // Mehrschichtige rollende Bergische Hügel im Hintergrund
                if (Math.abs(z) % 56 === 0) {
                    const hill = new THREE.Mesh(
                        new THREE.SphereGeometry(28 + hash * 12, 12, 9),
                        hillMats[Math.abs(Math.round(z)) % hillMats.length]
                    );
                    hill.scale.set(1.3, 0.42 + hash * 0.16, 1.75);
                    hill.position.set(side * (56 + hash * 16), -3.5, z);
                    scene.add(hill);
                }

                // Straßenlaternen (alle 28m)
                if (Math.abs(z) % 28 === 0) {
                    const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 6.4, 7), poleMat);
                    lp.position.set(side * 6.45, 3.2, z + 4);
                    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.12, 0.14), poleMat);
                    arm.position.set(side * 5.9, 6.35, z + 4);
                    const lb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.12, 0.3), bulbMat);
                    lb.position.set(side * 5.65, 6.26, z + 4);
                    scene.add(lp, arm, lb);
                }
            }
        }

        // Alle 12 Wuppertaler Haltestellen + Zebrastreifen + Haltebuchten + detaillierte 3D-Wahrzeichen!
        const greenMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.4 });
        const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });
        const shelterGlass = new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.38, roughness: 0.15 });
        const bayMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.9 });
        const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
        const benchWoodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.78 });

        BUS_STOPS.forEach((st, idx) => {
            const sz = -idx * STOP_SPACING;
            // Rötliche Pflaster-Haltebucht rechts am Straßenrand
            const bay = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 15.0), bayMat);
            bay.rotation.x = -Math.PI / 2;
            bay.position.set(3.85, 0.015, sz);
            scene.add(bay);

            // Zebrastreifen (Crosswalk) hinter jeder Haltestelle
            for (let sx = -4.6; sx <= 4.6; sx += 1.15) {
                const zb = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 2.8), stripeMat);
                zb.rotation.x = -Math.PI / 2;
                zb.position.set(sx, 0.02, sz - 9.8);
                scene.add(zb);
            }

            // Leuchtende Haltezone rechts auf dem Asphalt
            const zoneCol = st.type === 'transfer' ? 0xf59e0b : (st.type === 'chess' ? 0x22c55e : 0x38bdf8);
            const zone = new THREE.Mesh(
                new THREE.PlaneGeometry(4.2, 13.5),
                new THREE.MeshBasicMaterial({ color: zoneCol, transparent: true, opacity: 0.3, side: THREE.DoubleSide })
            );
            zone.rotation.x = -Math.PI / 2;
            zone.position.set(3.2, 0.028, sz);
            scene.add(zone);

            // Detailliertes Wartehäuschen mit Stahlrahmen, Glaswänden, Sitzbank & Fahrplan
            const shRoof = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.18, 6.8), new THREE.MeshStandardMaterial({ color: zoneCol, roughness: 0.35, metalness: 0.3 }));
            shRoof.position.set(7.45, 2.95, sz);
            const shBack = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.75, 6.4), shelterGlass);
            shBack.position.set(8.6, 1.48, sz);
            const shSideN = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.75, 0.12), shelterGlass);
            shSideN.position.set(7.55, 1.48, sz - 3.2);
            const shBench = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.1, 3.8), benchWoodMat);
            shBench.position.set(8.15, 0.52, sz);
            const timetable = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 0.85), winGlowMat);
            timetable.position.set(8.5, 1.65, sz + 2.2);
            for (const pz of [sz - 3.2, sz, sz + 3.2]) {
                const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.95, 8), poleMat);
                post.position.set(8.6, 1.48, pz);
                scene.add(post);
            }
            const hPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 8), poleMat);
            hPole.position.set(6.2, 1.8, sz + 4.2);
            const hRing = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.14, 16), greenMat);
            hRing.rotation.x = Math.PI / 2; hRing.position.set(6.2, 3.6, sz + 4.2);
            const hCore = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.17, 16), yellowMat);
            hCore.rotation.x = Math.PI / 2; hCore.position.set(6.2, 3.6, sz + 4.2);
            scene.add(shRoof, shBack, shSideN, shBench, timetable, hPole, hRing, hCore);

            // Lesbares Haltestellenschild über der rechten Spur
            const signTex = createRoadBadge(
                st.type === 'transfer' ? '🔄 PARKSTRASSE' : (st.type === 'chess' ? '♟️ FORSTHAUS' : `🚏 ${st.short.toUpperCase()}`),
                st.type === 'transfer' ? 'UMSTIEG 630 ➔ 646!' : (st.type === 'chess' ? 'Ziel • Schachspiel!' : `Linie ${st.line}`),
                st.type === 'transfer' ? '#78350f' : (st.type === 'chess' ? '#064e3b' : '#0c4a6e'),
                st.type === 'transfer' ? '#facc15' : '#38bdf8',
                '#fef08a'
            );
            const signBoard = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.8, 0.18), new THREE.MeshBasicMaterial({ map: signTex }));
            signBoard.position.set(6.8, 5.2, sz + 4.2);
            scene.add(signBoard);

            // Aufgewertete Wahrzeichen pro besonderer Haltestelle
            if (st.landmark === 'cfg') {
                const cfgBox = new THREE.Mesh(new THREE.BoxGeometry(18, 9.8, 9.5), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.78 }));
                cfgBox.position.set(-17.5, 4.9, sz - 3);
                const stripe = new THREE.Mesh(new THREE.BoxGeometry(18.4, 0.65, 9.9), yellowMat);
                stripe.position.set(-17.5, 4.2, sz - 3);
                const winBand1 = new THREE.Mesh(new THREE.BoxGeometry(18.2, 1.5, 9.7), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.4 }));
                winBand1.position.set(-17.5, 2.5, sz - 3);
                const winBand2 = winBand1.clone();
                winBand2.position.y = 6.2;
                scene.add(cfgBox, stripe, winBand1, winBand2);
            } else if (st.landmark === 'watertower') {
                const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 3.0, 22, 16), new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.78 }));
                shaft.position.set(-20, 11, sz);
                const tank = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 4.9, 7.8, 20), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45 }));
                tank.position.set(-20, 24.2, sz);
                const band = new THREE.Mesh(new THREE.CylinderGeometry(5.92, 5.92, 1.25, 20), new THREE.MeshStandardMaterial({ color: 0x0284c7 }));
                band.position.set(-20, 24.6, sz);
                const rim = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.2, 0.55, 20), poleMat);
                rim.position.set(-20, 28.2, sz);
                scene.add(shaft, tank, band, rim);
            } else if (st.landmark === 'toelleturm') {
                const tBase = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.5, 3.2, 12), new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.88 }));
                tBase.position.set(-19, 1.6, sz);
                const tShaft = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.75, 26, 14), new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.84 }));
                tShaft.position.set(-19, 14.5, sz);
                const tBalc = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.0, 1.4, 14), new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.7 }));
                tBalc.position.set(-19, 27.6, sz);
                const tTop = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.5, 2.6, 14), new THREE.MeshStandardMaterial({ color: 0xb45309 }));
                tTop.position.set(-19, 29.4, sz);
                const tCap = new THREE.Mesh(new THREE.ConeGeometry(3.2, 4.8, 14), slateRoofMat);
                tCap.position.set(-19, 33.0, sz);
                scene.add(tBase, tShaft, tBalc, tTop, tCap);
            } else if (st.landmark === 'forsthaus') {
                addBergischHouse(-16.5, sz, 11.5, 6.2, 8.6, Math.PI * 0.5);
                addRealisticPine(-23.5, sz - 8, 1.35);
                addRealisticPine(-22.5, sz + 7, 1.25);
                addRealisticPine(14.5, sz - 6, 1.3);
                const fhArch = new THREE.Mesh(new THREE.BoxGeometry(13.5, 2.2, 0.3), new THREE.MeshBasicMaterial({ map: createRoadBadge('♟️ FORSTHAUS SCHACH', 'Endziel erreicht!', '#052e16', '#facc15', '#fef08a') }));
                fhArch.position.set(0, 6.2, sz - 6);
                scene.add(fhArch);
            } else if (st.landmark === 'transfer') {
                // Pflicht-Umstieg-Schranke über die Straße (verschwindet sobald Linie 646 aktiv!)
                const barrierGroup = new THREE.Group();
                const barPoleL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.6, 0.6), yellowMat);
                barPoleL.position.set(-5.8, 2.8, sz - 8.5);
                const barPoleR = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.6, 0.6), yellowMat);
                barPoleR.position.set(5.8, 2.8, sz - 8.5);
                const barCross = new THREE.Mesh(new THREE.BoxGeometry(12.2, 1.9, 0.25), new THREE.MeshBasicMaterial({ map: createRoadBadge('⛔ UMSTEIGEN AUF 646!', 'Linie 630 endet hier → Parkstraße', '#78350f', '#facc15', '#fef08a') }));
                barCross.position.set(0, 3.8, sz - 8.5);
                const barGate = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.55, 0.4), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
                barGate.position.set(0, 1.45, sz - 8.5);
                barrierGroup.add(barPoleL, barPoleR, barCross, barGate);
                scene.add(barrierGroup);
                Bus3D.barrier630 = barrierGroup;

                // Wartender goldener Bus 646 links an der Umsteigehaltestelle
                const parked646 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.8, 9.2), new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35 }));
                parked646.position.set(-10.5, 1.4, sz);
                scene.add(parked646);
            }
        });

        // Sammelbare goldene WSW-Münzen zwischen den Haltestellen
        const coinGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.16, 16);
        const coinMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.45, metalness: 0.75, roughness: 0.25 });
        for (let i = 0; i < BUS_STOPS.length - 1; i++) {
            const laneX = [-2.6, 0.0, 2.6][i % 3];
            for (const f of [0.3, 0.55, 0.75]) {
                const cm = new THREE.Mesh(coinGeo, coinMat);
                cm.rotation.x = Math.PI / 2;
                cm.position.set(laneX, 1.25, -(i + f) * STOP_SPACING);
                scene.add(cm);
                Bus3D.coins.push({ mesh: cm, collected: false });
            }
        }

        // 5 detaillierte KI-Verkehrsautos mit Rädern, Scheiben & Lichtern!
        const carCols = [0xef4444, 0x3b82f6, 0x22c55e, 0xa855f7, 0xf97316];
        const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });
        const hubMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.6, roughness: 0.3 });
        const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.7 });
        const headLightMat = new THREE.MeshBasicMaterial({ color: 0xfefce8 });
        const tailLightMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
        for (let i = 0; i < 5; i++) {
            const cg = new THREE.Group();
            const cb = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.78, 4.2), new THREE.MeshStandardMaterial({ color: carCols[i], roughness: 0.35, metalness: 0.3 }));
            cb.position.y = 0.68;
            cb.castShadow = true;
            const ct = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.64, 2.2), glassMat);
            ct.position.set(0, 1.32, -0.15);
            const roof = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.1, 2.0), new THREE.MeshStandardMaterial({ color: carCols[i], roughness: 0.35 }));
            roof.position.set(0, 1.66, -0.15);
            cg.add(cb, ct, roof);
            // 4 Räder mit Felgen
            for (const wx of [-0.94, 0.94]) {
                for (const wz of [-1.25, 1.25]) {
                    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 12), tireMat);
                    wh.rotation.z = Math.PI / 2;
                    wh.position.set(wx, 0.36, wz);
                    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.28, 8), hubMat);
                    hub.rotation.z = Math.PI / 2;
                    hub.position.set(wx, 0.36, wz);
                    cg.add(wh, hub);
                }
            }
            // Scheinwerfer & Rücklichter
            for (const lx of [-0.62, 0.62]) {
                const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.08), headLightMat);
                hl.position.set(lx, 0.74, -2.11);
                const tl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.08), tailLightMat);
                tl.position.set(lx, 0.74, 2.11);
                cg.add(hl, tl);
            }
            const lane = i % 2 === 0 ? -3.2 : 0.2;
            const startZ = -60 - i * 160;
            cg.position.set(lane, 0, startZ);
            scene.add(cg);
            Bus3D.traffic.push({ group: cg, speed: 6 + (i % 3) * 2.5, baseLane: lane });
        }

        // Spieler-Bus (erst Fallback, dann echtes Blender-WSW_Bus-Modell!)
        Bus3D.busRoot = new THREE.Group();
        Bus3D.busRoot.position.set(Bus3D.x, 0, Bus3D.z);
        Bus3D.busRoot.add(buildProceduralBusFallback());
        scene.add(Bus3D.busRoot);
        loadBlenderBusIntoBus3D();

        // ResizeObserver für scharfe Darstellung
        if (typeof ResizeObserver === 'function') {
            Bus3D.resizeObs = new ResizeObserver(() => {
                if (!Bus3D.renderer || !Bus3D.camera) return;
                const nw = vp.clientWidth || 880;
                const nh = vp.clientHeight || 280;
                Bus3D.camera.aspect = nw / nh;
                Bus3D.camera.updateProjectionMatrix();
                Bus3D.renderer.setSize(nw, nh);
            });
            Bus3D.resizeObs.observe(vp);
        }
    }

    function updateBus3DHud() {
        const spdEl = el('bus3d-speed');
        const nextEl = el('bus3d-next-stop');
        const coinEl = el('bus3d-coins');
        const camBtn = el('btn-bus3d-cam');
        if (spdEl) spdEl.textContent = `${Math.round(Math.abs(Bus3D.speed) * 3.6)} km/h`;
        if (coinEl) coinEl.textContent = `🪙 ${Bus3D.coinCount}`;
        if (camBtn) camBtn.textContent = Bus3D.camMode === 'chase' ? '🎥 Verfolger' : '🚘 Cockpit';
        if (nextEl) {
            const nearestIdx = Math.max(0, Math.min(BUS_STOPS.length - 1, Math.round(-Bus3D.z / STOP_SPACING)));
            const targetIdx = busState.line === '630'
                ? Math.min(8, nearestIdx < BUS_STOPS.length - 1 && -Bus3D.z > nearestIdx * STOP_SPACING + 12 ? nearestIdx + 1 : nearestIdx)
                : Math.min(BUS_STOPS.length - 1, nearestIdx < BUS_STOPS.length - 1 && -Bus3D.z > nearestIdx * STOP_SPACING + 12 ? nearestIdx + 1 : nearestIdx);
            const dist = Math.max(0, Math.round(Math.abs(-Bus3D.z - targetIdx * STOP_SPACING)));
            nextEl.textContent = `Halt: ${BUS_STOPS[targetIdx].short} (${dist}m)`;
        }
    }

    function stepBus3D(now) {
        if (!Bus3D.running) return;
        Bus3D.rafId = requestAnimationFrame(stepBus3D);
        const dt = Math.min(0.05, ((now - (Bus3D.lastTs || now)) / 1000) || 0.016);
        Bus3D.lastTs = now;
        if (Bus3D.transferWarningCooldown > 0) Bus3D.transferWarningCooldown -= dt;
        if (Bus3D.honkCooldown > 0) Bus3D.honkCooldown -= dt;

        // Autopilot (bei Klick auf Perlschnur / Vor- & Zurück-Button)
        if (Bus3D.autoTargetZ !== null) {
            const diff = Bus3D.autoTargetZ - Bus3D.z;
            if (Math.abs(diff) < 1.5) {
                Bus3D.z = Bus3D.autoTargetZ;
                Bus3D.x += (2.8 - Bus3D.x) * Math.min(1, dt * 6);
                Bus3D.speed = 0;
                const arrivedIdx = Bus3D.autoTargetIdx;
                Bus3D.autoTargetZ = null;
                Bus3D.autoTargetIdx = null;
                busState.driving = false;
                if (arrivedIdx !== null && arrivedIdx !== busState.stopIdx) {
                    busState.stopIdx = arrivedIdx;
                    onBusArrivedStop(arrivedIdx);
                } else {
                    renderBusUI();
                }
            } else {
                const dir = Math.sign(diff);
                const spd = Math.min(95, Math.max(22, Math.abs(diff) * 2.2));
                Bus3D.z += dir * spd * dt;
                Bus3D.x += (2.8 - Bus3D.x) * Math.min(1, dt * 5);
                Bus3D.speed = dir * 16;
            }
        } else {
            // Manuelle Steuerung!
            if (Bus3D.controls.gas) {
                Bus3D.speed = Math.min(22, Bus3D.speed + 24 * dt);
            } else if (Bus3D.controls.brake) {
                Bus3D.speed = Math.max(-10, Bus3D.speed - 28 * dt);
            } else {
                Bus3D.speed *= Math.pow(0.25, dt);
                if (Math.abs(Bus3D.speed) < 0.15) Bus3D.speed = 0;
            }

            let steer = 0;
            if (Bus3D.controls.left) steer -= 1;
            if (Bus3D.controls.right) steer += 1;
            const steerFactor = Math.min(1, Math.abs(Bus3D.speed) / 4 + 0.35);
            Bus3D.steerVel += (steer * 6.5 * steerFactor - Bus3D.steerVel) * Math.min(1, dt * 10);
            Bus3D.x = Math.max(-4.1, Math.min(4.1, Bus3D.x + Bus3D.steerVel * dt));
            Bus3D.z -= Bus3D.speed * dt;

            // Streckenbegrenzungen
            const minZ = -(BUS_STOPS.length - 1) * STOP_SPACING;
            if (Bus3D.z > 8) { Bus3D.z = 8; Bus3D.speed = 0; }
            if (Bus3D.z < minZ - 4) { Bus3D.z = minZ - 4; Bus3D.speed = 0; }

            // PFLICHT-UMSTIEG-SCHRANKE an Parkstraße (z = -640)
            const parkZ = -8 * STOP_SPACING;
            if (busState.line === '630' && Bus3D.z < parkZ - 1.5) {
                Bus3D.z = parkZ - 1.5;
                Bus3D.speed = 0;
                if (Bus3D.transferWarningCooldown <= 0) {
                    Bus3D.transferWarningCooldown = 3.0;
                    playSfx('error');
                    showBusAnnouncement('⚠️ Halt! Linie 630 fährt Richtung Ronsdorf. Steige an der Parkstraße in die Linie 646 um!', true);
                }
            }
            if (busState.line === '646' && Bus3D.z > parkZ + 2.0) {
                Bus3D.z = parkZ + 2.0;
                Bus3D.speed = 0;
                if (Bus3D.transferWarningCooldown <= 0) {
                    Bus3D.transferWarningCooldown = 3.0;
                    playSfx('error');
                    showBusAnnouncement('⚠️ Du sitzt in Linie 646! Steige an der Parkstraße zurück in Linie 630 um, um ans CFG zu fahren.', true);
                }
            }

            // Automatische Haltestellen-Erkennung beim Vorbeifahren/Halten
            const nearest = Math.max(0, Math.min(BUS_STOPS.length - 1, Math.round(-Bus3D.z / STOP_SPACING)));
            if (nearest !== busState.stopIdx && Math.abs(-Bus3D.z - nearest * STOP_SPACING) < 11) {
                const allowed = (busState.line === '630' && nearest <= 8) || (busState.line === '646' && nearest >= 8);
                if (allowed) {
                    busState.stopIdx = nearest;
                    onBusArrivedStop(nearest);
                }
            }
        }

        // Bus transform + sanfte Federung + Sky-Dome folgt Bus
        if (Bus3D.busRoot) {
            Bus3D.busRoot.position.x = Bus3D.x;
            Bus3D.busRoot.position.z = Bus3D.z;
            Bus3D.busRoot.position.y = Math.abs(Bus3D.speed) > 0.5 ? Math.sin(now * 0.018) * 0.05 : 0;
            Bus3D.busRoot.rotation.z = -Bus3D.steerVel * 0.018;
            Bus3D.busRoot.rotation.y = -Bus3D.steerVel * 0.025;
        }
        if (Bus3D.skyDome) {
            Bus3D.skyDome.position.z = Bus3D.z;
        }

        // Münzen drehen & einsammeln
        for (const c of Bus3D.coins) {
            if (c.collected) continue;
            c.mesh.rotation.z += dt * 2.8;
            if (Math.abs(c.mesh.position.z - Bus3D.z) < 5.0 && Math.abs(c.mesh.position.x - Bus3D.x) < 2.2) {
                c.collected = true;
                c.mesh.visible = false;
                Bus3D.coinCount += 1;
                awardPoints(10, 'WSW-Bus Münze gesammelt!');
                playSfx('success');
            }
        }

        // KI-Verkehr bewegen + sanfter Rempler-Schutz
        for (const car of Bus3D.traffic) {
            car.group.position.z += car.speed * dt * (car.baseLane < 0 ? 1 : -1);
            if (car.group.position.z > 20) car.group.position.z = -BUS_STOPS.length * STOP_SPACING + 40;
            if (car.group.position.z < -BUS_STOPS.length * STOP_SPACING) car.group.position.z = -20;
            if (Math.abs(car.group.position.z - Bus3D.z) < 6.4 && Math.abs(car.group.position.x - Bus3D.x) < 2.15) {
                Bus3D.speed *= -0.25;
                Bus3D.x += Bus3D.x >= car.group.position.x ? 0.8 : -0.8;
                window.bus3DHonk();
            }
        }

        // Kamera aktualisieren
        if (Bus3D.camMode === 'cockpit') {
            // Direkt vor der Frontscheibe des Blender-Busses (freie Panoramasicht nach vorne!)
            Bus3D.camera.position.set(Bus3D.x, 2.45, Bus3D.z - 5.25);
            Bus3D.camera.lookAt(Bus3D.x * 0.85, 2.05, Bus3D.z - 42);
        } else {
            Bus3D.camera.position.set(Bus3D.x * 0.72, 6.2, Bus3D.z + 14.5);
            Bus3D.camera.lookAt(Bus3D.x * 0.6, 2.1, Bus3D.z - 22);
        }

        Bus3D.renderer.render(Bus3D.scene, Bus3D.camera);
        updateBus3DHud();
    }

    function onBusArrivedStop(idx) {
        const st = BUS_STOPS[idx];
        if (!st) return;
        if (st.type === 'info' && st.bonusPts && !busState.completed[idx]) {
            markStopCompleted(idx, st.bonusPts, `Entdeckt: ${st.name}`);
        }
        if (idx === 8 && busState.line === '630') {
            showBusAnnouncement('🔄 Haltestelle Parkstraße erreicht! Steige hier in die Linie 646 Richtung Forsthaus um!', true);
        } else if (idx === 11) {
            showBusAnnouncement('🏁 Endziel Forsthaus erreicht! Öffne das Schachspiel unten!', false);
        }
        renderBusUI();
    }

    window.bus3DSetControl = function (key, isDown) {
        Bus3D.controls[key] = !!isDown;
        if (isDown && Bus3D.autoTargetZ !== null) {
            Bus3D.autoTargetZ = null;
            Bus3D.autoTargetIdx = null;
            busState.driving = false;
        }
    };

    window.bus3DToggleCamera = function () {
        Bus3D.camMode = Bus3D.camMode === 'chase' ? 'cockpit' : 'chase';
        playSfx('click');
        updateBus3DHud();
    };

    window.bus3DHonk = function () {
        if (Bus3D.honkCooldown > 0) return;
        Bus3D.honkCooldown = 0.55;
        try {
            const ac = new (window.AudioContext || window.webkitAudioContext)();
            const o1 = ac.createOscillator(), o2 = ac.createOscillator();
            const g = ac.createGain();
            o1.frequency.value = 340; o2.frequency.value = 425;
            o1.type = 'sawtooth'; o2.type = 'sawtooth';
            g.gain.setValueAtTime(0.06, ac.currentTime);
            g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.28);
            o1.connect(g); o2.connect(g); g.connect(ac.destination);
            o1.start(); o2.start(); o1.stop(ac.currentTime + 0.29); o2.stop(ac.currentTime + 0.29);
        } catch (e) {}
    };

    window.bus3DParkAtNearest = function () {
        const nearest = Math.max(0, Math.min(BUS_STOPS.length - 1, Math.round(-Bus3D.z / STOP_SPACING)));
        const clamped = busState.line === '630' ? Math.min(8, nearest) : Math.max(8, nearest);
        window.busJumpToStop(clamped);
    };

    window.Bus3DInput = {
        onKeyDown: (code, repeat) => {
            if (code === 'KeyW' || code === 'ArrowUp') window.bus3DSetControl('gas', true);
            else if (code === 'KeyS' || code === 'ArrowDown') window.bus3DSetControl('brake', true);
            else if (code === 'KeyA' || code === 'ArrowLeft') window.bus3DSetControl('left', true);
            else if (code === 'KeyD' || code === 'ArrowRight') window.bus3DSetControl('right', true);
            else if (code === 'KeyC' && !repeat) window.bus3DToggleCamera();
            else if (code === 'KeyH' && !repeat) window.bus3DHonk();
        },
        onKeyUp: (code) => {
            if (code === 'KeyW' || code === 'ArrowUp') window.bus3DSetControl('gas', false);
            else if (code === 'KeyS' || code === 'ArrowDown') window.bus3DSetControl('brake', false);
            else if (code === 'KeyA' || code === 'ArrowLeft') window.bus3DSetControl('left', false);
            else if (code === 'KeyD' || code === 'ArrowRight') window.bus3DSetControl('right', false);
        }
    };

    function stopBlitzTimer() {
        if (busState.blitzTimer) {
            clearInterval(busState.blitzTimer);
            busState.blitzTimer = null;
        }
        busState.blitzActive = false;
    }

    function showBusAnnouncement(msg, isWarning = true) {
        const box = el('bus-announcement');
        if (!box) return;
        box.textContent = msg;
        box.className = isWarning
            ? 'absolute bottom-14 left-3 right-3 px-3 py-2 rounded-xl bg-amber-950/95 border border-amber-400 text-amber-200 text-xs font-bold shadow-lg text-center z-20'
            : 'absolute bottom-14 left-3 right-3 px-3 py-2 rounded-xl bg-emerald-950/95 border border-emerald-400 text-emerald-200 text-xs font-bold shadow-lg text-center z-20';
        box.classList.remove('hidden');
        if (busState.announceTimer) clearTimeout(busState.announceTimer);
        busState.announceTimer = setTimeout(() => {
            if (box) box.classList.add('hidden');
        }, 4200);
    }

    window.openBusModal = function () {
        const modal = el('bus-modal');
        if (!modal) return;
        modal.classList.remove('hidden');
        initBus3D();
        applyBusLineColor();
        renderBusUI();
        Bus3D.running = true;
        Bus3D.lastTs = performance.now();
        if (Bus3D.rafId) cancelAnimationFrame(Bus3D.rafId);
        Bus3D.rafId = requestAnimationFrame(stepBus3D);
    };

    window.closeBusModal = function () {
        stopBlitzTimer();
        Bus3D.running = false;
        Bus3D.controls = { gas: false, brake: false, left: false, right: false };
        if (Bus3D.rafId) {
            cancelAnimationFrame(Bus3D.rafId);
            Bus3D.rafId = null;
        }
        busState.driving = false;
        const modal = el('bus-modal');
        if (modal) modal.classList.add('hidden');
    };

    function markStopCompleted(idx, pts, msg) {
        if (!busState.completed[idx]) {
            busState.completed[idx] = true;
            if (pts > 0) awardPoints(pts, msg || `Haltestelle ${BUS_STOPS[idx].short}`);
            playSfx('success');
        }
    }

    function updateBusHeader() {
        const badge = el('bus-line-badge');
        const sub = el('bus-route-subtitle');
        const pill = el('bus-score-pill');
        if (badge) {
            badge.textContent = busState.line;
            badge.className = busState.line === '630'
                ? 'px-2.5 py-1 rounded-full bg-sky-600 text-white font-mono font-extrabold text-sm shadow'
                : 'px-2.5 py-1 rounded-full bg-amber-500 text-slate-950 font-mono font-extrabold text-sm shadow';
        }
        if (sub) {
            sub.textContent = busState.line === '630'
                ? '3D-Busfahrspiel • Linie 630 Richtung Parkstraße (Umstieg auf 646 nötig!)'
                : '3D-Busfahrspiel • Linie 646 Richtung Toelleturm / Forsthaus (Schachspiel!)';
        }
        if (pill) {
            pill.textContent = `⭐ ${Object.keys(busState.completed).length}/${BUS_STOPS.length} Halte`;
        }
    }

    function renderBusStrip() {
        const strip = el('bus-stops-strip');
        if (!strip) return;
        strip.innerHTML = '';
        BUS_STOPS.forEach((st, idx) => {
            const isActive = idx === busState.stopIdx;
            const isDone = !!busState.completed[idx];
            const isTransfer = st.type === 'transfer';
            const isChess = st.type === 'chess';
            const wrongLine = (busState.line === '630' && idx > 8) || (busState.line === '646' && idx < 8);
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.onclick = () => window.busJumpToStop(idx);
            let cls = 'shrink-0 px-2.5 py-1.5 text-[10px] font-mono font-bold border transition cursor-pointer flex items-center gap-1 ';
            if (isActive) cls += 'bg-white text-slate-950 border-white shadow scale-105';
            else if (isTransfer) cls += 'bg-amber-900/80 text-amber-200 border-amber-400 hover:bg-amber-800';
            else if (isChess) cls += 'bg-emerald-900/80 text-emerald-200 border-emerald-400 hover:bg-emerald-800';
            else if (wrongLine) cls += 'bg-slate-900/80 text-slate-500 border-slate-700 hover:border-amber-500/60';
            else if (idx < 8) cls += 'bg-sky-950/90 text-sky-200 border-sky-500/40 hover:border-sky-300';
            else cls += 'bg-emerald-950/90 text-emerald-200 border-emerald-500/40 hover:border-emerald-300';
            const icon = isTransfer ? '🔄' : (isChess ? '♟️' : (st.type !== 'info' && st.type !== 'start' ? '🎮' : '●'));
            btn.className = cls;
            btn.textContent = `${isDone ? '✓ ' : ''}${icon} ${st.short}`;
            strip.appendChild(btn);
        });
    }

    function updateBusControls() {
        const prevBtn = el('btn-bus-prev');
        const nextBtn = el('btn-bus-next');
        const trBtn = el('btn-bus-transfer');
        if (prevBtn) prevBtn.disabled = busState.stopIdx === 0;
        if (nextBtn) {
            nextBtn.disabled = busState.stopIdx === BUS_STOPS.length - 1;
            if (busState.stopIdx === 8 && busState.line === '630') {
                nextBtn.textContent = '⚠ Weiter (Umstieg nötig!)';
                nextBtn.className = 'px-3 py-2 bg-amber-800 hover:bg-amber-700 text-amber-100 border border-amber-400 text-xs font-bold cursor-pointer';
            } else {
                nextBtn.textContent = 'Nächste Haltestelle ➡';
                nextBtn.className = 'px-3 py-2 bg-sky-600 hover:bg-sky-500 disabled:opacity-35 text-white border border-sky-300/60 text-xs font-bold cursor-pointer';
            }
        }
        if (trBtn) {
            if (busState.stopIdx === 8) {
                trBtn.classList.remove('hidden');
                trBtn.textContent = busState.line === '630'
                    ? '🔄 Umsteigen: Linie 630 ➔ Linie 646'
                    : '🔄 Rück-Umstieg: Linie 646 ➔ Linie 630';
            } else {
                trBtn.classList.add('hidden');
            }
        }
    }

    window.busMoveStep = function (delta) {
        const target = busState.stopIdx + delta;
        if (target < 0 || target >= BUS_STOPS.length) return;
        window.busJumpToStop(target);
    };

    window.busJumpToStop = function (idx) {
        if (busState.line === '630' && idx > 8) {
            playSfx('error');
            showBusAnnouncement(
                busState.stopIdx === 8
                    ? '⚠️ Halt! Linie 630 fährt Richtung Ronsdorf, nicht zum Forsthaus. Steige an der Parkstraße in die Linie 646 um!'
                    : '⚠️ Mit Linie 630 kommst du nur bis zur Parkstraße! Fahre erst zur Parkstraße und steige in die Linie 646 um.',
                true
            );
            return;
        }
        if (busState.line === '646' && idx < 8) {
            playSfx('error');
            showBusAnnouncement('⚠️ Mit Linie 646 kannst du nicht direkt ans CFG fahren – steige an der Parkstraße zurück in die Linie 630 um!', true);
            return;
        }
        stopBlitzTimer();
        playSfx('click');
        busState.driving = true;
        Bus3D.autoTargetIdx = idx;
        Bus3D.autoTargetZ = -idx * STOP_SPACING;
    };

    window.busTransferLine = function () {
        if (busState.stopIdx !== 8) return;
        stopBlitzTimer();
        const nextLine = busState.line === '630' ? '646' : '630';
        busState.line = nextLine;
        applyBusLineColor();
        markStopCompleted(8, 50, 'Erfolgreich an der Parkstraße umgestiegen!');
        showBusAnnouncement(
            nextLine === '646'
                ? '✅ Umstieg geschafft! Dein 3D-Bus ist jetzt die goldene Linie 646! Weiter über Toelleturm zum Forsthaus!'
                : '✅ Du sitzt wieder im blauen WSW Bus 630! Zurück Richtung Schulzentrum Süd (CFG)!',
            false
        );
        playSfx('success');
        renderBusUI();
    };

    // ------------------------------------------------------------------------
    // Haltestellen-Panel & 4 Schüler-Minispiele (unverändert spielbar!)
    // ------------------------------------------------------------------------
    function renderBusUI() {
        updateBusHeader();
        renderBusStrip();
        updateBusControls();

        const panel = el('bus-stop-panel');
        if (!panel) return;
        const st = BUS_STOPS[busState.stopIdx];

        if (st.type === 'start') {
            panel.innerHTML = `
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h3 class="text-base font-extrabold text-white">🏫 Start: ${st.name}</h3>
                        <p class="text-xs text-slate-300 mt-1">${st.desc}</p>
                        <p class="text-[11px] font-mono text-amber-300 mt-1">🗺️ Route: 630 bis <b>Parkstraße</b> ➔ 🔄 Umstieg in <b>646</b> ➔ <b>Forsthaus (Schach!)</b></p>
                    </div>
                    <button type="button" onclick="busMoveStep(1)" class="px-4 py-2.5 bg-sky-600 hover:bg-sky-500 text-white font-bold text-sm cursor-pointer shrink-0">🚌 Autopilot: Losfahren</button>
                </div>`;
        } else if (st.type === 'info') {
            panel.innerHTML = `
                <div class="flex flex-col gap-2">
                    <h3 class="text-base font-extrabold text-white">📍 ${st.name} <span class="text-xs font-mono text-emerald-300 ml-1">(+${st.bonusPts} Entdecker-Pkt.)</span></h3>
                    <div class="bg-slate-950/80 border border-emerald-500/40 rounded-lg p-3 text-sm text-emerald-100">💡 ${st.fact}</div>
                </div>`;
        } else if (st.type === 'transfer') {
            const is630 = busState.line === '630';
            panel.innerHTML = `
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h3 class="text-base font-extrabold text-amber-300">🔄 Umsteigehaltestelle: ${st.name}</h3>
                        <p class="text-xs text-slate-200 mt-1">${is630
                            ? 'Achtung: Die <b>Linie 630</b> endet für uns hier (fährt weiter Richtung Ronsdorf). Steige jetzt in die <b>Linie 646</b> um, damit die Schranke aufgeht!'
                            : 'Du sitzt in der goldenen <b>Linie 646</b>! Weiter zum Toelleturm & Forsthaus – oder hier zurück in die blaue 630 umsteigen.'}</p>
                    </div>
                    <button type="button" onclick="busTransferLine()" class="px-4 py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm shadow-lg cursor-pointer shrink-0">${is630 ? '🔄 Jetzt in 646 umsteigen!' : '🔄 Zurück in 630 umsteigen!'}</button>
                </div>`;
        } else if (st.type === 'chess') {
            panel.innerHTML = `
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h3 class="text-lg font-extrabold text-emerald-300">🏁 Ziel erreicht: ${st.name}!</h3>
                        <p class="text-xs sm:text-sm text-slate-200 mt-1">${st.desc}</p>
                        <div class="flex flex-wrap gap-1.5 mt-2 text-[11px] font-mono">
                            <span class="px-2 py-0.5 rounded-full bg-indigo-900 text-cyan-200 border border-cyan-400/50">♾️ Gojo</span>
                            <span class="px-2 py-0.5 rounded-full bg-amber-900 text-amber-200 border border-amber-500/50">🦦 Dotter</span>
                            <span class="px-2 py-0.5 rounded-full bg-rose-900 text-rose-200 border border-rose-400/50">🦈 Stockfish 19</span>
                        </div>
                    </div>
                    <button type="button" onclick="openChessModal()" class="px-5 py-3.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm sm:text-base shadow-xl cursor-pointer shrink-0">♟️ Schachspiel starten!</button>
                </div>`;
        } else if (st.type === 'math_blitz') {
            renderBlitzPanel(panel);
        } else if (st.type === 'quiz') {
            renderQuizPanel(panel);
        } else if (st.type === 'memory') {
            renderMemoryPanel(panel);
        } else if (st.type === 'sequences') {
            renderSequencesPanel(panel);
        }
    }

    // --- Minispiel 1: Kopfrechen-Blitz (Hahnerberg) ---
    function nextBlitzQuestion() {
        const ops = ['+', '-', '×'];
        const op = ops[Math.floor(Math.random() * ops.length)];
        let a, b, ans;
        if (op === '+') { a = 4 + Math.floor(Math.random() * 25); b = 3 + Math.floor(Math.random() * 20); ans = a + b; }
        else if (op === '-') { a = 15 + Math.floor(Math.random() * 35); b = 3 + Math.floor(Math.random() * 14); ans = a - b; }
        else { a = 2 + Math.floor(Math.random() * 9); b = 2 + Math.floor(Math.random() * 9); ans = a * b; }
        const opts = new Set([ans]);
        while (opts.size < 4) {
            const delta = (Math.floor(Math.random() * 5) + 1) * (Math.random() < 0.5 ? 1 : -1);
            if (ans + delta >= 0) opts.add(ans + delta);
        }
        busState.blitzCurrent = { text: `${a} ${op} ${b} = ?`, ans, opts: Array.from(opts).sort(() => Math.random() - 0.5) };
    }

    function renderBlitzPanel(panel) {
        if (!busState.blitzActive && busState.blitzLeft === 30) {
            panel.innerHTML = `<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3"><div><h3 class="text-base font-extrabold text-sky-300">⏱️ Hahnerberg: Kopfrechen-Blitz (30 Sek.)</h3><p class="text-xs text-slate-300 mt-1">Löse in 30 Sekunden so viele Plus-, Minus- und Mal-Aufgaben wie möglich!</p></div><button type="button" onclick="busStartBlitz()" class="px-4 py-2.5 bg-sky-600 hover:bg-sky-500 text-white font-bold text-sm cursor-pointer">▶ Blitz starten!</button></div>`;
            return;
        }
        if (!busState.blitzActive && busState.blitzLeft <= 0) {
            panel.innerHTML = `<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3"><div><h3 class="text-base font-extrabold text-emerald-300">🏁 Zeit um! ${busState.blitzScore} richtige Aufgaben!</h3><p class="text-xs text-slate-300 mt-1">Starkes Kopfrechnen am Hahnerberg!</p></div><button type="button" onclick="busStartBlitz()" class="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs cursor-pointer">🔄 Nochmal</button></div>`;
            return;
        }
        const q = busState.blitzCurrent;
        panel.innerHTML = `<div class="flex flex-col gap-3"><div class="flex items-center justify-between text-xs font-mono"><span class="text-sky-300 font-bold">⏱️ Zeit: ${busState.blitzLeft}s</span><span class="text-emerald-300 font-bold">✅ Treffer: ${busState.blitzScore}</span><span class="text-amber-300 font-bold">🔥 Serie: ${busState.blitzStreak}</span></div><div class="text-center text-2xl sm:text-3xl font-mono font-extrabold text-white bg-slate-950 rounded-xl py-3 border border-sky-500/40">${q.text}</div><div class="grid grid-cols-2 sm:grid-cols-4 gap-2">${q.opts.map(o => `<button type="button" onclick="busAnswerBlitz(${o})" class="py-2.5 bg-slate-700 hover:bg-sky-600 text-white font-mono font-bold text-lg cursor-pointer transition">${o}</button>`).join('')}</div></div>`;
    }

    window.busStartBlitz = function () {
        stopBlitzTimer();
        busState.blitzLeft = 30; busState.blitzScore = 0; busState.blitzStreak = 0; busState.blitzActive = true;
        nextBlitzQuestion(); renderBusUI();
        busState.blitzTimer = setInterval(() => {
            busState.blitzLeft -= 1;
            if (busState.blitzLeft <= 0) {
                stopBlitzTimer(); busState.blitzLeft = 0;
                markStopCompleted(2, Math.max(30, busState.blitzScore * 20), `Hahnerberg Kopfrechen-Blitz: ${busState.blitzScore} richtig!`);
            }
            const panel = el('bus-stop-panel');
            if (panel && busState.stopIdx === 2) renderBlitzPanel(panel);
        }, 1000);
    };

    window.busAnswerBlitz = function (val) {
        if (!busState.blitzActive || !busState.blitzCurrent) return;
        if (val === busState.blitzCurrent.ans) { busState.blitzScore += 1; busState.blitzStreak += 1; playSfx('success'); }
        else { busState.blitzStreak = 0; playSfx('error'); }
        nextBlitzQuestion();
        const panel = el('bus-stop-panel');
        if (panel) renderBlitzPanel(panel);
    };

    // --- Minispiel 2: Natur & Wuppertal Quiz (Station Natur und Umwelt) ---
    function renderQuizPanel(panel) {
        if (busState.quizDone) {
            panel.innerHTML = `<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3"><div><h3 class="text-base font-extrabold text-emerald-300">🌿 Quiz geschafft! ${busState.quizScore}/${NATURE_QUIZ.length} richtig!</h3><p class="text-xs text-slate-300 mt-1">Du kennst dich super mit Wuppertal und der Natur aus!</p></div><button type="button" onclick="busResetQuiz()" class="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer">🔄 Nochmal spielen</button></div>`;
            return;
        }
        const item = NATURE_QUIZ[busState.quizIdx];
        panel.innerHTML = `<div class="flex flex-col gap-2.5"><div class="flex items-center justify-between text-xs font-mono"><span class="text-emerald-300 font-bold">🌿 Natur- &amp; Wuppertal-Quiz (${busState.quizIdx + 1}/${NATURE_QUIZ.length})</span><span class="text-amber-300 font-bold">Punkte: ${busState.quizScore}</span></div><div class="text-sm sm:text-base font-bold text-white bg-slate-950 rounded-xl p-3 border border-emerald-500/40">${item.q}</div><div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${item.opts.map((opt, oi) => `<button type="button" onclick="busAnswerQuiz(${oi})" class="text-left px-3 py-2.5 bg-slate-700 hover:bg-emerald-600 text-white font-bold text-xs sm:text-sm cursor-pointer transition">${opt}</button>`).join('')}</div></div>`;
    }

    window.busAnswerQuiz = function (choice) {
        const item = NATURE_QUIZ[busState.quizIdx];
        if (choice === item.a) { busState.quizScore += 1; playSfx('success'); showBusAnnouncement(`✅ Richtig! ${item.info}`, false); }
        else { playSfx('error'); showBusAnnouncement(`❌ Nicht ganz – richtig wäre: ${item.opts[item.a]}. ${item.info}`, true); }
        if (busState.quizIdx + 1 >= NATURE_QUIZ.length) {
            busState.quizDone = true;
            markStopCompleted(3, 40 + busState.quizScore * 15, `Station Natur & Umwelt: ${busState.quizScore}/${NATURE_QUIZ.length}`);
        } else {
            busState.quizIdx += 1;
        }
        renderBusUI();
    };

    window.busResetQuiz = function () { busState.quizIdx = 0; busState.quizScore = 0; busState.quizDone = false; renderBusUI(); };

    // --- Minispiel 3: Mathe-Memory (Lichtscheid Wasserturm) ---
    function initMemory() {
        const pairs = [['7 × 8', '56'], ['9 × 6', '54'], ['48 ÷ 6', '8'], ['12 × 3', '36'], ['8 × 8', '64'], ['5 × 9', '45']];
        const cards = [];
        pairs.forEach((p, pid) => {
            cards.push({ id: pid * 2, pair: pid, label: p[0], open: false, matched: false });
            cards.push({ id: pid * 2 + 1, pair: pid, label: p[1], open: false, matched: false });
        });
        busState.memCards = cards.sort(() => Math.random() - 0.5);
        busState.memFlipped = []; busState.memMatched = 0; busState.memMoves = 0; busState.memLock = false;
    }

    function renderMemoryPanel(panel) {
        if (!busState.memCards.length) initMemory();
        const done = busState.memMatched === 6;
        panel.innerHTML = `<div class="flex flex-col gap-2.5"><div class="flex items-center justify-between text-xs font-mono"><span class="text-sky-300 font-bold">🧠 Lichtscheid Wasserturm: Mathe-Memory (${busState.memMatched}/6 Paare)</span><div class="flex items-center gap-2"><span class="text-amber-300 font-bold">Züge: ${busState.memMoves}</span><button type="button" onclick="busResetMemory()" class="px-2 py-1 bg-slate-700 hover:bg-slate-600 text-white text-[11px] font-bold cursor-pointer">🔄 Neu</button></div></div>${done ? `<div class="bg-emerald-950 border border-emerald-400 text-emerald-200 rounded-lg p-2.5 text-center font-bold text-sm">🎉 Alle 6 Paare in ${busState.memMoves} Zügen gefunden!</div>` : ''}<div class="grid grid-cols-3 sm:grid-cols-6 gap-2">${busState.memCards.map((c, ci) => { const cls = c.matched ? 'bg-emerald-700 border-emerald-300 text-white' : (c.open ? 'bg-amber-400 border-amber-200 text-slate-950' : 'bg-slate-700 hover:bg-slate-600 border-slate-500 text-sky-200'); return `<button type="button" onclick="busFlipMemory(${ci})" class="memory-card-btn h-14 border-2 font-mono font-extrabold text-sm cursor-pointer transition ${cls}">${c.open || c.matched ? c.label : '?'}</button>`; }).join('')}</div></div>`;
    }

    window.busFlipMemory = function (ci) {
        if (busState.memLock) return;
        const card = busState.memCards[ci];
        if (!card || card.open || card.matched) return;
        card.open = true; busState.memFlipped.push(ci); playSfx('click'); renderBusUI();
        if (busState.memFlipped.length === 2) {
            busState.memMoves += 1;
            const [i1, i2] = busState.memFlipped;
            const c1 = busState.memCards[i1], c2 = busState.memCards[i2];
            if (c1.pair === c2.pair) {
                c1.matched = c2.matched = true; busState.memMatched += 1; busState.memFlipped = []; playSfx('success');
                if (busState.memMatched === 6) markStopCompleted(7, 150, 'Mathe-Memory am Lichtscheid Wasserturm!');
                renderBusUI();
            } else {
                busState.memLock = true;
                setTimeout(() => {
                    c1.open = c2.open = false; busState.memFlipped = []; busState.memLock = false;
                    const panel = el('bus-stop-panel');
                    if (panel && busState.stopIdx === 7) renderMemoryPanel(panel);
                }, 700);
            }
        }
    };

    window.busResetMemory = function () { initMemory(); renderBusUI(); };

    // --- Minispiel 4: Turm-Zahlenfolgen (Toelleturm) ---
    function renderSequencesPanel(panel) {
        if (busState.seqDone) {
            panel.innerHTML = `<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3"><div><h3 class="text-base font-extrabold text-amber-300">🔭 Toelleturm gemeistert! (${busState.seqSolved}/${SEQUENCES_PUZZLES.length} richtig)</h3><p class="text-xs text-slate-300 mt-1">Nur noch 2 Haltestellen bis zum Forsthaus-Schach!</p></div><button type="button" onclick="busResetSequences()" class="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer">🔄 Nochmal</button></div>`;
            return;
        }
        const p = SEQUENCES_PUZZLES[busState.seqIdx];
        panel.innerHTML = `<div class="flex flex-col gap-2.5"><div class="flex items-center justify-between text-xs font-mono"><span class="text-amber-300 font-bold">🔭 Toelleturm Logik-Rätsel (${busState.seqIdx + 1}/${SEQUENCES_PUZZLES.length})</span><span class="text-slate-300">Tipp: ${p.hint}</span></div><div class="text-center text-xl sm:text-2xl font-mono font-extrabold text-white bg-slate-950 rounded-xl py-3 border border-amber-500/40">${p.seq}</div><div class="grid grid-cols-2 sm:grid-cols-4 gap-2">${p.opts.map(o => `<button type="button" onclick="busAnswerSequence(${o})" class="py-2.5 bg-slate-700 hover:bg-amber-500 hover:text-slate-950 text-white font-mono font-bold text-lg cursor-pointer transition">${o}</button>`).join('')}</div></div>`;
    }

    window.busAnswerSequence = function (val) {
        const p = SEQUENCES_PUZZLES[busState.seqIdx];
        if (val === p.ans) { busState.seqSolved += 1; playSfx('success'); showBusAnnouncement(`✅ Stark! ${p.ans} ist genau richtig!`, false); }
        else { playSfx('error'); showBusAnnouncement(`❌ Nicht ganz! Gesucht war ${p.ans}. ${p.hint}`, true); }
        if (busState.seqIdx + 1 >= SEQUENCES_PUZZLES.length) {
            busState.seqDone = true;
            markStopCompleted(9, 150, 'Toelleturm Zahlenfolgen geknackt!');
        } else {
            busState.seqIdx += 1;
        }
        renderBusUI();
    };

    window.busResetSequences = function () { busState.seqIdx = 0; busState.seqSolved = 0; busState.seqDone = false; renderBusUI(); };

    // ========================================================================
    // TEIL B: FORSTHAUS SCHACHSPIEL + STARPFISH 910 / STOCKFISH 19 (10K & 1B!)
    //         + UNBEGRENZTE GOJOS (BLAU/ROT/HOLLOW NUKE SKALIERUNG)
    //         + WÖWI + ANIME-HELDEN (GOKU, NARUTO, LUFFY) + KI-SCHWÄCHUNG
    // ========================================================================
    const PIECE_GLYPHS = {
        w: { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙', O: '🦦', G: 'Gojo', W: 'Wöwi', U: 'Goku', A: 'Naruto', L: 'Luffy' },
        b: { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟', O: '🦦', G: 'Gojo', W: 'Wöwi', U: 'Goku', A: 'Naruto', L: 'Luffy' }
    };
    const PIECE_VALUES = { P: 10, N: 32, B: 33, R: 50, Q: 90, O: 130, L: 145, A: 145, U: 165, G: 220, W: 240, K: 900 };
    const FILES = 'abcdefgh';
    const HERO_TYPES = new Set(['G', 'W', 'U', 'A', 'L']);
    const INFINITY_TYPES = new Set(['G', 'W']);

    function isProtectedFromWipe(p) {
        return p && (p.type === 'K' || p.type === 'G' || p.type === 'W');
    }

    function createHeroSvg(type, size = 44) {
        if (type === 'G') {
            return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" class="block drop-shadow-[0_0_8px_rgba(34,211,238,0.95)]" aria-label="Gojo">
                <circle cx="32" cy="32" r="30" fill="#0f172a" stroke="#22d3ee" stroke-width="2" opacity="0.88"/>
                <path d="M14 59 C14 45 21 40 32 40 C43 40 50 45 50 59 Z" fill="#020617" stroke="#38bdf8" stroke-width="1.4"/>
                <ellipse cx="32" cy="31" rx="13.5" ry="14.5" fill="#fde7d9"/>
                <path d="M13 27 L9 14 L19 19 L21 6 L29 15 L34 4 L38 15 L48 7 L46 19 L56 16 L50 28 Z" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.2"/>
                <rect x="17.5" y="24.5" width="29" height="9.5" rx="2.5" fill="#09090b"/>
                <circle cx="38.5" cy="29.2" r="3.8" fill="#22d3ee"/>
                <circle cx="38.5" cy="29.2" r="1.7" fill="#ecfeff"/>
                <path d="M27.5 38.5 Q32 41.5 36.5 38.5" stroke="#92400e" stroke-width="1.6" fill="none" stroke-linecap="round"/>
                <rect x="14" y="51" width="36" height="11" rx="5" fill="#020617" stroke="#22d3ee" stroke-width="1"/>
                <text x="32" y="59.2" text-anchor="middle" fill="#67e8f9" font-size="7.5" font-weight="800" font-family="monospace">GOJO</text>
            </svg>`;
        }
        if (type === 'W') {
            return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" class="block drop-shadow-[0_0_9px_rgba(250,204,21,0.95)]" aria-label="Wöwi">
                <circle cx="32" cy="32" r="30" fill="#1e1b4b" stroke="#facc15" stroke-width="2" opacity="0.92"/>
                <path d="M14 59 C14 45 21 40 32 40 C43 40 50 45 50 59 Z" fill="#0f172a" stroke="#facc15" stroke-width="1.6"/>
                <ellipse cx="32" cy="31" rx="13.5" ry="14.5" fill="#fde7d9"/>
                <path d="M13 26 L9 12 L21 18 L24 5 L32 15 L40 5 L43 18 L55 12 L51 26 Z" fill="#fef08a" stroke="#38bdf8" stroke-width="1.2"/>
                <circle cx="26.5" cy="29.5" r="3.4" fill="#22d3ee"/>
                <circle cx="26.5" cy="29.5" r="1.4" fill="#ffffff"/>
                <circle cx="37.5" cy="29.5" r="3.4" fill="#facc15"/>
                <circle cx="37.5" cy="29.5" r="1.4" fill="#ffffff"/>
                <path d="M27 38.5 Q32 42 37 38.5" stroke="#92400e" stroke-width="1.6" fill="none" stroke-linecap="round"/>
                <rect x="13" y="51" width="38" height="11" rx="5" fill="#020617" stroke="#facc15" stroke-width="1"/>
                <text x="32" y="59.2" text-anchor="middle" fill="#fde047" font-size="7.5" font-weight="800" font-family="monospace">WÖWI</text>
            </svg>`;
        }
        if (type === 'U') {
            return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" class="block drop-shadow-[0_0_8px_rgba(249,115,22,0.95)]" aria-label="Goku">
                <circle cx="32" cy="32" r="30" fill="#431407" stroke="#facc15" stroke-width="2" opacity="0.9"/>
                <path d="M14 59 C14 45 21 40 32 40 C43 40 50 45 50 59 Z" fill="#ea580c" stroke="#1d4ed8" stroke-width="2"/>
                <ellipse cx="32" cy="32" rx="12.5" ry="13.5" fill="#fde7d9"/>
                <path d="M10 28 L6 16 L18 19 L17 7 L28 15 L34 3 L40 16 L51 8 L48 20 L58 17 L52 29 Z" fill="#facc15" stroke="#f59e0b" stroke-width="1.2"/>
                <circle cx="27" cy="31" r="2.2" fill="#0f172a"/>
                <circle cx="37" cy="31" r="2.2" fill="#0f172a"/>
                <path d="M27 38.5 L37 38.5" stroke="#92400e" stroke-width="1.8" stroke-linecap="round"/>
                <rect x="14" y="51" width="36" height="11" rx="5" fill="#020617" stroke="#fb923c" stroke-width="1"/>
                <text x="32" y="59.2" text-anchor="middle" fill="#fdba74" font-size="7.5" font-weight="800" font-family="monospace">GOKU</text>
            </svg>`;
        }
        if (type === 'A') {
            return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" class="block drop-shadow-[0_0_8px_rgba(250,204,21,0.9)]" aria-label="Naruto">
                <circle cx="32" cy="32" r="30" fill="#422006" stroke="#fb923c" stroke-width="2" opacity="0.9"/>
                <path d="M14 59 C14 45 21 40 32 40 C43 40 50 45 50 59 Z" fill="#f97316" stroke="#0f172a" stroke-width="2"/>
                <ellipse cx="32" cy="32" rx="13" ry="13.5" fill="#fde7d9"/>
                <path d="M15 24 L13 11 L23 16 L28 6 L34 15 L42 7 L45 17 L52 13 L49 25 Z" fill="#fde047" stroke="#eab308" stroke-width="1"/>
                <rect x="18" y="21" width="28" height="7" rx="2" fill="#1e293b"/>
                <rect x="24" y="22.2" width="16" height="4.6" rx="1" fill="#cbd5e1"/>
                <circle cx="27" cy="32.5" r="2.2" fill="#0284c7"/>
                <circle cx="37" cy="32.5" r="2.2" fill="#0284c7"/>
                <path d="M19 35 L25 35.5 M19 38 L25 38 M39 35.5 L45 35 M39 38 L45 38" stroke="#78350f" stroke-width="1.2"/>
                <path d="M27.5 40.5 Q32 43.5 36.5 40.5" stroke="#92400e" stroke-width="1.5" fill="none"/>
                <rect x="11" y="51" width="42" height="11" rx="5" fill="#020617" stroke="#facc15" stroke-width="1"/>
                <text x="32" y="59.2" text-anchor="middle" fill="#fde047" font-size="7" font-weight="800" font-family="monospace">NARUTO</text>
            </svg>`;
        }
        return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" class="block drop-shadow-[0_0_8px_rgba(244,63,94,0.9)]" aria-label="Luffy">
            <circle cx="32" cy="32" r="30" fill="#450a0a" stroke="#facc15" stroke-width="2" opacity="0.9"/>
            <path d="M14 59 C14 45 21 40 32 40 C43 40 50 45 50 59 Z" fill="#dc2626" stroke="#facc15" stroke-width="1.5"/>
            <ellipse cx="32" cy="33" rx="12.5" ry="12.5" fill="#fde7d9"/>
            <path d="M10 24 Q32 18 54 24 Q32 28 10 24 Z" fill="#facc15" stroke="#ca8a04" stroke-width="1.2"/>
            <path d="M19 22 C19 10 45 10 45 22 Z" fill="#facc15" stroke="#ca8a04" stroke-width="1.2"/>
            <rect x="19" y="18.5" width="26" height="4" fill="#dc2626"/>
            <circle cx="27" cy="31.5" r="2.1" fill="#0f172a"/>
            <circle cx="37" cy="31.5" r="2.1" fill="#0f172a"/>
            <path d="M24 34.5 L28 36" stroke="#991b1b" stroke-width="1.4"/>
            <path d="M26 39 Q32 44 38 39" stroke="#ffffff" stroke-width="2.4" fill="none" stroke-linecap="round"/>
            <rect x="13" y="51" width="38" height="11" rx="5" fill="#020617" stroke="#fb7185" stroke-width="1"/>
            <text x="32" y="59.2" text-anchor="middle" fill="#fda4af" font-size="7.5" font-weight="800" font-family="monospace">LUFFY</text>
        </svg>`;
    }

    const CHESS_OPPONENTS = {
        beginner: { id: 'beginner', name: 'Anfänger-Otter', icon: '🐣', elo: 600, eloLabel: '600', onlyQueens: false, depth: 1, randomNoise: 32, boss: false },
        school: { id: 'school', name: 'CFG-Schulmeister', icon: '🏫', elo: 1200, eloLabel: '1200', onlyQueens: false, depth: 1, randomNoise: 8, boss: false },
        grandmaster: { id: 'grandmaster', name: 'Wuppertal-Großmeister', icon: '🏆', elo: 2200, eloLabel: '2200', onlyQueens: false, depth: 2, randomNoise: 2, boss: false },
        starpfish: { id: 'starpfish', name: 'Starpfish 910', icon: '🐟', elo: 4000, eloLabel: '4.000', subtitle: 'Kleiner Bruder • NUR DAMEN!', onlyQueens: true, queenCount: 9, depth: 2, randomNoise: 1, boss: true },
        stockfish19: { id: 'stockfish19', name: 'Stockfish 19', icon: '🦈', elo: 10000, eloLabel: '10.000', subtitle: 'ENDBOSS • 15 DAMEN!', onlyQueens: true, queenCount: 15, depth: 2, randomNoise: 0, boss: true, isStockfish19: true },
        stockfish1b: { id: 'stockfish1b', name: 'Stockfish 19', icon: '🌌', elo: 1e15, eloLabel: '1 Billiarde', subtitle: '1 BILLIARDE ELO • Normale Figuren!', onlyQueens: false, depth: 3, randomNoise: 0, boss: true, isStockfish19: true }
    };

    const chess = {
        board: [],
        turn: 'w',
        selected: null,
        legalMoves: [],
        history: [],
        moveLog: [],
        capturedByWhite: [],
        gameOver: false,
        statusOverride: null,
        mode: 'play',
        hintMove: null,
        hoverCell: null,
        opponentId: 'school',
        aiDelayMs: 400,
        cheats: { pawnJump: false, doubleMove: false, dumbAI: false },
        movesLeftThisTurn: 1,
        shieldActive: false,
        aiFrozenTurns: 0,
        aiTimer: null,
        // Cooldowns
        gojoBlueCD: 0,
        gojoRedCD: 0,
        gokuCD: 0,
        narutoCD: 0,
        luffyCD: 0,
        fxCells: [],
        fxTimer: null
    };

    function currentOpponent() {
        return CHESS_OPPONENTS[chess.opponentId] || CHESS_OPPONENTS.school;
    }

    function createInitialBoard() {
        const opp = currentOpponent();
        const back = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
        const b = Array.from({ length: 8 }, () => Array(8).fill(null));
        for (let c = 0; c < 8; c++) {
            b[6][c] = { color: 'w', type: 'P', moved: false };
            b[7][c] = { color: 'w', type: back[c], moved: false };
        }
        if (opp.onlyQueens) {
            b[0][4] = { color: 'b', type: 'K', moved: false };
            let placed = 0;
            for (let c = 0; c < 8; c++) {
                if (c === 4) continue;
                if (placed < opp.queenCount) { b[0][c] = { color: 'b', type: 'Q', moved: false }; placed += 1; }
            }
            const r1Order = opp.queenCount >= 15 ? [0, 1, 2, 3, 4, 5, 6, 7] : [3, 4, 2, 5, 1, 6, 0, 7];
            for (const c of r1Order) {
                if (placed < opp.queenCount) { b[1][c] = { color: 'b', type: 'Q', moved: false }; placed += 1; }
            }
        } else {
            for (let c = 0; c < 8; c++) {
                b[0][c] = { color: 'b', type: back[c], moved: false };
                b[1][c] = { color: 'b', type: 'P', moved: false };
            }
        }
        return b;
    }

    function cloneBoard(b) {
        return b.map(row => row.map(cell => (cell ? { ...cell } : null)));
    }

    function inBounds(r, c) {
        return r >= 0 && r < 8 && c >= 0 && c < 8;
    }

    function findKing(board, color) {
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const p = board[r][c];
                if (p && p.color === color && p.type === 'K') return { r, c };
            }
        }
        return null;
    }

    function findAllPieces(board, color, types) {
        const list = [];
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const p = board[r][c];
                if (p && p.color === color && types.includes(p.type)) list.push({ r, c, piece: p });
            }
        }
        return list;
    }

    function getGojoCasters(board = chess.board) {
        return findAllPieces(board, 'w', ['G', 'W']);
    }

    function getGojoPowerCount(board = chess.board) {
        return getGojoCasters(board).length;
    }

    function getPrimaryCaster(types = ['G', 'W']) {
        if (chess.selected) {
            const p = chess.board[chess.selected.r][chess.selected.c];
            if (p && p.color === 'w' && types.includes(p.type)) return { r: chess.selected.r, c: chess.selected.c };
        }
        const list = findAllPieces(chess.board, 'w', types);
        return list.length ? { r: list[0].r, c: list[0].c } : null;
    }

    function triggerFx(cells, durationMs = 780) {
        chess.fxCells = cells;
        if (chess.fxTimer) clearTimeout(chess.fxTimer);
        chess.fxTimer = setTimeout(() => {
            chess.fxCells = [];
            const modal = el('chess-modal');
            if (modal && !modal.classList.contains('hidden')) renderChess();
        }, durationMs);
    }

    function getRawMoves(board, r, c, allowCheats, includeInfinityAttempts = false) {
        const p = board[r][c];
        if (!p) return [];
        const color = p.color;
        const enemy = color === 'w' ? 'b' : 'w';
        const moves = [];

        const pushIfValid = (tr, tc, special = false) => {
            if (!inBounds(tr, tc)) return;
            const target = board[tr][tc];
            if (!target) {
                moves.push({ fr: r, fc: c, tr, tc, capture: false, special });
            } else if (target.color === enemy) {
                if (INFINITY_TYPES.has(target.type)) {
                    if (includeInfinityAttempts) moves.push({ fr: r, fc: c, tr, tc, capture: false, infinityBlocked: true, special: true });
                } else {
                    moves.push({ fr: r, fc: c, tr, tc, capture: true, special });
                }
            }
        };

        // Wöwi & Dotter: Dame + Springer + ÜBER ALLE FIGUREN SPRINGEN!
        if (p.type === 'W' || p.type === 'O') {
            const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];
            for (const [dr, dc] of dirs) {
                let jumpedAny = false;
                for (let step = 1; step <= 7; step++) {
                    const tr = r + dr * step, tc = c + dc * step;
                    if (!inBounds(tr, tc)) break;
                    const target = board[tr][tc];
                    if (!target || (target.color === enemy && !INFINITY_TYPES.has(target.type))) {
                        moves.push({ fr: r, fc: c, tr, tc, capture: !!target, special: jumpedAny });
                    }
                    if (target) jumpedAny = true;
                }
            }
            for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) pushIfValid(r + dr, c + dc, true);
            return moves;
        }

        // Gojo & Goku: Dame + Springer
        if (p.type === 'G' || p.type === 'U') {
            for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]]) {
                for (let step = 1; step <= 7; step++) {
                    const tr = r + dr * step, tc = c + dc * step;
                    if (!inBounds(tr, tc)) break;
                    const target = board[tr][tc];
                    if (!target) moves.push({ fr: r, fc: c, tr, tc, capture: false, special: false });
                    else {
                        if (target.color === enemy && !INFINITY_TYPES.has(target.type)) moves.push({ fr: r, fc: c, tr, tc, capture: true, special: false });
                        break;
                    }
                }
            }
            for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) pushIfValid(r + dr, c + dc, true);
            return moves;
        }

        // Naruto: Läufer + Springer + 1-Feld-Königsschritt
        if (p.type === 'A') {
            for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
                for (let step = 1; step <= 7; step++) {
                    const tr = r + dr * step, tc = c + dc * step;
                    if (!inBounds(tr, tc)) break;
                    const target = board[tr][tc];
                    if (!target) moves.push({ fr: r, fc: c, tr, tc, capture: false, special: false });
                    else {
                        if (target.color === enemy && !INFINITY_TYPES.has(target.type)) moves.push({ fr: r, fc: c, tr, tc, capture: true, special: false });
                        break;
                    }
                }
            }
            for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) pushIfValid(r + dr, c + dc, false);
            for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) pushIfValid(r + dr, c + dc, true);
            return moves;
        }

        // Luffy: Turm + Springer
        if (p.type === 'L') {
            for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
                for (let step = 1; step <= 7; step++) {
                    const tr = r + dr * step, tc = c + dc * step;
                    if (!inBounds(tr, tc)) break;
                    const target = board[tr][tc];
                    if (!target) moves.push({ fr: r, fc: c, tr, tc, capture: false, special: false });
                    else {
                        if (target.color === enemy && !INFINITY_TYPES.has(target.type)) moves.push({ fr: r, fc: c, tr, tc, capture: true, special: false });
                        break;
                    }
                }
            }
            for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) pushIfValid(r + dr, c + dc, true);
            return moves;
        }

        if (p.type === 'P') {
            const dir = color === 'w' ? -1 : 1;
            const startRow = color === 'w' ? 6 : 1;
            const pawnJumpOn = allowCheats && color === 'w' && chess.cheats.pawnJump;
            if (inBounds(r + dir, c) && !board[r + dir][c]) {
                moves.push({ fr: r, fc: c, tr: r + dir, tc: c, capture: false, special: false });
                if (r === startRow && inBounds(r + 2 * dir, c) && !board[r + 2 * dir][c]) {
                    moves.push({ fr: r, fc: c, tr: r + 2 * dir, tc: c, capture: false, special: false });
                }
            }
            if (pawnJumpOn && inBounds(r + dir, c) && board[r + dir][c] && inBounds(r + 2 * dir, c)) {
                const land = board[r + 2 * dir][c];
                if (!land || (land.color === enemy && !INFINITY_TYPES.has(land.type))) {
                    moves.push({ fr: r, fc: c, tr: r + 2 * dir, tc: c, capture: !!land, special: true });
                }
            }
            for (const dc of [-1, 1]) {
                const tr = r + dir, tc = c + dc;
                if (inBounds(tr, tc) && board[tr][tc] && board[tr][tc].color === enemy) {
                    if (INFINITY_TYPES.has(board[tr][tc].type)) {
                        if (includeInfinityAttempts) moves.push({ fr: r, fc: c, tr, tc, capture: false, infinityBlocked: true, special: true });
                    } else {
                        moves.push({ fr: r, fc: c, tr, tc, capture: true, special: false });
                    }
                }
            }
            return moves;
        }

        if (p.type === 'N') {
            for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) pushIfValid(r + dr, c + dc, false);
            return moves;
        }

        if (p.type === 'B' || p.type === 'R' || p.type === 'Q') {
            const dirs = [];
            if (p.type === 'R' || p.type === 'Q') dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
            if (p.type === 'B' || p.type === 'Q') dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
            for (const [dr, dc] of dirs) {
                for (let step = 1; step <= 7; step++) {
                    const tr = r + dr * step, tc = c + dc * step;
                    if (!inBounds(tr, tc)) break;
                    const target = board[tr][tc];
                    if (!target) moves.push({ fr: r, fc: c, tr, tc, capture: false, special: false });
                    else {
                        if (target.color === enemy) {
                            if (INFINITY_TYPES.has(target.type)) {
                                if (includeInfinityAttempts) moves.push({ fr: r, fc: c, tr, tc, capture: false, infinityBlocked: true, special: true });
                            } else {
                                moves.push({ fr: r, fc: c, tr, tc, capture: true, special: false });
                            }
                        }
                        break;
                    }
                }
            }
            return moves;
        }

        if (p.type === 'K') {
            for (let dr = -1; dr <= 1; dr++) {
                for (let dc = -1; dc <= 1; dc++) {
                    if (dr !== 0 || dc !== 0) pushIfValid(r + dr, c + dc, false);
                }
            }
            if (!p.moved) {
                const row = color === 'w' ? 7 : 0;
                if (board[row][7] && board[row][7].type === 'R' && !board[row][7].moved && !board[row][5] && !board[row][6]) {
                    moves.push({ fr: r, fc: c, tr: row, tc: 6, capture: false, castle: 'K' });
                }
                if (board[row][0] && board[row][0].type === 'R' && !board[row][0].moved && !board[row][1] && !board[row][2] && !board[row][3]) {
                    moves.push({ fr: r, fc: c, tr: row, tc: 2, capture: false, castle: 'Q' });
                }
            }
        }
        return moves;
    }

    function isSquareAttacked(board, tr, tc, byColor) {
        const target = board[tr][tc];
        if (target && INFINITY_TYPES.has(target.type)) return false;
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const p = board[r][c];
                if (p && p.color === byColor) {
                    const mvs = getRawMoves(board, r, c, false, false);
                    if (mvs.some(m => m.tr === tr && m.tc === tc)) return true;
                }
            }
        }
        return false;
    }

    function isInCheck(board, color) {
        const k = findKing(board, color);
        if (!k) return false;
        return isSquareAttacked(board, k.r, k.c, color === 'w' ? 'b' : 'w');
    }

    function resolveInfinityStop(board, mv) {
        const gr = mv.tr, gc = mv.tc;
        const attacker = board[mv.fr][mv.fc];
        if (!attacker) return { r: mv.fr, c: mv.fc };
        if (attacker.type === 'N') {
            let best = null, bestDist = 999;
            for (let dr = -1; dr <= 1; dr++) {
                for (let dc = -1; dc <= 1; dc++) {
                    if (dr === 0 && dc === 0) continue;
                    const nr = gr + dr, nc = gc + dc;
                    if (inBounds(nr, nc) && !board[nr][nc]) {
                        const d = Math.hypot(nr - mv.fr, nc - mv.fc);
                        if (d < bestDist) { bestDist = d; best = { r: nr, c: nc }; }
                    }
                }
            }
            return best || { r: mv.fr, c: mv.fc };
        }
        const dr = Math.sign(gr - mv.fr), dc = Math.sign(gc - mv.fc);
        const sr = gr - dr, sc = gc - dc;
        if (inBounds(sr, sc) && ((sr === mv.fr && sc === mv.fc) || !board[sr][sc])) return { r: sr, c: sc };
        return { r: mv.fr, c: mv.fc };
    }

    function applyMoveToBoard(board, mv) {
        const nb = cloneBoard(board);
        const piece = nb[mv.fr][mv.fc];
        if (!piece) return nb;
        const target = nb[mv.tr][mv.tc];
        if (target && INFINITY_TYPES.has(target.type)) {
            const stop = resolveInfinityStop(nb, mv);
            nb[mv.fr][mv.fc] = null;
            piece.moved = true;
            nb[stop.r][stop.c] = piece;
            return nb;
        }
        nb[mv.fr][mv.fc] = null;
        piece.moved = true;
        if (mv.castle === 'K') { nb[mv.tr][5] = nb[mv.tr][7]; if (nb[mv.tr][5]) nb[mv.tr][5].moved = true; nb[mv.tr][7] = null; }
        else if (mv.castle === 'Q') { nb[mv.tr][3] = nb[mv.tr][0]; if (nb[mv.tr][3]) nb[mv.tr][3].moved = true; nb[mv.tr][0] = null; }
        if (piece.type === 'P' && ((piece.color === 'w' && mv.tr === 0) || (piece.color === 'b' && mv.tr === 7))) piece.type = 'Q';
        nb[mv.tr][mv.tc] = piece;
        return nb;
    }

    function getLegalMovesForSquare(r, c, includeInfinityAttempts = false) {
        const p = chess.board[r][c];
        if (!p) return [];
        const raw = getRawMoves(chess.board, r, c, true, includeInfinityAttempts);
        if (p.color === 'w' && chess.cheats.doubleMove) return raw;
        return raw.filter(mv => !isInCheck(applyMoveToBoard(chess.board, mv), p.color));
    }

    function getAllLegalMoves(color, includeInfinityAttempts = false) {
        const all = [];
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const p = chess.board[r][c];
                if (p && p.color === color) all.push(...getLegalMovesForSquare(r, c, includeInfinityAttempts));
            }
        }
        return all;
    }

    function formatMove(mv, piece) {
        const sym = PIECE_GLYPHS[piece.color][piece.type];
        if (mv.infinityBlocked) return `♾️ ${sym}→Infinity (1 Feld davor!)`;
        return `${sym} ${FILES[mv.fc]}${8 - mv.fr}${mv.capture ? '×' : '→'}${FILES[mv.tc]}${8 - mv.tr}`;
    }

    function pushHistory() {
        chess.history.push({
            board: cloneBoard(chess.board),
            turn: chess.turn,
            movesLeftThisTurn: chess.movesLeftThisTurn,
            capturedByWhite: [...chess.capturedByWhite],
            moveLog: [...chess.moveLog],
            shieldActive: chess.shieldActive,
            aiFrozenTurns: chess.aiFrozenTurns,
            gojoBlueCD: chess.gojoBlueCD,
            gojoRedCD: chess.gojoRedCD,
            gokuCD: chess.gokuCD,
            narutoCD: chess.narutoCD,
            luffyCD: chess.luffyCD
        });
        if (chess.history.length > 40) chess.history.shift();
    }

    function decayCooldowns() {
        if (chess.gojoBlueCD > 0) chess.gojoBlueCD -= 1;
        if (chess.gojoRedCD > 0) chess.gojoRedCD -= 1;
        if (chess.gokuCD > 0) chess.gokuCD -= 1;
        if (chess.narutoCD > 0) chess.narutoCD -= 1;
        if (chess.luffyCD > 0) chess.luffyCD -= 1;
    }

    function showBossDefeatDialogue(opp) {
        const db = el('chess-boss-defeat-banner');
        if (!db) return;
        if (opp.isStockfish19) {
            db.textContent = `🦈 Stockfish 19: „😱 WIE KANN DAS SEIN?! ICH HABE DOCH ${opp.eloLabel} ELO!!“`;
            db.classList.remove('hidden');
        }
    }

    function checkEndOfGame() {
        const bKing = findKing(chess.board, 'b');
        const wKing = findKing(chess.board, 'w');
        const opp = currentOpponent();
        if (!bKing) {
            chess.gameOver = true;
            const bonus = opp.id === 'stockfish1b' ? 1500 : (opp.id === 'stockfish19' ? 1000 : (opp.id === 'starpfish' ? 600 : 250));
            chess.statusOverride = opp.isStockfish19
                ? `🏆 Sieg! Stockfish 19: „😱 Wie kann das sein?!“ (+${bonus} Pkt.)`
                : `🏆 Sieg gegen ${opp.name}! (+${bonus} Pkt.)`;
            showBossDefeatDialogue(opp);
            awardPoints(bonus, `Schach-Sieg gegen ${opp.name}!`);
            markStopCompleted(11, 0);
            playSfx('success');
            return true;
        }
        if (!wKing) {
            chess.gameOver = true;
            chess.statusOverride = `😅 ${opp.name} hat deinen König gefangen! Klick auf „Neu“ für eine Revanche.`;
            playSfx('error');
            return true;
        }
        const legal = getAllLegalMoves(chess.turn, false);
        if (legal.length === 0) {
            chess.gameOver = true;
            if (isInCheck(chess.board, chess.turn)) {
                if (chess.turn === 'b') {
                    const bonus = opp.id === 'stockfish1b' ? 1500 : (opp.id === 'stockfish19' ? 1000 : (opp.id === 'starpfish' ? 600 : 250));
                    chess.statusOverride = opp.isStockfish19
                        ? `🏆 Schachmatt! Stockfish 19: „😱 Wie kann das sein?!“ (+${bonus} Pkt.)`
                        : `🏆 Schachmatt gegen ${opp.name}! (+${bonus} Pkt.)`;
                    showBossDefeatDialogue(opp);
                    awardPoints(bonus, `Schachmatt gegen ${opp.name}!`);
                    markStopCompleted(11, 0);
                    playSfx('success');
                } else {
                    chess.statusOverride = `😅 Schachmatt! ${opp.name} (${opp.eloLabel} Elo) hat gewonnen!`;
                    playSfx('error');
                }
            } else {
                chess.statusOverride = '🤝 Patt (Unentschieden)!';
            }
            return true;
        }
        return false;
    }

    function finishWhiteAction(usedSkill = false) {
        if (checkEndOfGame()) { renderChess(); return; }
        chess.movesLeftThisTurn -= 1;
        if (chess.movesLeftThisTurn > 0) { renderChess(); return; }
        if (!usedSkill) decayCooldowns();
        if (chess.aiFrozenTurns > 0) {
            chess.aiFrozenTurns -= 1;
            chess.movesLeftThisTurn = chess.cheats.doubleMove ? 2 : 1;
            chess.statusOverride = '❄️ Gegner ist eingefroren! Du bist sofort nochmal dran!';
            renderChess();
            return;
        }
        chess.turn = 'b';
        renderChess();
        if (chess.aiTimer) clearTimeout(chess.aiTimer);
        chess.aiTimer = setTimeout(runAIMove, chess.aiDelayMs);
    }

    function executeMove(mv) {
        pushHistory();
        const piece = chess.board[mv.fr][mv.fc];
        const target = chess.board[mv.tr][mv.tc];

        if (target && INFINITY_TYPES.has(target.type)) {
            const stop = resolveInfinityStop(chess.board, mv);
            const tName = PIECE_GLYPHS[target.color][target.type];
            chess.board[mv.fr][mv.fc] = null;
            piece.moved = true;
            chess.board[stop.r][stop.c] = piece;
            chess.moveLog.push(`♾️ ${PIECE_GLYPHS[piece.color][piece.type]}→${tName} (1 Feld davor!)`);
            chess.selected = null; chess.legalMoves = []; chess.hintMove = null;
            chess.statusOverride = `♾️ UNENDLICHKEIT! ${PIECE_GLYPHS[piece.color][piece.type]} prallt ab und bleibt 1 Feld vor ${tName} stehen!`;
            triggerFx([{ r: mv.tr, c: mv.tc, type: 'infinity' }, { r: stop.r, c: stop.c, type: 'infinity' }], 900);
            playSfx('success');
            chess.shieldActive = false; chess.turn = 'w';
            chess.movesLeftThisTurn = chess.cheats.doubleMove ? 2 : 1;
            renderChess();
            return;
        }

        if (target && piece.color === 'w') chess.capturedByWhite.push(PIECE_GLYPHS[target.color][target.type]);
        chess.board = applyMoveToBoard(chess.board, mv);
        chess.moveLog.push(formatMove(mv, piece));
        chess.selected = null; chess.legalMoves = []; chess.hintMove = null;
        playSfx(mv.capture ? 'success' : 'click');

        if (checkEndOfGame()) { renderChess(); return; }
        if (chess.turn === 'w') {
            chess.statusOverride = null;
            finishWhiteAction(false);
        } else {
            chess.shieldActive = false; chess.turn = 'w';
            chess.movesLeftThisTurn = chess.cheats.doubleMove ? 2 : 1;
            chess.statusOverride = null;
            renderChess();
        }
    }

    // ------------------------------------------------------------------------
    // Skalierende Gojo- & Wöwi-Techniken (Blau, Rot, Hollow Nuke, Kopieren)
    // ------------------------------------------------------------------------
    function getScaledArea(cr, cc, radius) {
        const list = [];
        for (let dr = -radius; dr <= radius; dr++) {
            for (let dc = -radius; dc <= radius; dc++) {
                const nr = cr + dr, nc = cc + dc;
                if (inBounds(nr, nc)) list.push({ r: nr, c: nc });
            }
        }
        return list;
    }

    function getHollowNukeCells(origin, tr, tc, powerCount) {
        const dr = Math.sign(tr - origin.r), dc = Math.sign(tc - origin.c);
        if (dr === 0 && dc === 0) return [];
        const isLine = (tr === origin.r) || (tc === origin.c) || (Math.abs(tr - origin.r) === Math.abs(tc - origin.c));
        if (!isLine) return [];
        // Normalenvektor senkrecht zur Schussrichtung → 1, 3, 5, 7+ parallele Reihen!
        const pr = -dc, pc = dr;
        const halfWidth = Math.min(7, Math.max(0, powerCount - 1));
        const seen = new Set();
        const cells = [];
        for (let w = -halfWidth; w <= halfWidth; w++) {
            let nr = origin.r + pr * w + dr;
            let nc = origin.c + pc * w + dc;
            // Auch nach hinten einen Schritt abdecken bei breiter Nuke
            const startR = origin.r + pr * w;
            const startC = origin.c + pc * w;
            if (inBounds(startR, startC) && !seen.has(`${startR},${startC}`)) {
                seen.add(`${startR},${startC}`);
                cells.push({ r: startR, c: startC });
            }
            while (inBounds(nr, nc)) {
                const key = `${nr},${nc}`;
                if (!seen.has(key)) { seen.add(key); cells.push({ r: nr, c: nc }); }
                nr += dr; nc += dc;
            }
        }
        return cells;
    }

    function castGojoBlue(cr, cc) {
        if (chess.gojoBlueCD > 0) {
            chess.statusOverride = `🔵 Blau braucht noch ${chess.gojoBlueCD} Züge!`;
            playSfx('error'); renderChess(); return;
        }
        const power = Math.max(1, getGojoPowerCount());
        const radius = Math.min(4, power);
        const dim = radius * 2 + 1;
        const area = getScaledArea(cr, cc, radius);
        const candidates = [];
        for (const cell of area) {
            const p = chess.board[cell.r][cell.c];
            if (p && !isProtectedFromWipe(p)) {
                candidates.push({ r: cell.r, c: cell.c, piece: p, dist: Math.hypot(cell.r - cr, cell.c - cc) });
            }
        }
        pushHistory();
        let destroyed = 0, survivorLabel = '–';
        if (candidates.length > 0) {
            candidates.sort((a, b) => {
                const va = PIECE_VALUES[a.piece.type] || 10, vb = PIECE_VALUES[b.piece.type] || 10;
                if (vb !== va) return vb - va;
                if (a.piece.color !== b.piece.color) return a.piece.color === 'w' ? -1 : 1;
                return a.dist - b.dist;
            });
            const winner = candidates[0];
            survivorLabel = PIECE_GLYPHS[winner.piece.color][winner.piece.type];
            for (const cItem of candidates) {
                chess.board[cItem.r][cItem.c] = null;
                if (cItem !== winner) {
                    destroyed += 1;
                    if (cItem.piece.color === 'b') chess.capturedByWhite.push(PIECE_GLYPHS.b[cItem.piece.type]);
                }
            }
            if (!chess.board[cr][cc]) chess.board[cr][cc] = winner.piece;
            else {
                const free = area.find(a => !chess.board[a.r][a.c]);
                chess.board[free ? free.r : winner.r][free ? free.c : winner.c] = winner.piece;
            }
        }
        chess.gojoBlueCD = 3;
        chess.mode = 'play';
        chess.moveLog.push(`🔵 Blau ${dim}×${dim} → ${FILES[cc]}${8 - cr} (${destroyed} weg)`);
        chess.statusOverride = `🔵 BLAU (${dim}×${dim}, Power ×${power})! Übrig bleibt: ${survivorLabel} (${destroyed} vernichtet!)`;
        triggerFx(area.map(a => ({ r: a.r, c: a.c, type: 'blue' })), 820);
        playSfx('success');
        finishWhiteAction(true);
    }

    function castGojoRed(cr, cc) {
        if (chess.gojoRedCD > 0) {
            chess.statusOverride = `🔴 Rot braucht noch ${chess.gojoRedCD} Züge!`;
            playSfx('error'); renderChess(); return;
        }
        const power = Math.max(1, getGojoPowerCount());
        const radius = Math.min(4, power);
        const dim = radius * 2 + 1;
        const pushSteps = 3 + (power - 1) * 2;
        const caster = getPrimaryCaster(['G', 'W']) || { r: 7, c: 4 };
        const area = getScaledArea(cr, cc, radius);
        const movers = [];
        for (const cell of area) {
            const p = chess.board[cell.r][cell.c];
            if (p && !isProtectedFromWipe(p)) {
                let dr = Math.sign(cell.r - cr), dc = Math.sign(cell.c - cc);
                if (dr === 0 && dc === 0) { dr = Math.sign(cell.r - caster.r); dc = Math.sign(cell.c - caster.c); if (dr === 0 && dc === 0) dr = -1; }
                movers.push({ r: cell.r, c: cell.c, dr, dc, piece: p, dist: Math.abs(cell.r - cr) + Math.abs(cell.c - cc) });
            }
        }
        movers.sort((a, b) => b.dist - a.dist);
        pushHistory();
        let destroyed = 0, wallHits = 0, collisions = 0;
        const fx = area.map(a => ({ r: a.r, c: a.c, type: 'red' }));
        for (const m of movers) {
            if (chess.board[m.r][m.c] !== m.piece) continue;
            chess.board[m.r][m.c] = null;
            let curR = m.r, curC = m.c, alive = true;
            for (let step = 1; step <= pushSteps; step++) {
                const nr = curR + m.dr, nc = curC + m.dc;
                if (!inBounds(nr, nc)) {
                    alive = false; destroyed += 1; wallHits += 1;
                    if (m.piece.color === 'b') chess.capturedByWhite.push(PIECE_GLYPHS.b[m.piece.type]);
                    fx.push({ r: curR, c: curC, type: 'red' }); break;
                }
                const hit = chess.board[nr][nc];
                if (hit) {
                    if (isProtectedFromWipe(hit)) {
                        alive = false; destroyed += 1;
                        if (m.piece.color === 'b') chess.capturedByWhite.push(PIECE_GLYPHS.b[m.piece.type]);
                        fx.push({ r: curR, c: curC, type: 'red' });
                    } else {
                        alive = false; collisions += 1; destroyed += 2;
                        if (m.piece.color === 'b') chess.capturedByWhite.push(PIECE_GLYPHS.b[m.piece.type]);
                        if (hit.color === 'b') chess.capturedByWhite.push(PIECE_GLYPHS.b[hit.type]);
                        chess.board[nr][nc] = null;
                        fx.push({ r: nr, c: nc, type: 'red' });
                    }
                    break;
                }
                curR = nr; curC = nc; fx.push({ r: curR, c: curC, type: 'red' });
            }
            if (alive) chess.board[curR][curC] = m.piece;
        }
        chess.gojoRedCD = 3;
        chess.mode = 'play';
        chess.moveLog.push(`🔴 Rot ${dim}×${dim} → ${FILES[cc]}${8 - cr} (${destroyed} kaputt)`);
        chess.statusOverride = `🔴 ROT (${dim}×${dim}, Power ×${power})! ${destroyed} zerstört (${wallHits} Wand, ${collisions} Kollisionen!)`;
        triggerFx(fx, 860);
        playSfx('success');
        finishWhiteAction(true);
    }

    function castGojoPurple(tr, tc) {
        const origin = getPrimaryCaster(['G', 'W']);
        if (!origin) { chess.statusOverride = '⚠️ Setze erst einen Gojo oder Wöwi aufs Brett!'; chess.mode = 'play'; renderChess(); return; }
        if (chess.gojoBlueCD > 0 || chess.gojoRedCD > 0) { chess.statusOverride = '🟣 Für Hollow Nuke müssen Blau UND Rot bereit sein!'; playSfx('error'); renderChess(); return; }
        const power = Math.max(1, getGojoPowerCount());
        const rows = 1 + Math.min(7, power - 1) * 2;
        const cells = getHollowNukeCells(origin, tr, tc, power);
        if (!cells.length) { chess.statusOverride = '🟣 Klicke ein Feld auf einer geraden oder diagonalen Linie!'; playSfx('error'); renderChess(); return; }
        pushHistory();
        let destroyed = 0;
        const fx = cells.map(c => ({ r: c.r, c: c.c, type: 'purple' }));
        for (const c of cells) {
            const p = chess.board[c.r][c.c];
            if (p && !isProtectedFromWipe(p)) {
                destroyed += 1;
                if (p.color === 'b') chess.capturedByWhite.push(PIECE_GLYPHS.b[p.type]);
                chess.board[c.r][c.c] = null;
            }
        }
        chess.gojoBlueCD = 3; chess.gojoRedCD = 3;
        chess.mode = 'play';
        const nukeName = power >= 3 ? 'MEGA HOLLOW NUKE' : (power === 2 ? 'HOLLOW NUKE' : 'HOHL-LILA');
        chess.moveLog.push(`🟣 ${nukeName} (${rows}R) → ${destroyed} weg!`);
        chess.statusOverride = `🟣 ${nukeName} (Power ×${power} • ${rows} Reihen)! ${destroyed} Figuren komplett ausgelöscht!`;
        triggerFx(fx, 1050);
        playSfx('success');
        finishWhiteAction(true);
    }

    function findFreeNear(r0, c0) {
        for (let rad = 1; rad <= 7; rad++) {
            for (let dr = -rad; dr <= rad; dr++) {
                for (let dc = -rad; dc <= rad; dc++) {
                    const nr = r0 + dr, nc = c0 + dc;
                    if (inBounds(nr, nc) && !chess.board[nr][nc]) return { r: nr, c: nc };
                }
            }
        }
        return null;
    }

    function castWoewiCopy(tr, tc) {
        const target = chess.board[tr][tc];
        if (!target || target.type === 'K') {
            chess.statusOverride = '🪞 Klicke eine beliebige Figur (außer König), die Wöwi nachmachen soll!';
            playSfx('error'); renderChess(); return;
        }
        const woewi = getPrimaryCaster(['W']);
        const spot = woewi ? (findFreeNear(woewi.r, woewi.c) || findFreeNear(tr, tc)) : findFreeNear(tr, tc);
        if (!spot) { chess.statusOverride = '🪞 Kein freies Feld zum Kopieren frei!'; chess.mode = 'play'; renderChess(); return; }
        pushHistory();
        chess.board[spot.r][spot.c] = { color: 'w', type: target.type, moved: false };
        chess.mode = 'play';
        const lbl = PIECE_GLYPHS.w[target.type];
        chess.moveLog.push(`🪞 Wöwi kopiert ${lbl} → ${FILES[spot.c]}${8 - spot.r}`);
        chess.statusOverride = `🪞 WÖWI! „Ich mache ${lbl} einfach nach!“ Kopie steht auf ${FILES[spot.c]}${8 - spot.r}!`;
        triggerFx([{ r: tr, c: tc, type: 'infinity' }, { r: spot.r, c: spot.c, type: 'infinity' }], 800);
        playSfx('success');
        renderChess();
    }

    function castGokuKamehameha(tr, tc) {
        const goku = getPrimaryCaster(['U']);
        if (!goku) return;
        if (chess.gokuCD > 0) { chess.statusOverride = `🔥 Kamehameha braucht noch ${chess.gokuCD} Züge!`; playSfx('error'); renderChess(); return; }
        const cells = getHollowNukeCells(goku, tr, tc, 2); // 2-3 Reihen breiter Energiestrahl
        if (!cells.length) { chess.statusOverride = '🔥 Wähle eine gerade oder diagonale Richtung ab Goku!'; playSfx('error'); renderChess(); return; }
        pushHistory();
        let destroyed = 0;
        const fx = cells.map(c => ({ r: c.r, c: c.c, type: 'blue' }));
        for (const c of cells) {
            const p = chess.board[c.r][c.c];
            if (p && p.color === 'b' && p.type !== 'K') {
                destroyed += 1;
                chess.capturedByWhite.push(PIECE_GLYPHS.b[p.type]);
                chess.board[c.r][c.c] = null;
            }
        }
        chess.gokuCD = 3;
        chess.mode = 'play';
        chess.moveLog.push(`🔥 KAMEHAMEHA (${destroyed} weg!)`);
        chess.statusOverride = `🔥 KAMEHAMEHA!! ${destroyed} gegnerische Figuren weggefegt!`;
        triggerFx(fx, 950);
        playSfx('success');
        finishWhiteAction(true);
    }

    window.chessCastNarutoClones = function () {
        if (chess.gameOver || chess.turn !== 'w') return;
        const naruto = getPrimaryCaster(['A']);
        if (!naruto) return;
        if (chess.narutoCD > 0) { chess.statusOverride = `🌀 Doppelgänger braucht noch ${chess.narutoCD} Züge!`; playSfx('error'); renderChess(); return; }
        pushHistory();
        let spawned = 0;
        const fx = [{ r: naruto.r, c: naruto.c, type: 'infinity' }];
        for (let i = 0; i < 2; i++) {
            const spot = findFreeNear(naruto.r, naruto.c);
            if (!spot) break;
            chess.board[spot.r][spot.c] = { color: 'w', type: 'A', moved: false };
            fx.push({ r: spot.r, c: spot.c, type: 'infinity' });
            spawned += 1;
        }
        chess.narutoCD = 3;
        chess.moveLog.push(`🌀 Naruto Schattendoppelgänger (+${spawned})`);
        chess.statusOverride = `🌀 KAGE BUNSHIN NO JUTSU! ${spawned} Naruto-Doppelgänger erschienen!`;
        triggerFx(fx, 850);
        playSfx('success');
        renderChess();
    };

    window.chessCastLuffyGatling = function () {
        if (chess.gameOver || chess.turn !== 'w') return;
        const luffy = getPrimaryCaster(['L']);
        if (!luffy) return;
        if (chess.luffyCD > 0) { chess.statusOverride = `👊 Gatling braucht noch ${chess.luffyCD} Züge!`; playSfx('error'); renderChess(); return; }
        const area = getScaledArea(luffy.r, luffy.c, 2);
        pushHistory();
        let destroyed = 0;
        for (const c of area) {
            const p = chess.board[c.r][c.c];
            if (p && p.color === 'b' && p.type !== 'K') {
                destroyed += 1;
                chess.capturedByWhite.push(PIECE_GLYPHS.b[p.type]);
                chess.board[c.r][c.c] = null;
            }
        }
        chess.luffyCD = 3;
        chess.moveLog.push(`👊 Gum-Gum Gatling (${destroyed} K.O.!)`);
        chess.statusOverride = `👊 GUM-GUM GATLING! ${destroyed} gegnerische Figuren im 5×5-Feld weggeboxt!`;
        triggerFx(area.map(a => ({ r: a.r, c: a.c, type: 'red' })), 850);
        playSfx('success');
        finishWhiteAction(true);
    };

    // ------------------------------------------------------------------------
    // Schnelle starke Alpha-Beta-KI + Cheat „KI schwächen“
    // ------------------------------------------------------------------------
    function evaluateBoardMaterial(board) {
        let score = 0;
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const p = board[r][c];
                if (!p) continue;
                const val = PIECE_VALUES[p.type] || 10;
                const center = (3.5 - Math.abs(r - 3.5)) * 0.4 + (3.5 - Math.abs(c - 3.5)) * 0.4;
                if (p.color === 'b') score += val + center;
                else score -= val + center;
            }
        }
        return score;
    }

    function runAIMove() {
        if (chess.gameOver || chess.turn !== 'b') return;
        const opp = currentOpponent();
        let moves = getAllLegalMoves('b', true);
        if (chess.shieldActive) {
            const safe = moves.filter(m => !m.capture && !m.infinityBlocked);
            if (safe.length === 0) {
                chess.shieldActive = false; chess.turn = 'w';
                chess.movesLeftThisTurn = chess.cheats.doubleMove ? 2 : 1;
                chess.statusOverride = '🛡️ Gold-Schutzschild hat den Angriff abgewehrt! Du bist dran!';
                playSfx('success'); renderChess(); return;
            }
            moves = safe;
        }
        if (moves.length === 0) { checkEndOfGame(); renderChess(); return; }

        // CHEAT: KI absichtlich schwächen / verdummen!
        if (chess.cheats.dumbAI) {
            const weak = moves.filter(m => !m.capture && !m.infinityBlocked);
            const pool = weak.length ? weak : moves;
            // Bevorzuge Züge, bei denen die Figur leicht geschlagen werden kann!
            pool.sort((a, b) => {
                const sa = isSquareAttacked(applyMoveToBoard(chess.board, a), a.tr, a.tc, 'w') ? -1 : 1;
                const sb = isSquareAttacked(applyMoveToBoard(chess.board, b), b.tr, b.tc, 'w') ? -1 : 1;
                return sa - sb + (Math.random() - 0.5) * 0.6;
            });
            executeMove(pool[0]);
            return;
        }

        const quickScore = (mv) => {
            const vic = chess.board[mv.tr][mv.tc];
            let s = 0;
            if (mv.capture && vic) s += (PIECE_VALUES[vic.type] || 10) * 12;
            if (mv.infinityBlocked) s += 8;
            s += (3.5 - Math.abs(mv.tr - 3.5)) * 1.2 + (3.5 - Math.abs(mv.tc - 3.5)) * 1.2;
            return s;
        };
        moves.sort((a, b) => quickScore(b) - quickScore(a));
        const limit = opp.onlyQueens ? 18 : (opp.depth >= 3 ? 24 : 28);
        const candidates = moves.slice(0, limit);

        let bestScore = -999999;
        let bestList = [];
        const startTime = performance.now();
        const budget = opp.depth >= 3 ? 90 : 60;

        for (const mv of candidates) {
            const nb = applyMoveToBoard(chess.board, mv);
            let sc = evaluateBoardMaterial(nb);
            if (isInCheck(nb, 'w')) sc += 22;
            if (mv.infinityBlocked) sc += (opp.boss ? -4 : 6);
            if (opp.depth >= 2 && (performance.now() - startTime) < budget) {
                let wWorst = 999999;
                const wMoves = [];
                for (let r = 0; r < 8; r++) {
                    for (let c = 0; c < 8; c++) {
                        const p = nb[r][c];
                        if (p && p.color === 'w') {
                            for (const wm of getRawMoves(nb, r, c, false, false)) {
                                if (wm.capture) wMoves.push(wm);
                            }
                        }
                    }
                }
                wMoves.sort((a, b) => (PIECE_VALUES[nb[b.tr][b.tc]?.type] || 0) - (PIECE_VALUES[nb[a.tr][a.tc]?.type] || 0));
                const wCap = wMoves.slice(0, 6);
                if (wCap.length > 0) {
                    for (const wm of wCap) {
                        const nb2 = applyMoveToBoard(nb, wm);
                        let v = evaluateBoardMaterial(nb2);
                        // Tiefe 3: bester schneller Gegenschlag von Schwarz!
                        if (opp.depth >= 3 && (performance.now() - startTime) < budget) {
                            let bBest = -999999;
                            for (let r = 0; r < 8; r++) {
                                for (let c = 0; c < 8; c++) {
                                    const bp = nb2[r][c];
                                    if (bp && bp.color === 'b') {
                                        for (const bm of getRawMoves(nb2, r, c, false, false)) {
                                            if (bm.capture) {
                                                const bv = evaluateBoardMaterial(applyMoveToBoard(nb2, bm));
                                                if (bv > bBest) bBest = bv;
                                            }
                                        }
                                    }
                                }
                            }
                            if (bBest > -999999) v = bBest;
                        }
                        if (v < wWorst) wWorst = v;
                    }
                    sc = wWorst;
                }
            }
            sc += (Math.random() - 0.5) * opp.randomNoise;
            if (sc > bestScore) { bestScore = sc; bestList = [mv]; }
            else if (Math.abs(sc - bestScore) < 1.2) bestList.push(mv);
        }
        executeMove(bestList[Math.floor(Math.random() * bestList.length)] || candidates[0]);
    }

    // ------------------------------------------------------------------------
    // Interaktion auf dem Brett
    // ------------------------------------------------------------------------
    const PLACE_MODE_MAP = {
        placeDotter: 'O',
        placeGojo: 'G',
        placeWoewi: 'W',
        placeGoku: 'U',
        placeNaruto: 'A',
        placeLuffy: 'L'
    };

    function onSquareClick(r, c) {
        if (chess.gameOver || chess.turn !== 'w') return;
        const p = chess.board[r][c];

        if (chess.mode === 'gojoBlue') { castGojoBlue(r, c); return; }
        if (chess.mode === 'gojoRed') { castGojoRed(r, c); return; }
        if (chess.mode === 'gojoPurple') { castGojoPurple(r, c); return; }
        if (chess.mode === 'woewiCopy') { castWoewiCopy(r, c); return; }
        if (chess.mode === 'gokuKame') { castGokuKamehameha(r, c); return; }

        if (PLACE_MODE_MAP[chess.mode]) {
            const pType = PLACE_MODE_MAP[chess.mode];
            if (!p || (p.color === 'w' && p.type !== 'K')) {
                pushHistory();
                chess.board[r][c] = { color: 'w', type: pType, moved: false };
                // Bleib im Platzier-Modus, wenn kein Limit? Nein, sauber platzieren und sofort spielbar — per Klick wieder wählbar!
                chess.mode = 'play';
                const lbl = PIECE_GLYPHS.w[pType];
                chess.statusOverride = `✨ ${lbl} auf ${FILES[c]}${8 - r} hinzugefügt! (Kein Limit – setze beliebig viele!)`;
                triggerFx([{ r, c, type: 'infinity' }], 650);
                playSfx('success');
                renderChess();
            }
            return;
        }
        if (chess.mode === 'convert') {
            if (p && p.color === 'b' && p.type !== 'K') {
                pushHistory(); p.color = 'w'; chess.mode = 'play';
                chess.statusOverride = `🧲 Bekehrt! ${PIECE_GLYPHS.w[p.type]} auf ${FILES[c]}${8 - r} gehört jetzt dir!`;
                playSfx('success'); renderChess();
            }
            return;
        }
        if (chess.mode === 'zap') {
            if (p && p.color === 'b' && p.type !== 'K') {
                pushHistory(); chess.capturedByWhite.push(PIECE_GLYPHS.b[p.type]); chess.board[r][c] = null; chess.mode = 'play';
                chess.statusOverride = `💥 Blitzschlag! Gegner auf ${FILES[c]}${8 - r} weggeblitzt!`;
                triggerFx([{ r, c, type: 'red' }], 650); playSfx('success'); renderChess();
            }
            return;
        }

        if (chess.selected) {
            const found = chess.legalMoves.find(m => m.tr === r && m.tc === c);
            if (found) { executeMove(found); return; }
        }
        if (p && p.color === 'w') {
            chess.selected = { r, c };
            chess.legalMoves = getLegalMovesForSquare(r, c, false);
            playSfx('click');
            renderChess();
        } else {
            chess.selected = null; chess.legalMoves = []; renderChess();
        }
    }

    function updateGojoAndAnimeBars() {
        const bar = el('gojo-ability-bar');
        const animeBar = el('anime-ability-bar');
        const avatar = el('gojo-bar-avatar');
        const power = getGojoPowerCount();
        const dim = Math.min(4, Math.max(1, power)) * 2 + 1;
        const rows = 1 + Math.min(7, Math.max(0, power - 1)) * 2;

        if (bar) {
            if (power === 0) bar.classList.add('hidden');
            else {
                bar.classList.remove('hidden');
                if (avatar && !avatar.innerHTML) avatar.innerHTML = createHeroSvg('G', 30);
                const pt = el('gojo-power-title');
                if (pt) pt.textContent = `Gojo-Power ×${power}`;
                const bl = el('gojo-blue-label'), rl = el('gojo-red-label'), pl = el('gojo-purple-label');
                if (bl) bl.textContent = `🔵 Blau (${dim}×${dim})`;
                if (rl) rl.textContent = `🔴 Rot (${dim}×${dim})`;
                if (pl) pl.textContent = power >= 2 ? `🟣 Hollow Nuke (${rows}R)` : '🟣 Hohl-Lila (1R)';

                const blueReady = chess.gojoBlueCD === 0, redReady = chess.gojoRedCD === 0, purpleReady = blueReady && redReady;
                if (el('gojo-blue-cd')) el('gojo-blue-cd').textContent = blueReady ? 'Bereit' : `CD: ${chess.gojoBlueCD}`;
                if (el('gojo-red-cd')) el('gojo-red-cd').textContent = redReady ? 'Bereit' : `CD: ${chess.gojoRedCD}`;
                if (el('gojo-purple-cd')) el('gojo-purple-cd').textContent = purpleReady ? 'Bereit!' : 'Blau+Rot!';
                const bBtn = el('btn-gojo-blue'), rBtn = el('btn-gojo-red'), pBtn = el('btn-gojo-purple');
                if (bBtn) { bBtn.disabled = !blueReady || chess.gameOver; bBtn.classList.toggle('opacity-45', !blueReady); }
                if (rBtn) { rBtn.disabled = !redReady || chess.gameOver; rBtn.classList.toggle('opacity-45', !redReady); }
                if (pBtn) { pBtn.disabled = !purpleReady || chess.gameOver; pBtn.classList.toggle('opacity-45', !purpleReady); }
            }
        }

        if (animeBar) {
            const hasW = findAllPieces(chess.board, 'w', ['W']).length > 0;
            const hasU = findAllPieces(chess.board, 'w', ['U']).length > 0;
            const hasA = findAllPieces(chess.board, 'w', ['A']).length > 0;
            const hasL = findAllPieces(chess.board, 'w', ['L']).length > 0;
            const anyAnime = hasW || hasU || hasA || hasL;
            animeBar.classList.toggle('hidden', !anyAnime);
            if (el('btn-woewi-copy')) el('btn-woewi-copy').classList.toggle('hidden', !hasW);
            if (el('btn-goku-kame')) el('btn-goku-kame').classList.toggle('hidden', !hasU);
            if (el('btn-naruto-clone')) el('btn-naruto-clone').classList.toggle('hidden', !hasA);
            if (el('btn-luffy-gatling')) el('btn-luffy-gatling').classList.toggle('hidden', !hasL);
            if (el('goku-cd')) el('goku-cd').textContent = chess.gokuCD === 0 ? 'Bereit' : `CD: ${chess.gokuCD}`;
            if (el('naruto-cd')) el('naruto-cd').textContent = chess.narutoCD === 0 ? 'Bereit' : `CD: ${chess.narutoCD}`;
            if (el('luffy-cd')) el('luffy-cd').textContent = chess.luffyCD === 0 ? 'Bereit' : `CD: ${chess.luffyCD}`;
        }
    }

    function updateOpponentAndSpeedUI() {
        Object.keys(CHESS_OPPONENTS).forEach((id) => {
            const btn = el(`opp-btn-${id}`);
            if (!btn) return;
            const active = id === chess.opponentId;
            btn.classList.toggle('ring-2', active);
            btn.classList.toggle('ring-white', active);
            btn.classList.toggle('scale-105', active);
        });
        [120, 400, 900, 1600].forEach((ms) => {
            const btn = el(`spd-btn-${ms}`);
            if (!btn) return;
            btn.className = ms === chess.aiDelayMs
                ? 'chess-spd-btn px-2 py-1 bg-emerald-600/90 text-white border border-emerald-200 text-[10px] font-mono font-bold cursor-pointer ring-2 ring-emerald-200'
                : 'chess-spd-btn px-2 py-1 bg-slate-800/80 text-slate-200 border border-slate-600 text-[10px] font-mono font-bold cursor-pointer';
        });
        const opp = currentOpponent();
        const banner = el('chess-boss-banner');
        if (banner) {
            if (opp.boss) {
                banner.classList.remove('hidden');
                banner.textContent = `🔥 BOSS-KAMPF: ${opp.icon} ${opp.name} (${opp.eloLabel} Elo • ${opp.subtitle}) — Unbegrenzte Gojos, Wöwi & Cheats aktiv!`;
            } else {
                banner.classList.add('hidden');
            }
        }
    }

    function getHoverPreviewSet() {
        const set = new Map();
        if (!chess.hoverCell) return set;
        const { r: hr, c: hc } = chess.hoverCell;
        const power = Math.max(1, getGojoPowerCount());
        const radius = Math.min(4, power);
        if (chess.mode === 'gojoBlue') {
            for (const c of getScaledArea(hr, hc, radius)) set.set(`${c.r},${c.c}`, 'blue');
        } else if (chess.mode === 'gojoRed') {
            for (const c of getScaledArea(hr, hc, radius)) set.set(`${c.r},${c.c}`, 'red');
        } else if (chess.mode === 'gojoPurple') {
            const origin = getPrimaryCaster(['G', 'W']);
            if (origin) for (const c of getHollowNukeCells(origin, hr, hc, power)) set.set(`${c.r},${c.c}`, 'purple');
        } else if (chess.mode === 'gokuKame') {
            const goku = getPrimaryCaster(['U']);
            if (goku) for (const c of getHollowNukeCells(goku, hr, hc, 2)) set.set(`${c.r},${c.c}`, 'blue');
        }
        return set;
    }

    function renderChess() {
        const boardEl = el('chess-board');
        if (!boardEl) return;
        boardEl.innerHTML = '';

        const wCheck = isInCheck(chess.board, 'w'), bCheck = isInCheck(chess.board, 'b');
        const wKing = findKing(chess.board, 'w'), bKing = findKing(chess.board, 'b');
        const hoverMap = getHoverPreviewSet();
        const fxMap = new Map();
        for (const fx of chess.fxCells) fxMap.set(`${fx.r},${fx.c}`, fx.type);

        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const sq = document.createElement('button');
                sq.type = 'button';
                const light = (r + c) % 2 === 0;
                const p = chess.board[r][c];
                const isSel = chess.selected && chess.selected.r === r && chess.selected.c === c;
                const mv = chess.legalMoves.find(m => m.tr === r && m.tc === c);
                const isHintFrom = chess.hintMove && chess.hintMove.fr === r && chess.hintMove.fc === c;
                const isHintTo = chess.hintMove && chess.hintMove.tr === r && chess.hintMove.tc === c;
                const isKingChecked = (wCheck && wKing && wKing.r === r && wKing.c === c) || (bCheck && bKing && bKing.r === r && bKing.c === c);
                const fxType = fxMap.get(`${r},${c}`);
                const hvType = hoverMap.get(`${r},${c}`);

                let bg = light ? 'bg-amber-100' : 'bg-amber-800';
                if (isSel) bg = 'bg-yellow-400';
                else if (isKingChecked) bg = 'bg-rose-600 animate-pulse';
                else if (isHintFrom || isHintTo) bg = 'bg-sky-400';
                else if (PLACE_MODE_MAP[chess.mode] && (!p || (p.color === 'w' && p.type !== 'K'))) bg = light ? 'bg-cyan-300' : 'bg-cyan-600';
                else if (chess.mode === 'woewiCopy' && p && p.type !== 'K') bg = 'bg-amber-400';
                else if ((chess.mode === 'convert' || chess.mode === 'zap') && p && p.color === 'b' && p.type !== 'K') bg = chess.mode === 'zap' ? 'bg-rose-500' : 'bg-emerald-500';
                else if (hvType === 'blue') bg = 'bg-sky-400';
                else if (hvType === 'red') bg = 'bg-rose-400';
                else if (hvType === 'purple') bg = 'bg-purple-500';

                let fxCls = '';
                if (fxType === 'blue') fxCls = 'fx-gojo-blue';
                else if (fxType === 'red') fxCls = 'fx-gojo-red';
                else if (fxType === 'purple') fxCls = 'fx-gojo-purple';
                else if (fxType === 'infinity') fxCls = 'fx-gojo-infinity';

                sq.className = `${bg} ${fxCls} relative flex items-center justify-center text-2xl sm:text-4xl font-bold cursor-pointer transition hover:brightness-110 select-none`;
                sq.onclick = () => onSquareClick(r, c);
                if (['gojoBlue', 'gojoRed', 'gojoPurple', 'gokuKame'].includes(chess.mode)) {
                    sq.onmouseenter = () => {
                        if (!chess.hoverCell || chess.hoverCell.r !== r || chess.hoverCell.c !== c) {
                            chess.hoverCell = { r, c };
                            renderChess();
                        }
                    };
                }

                if (p) {
                    if (HERO_TYPES.has(p.type)) {
                        sq.innerHTML = createHeroSvg(p.type, 44);
                        sq.title = PIECE_GLYPHS.w[p.type];
                    } else {
                        const span = document.createElement('span');
                        span.textContent = PIECE_GLYPHS[p.color][p.type];
                        if (p.type === 'O') span.className = 'drop-shadow-[0_0_8px_rgba(250,204,21,0.95)] scale-110';
                        else if (p.color === 'w') span.className = 'text-white drop-shadow-[0_2px_2px_rgba(15,23,42,0.95)]';
                        else span.className = 'text-slate-950 drop-shadow-[0_1px_1px_rgba(255,255,255,0.45)]';
                        sq.appendChild(span);
                    }
                }

                if (mv) {
                    const dot = document.createElement('div');
                    if (mv.capture) dot.className = mv.special ? 'absolute inset-0.5 rounded-lg border-4 border-cyan-300 pointer-events-none' : 'absolute inset-0.5 rounded-lg border-4 border-rose-500 pointer-events-none';
                    else dot.className = mv.special ? 'w-4 h-4 rounded-full bg-cyan-400 border-2 border-white pointer-events-none shadow' : 'w-3.5 h-3.5 rounded-full bg-emerald-500 border border-white pointer-events-none';
                    sq.appendChild(dot);
                }
                if (c === 0) { const rk = document.createElement('span'); rk.className = `absolute top-0.5 left-1 text-[9px] font-mono ${light ? 'text-amber-900' : 'text-amber-200'}`; rk.textContent = String(8 - r); sq.appendChild(rk); }
                if (r === 7) { const fl = document.createElement('span'); fl.className = `absolute bottom-0 right-1 text-[9px] font-mono ${light ? 'text-amber-900' : 'text-amber-200'}`; fl.textContent = FILES[c]; sq.appendChild(fl); }
                boardEl.appendChild(sq);
            }
        }

        const stEl = el('chess-status-text');
        const opp = currentOpponent();
        if (stEl) {
            if (chess.statusOverride) stEl.textContent = chess.statusOverride;
            else if (chess.mode === 'woewiCopy') stEl.textContent = '🪞 WÖWI: Klicke eine beliebige Figur (außer König) zum Kopieren!';
            else if (chess.mode === 'gokuKame') stEl.textContent = '🔥 KAMEHAMEHA: Klicke eine Richtung ab Goku!';
            else if (chess.mode === 'gojoBlue') stEl.textContent = '🔵 BLAU: Klicke ein Zielfeld!';
            else if (chess.mode === 'gojoRed') stEl.textContent = '🔴 ROT: Klicke ein Zielfeld!';
            else if (chess.mode === 'gojoPurple') stEl.textContent = '🟣 HOLLOW NUKE: Klicke eine gerade/diagonale Linie!';
            else if (PLACE_MODE_MAP[chess.mode]) stEl.textContent = `✨ Klicke ein Feld, um ${PIECE_GLYPHS.w[PLACE_MODE_MAP[chess.mode]]} einzusetzen (kein Limit!)`;
            else if (chess.turn === 'w') {
                stEl.textContent = chess.cheats.doubleMove
                    ? `⚡ Doppelzug! Zug ${chess.movesLeftThisTurn === 2 ? '1/2' : '2/2'} vs. ${opp.name} (${opp.eloLabel} Elo)`
                    : (wCheck ? '⚠️ Schach! Schütze deinen König!' : `Weiß (Du) vs. ${opp.icon} ${opp.name} (${opp.eloLabel} Elo)`);
            } else stEl.textContent = `${opp.icon} ${opp.name} überlegt...`;
        }

        const badges = el('chess-active-badges');
        if (badges) {
            const list = [];
            const gp = getGojoPowerCount();
            if (gp > 0) list.push(`<span class="px-2 py-0.5 rounded-full bg-indigo-900 border border-cyan-400 text-cyan-200 text-[10px] font-mono font-bold">♾️ Gojo-Power ×${gp}</span>`);
            if (chess.cheats.pawnJump) list.push('<span class="px-2 py-0.5 rounded-full bg-cyan-900 border border-cyan-400 text-cyan-200 text-[10px] font-mono font-bold">♟️ Springende Bauern</span>');
            if (chess.cheats.doubleMove) list.push(`<span class="px-2 py-0.5 rounded-full bg-purple-900 border border-purple-400 text-purple-200 text-[10px] font-mono font-bold">⚡ Doppelzug (${chess.movesLeftThisTurn})</span>`);
            if (chess.cheats.dumbAI) list.push('<span class="px-2 py-0.5 rounded-full bg-amber-900 border border-yellow-300 text-yellow-200 text-[10px] font-mono font-bold">🤪 KI geschwächt</span>');
            if (chess.shieldActive) list.push('<span class="px-2 py-0.5 rounded-full bg-sky-900 border border-sky-400 text-sky-200 text-[10px] font-mono font-bold">🛡️ Schutzschild</span>');
            if (chess.aiFrozenTurns > 0) list.push(`<span class="px-2 py-0.5 rounded-full bg-cyan-800 border border-cyan-300 text-white text-[10px] font-mono font-bold">❄️ KI eingefroren (${chess.aiFrozenTurns})</span>`);
            badges.innerHTML = list.join('');
        }

        if (el('chess-captured-black')) el('chess-captured-black').textContent = `Geschlagen: ${chess.capturedByWhite.length ? chess.capturedByWhite.join(' ') : '–'}`;
        if (el('chess-move-count')) el('chess-move-count').textContent = `Züge: ${chess.moveLog.length}`;
        if (el('chess-move-log')) {
            el('chess-move-log').innerHTML = chess.moveLog.length
                ? chess.moveLog.map((m, i) => `<span class="inline-block mr-2 mb-1 px-1.5 py-0.5 rounded-full bg-slate-800">${i + 1}. ${m}</span>`).join('')
                : 'Noch keine Züge.';
        }

        for (const [key, domSuffix] of [['pawnJump', 'pawnjump'], ['doubleMove', 'doublemove'], ['dumbAI', 'dumbai']]) {
            const on = !!chess.cheats[key];
            const stBadge = el(`cheat-state-${domSuffix}`);
            const btn = el(`cheat-btn-${domSuffix}`);
            if (stBadge) {
                stBadge.textContent = on ? 'AN' : 'AUS';
                stBadge.className = on ? 'font-mono text-[10px] px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 font-bold' : 'font-mono text-[10px] px-2 py-0.5 rounded-full bg-slate-950 text-slate-400';
            }
            if (btn) {
                btn.className = on
                    ? 'w-full text-left px-3 py-2 bg-emerald-900/75 hover:bg-emerald-800 border border-emerald-400 text-xs font-bold text-white flex items-center justify-between cursor-pointer transition'
                    : 'w-full text-left px-3 py-2 bg-slate-800/85 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200 flex items-center justify-between cursor-pointer transition';
            }
        }

        updateGojoAndAnimeBars();
        updateOpponentAndSpeedUI();
    }

    // ------------------------------------------------------------------------
    // Globale Schach-Funktionen
    // ------------------------------------------------------------------------
    window.openChessModal = function () {
        if (!chess.board.length) chess.board = createInitialBoard();
        const modal = el('chess-modal');
        if (modal) modal.classList.remove('hidden');
        renderChess();
    };
    window.closeChessModal = function () {
        if (chess.aiTimer) { clearTimeout(chess.aiTimer); chess.aiTimer = null; }
        const modal = el('chess-modal');
        if (modal) modal.classList.add('hidden');
    };
    window.toggleChessAdminPanel = function () {
        const panel = el('chess-admin-panel');
        if (panel) panel.classList.toggle('hidden');
        playSfx('click');
    };
    window.chessSetOpponent = function (oppId) {
        if (!CHESS_OPPONENTS[oppId]) return;
        chess.opponentId = oppId;
        window.chessResetGame();
        const opp = currentOpponent();
        if (opp.boss) {
            const admin = el('chess-admin-panel');
            if (admin) admin.classList.remove('hidden');
            chess.statusOverride = `🔥 BOSS: ${opp.name} (${opp.eloLabel} Elo • ${opp.subtitle})!`;
        } else {
            chess.statusOverride = `Gegner: ${opp.icon} ${opp.name} (${opp.eloLabel} Elo)`;
        }
        playSfx(opp.boss ? 'success' : 'click');
        renderChess();
    };
    window.chessSetAISpeed = function (ms) {
        chess.aiDelayMs = Number(ms) || 400;
        playSfx('click');
        updateOpponentAndSpeedUI();
    };
    window.chessResetGame = function () {
        if (chess.aiTimer) { clearTimeout(chess.aiTimer); chess.aiTimer = null; }
        const db = el('chess-boss-defeat-banner');
        if (db) db.classList.add('hidden');
        chess.board = createInitialBoard();
        chess.turn = 'w'; chess.selected = null; chess.legalMoves = []; chess.history = []; chess.moveLog = []; chess.capturedByWhite = [];
        chess.gameOver = false; chess.statusOverride = null; chess.mode = 'play'; chess.hintMove = null; chess.hoverCell = null;
        chess.movesLeftThisTurn = chess.cheats.doubleMove ? 2 : 1; chess.shieldActive = false; chess.aiFrozenTurns = 0;
        chess.gojoBlueCD = 0; chess.gojoRedCD = 0; chess.gokuCD = 0; chess.narutoCD = 0; chess.luffyCD = 0; chess.fxCells = [];
        renderChess();
    };
    window.chessUndoMove = function () {
        if (chess.aiTimer) { clearTimeout(chess.aiTimer); chess.aiTimer = null; }
        if (!chess.history.length) return;
        const prev = chess.history.pop();
        Object.assign(chess, {
            board: prev.board, turn: prev.turn, movesLeftThisTurn: prev.movesLeftThisTurn,
            capturedByWhite: prev.capturedByWhite, moveLog: prev.moveLog,
            shieldActive: prev.shieldActive, aiFrozenTurns: prev.aiFrozenTurns,
            gojoBlueCD: prev.gojoBlueCD || 0, gojoRedCD: prev.gojoRedCD || 0,
            gokuCD: prev.gokuCD || 0, narutoCD: prev.narutoCD || 0, luffyCD: prev.luffyCD || 0,
            selected: null, legalMoves: [], gameOver: false, statusOverride: null, mode: 'play'
        });
        renderChess();
    };
    window.chessShowHint = function () {
        if (chess.gameOver || chess.turn !== 'w') return;
        const moves = getAllLegalMoves('w', false);
        if (!moves.length) return;
        moves.sort((a, b) => (chess.board[b.tr][b.tc] ? PIECE_VALUES[chess.board[b.tr][b.tc].type] : 0) - (chess.board[a.tr][a.tc] ? PIECE_VALUES[chess.board[a.tr][a.tc].type] : 0));
        chess.hintMove = moves[0];
        chess.statusOverride = `💡 Tipp: ${FILES[moves[0].fc]}${8 - moves[0].fr} ➔ ${FILES[moves[0].tc]}${8 - moves[0].tr}`;
        playSfx('click'); renderChess();
    };
    window.chessEnterMode = function (mode) {
        if (chess.gameOver || chess.turn !== 'w') return;
        if (mode === 'gojoBlue' && chess.gojoBlueCD > 0) { chess.statusOverride = `🔵 Blau CD: ${chess.gojoBlueCD}`; playSfx('error'); renderChess(); return; }
        if (mode === 'gojoRed' && chess.gojoRedCD > 0) { chess.statusOverride = `🔴 Rot CD: ${chess.gojoRedCD}`; playSfx('error'); renderChess(); return; }
        if (mode === 'gojoPurple' && (chess.gojoBlueCD > 0 || chess.gojoRedCD > 0)) { chess.statusOverride = '🟣 Für Hollow Nuke müssen Blau + Rot bereit sein!'; playSfx('error'); renderChess(); return; }
        if (mode === 'gokuKame' && chess.gokuCD > 0) { chess.statusOverride = `🔥 Kamehameha CD: ${chess.gokuCD}`; playSfx('error'); renderChess(); return; }
        chess.mode = chess.mode === mode ? 'play' : mode;
        chess.selected = null; chess.legalMoves = []; chess.hoverCell = null; chess.statusOverride = null;
        playSfx('click'); renderChess();
    };
    window.chessQuickSpawnPiece = function (type) {
        if (chess.gameOver) return;
        const preferred = [[4, 4], [4, 3], [5, 4], [5, 3], [4, 5], [4, 2], [5, 5], [5, 2], [4, 6], [4, 1], [5, 6], [5, 1], [3, 4], [3, 3], [3, 5], [3, 2]];
        let spot = null;
        for (const [r, c] of preferred) { if (!chess.board[r][c]) { spot = { r, c }; break; } }
        if (!spot) {
            for (let r = 7; r >= 0; r--) {
                for (let c = 0; c < 8; c++) { if (!chess.board[r][c]) { spot = { r, c }; break; } }
                if (spot) break;
            }
        }
        if (!spot) { chess.statusOverride = '⚠️ Kein freies Feld mehr auf dem Brett!'; renderChess(); return; }
        pushHistory();
        // NIEMALS vorhandene Gojos/Helden löschen — KEIN LIMIT!
        chess.board[spot.r][spot.c] = { color: 'w', type, moved: false };
        chess.mode = 'play';
        const lbl = PIECE_GLYPHS.w[type];
        const gp = getGojoPowerCount();
        chess.statusOverride = (type === 'G' || type === 'W')
            ? `✨ ${lbl} auf ${FILES[spot.c]}${8 - spot.r}! Gojo-Power jetzt ×${gp} (größeres Blau/Rot & Hollow Nuke!)`
            : `✨ ${lbl} auf ${FILES[spot.c]}${8 - spot.r} erschienen!`;
        triggerFx([{ r: spot.r, c: spot.c, type: 'infinity' }], 750);
        playSfx('success');
        renderChess();
    };
    window.chessQuickSpawnDotter = function () { window.chessQuickSpawnPiece('O'); };
    window.chessQuickSpawnGojo = function () { window.chessQuickSpawnPiece('G'); };
    window.chessResetGojoCooldowns = function () {
        chess.gojoBlueCD = 0; chess.gojoRedCD = 0; chess.gokuCD = 0; chess.narutoCD = 0; chess.luffyCD = 0;
        chess.statusOverride = '🔋 Alle Helden voll aufgeladen! Blau, Rot, Hollow Nuke, Kamehameha, Doppelgänger & Gatling bereit!';
        playSfx('success'); renderChess();
    };
    window.chessBossUltraPack = function () {
        chess.cheats.doubleMove = true; chess.cheats.pawnJump = true;
        chess.gojoBlueCD = 0; chess.gojoRedCD = 0; chess.gokuCD = 0; chess.narutoCD = 0; chess.luffyCD = 0;
        if (!chess.gameOver && chess.turn === 'w') chess.movesLeftThisTurn = 2;
        window.chessQuickSpawnPiece('G');
        window.chessQuickSpawnPiece('W');
        window.chessQuickSpawnPiece('O');
        chess.statusOverride = '🔥 BOSS-ULTRA-START! Gojo + Wöwi + Dotter + Doppelzug + Springende Bauern!';
        playSfx('success'); renderChess();
    };
    window.chessToggleCheat = function (key) {
        chess.cheats[key] = !chess.cheats[key];
        if (key === 'doubleMove' && chess.turn === 'w' && !chess.gameOver) chess.movesLeftThisTurn = chess.cheats.doubleMove ? 2 : 1;
        chess.statusOverride = null;
        playSfx(chess.cheats[key] ? 'success' : 'click');
        renderChess();
    };
    window.chessPromoteAllPawns = function () {
        if (chess.gameOver) return;
        pushHistory(); let count = 0;
        for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
            const p = chess.board[r][c];
            if (p && p.color === 'w' && p.type === 'P') { p.type = 'Q'; count += 1; }
        }
        chess.statusOverride = count > 0 ? `👑 ${count} weiße Bauern wurden zu Damen gekrönt!` : '👑 Keine weißen Bauern mehr!';
        playSfx('success'); renderChess();
    };
    window.chessActivateShield = function () {
        chess.shieldActive = true;
        chess.statusOverride = '🛡️ Gold-Schutzschild aktiv! Schwarz darf 1 Runde keine Figur schlagen!';
        playSfx('success'); renderChess();
    };
    window.chessFreezeAI = function () {
        chess.aiFrozenTurns += 1;
        chess.statusOverride = '❄️ Gegner eingefroren! Schwarz setzt die nächste Runde aus!';
        playSfx('success'); renderChess();
    };
})();
