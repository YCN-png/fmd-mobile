// FMD — Panneau « Serveur » (22/12/2026, demande : « en bas à gauche, un visuel de l'utilisation de la mémoire et du
// disque du serveur avec l'utilisation de chaque appareil, en UI moderne, D.A. FMD ; pour tous les utilisateurs, sur
// n'importe quel appareil, et pouvoir le ranger sur le côté »).
// - Mémoire, disque, processeur, services, sauvegarde : table public.serveur_etat (1 ligne), écrite chaque minute par
//   le serveur (infra/vps/etat/fmd-etat-serveur.sh), lue en direct (Realtime). Aucune donnée client.
// - Appareils : présence en direct (js/presence.js) ; chaque appareil annonce son type et ce qu'il a échangé avec le
//   serveur sur la dernière heure (FMDUsage : compteur des requêtes de CET appareil, branché sur le client Supabase).
// Utilisé par js/app.js (PC) et mobile/app.js (téléphone, tablette). État rangé / ouvert mémorisé sur l'appareil.
(function () {
  'use strict';

  // ---------- compteur d'utilisation de cet appareil (60 tranches d'une minute) ----------
  const tranches = new Map(); // minute -> { r: requêtes, o: octets }
  function noter(octets) {
    const m = Math.floor(Date.now() / 60000);
    const t = tranches.get(m) || { r: 0, o: 0 }; t.r += 1; t.o += octets || 0; tranches.set(m, t);
    for (const k of tranches.keys()) if (k < m - 60) tranches.delete(k);
  }
  window.FMDUsage = {
    // À passer au client Supabase : createClient(url, cle, { global: { fetch: window.FMDUsage.fetch } })
    fetch(entree, options) {
      const envoi = options && typeof options.body === 'string' ? options.body.length : 0;
      return fetch(entree, options).then((r) => {
        noter(envoi + (Number(r.headers.get('content-length')) || 0));
        return r;
      });
    },
    appareil() { const ua = navigator.userAgent || ''; if (/Electron/i.test(ua) || !/Mobi|Android|iPhone|iPad|Tablet/i.test(ua)) return 'PC'; return /iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobi/i.test(ua)) ? 'Tablette' : 'Téléphone'; },
    resume() {
      const m = Math.floor(Date.now() / 60000); let r = 0, o = 0;
      tranches.forEach((t, k) => { if (k > m - 60) { r += t.r; o += t.o; } });
      return { r, ko: Math.round(o / 1024) };
    },
  };

  // ---------- affichage ----------
  const CLE = 'fmd-serveur-panneau'; // 'range' | 'ouvert'
  const S = { sb: null, canal: null, etat: null, racine: null, detail: false, minuteur: null, desabo: null, opts: {} };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const go = (o) => (o / 1073741824).toLocaleString('fr-FR', { maximumFractionDigits: o >= 1e11 ? 0 : 1 }) + ' Go';
  const mo = (ko) => (ko >= 1024 ? (ko / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' Mo' : ko + ' Ko');
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const niveau = (p) => (p >= 90 ? 'danger' : p >= 75 ? 'alerte' : 'ok');
  // 22/12/2026 : sur téléphone, rangé tant que l'utilisateur ne l'a pas ouvert (il recouvrait des boutons, ex. « Voir plus »).
  const range = () => { let v = null; try { v = localStorage.getItem(CLE); } catch { /* rien */ } return v ? v === 'range' : innerWidth < 700; };
  function depuis(iso) {
    const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
    if (s < 90) return "à l'instant"; if (s < 3600) return `depuis ${Math.round(s / 60)} min`;
    if (s < 86400) return `depuis ${Math.floor(s / 3600)} h ${String(Math.round((s % 3600) / 60)).padStart(2, '0')}`;
    return `depuis ${Math.floor(s / 86400)} j`;
  }
  const anneau = (p, nom) => `<span class="srv-anneau srv-${niveau(p)}" style="--p:${p}" title="${nom} : ${p} %"><b>${p}<small>%</small></b></span>`;

  function rendre() {
    const R = S.racine; if (!R) return;
    const e = S.etat;
    const pm = e ? pct(e.memoire_utilisee, e.memoire_totale) : 0, pd = e ? pct(e.disque_utilise, e.disque_total) : 0;
    const pc = e && e.coeurs ? Math.min(100, Math.round((Number(e.charge) / e.coeurs) * 100)) : 0;
    const muet = !e || Date.now() - Date.parse(e.maj) > 3 * 60000;
    const pire = muet ? 'danger' : niveau(Math.max(pm, pd));
    R.dataset.etat = range() ? 'range' : 'ouvert';
    R.dataset.niveau = pire;
    placer();
    const source = S.opts.appareils || (window.FMDPresence && window.FMDPresence.tous);
    const appareils = source ? source() : [];
    const max = Math.max(1, ...appareils.map((a) => (a.usage && a.usage.ko) || 0));
    R.innerHTML = `
      <button type="button" class="srv-onglet" data-srv="deployer" title="Afficher l'état du serveur"><span class="srv-point"></span><span>Serveur</span></button>
      <div class="srv-carte">
        <div class="srv-tete">
          <button type="button" class="srv-resume" data-srv="detail" aria-expanded="${S.detail}" title="${S.detail ? 'Réduire' : 'Voir le détail'} · glisser pour déplacer · double-clic : remettre à sa place">
            ${anneau(pm, 'Mémoire')}${anneau(pd, 'Disque')}
            <span class="srv-titre"><b>Serveur</b><small>${muet ? 'Pas de nouvelles' : 'Mémoire · Disque'}</small></span>
          </button>
          <button type="button" class="srv-ranger" data-srv="ranger" title="Ranger sur le côté" aria-label="Ranger sur le côté">‹</button>
        </div>
        ${S.detail ? `<div class="srv-detail">
          ${muet ? `<p class="srv-muet">Le serveur n'a pas donné de nouvelles ${e ? depuis(e.maj) : 'pour l’instant'}.</p>` : ''}
          ${e ? `
          <div class="srv-ligne"><span>Mémoire</span><b>${go(e.memoire_utilisee)} / ${go(e.memoire_totale)}</b></div>
          <div class="srv-barre srv-${niveau(pm)}"><i style="width:${pm}%"></i></div>
          <div class="srv-ligne"><span>Disque</span><b>${go(e.disque_utilise)} / ${go(e.disque_total)}</b></div>
          <div class="srv-barre srv-${niveau(pd)}"><i style="width:${pd}%"></i></div>
          <div class="srv-ligne"><span>Processeur</span><b>${pc} % · ${e.coeurs} cœurs</b></div>
          <div class="srv-barre srv-${niveau(pc)}"><i style="width:${pc}%"></i></div>
          <div class="srv-pastilles">
            <span class="srv-pastille ${e.services_ok === e.services_total ? 'srv-ok' : 'srv-danger'}">Services ${e.services_ok}/${e.services_total}</span>
            <span class="srv-pastille ${/OK/.test(e.sauvegarde || '') ? 'srv-ok' : 'srv-danger'}" title="${esc(e.sauvegarde)}">Sauvegarde ${/OK/.test(e.sauvegarde || '') ? esc(new Date((e.sauvegarde.match(/\d{4}-\d\d-\d\dT[\d:]+/) || [e.maj])[0]).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })) : 'à vérifier'}</span>
            <span class="srv-pastille">Allumé ${depuis(e.demarre)}</span>
          </div>` : ''}
          <div class="srv-sous">Appareils connectés <span>${appareils.length}</span></div>
          <ul class="srv-appareils">${appareils.map((a) => `
            <li><span class="srv-ico" aria-hidden="true">${a.appareil === 'PC' ? '▭' : a.appareil === 'Tablette' ? '▯' : '▮'}</span>
              <span class="srv-qui"><b>${esc(a.nom)}${a.moi ? ' <em>· vous</em>' : ''}</b><small>${esc(a.appareil || 'Appareil')} · ${a.depuis ? depuis(a.depuis) : ''}</small>
                <span class="srv-barre srv-fine"><i style="width:${Math.round((((a.usage && a.usage.ko) || 0) / max) * 100)}%"></i></span></span>
              <span class="srv-conso"><b>${mo((a.usage && a.usage.ko) || 0)}</b><small>${(a.usage && a.usage.r) || 0} échanges / h</small></span>
            </li>`).join('') || '<li class="srv-vide">Aucun appareil annoncé pour l’instant.</li>'}</ul>
          <p class="srv-maj">${e ? 'Mesuré ' + depuis(e.maj).replace('depuis ', 'il y a ') : ''}</p>
        </div>` : ''}
      </div>`;
    placer(); // après le contenu : la hauteur réelle sert à garder la carte à l'écran
  }

  // Collé en bas à gauche, à droite du menu latéral du PC (sa largeur change quand il est réduit) ; au-dessus du dock sur mobile.
  // 22/12/2026 (demande : « je peux le bouger librement avec la souris ») : position choisie glissée-déposée, mémorisée
  // sur l'appareil (fmd-serveur-position = { x, y } en px depuis le coin haut gauche). Double-clic sur l'en-tête : retour
  // à la place d'origine. Rangé sur le côté, l'onglet reste au bord gauche.
  const CLE_POS = 'fmd-serveur-position';
  const lirePos = () => { try { const p = JSON.parse(localStorage.getItem(CLE_POS) || 'null'); return p && isFinite(p.x) && isFinite(p.y) ? p : null; } catch { return null; } };
  function placer() {
    const R = S.racine; if (!R) return;
    const menu = document.querySelector('.menu');
    R.style.setProperty('--srv-g', (menu ? Math.round(menu.getBoundingClientRect().right) + 14 : 12) + 'px');
    if (S.opts.bas) R.style.setProperty('--srv-b', S.opts.bas);
    const p = range() ? null : (S.glisse || lirePos());
    if (!p) { R.style.left = R.style.top = R.style.bottom = ''; return; }
    // Garder la carte entière à l'écran (le détail s'ouvre vers le bas, la carte remonte si besoin).
    const l = R.offsetWidth || 300, h = R.offsetHeight || 60;
    R.style.left = Math.max(4, Math.min(p.x, innerWidth - l - 4)) + 'px';
    R.style.top = Math.max(4, Math.min(p.y, innerHeight - h - 4)) + 'px';
    R.style.bottom = 'auto';
  }
  function glisser(ev) {
    if (ev.button !== 0 || range() || ev.target.closest('.srv-ranger')) return;
    const R = S.racine, b = R.getBoundingClientRect(), x0 = ev.clientX, y0 = ev.clientY;
    let parti = false;
    const bouge = (e) => {
      if (!parti && Math.hypot(e.clientX - x0, e.clientY - y0) < 5) return; // petit mouvement = simple clic
      parti = true; R.classList.add('srv-glisse');
      S.glisse = { x: Math.round(b.left + e.clientX - x0), y: Math.round(b.top + e.clientY - y0) }; placer();
    };
    const fin = () => {
      removeEventListener('pointermove', bouge); removeEventListener('pointerup', fin); removeEventListener('pointercancel', fin);
      R.classList.remove('srv-glisse');
      if (!parti) return;
      try { localStorage.setItem(CLE_POS, JSON.stringify({ x: parseInt(R.style.left, 10), y: parseInt(R.style.top, 10) })); } catch { /* rien */ }
      S.glisse = null; S.sansClic = true; setTimeout(() => { S.sansClic = false; }, 0); // le relâchement ne doit pas ouvrir le détail
    };
    addEventListener('pointermove', bouge); addEventListener('pointerup', fin); addEventListener('pointercancel', fin);
  }

  function clic(ev) {
    if (S.sansClic) { ev.stopPropagation(); return; }
    const b = ev.target.closest('[data-srv]'); if (!b) return;
    const a = b.dataset.srv;
    if (a === 'ranger') { try { localStorage.setItem(CLE, 'range'); } catch { /* rien */ } S.detail = false; }
    if (a === 'deployer') { try { localStorage.setItem(CLE, 'ouvert'); } catch { /* rien */ } }
    if (a === 'detail') S.detail = !S.detail;
    rendre();
  }

  async function lire() {
    if (!S.sb) return;
    const { data } = await S.sb.from('serveur_etat').select('*').eq('id', 1).maybeSingle();
    if (data) { S.etat = data; rendre(); }
  }

  window.FMDServeurEtat = {
    // opts (facultatif) : { appareils: () => [...], surChange: (cb) => désabonnement, bas: 'calc(…)' } — pour le mobile
    demarrer(sb, opts) {
      this.arreter();
      if (!sb || !sb.from) return;
      S.sb = sb; S.opts = opts || {};
      S.racine = document.createElement('div');
      S.racine.id = 'srv-etat'; S.racine.className = 'srv';
      S.racine.addEventListener('click', clic);
      S.racine.addEventListener('pointerdown', (e) => { if (e.target.closest('.srv-tete')) glisser(e); });
      S.racine.addEventListener('dblclick', (e) => { if (!e.target.closest('.srv-tete') || e.target.closest('.srv-ranger')) return; try { localStorage.removeItem(CLE_POS); } catch { /* rien */ } S.detail = false; rendre(); });
      document.body.appendChild(S.racine);
      rendre(); lire().catch(() => {});
      S.canal = sb.channel('serveur-etat')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'serveur_etat' }, (p) => { if (p.new && p.new.id) { S.etat = p.new; rendre(); } })
        .subscribe();
      const surChange = S.opts.surChange || (window.FMDPresence && window.FMDPresence.surChange);
      if (surChange) S.desabo = surChange(rendre);
      S.surTaille = () => placer(); window.addEventListener('resize', S.surTaille);
      S.obs = new MutationObserver(() => { if (!document.body.contains(S.racine)) return; placer(); });
      S.obs.observe(document.getElementById('racine') || document.body, { childList: true });
      S.minuteur = setInterval(() => { if (!document.hidden) { rendre(); lire().catch(() => {}); } }, 60000); // filet si le direct est coupé
    },
    arreter() {
      if (S.canal && S.sb) { try { S.sb.removeChannel(S.canal); } catch { /* déjà fermé */ } }
      if (S.desabo) S.desabo();
      if (S.surTaille) window.removeEventListener('resize', S.surTaille);
      if (S.obs) S.obs.disconnect();
      clearInterval(S.minuteur);
      if (S.racine) S.racine.remove();
      Object.assign(S, { sb: null, canal: null, etat: null, racine: null, detail: false, minuteur: null, desabo: null, opts: {}, surTaille: null, obs: null });
    },
  };
})();
