/**
 * ============================================================================
 * RECHENWERK 3D — DUS 3D-FLUGHAFEN, ECHTER 3D-FLUG, BLENDER NASA-RAKETEN,
 * MONDLANDUNG, KOMPLEXE CRUNCHLABS-PHYSIKLABORE, ACCOUNTS (Klasse 5–10),
 * BESTENLISTE, 3-WARNUNGEN-UMBENENNEN, ANONYME ADMIN-NACHRICHTEN & SETTINGS
 * ============================================================================
 */
(function () {
    'use strict';

    const LS_ACCOUNTS = 'rechenwerk_accounts_v1';
    const LS_SETTINGS = 'rechenwerk_settings_v1';
    const LS_MESSAGES = 'rechenwerk_secret_messages_v1';

    function el(id) { return document.getElementById(id); }
    function sfx(type) { if (typeof window.playExternalSound === 'function') window.playExternalSound(type); }
    function award(pts, reason) { if (pts > 0 && typeof window.awardExternalPoints === 'function') window.awardExternalPoints(pts, reason); }
    function decodeB64(b64) {
        const bin = atob(b64), bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return bytes.buffer;
    }
    function escapeHtml(s) {
        return String(s || '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    }

    // ========================================================================
    // TEIL A: ACCOUNTS (INKL. KLASSE 5–10), LEVEL, BESTENLISTE & EINSTELLUNGEN
    // ========================================================================
    const RANDOM_PREFIX = ['Turbo', 'Astro', 'Wupper', 'Mathe', 'Kometen', 'Solar', 'Quantum', 'Silber', 'Schwebebahn', 'Sternen'];
    const RANDOM_SUFFIX = ['Otter', 'Fuchs', 'Rakete', 'Stern', 'Dachs', 'Biber', 'Falke', 'Drache', 'Luchs', 'Komet'];
    const BUILTIN_RIVALS = [
        { id: 'bot_1', name: 'DotterBot', points: 1850, grade: 9, isBot: true },
        { id: 'bot_2', name: 'SternwarteFox', points: 1240, grade: 8, isBot: true },
        { id: 'bot_3', name: 'SchwebebahnPro', points: 860, grade: 7, isBot: true },
        { id: 'bot_4', name: 'MINT-Fuchs', points: 520, grade: 6, isBot: true },
        { id: 'bot_5', name: 'WupperKomet', points: 240, grade: 5, isBot: true }
    ];

    const state = {
        accounts: [], activeId: 'owner_tom',
        settings: { airportUnlocked: false, redeemed: [] },
        messages: [],
        renameStep: 0, pendingRename: '',
        accountTab: 'profile',
        airportDest: 'hub', // hub | flight | nasa | crunch
        flightTarget: 'nasa', // nasa | crunch
        nasaTab: 'launch3d', // launch3d | builder | lander | learn | next
        crunchTab: 'disc', // disc | cat | vortex | gear
        mountedAirport: false, mountedAccount: false, mountedSettings: false
    };

    function getLevelInfo(points) {
        const pts = Math.max(0, Number(points) || 0);
        const level = 1 + Math.floor(pts / 150);
        const xpInLevel = pts % 150;
        let title = 'Otter-Neuling';
        if (level >= 20) title = 'Rechenwerk-Legende';
        else if (level >= 12) title = 'Sternen-Champion';
        else if (level >= 8) title = 'MINT-Genie';
        else if (level >= 5) title = 'Wuppertal-Profi';
        else if (level >= 3) title = 'CFG-Entdecker';
        else if (level >= 2) title = 'Rechen-Starter';
        return { level, xpInLevel, xpMax: 150, pct: Math.round((xpInLevel / 150) * 100), title };
    }
    function gradeTierLabel(g) { return g <= 6 ? 'Unterstufe (Kl. 5–6)' : (g <= 8 ? 'Mittelstufe (Kl. 7–8)' : 'Oberstufe Sek I (Kl. 9–10)'); }
    function makeRandomName() {
        return RANDOM_PREFIX[Math.floor(Math.random() * RANDOM_PREFIX.length)] + RANDOM_SUFFIX[Math.floor(Math.random() * RANDOM_SUFFIX.length)] + String(Math.floor(10 + Math.random() * 89));
    }

    function loadAllState() {
        try {
            const rawA = JSON.parse(localStorage.getItem(LS_ACCOUNTS) || 'null');
            if (rawA && Array.isArray(rawA.accounts) && rawA.accounts.length) {
                state.accounts = rawA.accounts.map((a) => ({ ...a, grade: Math.max(5, Math.min(10, Number(a.grade) || 6)) }));
                state.activeId = rawA.activeId || state.accounts[0].id;
            }
        } catch (e) {}
        if (!state.accounts.some((a) => a.id === 'owner_tom')) state.accounts.unshift({ id: 'owner_tom', name: 'Tom', isOwner: true, points: 0, grade: 6 });
        if (!state.accounts.some((a) => a.id === state.activeId)) state.activeId = 'owner_tom';
        try {
            const rawS = JSON.parse(localStorage.getItem(LS_SETTINGS) || 'null');
            if (rawS) { state.settings.airportUnlocked = !!rawS.airportUnlocked; state.settings.redeemed = Array.isArray(rawS.redeemed) ? rawS.redeemed : []; }
        } catch (e) {}
        try {
            const rawM = JSON.parse(localStorage.getItem(LS_MESSAGES) || 'null');
            if (Array.isArray(rawM)) state.messages = rawM;
        } catch (e) {}
    }
    function saveAccounts() { try { localStorage.setItem(LS_ACCOUNTS, JSON.stringify({ accounts: state.accounts, activeId: state.activeId })); } catch (e) {} }
    function saveSettings() { try { localStorage.setItem(LS_SETTINGS, JSON.stringify(state.settings)); } catch (e) {} }
    function saveMessages() { try { localStorage.setItem(LS_MESSAGES, JSON.stringify(state.messages)); } catch (e) {} }
    function getActiveAccount() { return state.accounts.find((a) => a.id === state.activeId) || state.accounts[0]; }

    window.getActiveAccountGrade = function () { return Math.max(5, Math.min(10, Number(getActiveAccount().grade) || 6)); };
    window.setAccountGrade = function (g) {
        const acc = getActiveAccount(); acc.grade = Math.max(5, Math.min(10, Number(g) || 6));
        saveAccounts(); updateHeaderBadges(); renderAccountModal();
        if (typeof window.onAccountGradeChanged === 'function') window.onAccountGradeChanged(acc.grade);
        sfx('click');
    };

    function getMessagesForActive() { const acc = getActiveAccount(); return state.messages.filter((m) => m.toId === 'all' || m.toId === acc.id); }
    function getUnreadCount() { const acc = getActiveAccount(); return getMessagesForActive().filter((m) => !Array.isArray(m.readBy) || !m.readBy.includes(acc.id)).length; }

    function updateHeaderBadges() {
        const acc = getActiveAccount(), lv = getLevelInfo(acc.points), unread = getUnreadCount();
        const btn = el('btn-account-toggle');
        if (btn) {
            const mailBadge = unread > 0 ? ` <span class="ml-0.5 px-1 rounded-full bg-rose-500 text-white text-[9px] font-extrabold animate-pulse">✉️${unread}</span>` : '';
            btn.title = `${acc.name} • Klasse ${acc.grade} • Level ${lv.level} (${acc.points} Pkt.)`;
            btn.innerHTML = `<span>${acc.isOwner ? '👑' : '👤'}${escapeHtml(acc.name)}•K${acc.grade}•L${lv.level}${mailBadge}</span>`;
        }
        const airBtn = el('btn-airport-toggle'); if (airBtn) airBtn.classList.toggle('hidden', !state.settings.airportUnlocked);
        const banner = el('secret-msg-toast');
        if (banner) {
            banner.classList.toggle('hidden', unread === 0);
            if (unread > 0 && el('secret-msg-toast-text')) el('secret-msg-toast-text').textContent = `✉️ Du hast ${unread} neue geheime Nachricht${unread > 1 ? 'en' : ''} erhalten!`;
        }
        ['admin-msg-target', 'secret-admin-msg-target'].forEach((id) => {
            const sel = el(id); if (!sel) return;
            const prev = sel.value || 'all';
            sel.innerHTML = `<option value="all">Alle Nutzer</option>` + state.accounts.map((a) => `<option value="${escapeHtml(a.id)}">${a.isOwner ? '👑 ' : ''}${escapeHtml(a.name)} (Kl.${a.grade})</option>`).join('');
            sel.value = Array.from(sel.options).some((o) => o.value === prev) ? prev : 'all';
        });
    }

    window.onRechenwerkScoreChange = function (totalScore) {
        const acc = getActiveAccount(); if (!acc) return;
        acc.points = Math.max(0, Number(totalScore) || 0);
        saveAccounts(); updateHeaderBadges();
        if (state.mountedAccount && el('account-modal') && !el('account-modal').classList.contains('hidden')) renderAccountModal();
    };

    window.sendSecretAdminMessage = function (prefix) {
        const tId = prefix === 'secret' ? 'secret-admin-msg-target' : 'admin-msg-target';
        const iId = prefix === 'secret' ? 'secret-admin-msg-text' : 'admin-msg-text';
        const sId = prefix === 'secret' ? 'secret-admin-msg-status' : 'admin-msg-status';
        const text = (el(iId) && el(iId).value.trim()) || ''; if (!text) return;
        state.messages.unshift({ id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, toId: (el(tId) && el(tId).value) || 'all', text, ts: new Date().toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }), readBy: [] });
        saveMessages(); if (el(iId)) el(iId).value = '';
        if (el(sId)) { el(sId).textContent = '✓ Anonym hinterlegt!'; el(sId).classList.remove('hidden'); setTimeout(() => el(sId) && el(sId).classList.add('hidden'), 3200); }
        updateHeaderBadges(); sfx('success');
    };

    function mountAccountModal() {
        if (state.mountedAccount && el('account-modal')) return;
        const wrap = document.createElement('div');
        wrap.id = 'account-modal';
        wrap.className = 'hidden fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-2 sm:p-4';
        wrap.innerHTML = `
            <div class="w-full max-w-2xl max-h-[92dvh] bg-slate-900 border-2 border-amber-400/75 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
                <div class="flex items-center justify-between px-4 py-2.5 bg-slate-950 border-b border-amber-500/30">
                    <span class="text-sm sm:text-base font-extrabold text-amber-300">👤 Accounts, Klasse, Level &amp; Bestenliste</span>
                    <button type="button" onclick="closeAccountModal()" class="px-3 py-1 text-xs font-bold bg-slate-800 text-slate-200 border border-slate-600 cursor-pointer">✕</button>
                </div>
                <div class="flex flex-wrap gap-1.5 px-4 py-2 bg-slate-950/75 border-b border-slate-800">
                    <button type="button" id="acc-tab-profile" onclick="switchAccountTab('profile')" class="px-3 py-1 text-xs font-bold border cursor-pointer bg-amber-500 text-slate-950 border-yellow-200">👤 Profil &amp; Klasse</button>
                    <button type="button" id="acc-tab-leaderboard" onclick="switchAccountTab('leaderboard')" class="px-3 py-1 text-xs font-bold border cursor-pointer bg-slate-800 text-slate-200 border-slate-600">🏆 Bestenliste</button>
                    <button type="button" id="acc-tab-inbox" onclick="switchAccountTab('inbox')" class="px-3 py-1 text-xs font-bold border cursor-pointer bg-slate-800 text-slate-200 border-slate-600">✉️ Geheime Nachrichten</button>
                </div>
                <div id="account-modal-body" class="flex-1 overflow-y-auto p-4 space-y-3"></div>
                <div id="rename-warning-box" class="hidden fixed inset-0 z-[60] bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-4"></div>
            </div>`;
        document.body.appendChild(wrap);
        state.mountedAccount = true;
    }

    function renderAccountModal() {
        const body = el('account-modal-body'); if (!body) return;
        const acc = getActiveAccount(), lv = getLevelInfo(acc.points), unread = getUnreadCount();
        Object.entries({ profile: 'acc-tab-profile', leaderboard: 'acc-tab-leaderboard', inbox: 'acc-tab-inbox' }).forEach(([k, id]) => {
            const b = el(id); if (!b) return;
            b.className = k === state.accountTab ? 'px-3 py-1 text-xs font-bold border cursor-pointer bg-amber-500 text-slate-950 border-yellow-200' : 'px-3 py-1 text-xs font-bold border cursor-pointer bg-slate-800 text-slate-200 border-slate-600';
            if (k === 'inbox') b.textContent = unread > 0 ? `✉️ Geheime Nachrichten (${unread})` : '✉️ Geheime Nachrichten';
        });
        if (state.accountTab === 'profile') {
            body.innerHTML = `
                <div class="p-3.5 rounded-xl bg-slate-950/85 border border-amber-400/50 space-y-2">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <div class="flex items-center gap-2">
                                <span class="text-lg font-extrabold text-white">${escapeHtml(acc.name)}</span>
                                ${acc.isOwner ? '<span class="px-2 py-0.5 text-[10px] font-mono font-extrabold bg-amber-400 text-slate-950 rounded-full">👑 OWNER</span>' : ''}
                                <span class="px-2 py-0.5 text-[10px] font-mono font-bold bg-sky-500/30 border border-sky-400/60 text-sky-200 rounded-full">🎓 Kl. ${acc.grade}</span>
                            </div>
                            <p class="text-xs font-mono text-emerald-300">Level ${lv.level} • ${lv.title} • ${acc.points} Punkte</p>
                        </div>
                        <button type="button" onclick="openAccountRenameFlow()" class="px-3 py-1.5 text-xs font-bold bg-sky-600/85 text-white border border-sky-300 cursor-pointer">✏️ Namen ändern</button>
                    </div>
                    <div class="w-full h-3 bg-slate-800 rounded-full overflow-hidden border border-slate-700"><div class="h-full bg-gradient-to-r from-emerald-400 to-amber-400" style="width:${lv.pct}%"></div></div>
                    <div class="text-[10px] font-mono text-slate-400 flex justify-between"><span>XP: ${lv.xpInLevel} / ${lv.xpMax}</span><span>Nächstes Level: Lv.${lv.level + 1}</span></div>
                </div>

                <div class="p-3.5 rounded-xl bg-slate-950/85 border border-sky-400/50 space-y-2">
                    <div class="flex flex-wrap items-center justify-between gap-1 text-xs font-mono">
                        <span class="font-bold text-sky-300 uppercase">🎓 Deine Klasse (5.–10. Klasse)</span>
                        <span class="text-emerald-300">${gradeTierLabel(acc.grade)}</span>
                    </div>
                    <div class="flex flex-wrap gap-1.5">
                        ${[5, 6, 7, 8, 9, 10].map((g) => `<button type="button" onclick="setAccountGrade(${g})" class="px-3 py-1.5 text-xs font-extrabold border cursor-pointer ${acc.grade === g ? 'bg-sky-500 text-slate-950 border-sky-200' : 'bg-slate-800 text-slate-200 border-slate-600'}">Kl. ${g}</button>`).join('')}
                    </div>
                    <p class="text-[10px] text-slate-400">Passt die Schwierigkeit der Junior-Uni-Experimente (Chemie, Physik, Optik &amp; Informatik) automatisch an!</p>
                </div>

                <div class="p-3.5 rounded-xl bg-slate-950/75 border border-slate-700 space-y-2">
                    <div class="text-xs font-mono font-bold text-slate-300 uppercase">🔁 Account wechseln</div>
                    <div class="flex flex-wrap gap-1.5">${state.accounts.map((a) => `<button type="button" onclick="switchActiveAccount('${escapeHtml(a.id)}')" class="px-3 py-1.5 text-xs font-bold border cursor-pointer ${a.id === acc.id ? 'bg-emerald-600 text-white border-emerald-200' : 'bg-slate-800 text-slate-200 border-slate-600'}">${a.isOwner ? '👑 ' : ''}${escapeHtml(a.name)} (Kl.${a.grade} • Lv.${getLevelInfo(a.points).level})</button>`).join('')}</div>
                </div>

                <div class="p-3.5 rounded-xl bg-slate-950/75 border border-slate-700 space-y-2">
                    <div class="text-xs font-mono font-bold text-cyan-300 uppercase">➕ Neuen Account erstellen (Spitzname empfohlen!)</div>
                    <div class="flex flex-wrap items-center gap-2">
                        <input id="new-acc-name" type="text" maxlength="20" placeholder="Spitzname (kein Realname!)" class="flex-1 min-w-[140px] bg-slate-900 border border-slate-600 rounded-xl px-3 py-1.5 text-xs text-white font-mono">
                        <select id="new-acc-grade" class="bg-slate-900 border border-slate-600 rounded-xl px-2 py-1.5 text-xs text-white font-mono">${[5,6,7,8,9,10].map((g) => `<option value="${g}" ${g === 6 ? 'selected' : ''}>Kl. ${g}</option>`).join('')}</select>
                        <button type="button" onclick="fillRandomAccountName()" class="px-3 py-1.5 text-xs font-bold bg-purple-600/80 text-white border border-purple-300 cursor-pointer">🎲 Random-Name</button>
                        <button type="button" onclick="createNewAccount()" class="px-3 py-1.5 text-xs font-bold bg-emerald-600 text-white border border-emerald-200 cursor-pointer">Erstellen</button>
                    </div>
                </div>`;
        } else if (state.accountTab === 'leaderboard') {
            const rows = [...state.accounts.map((a) => ({ ...a, isMe: a.id === acc.id })), ...BUILTIN_RIVALS].sort((a, b) => b.points - a.points);
            body.innerHTML = `<div class="space-y-1.5">${rows.map((r, i) => {
                const rlv = getLevelInfo(r.points);
                return `<div class="flex items-center justify-between px-3 py-2 rounded-xl border ${r.isMe ? 'bg-emerald-950/70 border-emerald-400/70' : 'bg-slate-950/70 border-slate-700'}">
                    <div class="flex items-center gap-2"><span class="w-7 text-center font-mono font-extrabold text-sm text-amber-300">${i === 0 ? '🥇' : (i === 1 ? '🥈' : (i === 2 ? '🥉' : `#${i + 1}`))}</span><span class="text-xs sm:text-sm font-bold text-white">${escapeHtml(r.name)}</span><span class="px-1.5 py-0.5 text-[9px] font-mono bg-sky-500/20 text-sky-200 rounded-full">Kl.${r.grade || 6}</span>${r.isOwner ? '<span class="px-1.5 py-0.5 text-[9px] font-mono font-extrabold bg-amber-400 text-slate-950 rounded-full">👑 OWNER</span>' : ''}${r.isMe ? '<span class="px-1.5 py-0.5 text-[9px] font-mono font-bold bg-emerald-500/30 text-emerald-200 rounded-full">DU</span>' : ''}</div>
                    <div class="font-mono text-xs"><span class="text-sky-300 font-bold">Lv.${rlv.level}</span><span class="ml-2 text-emerald-300 font-extrabold">${r.points} Pkt.</span></div>
                </div>`;
            }).join('')}</div>`;
        } else {
            const msgs = getMessagesForActive();
            body.innerHTML = msgs.length === 0
                ? `<div class="p-6 text-center text-xs font-mono text-slate-400 bg-slate-950/60 rounded-xl border border-slate-800">🦉 Noch keine geheimen Nachrichten im Postfach.</div>`
                : `<div class="space-y-2">${msgs.map((m) => {
                    const read = Array.isArray(m.readBy) && m.readBy.includes(acc.id);
                    return `<div class="p-3 rounded-xl border ${read ? 'bg-slate-950/60 border-slate-700' : 'bg-indigo-950/65 border-indigo-400/70'}"><div class="flex items-center justify-between text-[10px] font-mono text-indigo-300 mb-1"><span>🦉 Unbekannter Absender</span><span>${escapeHtml(m.ts)}</span></div><p class="text-xs sm:text-sm text-white">${escapeHtml(m.text)}</p><div class="flex gap-1.5 mt-2">${!read ? `<button type="button" onclick="markSecretMsgRead('${escapeHtml(m.id)}')" class="px-2.5 py-0.5 text-[10px] font-bold bg-emerald-600/80 text-white border border-emerald-300 cursor-pointer">✓ Gelesen</button>` : ''}<button type="button" onclick="deleteSecretMsg('${escapeHtml(m.id)}')" class="px-2.5 py-0.5 text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-600 cursor-pointer">🗑 Löschen</button></div></div>`;
                }).join('')}</div>`;
        }
    }

    window.markSecretMsgRead = function (id) { const acc = getActiveAccount(), m = state.messages.find((x) => x.id === id); if (m) { if (!Array.isArray(m.readBy)) m.readBy = []; if (!m.readBy.includes(acc.id)) m.readBy.push(acc.id); saveMessages(); updateHeaderBadges(); renderAccountModal(); } };
    window.deleteSecretMsg = function (id) { state.messages = state.messages.filter((x) => x.id !== id); saveMessages(); updateHeaderBadges(); renderAccountModal(); };
    window.fillRandomAccountName = function () { const i = el('new-acc-name'); if (i) i.value = makeRandomName(); };
    window.createNewAccount = function () {
        const inp = el('new-acc-name'), gs = el('new-acc-grade');
        const name = (inp && inp.value.trim()) || makeRandomName();
        const grade = Math.max(5, Math.min(10, Number(gs && gs.value) || 6));
        const id = `acc_${Date.now()}`;
        state.accounts.push({ id, name, isOwner: false, points: 0, grade });
        state.activeId = id; saveAccounts();
        if (typeof window.syncScoreFromAccount === 'function') window.syncScoreFromAccount(0);
        if (typeof window.onAccountGradeChanged === 'function') window.onAccountGradeChanged(grade);
        updateHeaderBadges(); renderAccountModal(); sfx('success');
    };
    window.switchActiveAccount = function (id) {
        const f = state.accounts.find((a) => a.id === id); if (!f) return;
        state.activeId = f.id; saveAccounts();
        if (typeof window.syncScoreFromAccount === 'function') window.syncScoreFromAccount(f.points || 0);
        if (typeof window.onAccountGradeChanged === 'function') window.onAccountGradeChanged(f.grade || 6);
        updateHeaderBadges(); renderAccountModal(); sfx('click');
    };
    window.switchAccountTab = function (t) { state.accountTab = t; renderAccountModal(); };

    const RENAME_WARNINGS = [
        'Bitte nicht den Realnamen nehmen',
        'Achtung den Realnamen nicht nutzen sonst könnte man gemobbt werden',
        'Letzte Warnung (3/3): Bist du absolut sicher, dass das ein Spitzname und NICHT dein echter Name ist?'
    ];
    window.openAccountRenameFlow = function () { state.renameStep = 1; state.pendingRename = ''; renderRenameWarning(); };
    window.cancelRenameFlow = function () { state.renameStep = 0; const b = el('rename-warning-box'); if (b) b.classList.add('hidden'); };
    window.renameUseRandom = function () { getActiveAccount().name = makeRandomName(); saveAccounts(); window.cancelRenameFlow(); updateHeaderBadges(); renderAccountModal(); sfx('success'); };
    window.advanceRenameWarning = function () {
        if (state.renameStep === 1) { const inp = el('rename-input-field'); if (inp && inp.value.trim()) state.pendingRename = inp.value.trim(); }
        if (state.renameStep < 3) { state.renameStep++; renderRenameWarning(); }
        else { const finalName = state.pendingRename || ''; if (finalName) { getActiveAccount().name = finalName.slice(0, 20); saveAccounts(); sfx('success'); } window.cancelRenameFlow(); updateHeaderBadges(); renderAccountModal(); }
    };
    function renderRenameWarning() {
        const box = el('rename-warning-box'); if (!box) return;
        const s = state.renameStep; if (s < 1 || s > 3) { box.classList.add('hidden'); return; }
        box.classList.remove('hidden');
        box.innerHTML = `<div class="w-full max-w-md bg-slate-900 border-2 ${s === 3 ? 'border-rose-500' : (s === 2 ? 'border-orange-400' : 'border-amber-400')} rounded-2xl p-5 shadow-2xl space-y-3 text-center">
            <div class="text-xs font-mono font-bold text-amber-300 uppercase">⚠️ SICHERHEITS-WARNUNG ${s} VON 3</div>
            <p class="text-sm sm:text-base font-extrabold text-white">„${RENAME_WARNINGS[s - 1]}“</p>
            ${s === 1 ? `<input id="rename-input-field" type="text" maxlength="20" value="${escapeHtml(state.pendingRename)}" placeholder="Neuen Spitznamen eingeben..." class="w-full bg-slate-950 border border-slate-600 rounded-xl px-3 py-2 text-xs text-white font-mono text-center">` : `<div class="text-xs font-mono text-slate-300">Geplanter Name: <strong class="text-amber-300">${escapeHtml(state.pendingRename || '(leer)')}</strong></div>`}
            <div class="flex flex-col gap-2 pt-1">
                <button type="button" onclick="advanceRenameWarning()" class="w-full py-2 text-xs font-extrabold border cursor-pointer ${s === 3 ? 'bg-rose-600 text-white border-rose-300' : 'bg-amber-500 text-slate-950 border-yellow-200'}">${s === 3 ? '✅ Ja, sicher – jetzt umbenennen' : `Verstanden – Weiter (${s}/3)`}</button>
                <button type="button" onclick="renameUseRandom()" class="w-full py-2 text-xs font-bold bg-purple-600/85 text-white border border-purple-300 cursor-pointer">🎲 Zufallsnamen nehmen</button>
                <button type="button" onclick="cancelRenameFlow()" class="w-full py-1.5 text-xs font-bold bg-slate-800 text-slate-300 border border-slate-600 cursor-pointer">Abbrechen</button>
            </div></div>`;
    }
    window.openAccountModal = function (tab) { mountAccountModal(); if (tab) state.accountTab = tab; el('account-modal').classList.remove('hidden'); renderAccountModal(); };
    window.closeAccountModal = function () { const m = el('account-modal'); if (m) m.classList.add('hidden'); window.cancelRenameFlow(); };

    // --- SETTINGS ---
    function mountSettingsModal() {
        if (state.mountedSettings && el('settings-modal')) return;
        const wrap = document.createElement('div');
        wrap.id = 'settings-modal';
        wrap.className = 'hidden fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-2 sm:p-4';
        wrap.innerHTML = `<div class="w-full max-w-md bg-slate-900 border-2 border-cyan-400/75 rounded-2xl shadow-2xl overflow-hidden">
            <div class="flex items-center justify-between px-4 py-2.5 bg-slate-950 border-b border-cyan-500/30"><span class="text-sm font-extrabold text-cyan-300">⚙️ Einstellungen &amp; Geheimcodes</span><button type="button" onclick="closeSettingsModal()" class="px-3 py-1 text-xs font-bold bg-slate-800 text-slate-200 border border-slate-600 cursor-pointer">✕</button></div>
            <div class="p-4 space-y-3">
                <div class="p-3 rounded-xl bg-slate-950/80 border border-amber-400/50 space-y-2">
                    <div class="text-xs font-mono font-bold text-amber-300">🎁 Geheimcode einlösen</div>
                    <div class="flex gap-2"><input id="settings-code-input" type="text" placeholder="Code eingeben..." autocomplete="off" class="flex-1 bg-slate-900 border border-slate-600 rounded-xl px-3 py-2 text-xs text-white font-mono"><button type="button" onclick="redeemSecretCode()" class="px-3.5 py-2 bg-amber-500 text-slate-950 border border-yellow-200 text-xs font-extrabold cursor-pointer">Einlösen</button></div>
                    <div id="settings-code-feedback" class="hidden text-xs font-mono"></div>
                </div>
                <div id="settings-airport-shortcut" class="${state.settings.airportUnlocked ? '' : 'hidden'} p-3 rounded-xl bg-emerald-950/75 border border-emerald-400/60 space-y-2">
                    <div class="text-xs font-bold text-emerald-200">✅ DUS Flughafen freigeschaltet!</div>
                    <div class="flex flex-wrap gap-2">
                        <button type="button" onclick="closeSettingsModal(); openAirportModal('hub')" class="px-3 py-1.5 text-xs font-bold bg-sky-600 text-white border border-sky-200 cursor-pointer">✈️ Zum DUS Flughafen</button>
                        <button type="button" onclick="closeSettingsModal(); if(window.openJuniorUniModal) window.openJuniorUniModal('ride')" class="px-3 py-1.5 text-xs font-bold bg-purple-600 text-white border border-purple-200 cursor-pointer">🏫 Junior Uni 3D</button>
                    </div>
                </div>
                <div class="grid grid-cols-2 gap-2">
                    <button type="button" onclick="if(typeof toggleSound==='function') toggleSound()" class="py-2 text-xs font-bold bg-slate-800 text-slate-200 border border-slate-600 cursor-pointer">🔊 Ton umschalten</button>
                    <button type="button" onclick="if(typeof cycleCameraMode==='function') cycleCameraMode()" class="py-2 text-xs font-bold bg-slate-800 text-slate-200 border border-slate-600 cursor-pointer">🎥 Kamera wechseln</button>
                    <button type="button" onclick="closeSettingsModal(); openAccountModal('profile')" class="py-2 text-xs font-bold bg-slate-800 text-slate-200 border border-slate-600 cursor-pointer">👤 Account &amp; Klasse</button>
                    <button type="button" onclick="closeSettingsModal(); openAccountModal('leaderboard')" class="py-2 text-xs font-bold bg-slate-800 text-slate-200 border border-slate-600 cursor-pointer">🏆 Bestenliste</button>
                </div></div></div>`;
        document.body.appendChild(wrap);
        state.mountedSettings = true;
    }
    window.redeemSecretCode = function () {
        const inp = el('settings-code-input'), fb = el('settings-code-feedback'); if (!inp || !fb) return;
        const code = inp.value.trim().toLowerCase(); fb.classList.remove('hidden');
        if (code === 'damechemie123nasa' || code === 'flughafen' || code === 'crunchlabs') {
            const first = !state.settings.redeemed.includes(code);
            state.settings.airportUnlocked = true;
            if (first) { state.settings.redeemed.push(code); award(500, 'Geheimcode eingelöst! DUS Flughafen frei!'); }
            saveSettings(); updateHeaderBadges();
            const sc = el('settings-airport-shortcut'); if (sc) sc.classList.remove('hidden');
            fb.className = 'text-xs font-mono text-emerald-300 font-bold';
            fb.textContent = first ? '🎉 Code gültig! ✈️ DUS Flughafen (NASA & CrunchLabs) frei +500 Pkt.!' : '✅ Bereits eingelöst!';
            sfx('success');
        } else { fb.className = 'text-xs font-mono text-rose-400 font-bold'; fb.textContent = '❌ Unbekannter Code. Tipp: DameChemie123NASA'; sfx('error'); }
    };
    window.openSettingsModal = function () { mountSettingsModal(); el('settings-modal').classList.remove('hidden'); el('settings-airport-shortcut').classList.toggle('hidden', !state.settings.airportUnlocked); };
    window.closeSettingsModal = function () { const m = el('settings-modal'); if (m) m.classList.add('hidden'); };

    // ========================================================================
    // TEIL B: DUS 3D-FLUGHAFEN (Blender GLB) + ECHTER 3D-FLUG
    // ========================================================================
    const DUS = {
        init: false, running: false, rafId: null, lastTs: 0,
        scene: null, camera: null, renderer: null,
        skyCar: null, planeNasa: null, planeCrunch: null, orbitAngle: 0.5
    };
    function stopAll3DAndCanvasLoops() {
        DUS.running = false; if (DUS.rafId) { cancelAnimationFrame(DUS.rafId); DUS.rafId = null; }
        FLT.running = false; if (FLT.rafId) { cancelAnimationFrame(FLT.rafId); FLT.rafId = null; }
        N3D.running = false; if (N3D.rafId) { cancelAnimationFrame(N3D.rafId); N3D.rafId = null; }
        LND.running = false; if (LND.rafId) { cancelAnimationFrame(LND.rafId); LND.rafId = null; }
        CRL.running = false; if (CRL.rafId) { cancelAnimationFrame(CRL.rafId); CRL.rafId = null; }
    }

    function initDus3D() {
        const vp = el('airport-3d-viewport'); if (!vp || typeof THREE === 'undefined') return;
        if (DUS.init && DUS.renderer && DUS.renderer.domElement.parentNode === vp) return;
        DUS.init = true;
        const w = vp.clientWidth || 860, h = vp.clientHeight || 320;
        const scene = new THREE.Scene(); scene.background = new THREE.Color(0x93c5fd); scene.fog = new THREE.FogExp2(0xbfdbfe, 0.0028);
        const camera = new THREE.PerspectiveCamera(52, w / h, 0.5, 600);
        const renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setSize(w, h); renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.outputEncoding = THREE.sRGBEncoding;
        vp.innerHTML = ''; vp.appendChild(renderer.domElement);
        scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x3f6212, 0.95));
        const sun = new THREE.DirectionalLight(0xfffbeb, 1.15); sun.position.set(80, 120, 60); scene.add(sun);
        if (typeof THREE.GLTFLoader === 'function' && window.DUS_AIRPORT_GLB_BASE64) {
            new THREE.GLTFLoader().parse(decodeB64(window.DUS_AIRPORT_GLB_BASE64), '', (gltf) => {
                gltf.scene.traverse((o) => {
                    if (o.name === 'DUS_SkyTrain_Car') DUS.skyCar = o;
                    if (o.name === 'DUS_Plane_NASA') DUS.planeNasa = o;
                    if (o.name === 'DUS_Plane_Crunch') DUS.planeCrunch = o;
                });
                scene.add(gltf.scene);
            });
        }
        DUS.scene = scene; DUS.camera = camera; DUS.renderer = renderer;
    }
    function stepDus(ts) {
        if (!DUS.running) return;
        const dt = Math.min(0.05, (ts - (DUS.lastTs || ts)) / 1000); DUS.lastTs = ts;
        DUS.orbitAngle += dt * 0.14;
        if (DUS.skyCar) DUS.skyCar.position.x = Math.sin(ts * 0.00055) * 52;
        if (DUS.camera) {
            DUS.camera.position.set(Math.sin(DUS.orbitAngle) * 105, 36 + Math.sin(ts * 0.0004) * 5, 42 + Math.cos(DUS.orbitAngle) * 65);
            DUS.camera.lookAt(0, 8, -14);
        }
        if (DUS.renderer) DUS.renderer.render(DUS.scene, DUS.camera);
        DUS.rafId = requestAnimationFrame(stepDus);
    }

    // --- ECHTER 3D-FLUG (DUS → NASA Florida / CrunchLabs Kalifornien) ---
    const FLT = {
        init: false, running: false, rafId: null, lastTs: 0,
        scene: null, camera: null, renderer: null,
        jet: null, rings: [], clouds: [],
        x: 0, y: 2.2, z: 0, speed: 35, throttle: 0.7, pitch: 0, yaw: 0,
        ringsHit: 0, progress: 0, landed: false,
        ctrl: { up: false, down: false, left: false, right: false, fast: false }
    };
    window.flightCtrl = function (k, v) { FLT.ctrl[k] = !!v; };
    window.flightSkipLand = function () {
        FLT.landed = true;
        award(120, `Erfolgreich bei ${state.flightTarget === 'nasa' ? 'NASA (Florida)' : 'CrunchLabs (Kalifornien)'} gelandet!`);
        sfx('success');
        window.setAirportDest(state.flightTarget);
    };
    window.AirportFlightInput = {
        onKeyDown: (code) => {
            if (code === 'KeyW' || code === 'ArrowUp') FLT.ctrl.up = true;
            if (code === 'KeyS' || code === 'ArrowDown') FLT.ctrl.down = true;
            if (code === 'KeyA' || code === 'ArrowLeft') FLT.ctrl.left = true;
            if (code === 'KeyD' || code === 'ArrowRight') FLT.ctrl.right = true;
            if (code === 'ShiftLeft' || code === 'Space') FLT.ctrl.fast = true;
        },
        onKeyUp: (code) => {
            if (code === 'KeyW' || code === 'ArrowUp') FLT.ctrl.up = false;
            if (code === 'KeyS' || code === 'ArrowDown') FLT.ctrl.down = false;
            if (code === 'KeyA' || code === 'ArrowLeft') FLT.ctrl.left = false;
            if (code === 'KeyD' || code === 'ArrowRight') FLT.ctrl.right = false;
            if (code === 'ShiftLeft' || code === 'Space') FLT.ctrl.fast = false;
        }
    };
    function startFlightSim(dest) {
        state.flightTarget = dest;
        state.airportDest = 'flight';
        FLT.x = 0; FLT.y = 2.0; FLT.z = 0; FLT.speed = 62; FLT.ringsHit = 0; FLT.progress = 0; FLT.landed = false;
        FLT.rings = []; FLT.clouds = [];
        renderAirportBody();
        const vp = el('airport-flight-viewport'); if (!vp || typeof THREE === 'undefined') return;
        const w = vp.clientWidth || 860, h = vp.clientHeight || 340;
        const scene = new THREE.Scene(); scene.background = new THREE.Color(0x38bdf8); scene.fog = new THREE.FogExp2(0x7dd3fc, 0.0022);
        const camera = new THREE.PerspectiveCamera(62, w / h, 0.5, 900);
        const renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setSize(w, h); renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.outputEncoding = THREE.sRGBEncoding;
        vp.innerHTML = ''; vp.appendChild(renderer.domElement);
        scene.add(new THREE.HemisphereLight(0xf0f9ff, 0x0369a1, 1.0));
        const sun = new THREE.DirectionalLight(0xfffbeb, 1.2); sun.position.set(60, 140, 40); scene.add(sun);

        // Ocean/continent floor far below
        const sea = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), new THREE.MeshLambertMaterial({ color: dest === 'nasa' ? 0x0369a1 : 0x4d7c0f }));
        sea.rotation.x = -Math.PI / 2; sea.position.y = -28; scene.add(sea);

        // Departure Runway strip at start
        const rw = new THREE.Mesh(new THREE.PlaneGeometry(22, 160), new THREE.MeshLambertMaterial({ color: 0x334155 }));
        rw.rotation.x = -Math.PI / 2; rw.position.set(0, 0.1, -60); scene.add(rw);

        // 5 glowing sky waypoint rings ahead along -Z
        for (let i = 0; i < 5; i++) {
            const rMesh = new THREE.Mesh(new THREE.TorusGeometry(11, 0.9, 10, 28), new THREE.MeshBasicMaterial({ color: dest === 'nasa' ? 0xfacc15 : 0xf97316 }));
            rMesh.position.set((i % 2 === 0 ? -1 : 1) * (i === 0 ? 0 : 12), 14 + i * 3, -155 - i * 115);
            scene.add(rMesh); FLT.rings.push({ mesh: rMesh, hit: false });
        }
        // Soft clouds
        const cm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78 });
        for (let i = 0; i < 28; i++) {
            const cl = new THREE.Mesh(new THREE.SphereGeometry(9 + (i % 3) * 4, 8, 6), cm);
            cl.scale.set(2.2, 0.5, 1.3);
            cl.position.set((Math.sin(i * 1.9)) * 120, -10 + (i % 5) * 14, -80 - i * 28);
            scene.add(cl); FLT.clouds.push(cl);
        }
        // Load exact Blender jet!
        const jetGroup = new THREE.Group();
        jetGroup.position.set(0, 2.0, 0);
        scene.add(jetGroup); FLT.jet = jetGroup;
        if (typeof THREE.GLTFLoader === 'function' && window.DUS_AIRPORT_GLB_BASE64) {
            new THREE.GLTFLoader().parse(decodeB64(window.DUS_AIRPORT_GLB_BASE64), '', (gltf) => {
                const want = dest === 'nasa' ? 'DUS_Plane_NASA' : 'DUS_Plane_Crunch';
                const node = gltf.scene.getObjectByName(want);
                if (node) {
                    node.position.set(0, 0, 0);
                    // Blender nose is +X, rotate so nose points -Z (forward)!
                    node.rotation.set(0, Math.PI / 2, 0);
                    jetGroup.add(node);
                }
            });
        }
        FLT.scene = scene; FLT.camera = camera; FLT.renderer = renderer;
        FLT.running = true; FLT.lastTs = 0;
        FLT.rafId = requestAnimationFrame(stepFlight);
    }
    function stepFlight(ts) {
        if (!FLT.running) return;
        const dt = Math.min(0.05, (ts - (FLT.lastTs || ts)) / 1000); FLT.lastTs = ts;
        FLT.speed = FLT.ctrl.fast ? 95 : 64;
        const vx = (FLT.ctrl.right ? 1 : 0) - (FLT.ctrl.left ? 1 : 0);
        const vy = (FLT.ctrl.up ? 1 : 0) - (FLT.ctrl.down ? 1 : 0);
        FLT.x = Math.max(-45, Math.min(45, FLT.x + vx * 34 * dt));
        FLT.y = Math.max(2, Math.min(46, FLT.y + vy * 22 * dt));
        FLT.z -= FLT.speed * dt;
        FLT.progress = Math.min(100, Math.round((-FLT.z / 720) * 100));
        if (FLT.jet) {
            FLT.jet.position.set(FLT.x, FLT.y, FLT.z);
            FLT.jet.rotation.z = -vx * 0.34;
            FLT.jet.rotation.x = vy * 0.22;
        }
        FLT.rings.forEach((r) => {
            r.mesh.rotation.z += dt * 1.4;
            if (!r.hit && r.mesh.position.distanceTo(FLT.jet.position) < 16) {
                r.hit = true; FLT.ringsHit++; r.mesh.material.color.setHex(0x22c55e); award(30, 'Flug-Wegpunkt passiert!'); sfx('success');
            }
        });
        if (FLT.camera) {
            FLT.camera.position.set(FLT.x * 0.85, FLT.y + 8.5, FLT.z + 28);
            FLT.camera.lookAt(FLT.x, FLT.y + 1, FLT.z - 40);
        }
        if (FLT.renderer) FLT.renderer.render(FLT.scene, FLT.camera);
        if (el('flt-hud-spd')) el('flt-hud-spd').textContent = `${Math.round(FLT.speed * 5.2)} kts`;
        if (el('flt-hud-alt')) el('flt-hud-alt').textContent = `${Math.round(FLT.y * 420)} ft`;
        if (el('flt-hud-rng')) el('flt-hud-rng').textContent = `Ringe: ${FLT.ringsHit}/5`;
        if (el('flt-bar')) el('flt-bar').style.width = `${FLT.progress}%`;
        if (FLT.progress >= 100 && !FLT.landed) { window.flightSkipLand(); return; }
        FLT.rafId = requestAnimationFrame(stepFlight);
    }

    // ========================================================================
    // TEIL C: KOMPLEXES NASA SPACE CENTER (Blender Raketen 3D + Mondlandung)
    // ========================================================================
    const NASA_FACTS = [
        { icon: '🛰️', title: 'Gründung 1958', text: 'Die NASA erforscht Weltraum, Erde, Mond, Mars & ferne Galaxien.' },
        { icon: '🌕', title: 'Apollo 11 (1969)', text: 'Erste Menschen auf dem Mond – ca. 384.400 km entfernt!' },
        { icon: '🚀', title: 'ISS Raumstation', text: 'Umkreist die Erde in nur 90 Minuten bei 27.600 km/h!' },
        { icon: '🔭', title: 'James Webb Teleskop', text: 'Blickt über 13 Mrd. Jahre tief ins Universum.' },
        { icon: '🔴', title: 'Perseverance Mars-Rover', text: 'Sucht im Jezero-Krater nach Spuren von Wasser & Leben.' },
        { icon: '🌙', title: 'Artemis-Programm', text: 'Bringt Menschen mit SLS & Orion zurück zum Mond-Südpol!' }
    ];
    const NASA_QUIZ = [
        { q: 'Wie weit ist der Mond ungefähr entfernt?', opts: ['38.000 km', '384.400 km', '2 Mio. km'], a: 1 },
        { q: 'Wie heißt das neue Mondprogramm der NASA?', opts: ['Artemis', 'Polaris', 'Vulkan'], a: 0 },
        { q: 'Wie lange dauert eine ISS-Umrundung?', opts: ['90 Minuten', '12 Stunden', '7 Tage'], a: 0 },
        { q: 'Welcher Rover erkundet den Mars?', opts: ['Perseverance', 'Voyager 1', 'Cassini'], a: 0 },
        { q: 'Größtes Infrarot-Weltraumteleskop?', opts: ['Galileo', 'James Webb', 'Sputnik'], a: 1 }
    ];
    const UPCOMING_LAUNCHES = [
        { name: 'NASA Artemis III', rocket: 'SLS Block 1 + Orion', site: 'KSC LC-39B', target: 'Mond-Südpol (bemannt)', date: '2027-06-15', window: 'Mitte 2027' },
        { name: 'NASA Artemis IV', rocket: 'SLS Block 1B + Gateway', site: 'KSC LC-39B', target: 'Mond-Orbit / Gateway', date: '2028-02-15', window: 'Q1 2028' },
        { name: 'SpaceX Crew / CRS Dragon', rocket: 'Falcon 9 Block 5', site: 'LC-39A Florida', target: 'ISS Raumstation', date: '2027-01-20', window: '2026/27' },
        { name: 'CLPS IM-4 & Blue Ghost 2', rocket: 'Falcon 9 / Firefly', site: 'Florida / Mond', target: 'Mond-Südpol & Rückseite', date: '2027-03-10', window: '2026/27' }
    ];

    const N3D = {
        running: false, rafId: null, lastTs: 0,
        scene: null, camera: null, renderer: null,
        rockets: {}, activeKey: 'sls', camMode: 'pad',
        launching: false, t: -5, staged: false, stageDrift: 0,
        flame: null, smokes: [], quizIdx: 0, quizScore: 0, quizDone: false,
        builder: { nose: 'orion', tank: 'sls', fins: 'delta3', engine: 'rs25', fuel: 100 },
        builderMsg: ''
    };
    const BUILD_PARTS = {
        nose: { cubesat: { label: 'CubeSat', mass: 1.5 }, orion: { label: 'Orion-Kapsel', mass: 3.5 }, mars: { label: 'Mars-Lander', mass: 6.0 } },
        tank: { small: { label: 'Kompakt', mass: 2.5, fuel: 4 }, std: { label: 'Kryo-Std', mass: 4.5, fuel: 7.5 }, sls: { label: 'SLS-Mega', mass: 7.5, fuel: 13 } },
        fins: { none: { label: 'Keine!', stab: 35 }, delta3: { label: '3× Delta', stab: 84 }, carbon4: { label: '4× Carbon', stab: 98 } },
        engine: { merlin: { label: '1× Merlin', thrust: 10 }, rs25: { label: '4× RS-25', thrust: 19 }, raptor: { label: 'Raptor-Mega', thrust: 32 } }
    };
    function calcBStats() {
        const b = N3D.builder, f = b.fuel / 100;
        const mDry = BUILD_PARTS.nose[b.nose].mass + BUILD_PARTS.tank[b.tank].mass * 0.4;
        const mWet = mDry + BUILD_PARTS.tank[b.tank].fuel * f;
        const twr = BUILD_PARTS.engine[b.engine].thrust / mWet;
        const dv = 4.2 * Math.log(mWet / mDry);
        return { twr: Math.round(twr * 100) / 100, stab: BUILD_PARTS.fins[b.fins].stab, dv: Math.round(dv * 10) / 10, mWet: Math.round(mWet * 10) / 10 };
    }

    function initNasa3D() {
        const vp = el('nasa-3d-viewport'); if (!vp || typeof THREE === 'undefined') return;
        const w = vp.clientWidth || 780, h = vp.clientHeight || 340;
        const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0c4a6e); scene.fog = new THREE.FogExp2(0x38bdf8, 0.0018);
        const camera = new THREE.PerspectiveCamera(50, w / h, 0.5, 1600);
        const renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setSize(w, h); renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.outputEncoding = THREE.sRGBEncoding;
        vp.innerHTML = ''; vp.appendChild(renderer.domElement);
        scene.add(new THREE.HemisphereLight(0xf0f9ff, 0x3f6212, 0.95));
        const sun = new THREE.DirectionalLight(0xfff7ed, 1.25); sun.position.set(120, 180, 90); scene.add(sun);

        // Starfield (fades in during ascent)
        const sGeo = new THREE.BufferGeometry(); const sp = [];
        for (let i = 0; i < 400; i++) sp.push((Math.random() - 0.5) * 900, 180 + Math.random() * 500, (Math.random() - 0.5) * 900);
        sGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
        scene.add(new THREE.Points(sGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 2.1 })));

        // Rocket flame cone
        const flame = new THREE.Mesh(new THREE.ConeGeometry(4.6, 26, 16), new THREE.MeshBasicMaterial({ color: 0xff9a2e, transparent: true, opacity: 0.92 }));
        flame.rotation.x = Math.PI; flame.visible = false; scene.add(flame); N3D.flame = flame;

        N3D.rockets = {};
        if (typeof THREE.GLTFLoader === 'function' && window.NASA_ROCKETS_GLB_BASE64) {
            new THREE.GLTFLoader().parse(decodeB64(window.NASA_ROCKETS_GLB_BASE64), '', (gltf) => {
                ['Rocket_SLS', 'Rocket_Falcon9', 'Rocket_SaturnV'].forEach((nm) => {
                    const n = gltf.scene.getObjectByName(nm);
                    if (n) { n.position.set(0, 0, 0); N3D.rockets[nm] = n; }
                });
                syncActiveRocket();
                scene.add(gltf.scene);
            });
        }
        N3D.scene = scene; N3D.camera = camera; N3D.renderer = renderer;
        N3D.running = true; N3D.lastTs = 0; N3D.rafId = requestAnimationFrame(stepNasa3D);
    }
    function syncActiveRocket() {
        const map = { sls: 'Rocket_SLS', falcon9: 'Rocket_Falcon9', saturn5: 'Rocket_SaturnV' };
        Object.entries(N3D.rockets).forEach(([k, obj]) => { obj.visible = (k === map[N3D.activeKey]); obj.position.set(0, 0, 0); obj.rotation.set(0, 0, 0); });
    }
    function stepNasa3D(ts) {
        if (!N3D.running) return;
        const dt = Math.min(0.05, (ts - (N3D.lastTs || ts)) / 1000); N3D.lastTs = ts;
        if (N3D.launching) N3D.t += dt;
        const map = { sls: 'Rocket_SLS', falcon9: 'Rocket_Falcon9', saturn5: 'Rocket_SaturnV' };
        const rk = N3D.rockets[map[N3D.activeKey]];
        const alt = N3D.t > 0 ? Math.pow(N3D.t, 2.0) * 1.4 : 0;
        const pitch = N3D.t > 6 ? Math.min(0.55, (N3D.t - 6) * 0.03) : 0;
        if (rk) {
            rk.position.set(N3D.t > 6 ? (N3D.t - 6) * 2.2 : 0, alt, 0);
            rk.rotation.z = -pitch;
            if (N3D.flame) {
                N3D.flame.visible = N3D.launching && N3D.t >= -0.8;
                N3D.flame.position.set(rk.position.x - Math.sin(pitch) * 12, rk.position.y - Math.cos(pitch) * 12, 0);
                N3D.flame.scale.setScalar(0.85 + Math.random() * 0.35);
            }
        }
        // Sky darkens into deep space as rocket climbs
        if (N3D.scene) {
            const mix = Math.min(1, alt / 260);
            N3D.scene.background.setRGB(0.05 * (1 - mix) + 0.01 * mix, 0.29 * (1 - mix) + 0.02 * mix, 0.43 * (1 - mix) + 0.08 * mix);
        }
        if (N3D.camera && rk) {
            if (N3D.camMode === 'chase') {
                N3D.camera.position.set(rk.position.x + 28, rk.position.y + 38, 92);
                N3D.camera.lookAt(rk.position.x, rk.position.y + 42, 0);
            } else if (N3D.camMode === 'board') {
                N3D.camera.position.set(rk.position.x - 10, rk.position.y + 68, 22);
                N3D.camera.lookAt(rk.position.x, rk.position.y - 10, 0);
            } else {
                N3D.camera.position.set(60, 48, 165);
                N3D.camera.lookAt(rk.position.x, Math.max(45, rk.position.y + 20), 0);
            }
        }
        if (N3D.renderer) N3D.renderer.render(N3D.scene, N3D.camera);
        if (el('n3d-tel')) {
            const spd = N3D.t > 0 ? (N3D.t * 0.28).toFixed(2) : '0.00';
            el('n3d-tel').textContent = `${N3D.t < 0 ? 'T' + N3D.t.toFixed(1) : 'T+' + N3D.t.toFixed(1)}s • Höhe ${(alt * 0.22).toFixed(1)} km • ${spd} km/s • ${N3D.staged ? '⚡ STUFE GETRENNT' : (N3D.t > 10 ? '⚡ Jetzt trennen!' : 'Phase 1')}`;
        }
        if (N3D.launching && N3D.t >= 28) { N3D.launching = false; award(100, '3D-NASA-Raketenstart miterlebt!'); sfx('success'); }
        N3D.rafId = requestAnimationFrame(stepNasa3D);
    }

    window.nasa3DSelect = function (k) { N3D.activeKey = k; N3D.launching = false; N3D.t = -5; N3D.staged = false; syncActiveRocket(); };
    window.nasa3DCam = function () { const o = ['pad', 'chase', 'board']; N3D.camMode = o[(o.indexOf(N3D.camMode) + 1) % o.length]; sfx('click'); };
    window.nasa3DLaunch = function () { N3D.t = -5; N3D.launching = true; N3D.staged = false; sfx('click'); };
    window.nasa3DStage = function () {
        if (!N3D.launching || N3D.staged) return;
        N3D.staged = true;
        const ok = N3D.t >= 7 && N3D.t <= 19;
        award(ok ? 90 : 30, ok ? 'Perfekte Stufentrennung!' : 'Stufe getrennt!');
        sfx(ok ? 'success' : 'click');
    };
    window.nasaBuildSet = function (k, v) { N3D.builder[k] = k === 'fuel' ? Number(v) : v; N3D.builderMsg = ''; renderAirportBody(); };
    window.nasaBuildLaunch = function () {
        const st = calcBStats();
        if (st.twr < 1.0) { N3D.builderMsg = `💥 TWR ${st.twr} < 1.0 – zu schwer! Stärkeres Triebwerk wählen.`; sfx('error'); renderAirportBody(); return; }
        if (st.stab < 50) { N3D.builderMsg = '🌀 Keine Flossen → instabil! Delta- oder Carbon-Flossen anbauen.'; sfx('error'); renderAirportBody(); return; }
        const goal = st.dv >= 4.2 ? 'Mond-Transfer erreicht!!' : 'Erd-Orbit (LEO) erreicht!';
        N3D.builderMsg = `🏆 ${goal} (TWR ${st.twr} • Δv ${st.dv} km/s • ${st.stab}% Stab.)`;
        award(130, `Eigene Rakete: ${goal}`); sfx('success');
        state.nasaTab = 'launch3d'; renderAirportBody(); window.nasa3DLaunch();
    };

    // --- NEUES NASA-SPIEL: Mondlandung / Falcon 9 Drohnenschiff-Landung ---
    const LND = {
        running: false, rafId: null, lastTs: 0, mode: 'moon', // moon | f9
        x: 390, y: 58, vx: 12, vy: 2, ang: 0, fuel: 100, status: 'Lande sanft auf der Zielplattform!', done: false,
        ctrl: { up: false, left: false, right: false }
    };
    window.landerCtrl = function (k, v) { LND.ctrl[k] = !!v; };
    window.landerReset = function (mode) {
        if (mode) LND.mode = mode;
        LND.x = 340; LND.y = 54; LND.vx = LND.mode === 'f9' ? 18 : 9; LND.vy = 2; LND.ang = 0; LND.fuel = 100; LND.done = false;
        LND.status = LND.mode === 'f9' ? '🌊 Falcon-9-Landung (9,81 m/s² + Seitenwind!)' : '🌕 Artemis Mondlandung (1,62 m/s²)';
    };
    window.NasaLanderInput = {
        onKeyDown: (code) => {
            if (code === 'KeyW' || code === 'ArrowUp' || code === 'Space') LND.ctrl.up = true;
            if (code === 'KeyA' || code === 'ArrowLeft') LND.ctrl.left = true;
            if (code === 'KeyD' || code === 'ArrowRight') LND.ctrl.right = true;
        },
        onKeyUp: (code) => {
            if (code === 'KeyW' || code === 'ArrowUp' || code === 'Space') LND.ctrl.up = false;
            if (code === 'KeyA' || code === 'ArrowLeft') LND.ctrl.left = false;
            if (code === 'KeyD' || code === 'ArrowRight') LND.ctrl.right = false;
        }
    };
    function stepLander(ts) {
        if (!LND.running) return;
        const cv = el('nasa-lander-canvas'); if (!cv) { LND.running = false; return; }
        const ctx = cv.getContext('2d'), w = cv.width, h = cv.height;
        const dt = Math.min(0.04, (ts - (LND.lastTs || ts)) / 1000); LND.lastTs = ts;
        if (!LND.done) {
            const grav = LND.mode === 'f9' ? 28 : 11;
            const wind = LND.mode === 'f9' ? Math.sin(ts * 0.0012) * 5.5 : 0;
            if (LND.ctrl.left) LND.ang = Math.max(-0.9, LND.ang - 1.9 * dt);
            if (LND.ctrl.right) LND.ang = Math.min(0.9, LND.ang + 1.9 * dt);
            let thrust = 0;
            if (LND.ctrl.up && LND.fuel > 0) { thrust = LND.mode === 'f9' ? 54 : 32; LND.fuel = Math.max(0, LND.fuel - 19 * dt); }
            LND.vx += (Math.sin(LND.ang) * thrust + wind) * dt;
            LND.vy += (grav - Math.cos(LND.ang) * thrust) * dt;
            LND.x = Math.max(30, Math.min(w - 30, LND.x + LND.vx * dt));
            LND.y += LND.vy * dt;
            if (LND.y >= h - 46) {
                LND.y = h - 46; LND.done = true;
                const onPad = Math.abs(LND.x - w * 0.5) < 75;
                const soft = Math.abs(LND.vy) < 19 && Math.abs(LND.vx) < 15 && Math.abs(LND.ang) < 0.28;
                if (onPad && soft) { LND.status = `🏆 PERFEKTE LANDUNG! Rest-Treibstoff ${Math.round(LND.fuel)}%`; award(150, 'Raketen-Landung geschafft!'); sfx('success'); }
                else { LND.status = `💥 Hart gelandet! (Vy=${LND.vy.toFixed(1)}, Vx=${LND.vx.toFixed(1)}, Winkel=${Math.round(LND.ang * 57)}°)`; sfx('error'); }
            }
        }
        // Draw
        ctx.fillStyle = LND.mode === 'f9' ? '#0c4a6e' : '#090d16'; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#fff'; for (let i = 0; i < 36; i++) ctx.fillRect((i * 113) % w, (i * 59) % (h - 70), 2, 2);
        // Surface / Ocean + Pad
        ctx.fillStyle = LND.mode === 'f9' ? '#0369a1' : '#64748b'; ctx.fillRect(0, h - 30, w, 30);
        ctx.fillStyle = '#facc15'; ctx.fillRect(w * 0.5 - 70, h - 32, 140, 8);
        // Rocket
        ctx.save(); ctx.translate(LND.x, LND.y); ctx.rotate(LND.ang);
        ctx.fillStyle = '#f8fafc'; ctx.fillRect(-9, -22, 18, 34);
        ctx.fillStyle = LND.mode === 'f9' ? '#0f172a' : '#f59e0b'; ctx.fillRect(-9, -22, 18, 10);
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(-9, 10); ctx.lineTo(-16, 18); ctx.moveTo(9, 10); ctx.lineTo(16, 18); ctx.stroke();
        if (LND.ctrl.up && LND.fuel > 0 && !LND.done) {
            ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.moveTo(-6, 12); ctx.lineTo(0, 32 + Math.random() * 14); ctx.lineTo(6, 12); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
        ctx.fillStyle = '#fef08a'; ctx.font = 'bold 12px monospace';
        ctx.fillText(`FUEL: ${Math.round(LND.fuel)}%  Vy: ${LND.vy.toFixed(1)}  Vx: ${LND.vx.toFixed(1)}  ∠ ${Math.round(LND.ang * 57)}°`, 16, 24);
        ctx.fillStyle = '#e2e8f0'; ctx.fillText(LND.status, 16, 44);
        LND.rafId = requestAnimationFrame(stepLander);
    }

    // ========================================================================
    // TEIL D: KOMPLEXE & GRAFISCHE CRUNCHLABS-SPIELE (60fps Canvas Labs!)
    // ========================================================================
    const CRL = {
        running: false, rafId: null, lastTs: 0, spin: 0,
        discRpm: 5800, discAng: 26, discs: [], discScore: 0, tgtY: 160, msg: '',
        catFulc: 55, catTens: 72, catBall: null, doms: [], bellRing: 0,
        vorTens: 70, vorAng: 12, rings: [], cups: [],
        gear1: 20, gear2: 10, gear3: 30, gear4: 15, gearLvl: 0
    };
    const GEAR_CHALLENGES = [
        { motor: 100, target: 400, hint: '4:1 Gesamtübersetzung! (Motor × (G1/G2) × (G3/G4) = 400 RPM)' },
        { motor: 120, target: 60, hint: '1:2 Drehmoment! Ausgang muss 60 RPM haben.' },
        { motor: 80, target: 320, hint: '4× Speed für den Coin Spinner (320 RPM)!' }
    ];
    function initCrunchEntities() {
        CRL.doms = Array.from({ length: 10 }, (_, i) => ({ x: 470 + i * 24, ang: 0, falling: false }));
        CRL.cups = [
            { x: 580, y: 265, fall: 0 }, { x: 622, y: 265, fall: 0 }, { x: 664, y: 265, fall: 0 },
            { x: 601, y: 222, fall: 0 }, { x: 643, y: 222, fall: 0 }, { x: 622, y: 179, fall: 0 }
        ];
    }
    initCrunchEntities();

    window.crunchSet = function (k, v) { CRL[k] = Number(v); if (el(`cr-${k}`)) el(`cr-${k}`).textContent = CRL[k]; };
    window.crunchFireDisc = function () {
        const spd = CRL.discRpm * 0.092, rad = CRL.discAng * Math.PI / 180;
        CRL.discs.push({ x: 112, y: 248, vx: Math.cos(rad) * spd, vy: -Math.sin(rad) * spd, hit: false });
        sfx('click');
    };
    window.crunchFireCat = function () {
        const pwr = (CRL.catTens * 3.8) + ((100 - CRL.catFulc) * 2.6);
        CRL.catBall = { x: 120, y: 220, vx: pwr * 0.62, vy: -pwr * 0.72, done: false };
        CRL.doms.forEach((d) => { d.ang = 0; d.falling = false; });
        CRL.bellRing = 0; sfx('click');
    };
    window.crunchFireVortex = function () {
        const spd = 210 + CRL.vorTens * 3.1, rad = CRL.vorAng * Math.PI / 180;
        CRL.rings.push({ x: 155, y: 215, vx: Math.cos(rad) * spd, vy: -Math.sin(rad) * spd * 0.65, r: 16 });
        sfx('click');
    };
    window.crunchResetCups = function () { initCrunchEntities(); CRL.msg = ''; };
    window.crunchCheckGear = function () {
        const ch = GEAR_CHALLENGES[CRL.gearLvl];
        const out = Math.round(ch.motor * (CRL.gear1 / CRL.gear2) * (CRL.gear3 / CRL.gear4));
        if (Math.abs(out - ch.target) <= 2) {
            CRL.msg = `🏆 EXAKT ${out} RPM! Compound Gear Train perfekt gelöst!`;
            award(95, 'CrunchLabs Zahnrad-Labor gelöst!'); sfx('success');
            if (CRL.gearLvl < GEAR_CHALLENGES.length - 1) CRL.gearLvl++;
        } else { CRL.msg = `Aktuell: ${out} RPM (Ziel: ${ch.target} RPM).`; sfx('error'); }
        if (el('cr-msg')) el('cr-msg').textContent = CRL.msg;
    };

    function drawGear(ctx, cx, cy, teeth, rad, angle, col) {
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle);
        ctx.fillStyle = col; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < teeth * 2; i++) {
            const a = (i / (teeth * 2)) * Math.PI * 2;
            const r = i % 2 === 0 ? rad + 8 : rad - 3;
            if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(0, 0, Math.max(6, rad * 0.28), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
    }

    function stepCrunch(ts) {
        if (!CRL.running) return;
        const cv = el('crunch-canvas'); if (!cv) { CRL.running = false; return; }
        const ctx = cv.getContext('2d'), w = cv.width, h = cv.height;
        const dt = Math.min(0.04, (ts - (CRL.lastTs || ts)) / 1000); CRL.lastTs = ts;
        CRL.spin += dt;

        // Workshop background
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#0f172a'); bg.addColorStop(1, '#1e293b');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#78350f'; ctx.fillRect(0, h - 34, w, 34); // Mark Rober workbench

        if (state.crunchTab === 'disc') {
            CRL.tgtY = 148 + Math.sin(ts * 0.0022) * 72;
            // Dual spinning flywheels
            drawGear(ctx, 88, 224, 12, 22, CRL.spin * (CRL.discRpm / 600), '#f97316');
            drawGear(ctx, 88, 272, 12, 22, -CRL.spin * (CRL.discRpm / 600), '#06b6d4');
            // Moving bullseye target
            ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(680, CRL.tgtY, 34, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(680, CRL.tgtY, 22, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(680, CRL.tgtY, 10, 0, Math.PI * 2); ctx.fill();
            // Wind vector
            ctx.fillStyle = '#7dd3fc'; ctx.font = 'bold 12px monospace'; ctx.fillText('← Wind: leicht   |   Treffer: ' + CRL.discScore, 22, 26);
            for (let i = CRL.discs.length - 1; i >= 0; i--) {
                const d = CRL.discs[i]; d.vx -= 24 * dt; d.vy += 320 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
                ctx.fillStyle = '#facc15'; ctx.fillRect(d.x - 11, d.y - 4, 22, 8);
                if (!d.hit && Math.hypot(d.x - 680, d.y - CRL.tgtY) < 36) {
                    d.hit = true; CRL.discScore++; CRL.msg = '🎯 BULLSEYE!'; award(60, 'CrunchLabs Disc Launcher!'); sfx('success');
                    if (el('cr-msg')) el('cr-msg').textContent = CRL.msg;
                }
                if (d.x > w + 40 || d.y > h) CRL.discs.splice(i, 1);
            }
        } else if (state.crunchTab === 'cat') {
            // Lever arm + fulcrum
            ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.moveTo(80 + CRL.catFulc * 0.8, h - 34); ctx.lineTo(70 + CRL.catFulc * 0.8, h - 62); ctx.lineTo(90 + CRL.catFulc * 0.8, h - 62); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = '#d97706'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(58, h - 74); ctx.lineTo(192, h - 54); ctx.stroke();
            // Obstacle wall
            ctx.fillStyle = '#475569'; ctx.fillRect(320, h - 134, 18, 100);
            // Domino chain
            CRL.doms.forEach((d, idx) => {
                if (d.falling) {
                    d.ang = Math.min(1.18, d.ang + 3.4 * dt);
                    if (d.ang > 0.42 && idx < CRL.doms.length - 1) CRL.doms[idx + 1].falling = true;
                    if (idx === CRL.doms.length - 1 && d.ang > 0.9 && CRL.bellRing === 0) {
                        CRL.bellRing = 1; CRL.msg = '🔔 KETTENREAKTION KOMPLETT!'; award(85, 'CrunchLabs Domino-Katapult!'); sfx('success');
                        if (el('cr-msg')) el('cr-msg').textContent = CRL.msg;
                    }
                }
                ctx.save(); ctx.translate(d.x, h - 34); ctx.rotate(d.ang);
                ctx.fillStyle = idx % 2 === 0 ? '#06b6d4' : '#f97316'; ctx.fillRect(-5, -56, 10, 56);
                ctx.restore();
            });
            // Victory bell
            ctx.fillStyle = CRL.bellRing ? '#4ade80' : '#facc15'; ctx.beginPath(); ctx.arc(722, h - 58, 18, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#0f172a'; ctx.font = 'bold 14px sans-serif'; ctx.fillText('🔔', 712, h - 52);
            if (CRL.catBall) {
                const b = CRL.catBall; b.vy += 420 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
                ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.arc(b.x, b.y, 11, 0, Math.PI * 2); ctx.fill();
                if (b.x > 460 && b.y > h - 105) { CRL.doms[0].falling = true; CRL.catBall = null; }
                else if (b.y > h - 34 || b.x > w + 20) CRL.catBall = null;
            }
        } else if (state.crunchTab === 'vortex') {
            // Blue bucket Vortex Cannon
            ctx.fillStyle = '#0284c7'; ctx.beginPath(); ctx.moveTo(65, 175); ctx.lineTo(155, 192); ctx.lineTo(155, 248); ctx.lineTo(65, 265); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#facc15'; ctx.fillRect(60, 172, 10, 96);
            // 6-cup pyramid
            CRL.cups.forEach((c) => {
                ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.fall);
                ctx.fillStyle = '#f43f5e'; ctx.fillRect(-15, -36, 30, 36);
                ctx.fillStyle = '#fef08a'; ctx.fillRect(-15, -36, 30, 6);
                ctx.restore();
            });
            for (let i = CRL.rings.length - 1; i >= 0; i--) {
                const r = CRL.rings[i]; r.x += r.vx * dt; r.y += r.vy * dt; r.r += 14 * dt;
                ctx.strokeStyle = 'rgba(186,230,253,0.88)'; ctx.lineWidth = 6;
                ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r * 0.42, r.r, 0, 0, Math.PI * 2); ctx.stroke();
                CRL.cups.forEach((c) => {
                    if (c.fall === 0 && Math.hypot(r.x - c.x, r.y - c.y) < r.r + 22) {
                        c.fall = 1.45; award(25, 'Vortex-Becher umgeworfen!'); sfx('success');
                    }
                });
                if (r.x > w + 40) CRL.rings.splice(i, 1);
            }
        } else {
            // Compound 4-Gear Train with exact teeth & RPM math!
            const ch = GEAR_CHALLENGES[CRL.gearLvl];
            const w1 = (ch.motor / 60) * 1.4;
            const w2 = -w1 * (CRL.gear1 / CRL.gear2);
            const w3 = w2;
            const w4 = -w3 * (CRL.gear3 / CRL.gear4);
            const outRpm = Math.round(ch.motor * (CRL.gear1 / CRL.gear2) * (CRL.gear3 / CRL.gear4));
            drawGear(ctx, 180, 165, CRL.gear1, CRL.gear1 * 1.9, CRL.spin * w1, '#f97316');
            drawGear(ctx, 315, 165, CRL.gear2, CRL.gear2 * 1.9, CRL.spin * w2, '#06b6d4');
            drawGear(ctx, 455, 165, CRL.gear3, CRL.gear3 * 1.9, CRL.spin * w3, '#eab308');
            drawGear(ctx, 600, 165, CRL.gear4, CRL.gear4 * 1.9, CRL.spin * w4, '#22c55e');
            ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 14px monospace';
            ctx.fillText(`MOTOR: ${ch.motor} RPM   →   AUSGANG: ${outRpm} RPM   (ZIEL: ${ch.target} RPM)`, 24, 34);
            ctx.fillStyle = Math.abs(outRpm - ch.target) <= 2 ? '#4ade80' : '#94a3b8';
            ctx.fillText(`Übersetzung: (${CRL.gear1}/${CRL.gear2}) × (${CRL.gear3}/${CRL.gear4}) = ${((CRL.gear1 / CRL.gear2) * (CRL.gear3 / CRL.gear4)).toFixed(2)}:1`, 24, h - 46);
        }
        CRL.rafId = requestAnimationFrame(stepCrunch);
    }

    // ========================================================================
    // AIRPORT MODAL MOUNT & RENDER
    // ========================================================================
    function mountAirportModal() {
        if (state.mountedAirport && el('airport-modal')) return;
        const wrap = document.createElement('div');
        wrap.id = 'airport-modal';
        wrap.className = 'hidden fixed inset-0 z-50 bg-slate-950/94 backdrop-blur-md flex items-center justify-center p-2 sm:p-4';
        wrap.innerHTML = `<div class="w-full max-w-5xl max-h-[95dvh] bg-slate-900 border-2 border-sky-400/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
            <div class="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-950 border-b border-sky-500/35">
                <div class="flex items-center gap-2.5"><span class="text-2xl">✈️</span><div><h2 class="text-sm sm:text-base font-extrabold text-white leading-tight">DUS • Flughafen Düsseldorf (3D) ➔ NASA &amp; CrunchLabs</h2><p class="text-[11px] font-mono text-sky-300">Blender-DUS-Terminal, SkyTrain, echter 3D-Flug, Blender-Raketen &amp; CrunchLabs-Physik!</p></div></div>
                <div class="flex items-center gap-1.5">
                    <button type="button" onclick="setAirportDest('hub')" class="px-2.5 py-1 text-xs font-bold bg-slate-800 text-slate-200 border border-slate-600 cursor-pointer">✈️ DUS</button>
                    <button type="button" onclick="setAirportDest('nasa')" class="px-2.5 py-1 text-xs font-bold bg-sky-600 text-white border border-sky-300 cursor-pointer">🚀 NASA</button>
                    <button type="button" onclick="setAirportDest('crunch')" class="px-2.5 py-1 text-xs font-bold bg-orange-600 text-white border border-orange-300 cursor-pointer">⚙️ CrunchLabs</button>
                    <button type="button" onclick="closeAirportModal()" class="px-3 py-1 text-xs font-bold bg-slate-800 text-slate-200 border border-slate-600 cursor-pointer">✕</button>
                </div>
            </div>
            <div id="airport-body" class="flex-1 overflow-y-auto p-3 sm:p-4"></div></div>`;
        document.body.appendChild(wrap);
        state.mountedAirport = true;
    }

    function renderAirportBody() {
        const body = el('airport-body'); if (!body) return;
        stopAll3DAndCanvasLoops();

        if (state.airportDest === 'hub') {
            body.innerHTML = `<div class="space-y-3">
                <div id="airport-3d-viewport" class="w-full h-[300px] sm:h-[330px] rounded-2xl overflow-hidden border-2 border-sky-400/60 bg-slate-950 shadow-2xl"></div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div class="p-4 rounded-xl bg-sky-950/75 border border-sky-400/60 flex items-center justify-between gap-3">
                        <div><div class="text-sm font-extrabold text-white">🚀 Flug LH-464: DUS ➔ NASA (Florida)</div><p class="text-[11px] text-sky-200">3D-Startlauf &amp; Flug zum Kennedy Space Center (SLS, Falcon 9, Saturn V!)</p></div>
                        <button type="button" onclick="window.startRealFlight('nasa')" class="px-4 py-2 bg-sky-500 text-slate-950 border border-sky-200 text-xs font-extrabold cursor-pointer shrink-0">✈️ Abfliegen!</button>
                    </div>
                    <div class="p-4 rounded-xl bg-orange-950/75 border border-orange-400/60 flex items-center justify-between gap-3">
                        <div><div class="text-sm font-extrabold text-white">⚙️ Flug CL-2026: DUS ➔ CrunchLabs (USA)</div><p class="text-[11px] text-orange-200">3D-Flug nach Kalifornien zu Mark Robers 60fps-Physiklaboren!</p></div>
                        <button type="button" onclick="window.startRealFlight('crunch')" class="px-4 py-2 bg-orange-500 text-slate-950 border border-orange-200 text-xs font-extrabold cursor-pointer shrink-0">✈️ Abfliegen!</button>
                    </div>
                </div></div>`;
            initDus3D(); DUS.running = true; DUS.lastTs = 0; DUS.rafId = requestAnimationFrame(stepDus);
            return;
        }

        if (state.airportDest === 'flight') {
            const dst = state.flightTarget === 'nasa' ? 'NASA (Florida)' : 'CrunchLabs (Kalifornien)';
            body.innerHTML = `<div class="space-y-2.5">
                <div class="relative rounded-2xl overflow-hidden border-2 border-sky-400/70 bg-slate-950">
                    <div id="airport-flight-viewport" class="w-full h-[330px] sm:h-[360px]"></div>
                    <div class="absolute top-2 left-2 flex flex-wrap gap-1.5 font-mono text-xs pointer-events-none z-10">
                        <span class="px-2.5 py-1 rounded-full bg-slate-950/85 border border-sky-400/60 text-sky-200 font-bold">DUS ➔ ${dst}</span>
                        <span id="flt-hud-spd" class="px-2.5 py-1 rounded-full bg-slate-950/85 border border-emerald-400/60 text-emerald-200 font-bold">320 kts</span>
                        <span id="flt-hud-alt" class="px-2.5 py-1 rounded-full bg-slate-950/85 border border-amber-400/60 text-amber-200 font-bold">1000 ft</span>
                        <span id="flt-hud-rng" class="px-2.5 py-1 rounded-full bg-slate-950/85 border border-purple-400/60 text-purple-200 font-bold">Ringe: 0/5</span>
                    </div>
                    <button type="button" onclick="flightSkipLand()" class="absolute top-2 right-2 z-10 px-3 py-1 bg-emerald-600/90 text-white border border-emerald-200 text-xs font-extrabold cursor-pointer">⏩ Direkt landen</button>
                    <div class="absolute bottom-2 left-2 right-2 flex items-center justify-between z-10">
                        <div class="flex gap-1.5">
                            <button type="button" onpointerdown="flightCtrl('left',true)" onpointerup="flightCtrl('left',false)" onpointerleave="flightCtrl('left',false)" class="px-3 py-1.5 bg-slate-950/80 text-white border border-white/30 text-xs font-bold cursor-pointer">⬅</button>
                            <button type="button" onpointerdown="flightCtrl('right',true)" onpointerup="flightCtrl('right',false)" onpointerleave="flightCtrl('right',false)" class="px-3 py-1.5 bg-slate-950/80 text-white border border-white/30 text-xs font-bold cursor-pointer">➡</button>
                            <button type="button" onpointerdown="flightCtrl('up',true)" onpointerup="flightCtrl('up',false)" onpointerleave="flightCtrl('up',false)" class="px-3 py-1.5 bg-slate-950/80 text-white border border-white/30 text-xs font-bold cursor-pointer">⬆</button>
                            <button type="button" onpointerdown="flightCtrl('down',true)" onpointerup="flightCtrl('down',false)" onpointerleave="flightCtrl('down',false)" class="px-3 py-1.5 bg-slate-950/80 text-white border border-white/30 text-xs font-bold cursor-pointer">⬇</button>
                        </div>
                        <button type="button" onpointerdown="flightCtrl('fast',true)" onpointerup="flightCtrl('fast',false)" onpointerleave="flightCtrl('fast',false)" class="px-3.5 py-1.5 bg-amber-500 text-slate-950 border border-yellow-200 text-xs font-extrabold cursor-pointer">🔥 Turbo</button>
                    </div>
                </div>
                <div class="w-full h-3 bg-slate-800 rounded-full overflow-hidden border border-slate-700"><div id="flt-bar" class="h-full bg-gradient-to-r from-sky-400 to-emerald-400" style="width:0%"></div></div>
            </div>`;
            return;
        }

        if (state.airportDest === 'nasa') {
            const sub = `<div class="flex flex-wrap gap-1.5 mb-3">${[
                ['launch3d', '📡 3D-Raketenstart'], ['builder', '🛠️ Rakete bauen'], ['lander', '🛬 Mondlandung'], ['next', '📅 Nächste Starts'], ['learn', '📚 Wissen & Quiz']
            ].map(([k, l]) => `<button type="button" onclick="setNasaTab('${k}')" class="px-2.5 py-1 text-xs font-bold border cursor-pointer ${state.nasaTab === k ? 'bg-sky-500 text-slate-950 border-sky-200' : 'bg-slate-800 text-slate-200 border-slate-600'}">${l}</button>`).join('')}</div>`;
            if (state.nasaTab === 'launch3d') {
                body.innerHTML = sub + `<div class="space-y-2.5">
                    <div class="relative rounded-2xl overflow-hidden border-2 border-sky-500/60 bg-slate-950">
                        <div id="nasa-3d-viewport" class="w-full h-[330px] sm:h-[360px]"></div>
                        <div id="n3d-tel" class="absolute top-2 left-2 px-3 py-1 rounded-full bg-slate-950/85 border border-sky-400/60 text-amber-200 font-mono text-xs font-bold pointer-events-none z-10">T-5.0s • Bereit</div>
                    </div>
                    <div class="flex flex-wrap items-center justify-center gap-1.5">
                        <button type="button" onclick="nasa3DSelect('sls')" class="px-2.5 py-1 text-xs font-bold bg-orange-600 text-white border border-orange-300 cursor-pointer">SLS Artemis</button>
                        <button type="button" onclick="nasa3DSelect('falcon9')" class="px-2.5 py-1 text-xs font-bold bg-slate-800 text-white border border-slate-500 cursor-pointer">Falcon 9</button>
                        <button type="button" onclick="nasa3DSelect('saturn5')" class="px-2.5 py-1 text-xs font-bold bg-slate-800 text-white border border-slate-500 cursor-pointer">Saturn V</button>
                        <button type="button" onclick="nasa3DCam()" class="px-2.5 py-1 text-xs font-bold bg-indigo-600 text-white border border-indigo-300 cursor-pointer">🎥 Kamera</button>
                        <button type="button" onclick="nasa3DLaunch()" class="px-4 py-1.5 text-xs font-extrabold bg-emerald-500 text-slate-950 border border-emerald-200 cursor-pointer">🚀 Countdown (T-5)</button>
                        <button type="button" onclick="nasa3DStage()" class="px-3 py-1.5 text-xs font-extrabold bg-amber-500 text-slate-950 border border-yellow-200 cursor-pointer">⚡ STUFE TRENNEN!</button>
                    </div></div>`;
                initNasa3D();
            } else if (state.nasaTab === 'builder') {
                const st = calcBStats();
                const row = (cat, lbl) => `<div class="flex flex-wrap items-center gap-1.5"><span class="w-24 text-[11px] font-mono text-slate-400">${lbl}:</span>${Object.entries(BUILD_PARTS[cat]).map(([k, v]) => `<button type="button" onclick="nasaBuildSet('${cat}','${k}')" class="px-2.5 py-1 text-[11px] font-bold border cursor-pointer ${N3D.builder[cat] === k ? 'bg-amber-500 text-slate-950 border-yellow-200' : 'bg-slate-800 text-slate-200 border-slate-600'}">${v.label}</button>`).join('')}</div>`;
                body.innerHTML = sub + `<div class="p-4 rounded-xl bg-slate-950/85 border border-sky-500/40 space-y-3">
                    ${row('nose', 'Nutzlast')}${row('tank', 'Haupttank')}${row('fins', 'Flossen')}${row('engine', 'Triebwerk')}
                    <label class="block text-xs font-mono text-slate-200">Treibstoff-Füllung: ${N3D.builder.fuel}%<input type="range" min="50" max="100" value="${N3D.builder.fuel}" oninput="nasaBuildSet('fuel', this.value)" class="w-full"></label>
                    <div class="grid grid-cols-4 gap-2 font-mono text-center text-[11px]">
                        <div class="p-2 rounded-lg bg-slate-900 border border-slate-700">TWR<br><strong class="${st.twr >= 1 ? 'text-emerald-300' : 'text-rose-400'}">${st.twr}</strong></div>
                        <div class="p-2 rounded-lg bg-slate-900 border border-slate-700">Stab.<br><strong class="${st.stab >= 60 ? 'text-emerald-300' : 'text-rose-400'}">${st.stab}%</strong></div>
                        <div class="p-2 rounded-lg bg-slate-900 border border-slate-700">Δv<br><strong class="text-sky-300">${st.dv} km/s</strong></div>
                        <div class="p-2 rounded-lg bg-slate-900 border border-slate-700">Masse<br><strong class="text-amber-300">${st.mWet} t</strong></div>
                    </div>
                    <button type="button" onclick="nasaBuildLaunch()" class="w-full py-2 text-xs font-extrabold bg-emerald-500 text-slate-950 border border-emerald-200 cursor-pointer">🔥 In 3D auf Pad 39B starten!</button>
                    ${N3D.builderMsg ? `<div class="p-2 rounded-lg bg-slate-900 border border-amber-400/50 text-xs font-mono text-amber-200">${N3D.builderMsg}</div>` : ''}
                </div>`;
            } else if (state.nasaTab === 'lander') {
                body.innerHTML = sub + `<div class="space-y-2.5">
                    <canvas id="nasa-lander-canvas" width="780" height="330" class="w-full max-w-[780px] h-auto mx-auto block rounded-xl border-2 border-amber-400/60 bg-slate-950"></canvas>
                    <div class="flex flex-wrap items-center justify-center gap-2">
                        <button type="button" onclick="landerReset('moon')" class="px-3 py-1 text-xs font-bold bg-slate-800 text-white border border-slate-500 cursor-pointer">🌕 Mond (1.62 m/s²)</button>
                        <button type="button" onclick="landerReset('f9')" class="px-3 py-1 text-xs font-bold bg-sky-700 text-white border border-sky-300 cursor-pointer">🌊 Falcon 9 Drohnenschiff</button>
                        <button type="button" onpointerdown="landerCtrl('left',true)" onpointerup="landerCtrl('left',false)" onpointerleave="landerCtrl('left',false)" class="px-3 py-1.5 bg-slate-800 text-white border border-slate-500 text-xs font-bold cursor-pointer">↺ Links (A)</button>
                        <button type="button" onpointerdown="landerCtrl('up',true)" onpointerup="landerCtrl('up',false)" onpointerleave="landerCtrl('up',false)" class="px-4 py-1.5 bg-orange-600 text-white border border-orange-200 text-xs font-extrabold cursor-pointer">🔥 Schub (W)</button>
                        <button type="button" onpointerdown="landerCtrl('right',true)" onpointerup="landerCtrl('right',false)" onpointerleave="landerCtrl('right',false)" class="px-3 py-1.5 bg-slate-800 text-white border border-slate-500 text-xs font-bold cursor-pointer">↻ Rechts (D)</button>
                    </div></div>`;
                LND.running = true; LND.lastTs = 0; LND.rafId = requestAnimationFrame(stepLander);
            } else if (state.nasaTab === 'next') {
                const now = Date.now();
                body.innerHTML = sub + `<div class="grid grid-cols-1 md:grid-cols-2 gap-3">${UPCOMING_LAUNCHES.map((ln) => `<div class="p-3.5 rounded-xl bg-slate-950/85 border border-sky-500/45 space-y-1.5"><div class="flex items-center justify-between"><span class="text-sm font-extrabold text-white">${ln.name}</span><span class="px-2 py-0.5 rounded-full bg-amber-500/25 border border-amber-400/60 text-amber-200 font-mono text-[10px]">⏳ ~${Math.max(0, Math.round((new Date(ln.date) - now) / 86400000))} Tage</span></div><div class="text-[11px] font-mono text-sky-300">🚀 ${ln.rocket} • ${ln.site}</div><div class="text-[11px] text-slate-300">🎯 ${ln.target} (${ln.window})</div></div>`).join('')}</div>`;
            } else {
                const q = NASA_QUIZ[N3D.quizIdx];
                body.innerHTML = sub + `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 mb-3">${NASA_FACTS.map((f) => `<div class="p-3 rounded-xl bg-slate-950/80 border border-sky-500/40"><div class="text-xl">${f.icon}</div><div class="text-xs font-extrabold text-sky-200">${f.title}</div><p class="text-[11px] text-slate-300 mt-1">${f.text}</p></div>`).join('')}</div><div class="p-4 rounded-xl bg-slate-950/90 border border-amber-400/60">${N3D.quizDone ? `<div class="text-center text-amber-300 font-bold">🏆 Quiz fertig: ${N3D.quizScore}/${NASA_QUIZ.length}! <button type="button" onclick="window.nasaResetQuiz()" class="ml-2 px-3 py-1 bg-sky-600 text-white border border-sky-200 cursor-pointer">Neu</button></div>` : `<div class="text-xs font-mono text-amber-300 mb-1">NASA-QUIZ ${N3D.quizIdx + 1}/${NASA_QUIZ.length}</div><div class="text-sm font-bold text-white mb-2">${q.q}</div><div class="flex flex-wrap gap-2">${q.opts.map((o, i) => `<button type="button" onclick="window.nasaAnswerQuiz(${i})" class="px-3 py-1.5 text-xs font-bold bg-slate-800 text-white border border-slate-600 cursor-pointer">${o}</button>`).join('')}</div>`}</div>`;
            }
            return;
        }

        // CRUNCHLABS (60fps Graphic Physics Labs!)
        const cNav = `<div class="flex flex-wrap gap-1.5 mb-3">${[
            ['disc', '🥏 Disc Launcher'], ['cat', '🎯 Domino-Katapult'], ['vortex', '💨 Vortex Cannon'], ['gear', '⚙️ Zahnrad-Getriebe']
        ].map(([k, l]) => `<button type="button" onclick="setCrunchTab('${k}')" class="px-3 py-1 text-xs font-bold border cursor-pointer ${state.crunchTab === k ? 'bg-orange-500 text-slate-950 border-orange-200' : 'bg-slate-800 text-slate-200 border-slate-600'}">${l}</button>`).join('')}</div>`;
        let controls = '';
        if (state.crunchTab === 'disc') controls = `<div class="flex flex-wrap items-center justify-center gap-3 text-xs font-mono"><label>RPM: <strong id="cr-discRpm">${CRL.discRpm}</strong><input type="range" min="3000" max="9000" step="100" value="${CRL.discRpm}" oninput="crunchSet('discRpm',this.value)"></label><label>Winkel: <strong id="cr-discAng">${CRL.discAng}</strong>°<input type="range" min="10" max="58" value="${CRL.discAng}" oninput="crunchSet('discAng',this.value)"></label><button type="button" onclick="crunchFireDisc()" class="px-4 py-1.5 bg-orange-500 text-slate-950 border border-orange-200 font-extrabold cursor-pointer">🥏 Feuern!</button></div>`;
        else if (state.crunchTab === 'cat') controls = `<div class="flex flex-wrap items-center justify-center gap-3 text-xs font-mono"><label>Drehpunkt: <strong id="cr-catFulc">${CRL.catFulc}</strong>%<input type="range" min="20" max="80" value="${CRL.catFulc}" oninput="crunchSet('catFulc',this.value)"></label><label>Spannung: <strong id="cr-catTens">${CRL.catTens}</strong>%<input type="range" min="25" max="100" value="${CRL.catTens}" oninput="crunchSet('catTens',this.value)"></label><button type="button" onclick="crunchFireCat()" class="px-4 py-1.5 bg-orange-500 text-slate-950 border border-orange-200 font-extrabold cursor-pointer">🎯 Auslösen!</button></div>`;
        else if (state.crunchTab === 'vortex') controls = `<div class="flex flex-wrap items-center justify-center gap-3 text-xs font-mono"><label>Membran: <strong id="cr-vorTens">${CRL.vorTens}</strong>%<input type="range" min="25" max="100" value="${CRL.vorTens}" oninput="crunchSet('vorTens',this.value)"></label><label>Winkel: <strong id="cr-vorAng">${CRL.vorAng}</strong>°<input type="range" min="0" max="42" value="${CRL.vorAng}" oninput="crunchSet('vorAng',this.value)"></label><button type="button" onclick="crunchFireVortex()" class="px-4 py-1.5 bg-orange-500 text-slate-950 border border-orange-200 font-extrabold cursor-pointer">💨 Wirbelring!</button><button type="button" onclick="crunchResetCups()" class="px-3 py-1.5 bg-slate-800 text-white border border-slate-600 font-bold cursor-pointer">Reset</button></div>`;
        else {
            const ch = GEAR_CHALLENGES[CRL.gearLvl];
            controls = `<div class="space-y-2 text-center text-xs font-mono"><div class="text-amber-200">${ch.hint}</div><div class="flex flex-wrap items-center justify-center gap-2">${['gear1', 'gear2', 'gear3', 'gear4'].map((k, i) => `<label>G${i + 1}: <strong id="cr-${k}">${CRL[k]}</strong>Z <select onchange="crunchSet('${k}',this.value)" class="bg-slate-900 border border-slate-600 rounded px-1 py-0.5 text-white">${[10, 15, 20, 30, 40].map((n) => `<option value="${n}" ${CRL[k] === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`).join('')}<button type="button" onclick="crunchCheckGear()" class="px-4 py-1.5 bg-emerald-500 text-slate-950 border border-emerald-200 font-extrabold cursor-pointer">⚙️ Prüfen</button></div></div>`;
        }
        body.innerHTML = cNav + `<div class="space-y-2.5"><canvas id="crunch-canvas" width="780" height="330" class="w-full max-w-[780px] h-auto mx-auto block rounded-xl border-2 border-orange-400/60 bg-slate-950"></canvas>${controls}<div id="cr-msg" class="text-center text-xs font-mono text-amber-200 min-h-[1.2em]">${CRL.msg}</div></div>`;
        CRL.running = true; CRL.lastTs = 0; CRL.rafId = requestAnimationFrame(stepCrunch);
    }

    window.nasaAnswerQuiz = function (i) {
        if (i === NASA_QUIZ[N3D.quizIdx].a) { N3D.quizScore++; award(30, 'NASA-Quiz richtig!'); sfx('success'); } else sfx('error');
        if (N3D.quizIdx < NASA_QUIZ.length - 1) N3D.quizIdx++; else N3D.quizDone = true;
        renderAirportBody();
    };
    window.nasaResetQuiz = function () { N3D.quizIdx = 0; N3D.quizScore = 0; N3D.quizDone = false; renderAirportBody(); };
    window.startRealFlight = function (dest) { startFlightSim(dest); };
    window.setAirportDest = function (d) { state.airportDest = d; renderAirportBody(); };
    window.setNasaTab = function (t) { state.nasaTab = t; renderAirportBody(); };
    window.setCrunchTab = function (t) { state.crunchTab = t; CRL.msg = ''; renderAirportBody(); };

    window.openAirportModal = function (dest) {
        if (!state.settings.airportUnlocked) { window.openSettingsModal(); return; }
        mountAirportModal(); if (dest) state.airportDest = dest;
        el('airport-modal').classList.remove('hidden'); renderAirportBody();
    };
    window.closeAirportModal = function () {
        stopAll3DAndCanvasLoops();
        const m = el('airport-modal'); if (m) m.classList.add('hidden');
    };
    window.initRechenwerkAccountsAndSettings = function () {
        loadAllState();
        const acc = getActiveAccount();
        if (acc && typeof window.syncScoreFromAccount === 'function' && acc.points > 0) window.syncScoreFromAccount(acc.points);
        updateHeaderBadges();
    };
})();
