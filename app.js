// FMD Mobile V2 (25/11/2026) — appli web installable pour iPhone, Android et tablette (demande : « je veux que ça soit
// disponible sur Android comme sur iOS, que tout soit synchro avec le PC, en version téléphone, sur mon iPhone ce soir »).
// Mêmes comptes, mêmes données que le logiciel FMD sur PC (Supabase) : rien n'est gardé sur le téléphone à part la session.
// Écrans : Accueil (widgets), Agenda, Tâches, Messages. Le CRM est lu en lecture seule (chiffre du mois, commandes).
// D.A. FMD Signature (maquette V2 : https://claude.ai/artifact/6T9TEbxaE1DHg7L7GVLF56). Détail : cerveau/Mobile.md.
(function () {
  'use strict';
  const VERSION = "0.4.376"; // remplacé à la fabrication (mobile/construire.js) par la version du logiciel FMD
  const C = window.FMD_CONFIG || {};
  const sb = window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'fmd-mobile-session-serveur' }, global: window.FMDUsage ? { fetch: window.FMDUsage.fetch } : undefined });
  const app = document.getElementById('app');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const jourISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const aujISO = () => jourISO(new Date());
  const heureFR = (iso) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const euros = (n) => (+n || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: (+n || 0) >= 1000 ? 0 : 2 });
  const nomDe = (p) => (p ? (p.nom || `${p.prenom || ''} ${p.nom_famille || ''}`.trim() || p.email || 'Collègue') : 'Collègue');
  const ESPACE = 'messagerie';
  // Installer l'appli (24/11/2026) : APK Android « coquille » (release fixe « android », jamais la « latest » des PC) ;
  // iPhone : Safari › Partager › Sur l'écran d'accueil. Rien n'est proposé quand l'appli est déjà installée / ouverte dans l'APK.
  const LIEN_APK = 'https://github.com/YCN-png/fmd-telechargement/releases/download/android/FMD-android.apk';
  const dansApk = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  const installee = () => dansApk() || window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
  const estIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function blocInstaller() {
    if (installee()) return '';
    return `<div class="installer"><b>Installer l’appli FMD</b>
      ${estIOS() ? '' : `<a class="btn-verre" href="${LIEN_APK}">⬇ Télécharger l’appli Android (APK)</a>`}
      <small>iPhone / iPad : dans Safari, touchez <b>Partager</b> puis <b>« Sur l’écran d’accueil »</b>.</small>
      ${estIOS() ? '' : '<small>Android : ouvrez le fichier téléchargé puis « Installer » (une seule fois : ensuite l’appli se met à jour toute seule).</small>'}</div>`;
  }

  const ICO = {
    oeil: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"></path><circle cx="12" cy="12" r="3"></circle>',
    oeilBarre: '<path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-2.6 3.5M6.6 6.6A16.5 16.5 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6M3 3l18 18M9.9 9.9a3 3 0 0 0 4.2 4.2"></path>',
    accueil: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"></path>',
    agenda: '<rect x="3" y="5" width="18" height="16" rx="3"></rect><path d="M3 10h18M8 3v4M16 3v4"></path>',
    taches: '<path d="M9 11l3 3 8-8"></path><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"></path>',
    messages: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"></path>',
    compte: '<circle cx="12" cy="8" r="4"></circle><path d="M4 21a8 8 0 0 1 16 0"></path>',
    plus: '<path d="M12 5v14M5 12h14"></path>',
    retour: '<path d="M15 18l-6-6 6-6"></path>',
    envoyer: '<path d="M5 12h14M13 6l6 6-6 6"></path>',
    trombone: '<path d="M21 12.5l-8.5 8.5a5.5 5.5 0 0 1-7.8-7.8l9.2-9.2a3.7 3.7 0 0 1 5.2 5.2l-9.2 9.2a1.8 1.8 0 0 1-2.6-2.6l8.5-8.5"></path>',
    photo: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"></path><circle cx="12" cy="13" r="3.5"></circle>',
    coche: '<path d="M5 12l5 5 9-10"></path>',
    clients: '<circle cx="9" cy="8" r="4"></circle><path d="M2 21a7 7 0 0 1 14 0"></path><path d="M17 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3"></path>',
    stock: '<path d="M12 2l9 5v10l-9 5-9-5V7z"></path><path d="M3 7l9 5 9-5M12 12v10"></path>',
    commande: '<path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 2-1.6L21 8H6"></path><circle cx="10" cy="20" r="1.4"></circle><circle cx="17" cy="20" r="1.4"></circle>',
    devis: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"></path><path d="M14 3v6h6M12 12v6M9 15h6"></path>',
    tel: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"></path>',
    carte: '<path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"></path><circle cx="12" cy="10" r="2.5"></circle>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"></rect><path d="M3 7l9 6 9-6"></path>',
    cherche: '<circle cx="11" cy="11" r="7"></circle><path d="M20 20l-3.5-3.5"></path>',
    clientPlus: '<circle cx="9" cy="8" r="4"></circle><path d="M2 21a7 7 0 0 1 14 0M19 8v6M16 11h6"></path>',
    alerte: '<path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"></path><path d="M12 9v4M12 17h.01"></path>',
    camion: '<path d="M1 4h14v12H1zM15 8h4l4 4v4h-8z"></path><circle cx="6" cy="18.5" r="2.5"></circle><circle cx="18" cy="18.5" r="2.5"></circle>',
    codebarre: '<path d="M3 7V4h3M18 4h3v3M21 17v3h-3M6 20H3v-3"></path><path d="M7 8v8M10 8v8M13 8v8M16 8v8"></path>',
    crayon: '<path d="M4 20h4L19 9l-4-4L4 16z"></path><path d="M13.5 6.5l4 4"></path>',
    notes: '<path d="M5 3h10l4 4v14H5z"></path><path d="M15 3v4h4M8.5 11h7M8.5 14.5h7M8.5 18h4"></path>',
  };
  const ico = (n, t = 22, w = 2) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[n] || ''}</svg>`;

  const S = { user: null, profil: null, profils: [], route: 'accueil', conv: null, messages: [], taches: [], evts: [], crm: null, jour: aujISO(), canal: null, urls: {}, feuille: null,
    client: null, rechClients: '', rechStock: '', produits: [], produitsCharges: false, produitsCache: {}, devis: null,
    couts: {}, rechAccueil: '', accProduits: [], rechCollegues: '', enLigne: new Set(), devisCat: 'tout',
    notes: [], notesRep: [], notesVue: 'toutes', noteOuverte: null };
  // Cacher la marge (25/11/2026, demande : « sur l'application il faut un bouton qui cache la marge ») : pour montrer l'écran
  // à un client. Choix gardé sur l'appareil (préférence d'affichage, pas une donnée).
  const CLE_MARGE = 'fmd-mobile-marge-cachee';
  let margeCachee = (() => { try { return localStorage.getItem(CLE_MARGE) === '1'; } catch { return false; } })();
  const boutonMarge = () => `<button type="button" class="oeil-marge" data-marge aria-pressed="${margeCachee}" aria-label="${margeCachee ? 'Afficher la marge' : 'Cacher la marge'}" title="${margeCachee ? 'Afficher la marge' : 'Cacher la marge'}">${ico(margeCachee ? 'oeilBarre' : 'oeil', 18)}</button>`;
  const blocMarge = (v) => `<span class="marge">${margeCachee ? '' : `Marge <b>${euros(v)}</b>`}${boutonMarge()}</span>`;
  const ROUTES = /^(accueil|agenda|taches|notes|messages|clients|stock|devis|inventaire|commerce)$/;
  const moi = () => (S.user ? S.user.id : null);
  const profil = (id) => S.profils.find((p) => p.id === id);
  const visible = (m) => !((m.de === moi() && m.masque_de) || (m.a === moi() && m.masque_a));
  const nonLus = (id) => S.messages.filter((m) => m.a === moi() && !m.lu_le && visible(m) && (!id || m.de === id)).length;
  const tablette = () => window.matchMedia('(min-width: 900px)').matches;

  function toast(t) { if (window.FMDProblemes) window.FMDProblemes.message(t); const el = document.getElementById('toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.m); toast.m = setTimeout(() => { el.hidden = true; }, 3500); }

  // ================= connexion =================
  // Demande de compte (18/12/2026, demande : « mets un truc pour créer un compte sur demande ») : même parcours que le PC
  // (js/app.js) : prénom, nom, e-mail, mot de passe → compte « en attente », validé par l'administrateur (Paramètres ›
  // Gestion des utilisateurs › demandes d'inscription) ; rien n'est accessible avant la validation (statut ≠ 'valide').
  function ecranConnexion(msg = '', mode = 'connexion', info = '') {
    const creer = mode === 'creer';
    app.innerHTML = `<div class="connexion"><form data-connexion>
      <div class="marque">F</div><h1>${creer ? 'Demander un compte' : 'FMD'}</h1><p>${creer ? 'Votre demande sera validée par l’administrateur de FMD. Ensuite, le même compte sert sur le PC et ici.' : 'Connectez-vous avec votre compte FMD (le même que sur le PC).'}</p>
      ${creer ? `<label class="champ">Prénom<input name="prenom" autocomplete="given-name" required></label>
      <label class="champ">Nom<input name="nom" autocomplete="family-name" required></label>` : ''}
      <label class="champ">Adresse e-mail<input name="email" type="email" autocomplete="username" required inputmode="email"></label>
      <label class="champ">Mot de passe${creer ? ' (8 caractères minimum)' : ''}<input name="mdp" type="password" autocomplete="${creer ? 'new-password' : 'current-password'}" ${creer ? 'minlength="8" ' : ''}required></label>
      <div class="erreur" data-erreur>${esc(msg)}</div>${info ? `<p class="info-connexion" role="status">${esc(info)}</p>` : ''}
      <button class="btn-metal" type="submit">${creer ? 'Envoyer la demande' : 'Se connecter'}</button>
      <button class="btn-verre" type="button" data-mode-auth="${creer ? 'connexion' : 'creer'}">${creer ? 'J’ai déjà un compte : me connecter' : 'Pas encore de compte ? Demander un compte'}</button>${blocInstaller()}</form></div>`;
    app.querySelector('[data-mode-auth]').addEventListener('click', (e) => ecranConnexion('', e.currentTarget.dataset.modeAuth));
    app.querySelector('[data-connexion]').addEventListener('submit', async (e) => {
      e.preventDefault(); const f = e.target; const b = f.querySelector('button[type="submit"]'); const lib = b.textContent; b.disabled = true; b.textContent = 'Patientez…';
      const err = (m) => { b.disabled = false; b.textContent = lib; f.querySelector('[data-erreur]').textContent = m; };
      const email = f.email.value.trim();
      if (creer) {
        const prenom = f.prenom.value.trim(); const nomFamille = f.nom.value.trim();
        if (!prenom || !nomFamille || f.mdp.value.length < 8) return err('Remplissez tous les champs (mot de passe : 8 caractères minimum).');
        const { data, error } = await sb.auth.signUp({ email, password: f.mdp.value, options: { data: { nom: `${prenom} ${nomFamille}`, prenom, nom_famille: nomFamille }, emailRedirectTo: location.origin + location.pathname } });
        if (error) return err(/already registered/i.test(error.message) ? 'Un compte existe déjà avec cette adresse : connectez-vous.' : /Failed to fetch|NetworkError/i.test(error.message) ? 'Pas de connexion Internet.' : error.message);
        if (!data.session) ecranConnexion('', 'connexion', 'Demande envoyée. Confirmez votre adresse avec le lien reçu par e-mail ; l’administrateur de FMD validera ensuite votre compte.');
        return; // avec une session : l'écran « Compte en attente » s'affiche (onAuthStateChange)
      }
      const { error } = await sb.auth.signInWithPassword({ email, password: f.mdp.value });
      if (error) err(/invalid/i.test(error.message) ? 'E-mail ou mot de passe incorrect.' : /not confirmed/i.test(error.message) ? 'Adresse e-mail pas encore confirmée (voir le lien reçu par e-mail).' : error.message);
    });
  }

  async function demarrer(session) {
    S.user = session.user;
    const { data: p } = await sb.from('profils').select('*').eq('id', S.user.id).maybeSingle();
    S.profil = p || null;
    if (!p || p.statut !== 'valide' || p.actif === false) { app.innerHTML = `<div class="connexion"><form><div class="marque">F</div><h1>Compte en attente</h1><p>Votre demande de compte est bien reçue : elle doit être validée par l’administrateur dans le logiciel FMD (Paramètres › Gestion des utilisateurs). Revenez ensuite ici.</p><button class="btn-verre" type="button" data-deco>Se déconnecter</button></form></div>`; app.querySelector('[data-deco]').onclick = () => sb.auth.signOut(); return; }
    app.innerHTML = '<div class="chargement"><span class="spin" aria-hidden="true"></span>Chargement depuis le serveur…</div>';
    await Promise.all([chargerProfils(), chargerMessages(), chargerTaches(), chargerAgenda(), chargerCRM(), chargerNotes()]);
    ecouter(); demarrerPresence();
    const h = location.hash.slice(1); if (ROUTES.test(h) && h !== 'devis') S.route = h;
    rendre();
  }

  // ================= données (toujours lues sur le serveur) =================
  async function chargerProfils() { const { data } = await sb.from('profils').select('id, nom, prenom, nom_famille, email, statut, actif').eq('statut', 'valide'); S.profils = (data || []).filter((p) => p.actif !== false); }
  async function chargerMessages() { const { data, error } = await sb.from('messages').select('*').order('created_at', { ascending: true }).limit(3000); S.messages = error ? [] : (data || []).filter((m) => m.de === moi() || m.a === moi()); }
  async function chargerTaches() { const { data } = await sb.from('taches').select('*').eq('pour', moi()).order('date_prevue', { ascending: true }).limit(400); const auj = aujISO(); S.taches = (data || []).filter((t) => !t.fait || String(t.fait_le || '').slice(0, 10) === auj); }
  async function chargerAgenda() {
    const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // lundi de cette semaine
    const fin = new Date(d); fin.setDate(fin.getDate() + 21);
    const { data, error } = await sb.rpc('agenda_voir', { p_debut: d.toISOString(), p_fin: fin.toISOString(), p_qui: moi() });
    S.evts = error ? [] : (data || []).sort((a, b) => String(a.debut).localeCompare(String(b.debut)));
  }
  // Notes (02/12/2026, même table que le module Notes du PC : supabase/notes.sql). Les règles de la base ne renvoient que
  // les notes que je peux voir (les miennes, celles de l'équipe, celles partagées avec moi).
  async function chargerNotes() {
    const { data, error } = await sb.from('notes').select('*').order('created_at', { ascending: false }).limit(400);
    S.notes = error ? [] : (data || []).map((n) => ({ ...n, jour: n.jour || jourISO(new Date(n.created_at)) }));
    const r = await sb.from('notes_reponses').select('*').order('created_at', { ascending: true }).limit(1500);
    S.notesRep = r.error ? [] : r.data || [];
  }
  // 03/12/2026 (moins de trafic) : empreinte MD5 du fichier demandée d'abord (eTag Supabase = MD5 du contenu) ;
  // téléchargement seulement si le contenu a changé depuis la dernière lecture (copie gardée sur le téléphone).
  function md5(texte) {
    const o = new TextEncoder().encode(texte); const n = o.length; const nb = ((n + 8) >> 6) + 1; const w = new Uint32Array(nb * 16);
    for (let i = 0; i < n; i++) w[i >> 2] |= o[i] << ((i % 4) * 8);
    w[n >> 2] |= 0x80 << ((n % 4) * 8); w[nb * 16 - 2] = (n * 8) >>> 0; w[nb * 16 - 1] = Math.floor(n / 0x20000000);
    const SH = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
    const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0);
    let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
    for (let j = 0; j < nb * 16; j += 16) {
      let a = a0, b = b0, c = c0, d = d0;
      for (let i = 0; i < 64; i++) {
        let f, g; const r = i >> 4;
        if (r === 0) { f = (b & c) | (~b & d); g = i; } else if (r === 1) { f = (d & b) | (~d & c); g = (5 * i + 1) % 16; }
        else if (r === 2) { f = b ^ c ^ d; g = (3 * i + 5) % 16; } else { f = c ^ (b | ~d); g = (7 * i) % 16; }
        const t = d; d = c; c = b; const x = (a + f + K[i] + w[j + g]) >>> 0; const s = SH[r * 4 + (i % 4)];
        b = (b + ((x << s) | (x >>> (32 - s)))) >>> 0; a = t;
      }
      a0 = (a0 + a) >>> 0; b0 = (b0 + b) >>> 0; c0 = (c0 + c) >>> 0; d0 = (d0 + d) >>> 0;
    }
    return [a0, b0, c0, d0].map((v) => [0, 8, 16, 24].map((s) => ((v >>> s) & 255).toString(16).padStart(2, '0')).join('')).join('');
  }
  const CACHE_CRM = 'fmd-mobile-crm-texte'; let infoCrmOk = true;
  async function lireCrmEconome() {
    let connu = null; try { connu = localStorage.getItem(CACHE_CRM); } catch { /* stockage indisponible */ }
    if (connu) {
      try {
        // 21/12/2026 : fiche du fichier (info) d'abord, bien plus légère pour le serveur que la liste du dossier
        let e = '';
        if (infoCrmOk) { try { const { data: i } = await sb.storage.from('donnees-fmd').info('crm/crm.json'); e = i ? String(i.etag || i.eTag || (i.metadata && (i.metadata.eTag || i.metadata.etag)) || '').replace(/"/g, '').toLowerCase() : ''; } catch { e = ''; } }
        if (!/^[0-9a-f]{32}$/.test(e)) { infoCrmOk = false; // pas d'empreinte par la fiche : la liste pour la suite
          const { data } = await sb.storage.from('donnees-fmd').list('crm', { search: 'crm.json', limit: 20 });
          const f = (data || []).find((x) => x && x.name === 'crm.json');
          e = f && f.metadata && String(f.metadata.eTag || '').replace(/"/g, '').toLowerCase();
        }
        if (e && e === md5(connu)) return JSON.parse(connu); // identique : pas de téléchargement
      } catch { /* empreinte illisible : on télécharge */ }
    }
    const { data, error } = await sb.storage.from('donnees-fmd').download('crm/crm.json');
    if (error || !data) return null;
    const t = await data.text();
    try { localStorage.setItem(CACHE_CRM, t); } catch { /* téléphone plein : pas de copie */ }
    return JSON.parse(t);
  }
  async function chargerCRM() {
    try { S.crm = await lireCrmEconome(); } catch { S.crm = null; }
    // 03/12/2026 (sécurité) : objectifs réglés par les administrateurs dans la table protégée reglages_crm (comme le PC) ;
    // repli sur l'ancienne copie de crm.json si la table n'existe pas encore.
    try { const { data, error } = await sb.from('reglages_crm').select('valeur').eq('cle', 'objectifs').maybeSingle(); S.objectifs = !error && data ? data.valeur : null; } catch { S.objectifs = null; }
    // Commandes fournisseurs : fichier à part achats/achats.json (lecture seulement si ce compte a le droit Achats).
    if (S.crm && S.crm.sections_migrees && S.crm.sections_migrees.achats) {
      // 21/12/2026 : un compte sans droit Achats essayait à chaque signal (3 700 refus en une matinée) : refus retenu
      // jusqu'au prochain démarrage, et fichier relu seulement s'il a changé (empreinte par la fiche, comme crm.json).
      if (S.achatsRefuse) S.crm.achats = [];
      else try {
        let e = ''; try { const { data: i } = await sb.storage.from('donnees-fmd').info('achats/achats.json'); e = i ? String(i.etag || i.eTag || (i.metadata && (i.metadata.eTag || i.metadata.etag)) || '').replace(/"/g, '') : ''; } catch { e = ''; }
        if (e && S.achatsCache && S.achatsCache.e === e) S.crm.achats = S.achatsCache.achats;
        else {
          const { data, error } = await sb.storage.from('donnees-fmd').download('achats/achats.json');
          if (error) { if (/40[0134]|not.?found|denied|unauthori|row-level/i.test(`${error.message || ''} ${error.statusCode || error.status || ''}`)) S.achatsRefuse = true; S.crm.achats = []; }
          else { const a = data ? JSON.parse(await data.text()) : null; S.crm.achats = (a && a.achats) || []; if (e) S.achatsCache = { e, achats: S.crm.achats }; }
        }
      } catch { S.crm.achats = []; }
    }
  }
  function ecouter() {
    if (S.canal) sb.removeChannel(S.canal);
    S.canal = sb.channel('mobile-' + moi())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (p) => { const m = p.new; if ((m.de === moi() || m.a === moi()) && !S.messages.some((x) => x.id === m.id)) { S.messages.push(m); if (m.a === moi() && S.route === 'conv' && S.conv === m.de) marquerLus(m.de); rendre(true); } })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages' }, (p) => { const m = S.messages.find((x) => x.id === p.new.id); if (m) { Object.assign(m, { lu_le: p.new.lu_le, masque_de: p.new.masque_de, masque_a: p.new.masque_a }); rendre(true); } })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'messages' }, (p) => { S.messages = S.messages.filter((x) => x.id !== (p.old || {}).id); rendre(true); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'taches' }, () => chargerTaches().then(() => rendre(true)))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'agenda' }, () => { clearTimeout(RDV.minuteur); RDV.minuteur = setTimeout(majAgenda, 300); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notes' }, () => majNotesDirect())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notes_reponses' }, () => majNotesDirect())
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'evenements' }, (p) => { if (!p.new || p.new.module !== 'crm') return;
        // 04/12/2026 : produit modifié ailleurs → seules les fiches changées sont relues et l'écran ouvert est mis à jour
        // (avant : crm.json entier relu, produits déjà affichés restés anciens jusqu'à une nouvelle recherche).
        if (p.new.cle === 'produits') { majProduitsDirect(); return; }
        // 21/12/2026 : signaux groupés (1,5 s) : une rafale d'enregistrements = une seule relecture
        clearTimeout(S.minuteurCRM); S.minuteurCRM = setTimeout(() => chargerCRM().then(() => { if (S.route === 'accueil') rendre(true); }), 1500); })
      .subscribe((statut) => { if (statut === 'SUBSCRIBED') majProduitsDirect(); });
  }
  // Produits modifiés depuis la dernière lecture (heure du serveur, 2 min de marge) : fiches gardées en mémoire et listes
  // affichées remplacées, écran redessiné (rendre garde la saisie en cours).
  // 04/12/2026 (quota Supabase dépassé) : la marge de 2 min relisait à chaque signal jusqu'à 1 000 fiches complètes (envoi
  // massif du 03/12). Une écriture terminée en retard n'a pu échapper qu'à la lecture précédente : marge bornée à 5 min avant
  // le début de cette lecture (heure de l'appareil). Une seule lecture en attente à la fois.
  let prodDepuis = ''; let prodLecture = 0; let prodFile = Promise.resolve(); let prodAttendue = null;
  function majProduitsDirect() {
    if (prodAttendue) return prodAttendue;
    prodAttendue = prodFile = prodFile.then(() => { prodAttendue = null; return majProduits(); }).catch((e) => { prodAttendue = null; console.warn('Produits en direct :', e); });
    return prodFile;
  }
  async function majProduits() {
    if (!sb) return;
    const debut = Date.now();
    if (!prodDepuis) { const { data } = await sb.from('crm_produits').select('modifie').order('modifie', { ascending: false }).limit(1); prodDepuis = (data && data[0] && data[0].modifie) || new Date().toISOString(); prodLecture = debut; return; }
    const d = Date.parse(prodDepuis); const borne = prodLecture ? Math.min(d, prodLecture - 300000) : d - 120000;
    const { data, error } = await sb.from('crm_produits').select('id,data,supprime,modifie').gt('modifie', new Date(Math.max(d - 120000, borne)).toISOString()).order('modifie', { ascending: true }).limit(1000);
    if (error) return;
    if (!data || !data.length || data.length < 1000) prodLecture = debut;
    if (!data || !data.length) return;
    let change = false;
    for (const r of data) {
      if (r.modifie > prodDepuis) prodDepuis = r.modifie;
      const id = r.data && r.data.id != null ? r.data.id : r.id;
      if (r.supprime) { if (S.produitsCache[id]) { delete S.produitsCache[id]; change = true; } if (Array.isArray(S.produits) && S.produits.some((x) => x && String(x.id) === String(id))) { S.produits = S.produits.filter((x) => !x || String(x.id) !== String(id)); change = true; } continue; }
      if (!r.data || typeof r.data !== 'object') continue;
      const ancien = S.produitsCache[id]; if (ancien && JSON.stringify(ancien) === JSON.stringify(r.data)) continue;
      if (ancien) { S.produitsCache[id] = r.data; change = true; }
      if (Array.isArray(S.produits)) { const i = S.produits.findIndex((x) => x && String(x.id) === String(id)); if (i >= 0) { S.produits[i] = r.data; change = true; } }
    }
    if (change) rendre(true);
  }
  // Retour dans l'appli (iPhone : appli en arrière-plan) → tout est relu sur le serveur
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.user && S.profil) Promise.all([chargerMessages(), chargerTaches(), chargerAgenda(), chargerCRM(), chargerNotes()]).then(() => rendre(true)); });

  // ================= CRM (lecture seule) =================
  const htDoc = (d) => (d.lignes || []).reduce((s, l) => s + Math.round((+l.qte || 0) * (+l.pu || 0) * (1 - (+l.remise || 0) / 100) * 100) / 100, 0);
  const ETAT_CMD = { brouillon: ['Brouillon', ''], validee: ['Validée', ''], en_cours: ['En cours', 'bleu'], livree: ['Livrée', 'vert'], facturee: ['Facturée', 'vert'], annulee: ['Annulée', ''] };
  function ventes() {
    const db = S.crm; if (!db) return null;
    const cle = aujISO().slice(0, 7);
    const cmds = window.FMDERP.ventes(db).filter((c) => c.etat !== 'brouillon' && c.etat !== 'annulee' && String(c.date || '').slice(0, 7) === cle);
    const ca = cmds.reduce((s, c) => s + htDoc(c), 0);
    const o = ((S.objectifs || db.objectifs || {}).ca) || {}; const om = o.mois && o.mois[cle];
    const objectif = om !== undefined && om !== null && om !== '' ? +om || 0 : +o.defaut || 0;
    return { ca, nb: cmds.length, cmds, objectif, pc: objectif > 0 ? Math.round((ca / objectif) * 100) : null };
  }
  function commandesASuivre(toutes) {
    const db = S.crm; if (!db) return [];
    const l = window.FMDERP.triDocs((db.commandes || []).filter((c) => ['validee', 'en_cours'].includes(c.etat)));
    return (toutes ? l : l.slice(0, 3)).map((c) => ({ ...c, nomTiers: ((db.tiers || []).find((t) => t.id === c.tiers) || {}).nom || '—', ht: htDoc(c), etat: ETAT_CMD[c.etat] || [c.etat, ''] }));
  }

  // ================= rendu =================
  // Champ en cours de saisie (hors message et recherche, déjà gérés) : repéré par son nom ou son attribut data-*, pour le
  // retrouver après un nouveau dessin de l'écran (événement en direct, retour dans l'appli…) avec sa valeur et le clavier ouvert.
  const champActif = () => { const a = document.activeElement; return a && app.contains(a) && a.matches('input:not([type=checkbox]):not([type=radio]):not([type=file]), textarea, select') ? a : null; };
  const cleChamp = (el) => { if (el.name && el.type === 'radio') return `[name="${CSS.escape(el.name)}"][value="${CSS.escape(el.value)}"]`; if (el.name) return `[name="${CSS.escape(el.name)}"]`; const d = [...el.attributes].find((x) => x.name.startsWith('data-')); return d ? `[${d.name}${d.value ? `="${CSS.escape(d.value)}"` : ''}]` : null; };
  function rendre(garderDefilement) {
    const actif = champActif(); const cleActif = actif && !actif.matches('[data-texte], [data-recherche]') ? cleChamp(actif) : null;
    const memo = cleActif ? { v: actif.value, deb: actif.selectionStart, fin: actif.selectionEnd } : null;
    const champsFeuille = S.feuille ? [...app.querySelectorAll('.feuille input:not([type=file]), .feuille textarea, .feuille select')].map((el) => [cleChamp(el), el.type === 'checkbox' || el.type === 'radio' ? el.checked : el.value]).filter((x) => x[0]) : [];
    RDV.dernier = RDV.hote && RDV.hote.contains(document.activeElement) ? document.activeElement : null; // champ du dossier à retrouver
    const y = window.scrollY; const fil = app.querySelector('.fil'); const yFil = fil ? fil.scrollTop : null; const enBas = fil ? fil.scrollHeight - fil.scrollTop - fil.clientHeight < 80 : true;
    const saisie = app.querySelector('[data-texte]'); const brouillon = saisie ? saisie.value : ''; const focus = saisie && document.activeElement === saisie;
    const r = S.route;
    const page = r === 'agenda' ? pageAgenda() : r === 'taches' ? pageTaches() : r === 'notes' ? pageNotes() : (r === 'messages' || r === 'conv') ? pageMessages() : r === 'clients' ? pageClients() : r === 'client' ? pageClient() : r === 'stock' ? pageStock() : r === 'produit' ? pageProduit() : r === 'inventaire' ? '<div data-inv-place></div>' : r === 'devis' ? pageDevis() : r === 'commerce' ? pageCommerce() : r === 'doc' ? pageDoc() : pageAccueil();
    app.classList.toggle('en-conversation', r === 'conv' || r === 'devis');
    const fl = r === 'taches' ? 'Nouvelle tâche' : r === 'notes' ? 'Nouvelle note' : r === 'clients' ? 'Nouveau devis' : ''; // maquette V2 : l'agenda et la fiche client ont leur bouton en haut
    const champRech = app.querySelector('[data-recherche]'); const rech = champRech && document.activeElement === champRech ? { n: champRech.dataset.recherche, pos: champRech.selectionStart, v: champRech.value } : null;
    app.innerHTML = `<div class="coquille">${page}</div>${dock()}${fl ? `<button type="button" class="flottant" data-ajouter aria-label="${fl}">${ico('plus', 26, 2.4)}</button>` : ''}${S.feuille ? S.feuille : ''}`;
    if (rech) { const c = app.querySelector(`[data-recherche="${rech.n}"]`); if (c) { if (c.value !== rech.v) c.value = rech.v; /* lettres pas encore prises en compte (attente de 250 ms) */ c.focus(); try { c.setSelectionRange(rech.pos, rech.pos); } catch { /* */ } } }
    const t = app.querySelector('[data-texte]'); if (t) { t.value = brouillon; if (focus) t.focus(); }
    if (S.feuille) champsFeuille.forEach(([k, v]) => { const el = app.querySelector('.feuille ' + k); if (el) { if (el.type === 'checkbox' || el.type === 'radio') el.checked = v; else el.value = v; } });
    if (cleActif) { const el = app.querySelector(cleActif); if (el) { el.value = memo.v; el.focus({ preventScroll: true }); try { el.setSelectionRange(memo.deb, memo.fin); } catch { /* champ nombre */ } } }
    const f2 = app.querySelector('.fil'); if (f2) f2.scrollTop = garderDefilement && yFil !== null && !enBas ? yFil : f2.scrollHeight;
    if (garderDefilement) window.scrollTo(0, y);
    if (r === 'inventaire') placerInventaire(); if (r === 'agenda') placerRdv();
    chargerImages();
    if (S.route === 'conv' && S.conv && document.visibilityState === 'visible') marquerLus(S.conv);
    const hRoute = S.route === 'client' ? 'clients' : S.route === 'conv' ? 'messages' : S.route === 'doc' ? 'commerce' : S.route === 'produit' ? 'stock' : S.route;
    if (location.hash.slice(1) !== hRoute && ROUTES.test(hRoute)) history.replaceState(null, '', '#' + hRoute);
  }
  function aller(r) { S.route = r; S.feuille = null; rendre(); window.scrollTo(0, 0); }

  // ---------- Inventaire (30/11/2026) : LE MÊME module que le logiciel PC (app/js/erp-inventaire.js + css/inventaire.css,
  // copiés par construire.js avec js/erp-donnees.js). Seule la source des données est propre au téléphone / à la tablette :
  // CRM = crm/crm.json (modifierCRM : relu juste avant chaque envoi → pas de collision avec les PC) ; articles = table
  // crm_produits (lus à la demande, réécrits à la fin de l'inventaire). Le module garde son écran entre deux rendre().
  const INV = { hote: null, module: null };
  const propreRech = (q) => String(q || '').replace(/[,()*%\\]/g, ' ').trim();
  const lignesProduits = (data) => (data || []).map((x) => x.data).filter((p) => p && p.id);
  // 14/12/2026 : recherche par la fonction serveur crm_chercher_produits_complet (index trigrammes, droit CRM vérifié une
  // fois) : la recherche directe « ilike » lisait les 84 614 fiches (16 s → « canceling statement due to statement timeout »).
  // Tant que le SQL supabase/mobile-recherche-produits.sql n'est pas exécuté (fonction absente : PGRST202), ancienne recherche.
  let rpcRechercheAbsente = false;
  // 18/12/2026 — RECHERCHE UNIQUE (recherche.js, la même que le PC) : un nom de fournisseur tapé avec la recherche (« vis 12x40
  // ruko ») ne garde que ses produits. Le fournisseur est reconnu ici (tiers de crm.json), puis :
  //   • fonction serveur crm_chercher_produits_fourn (supabase/recherche-fournisseur.sql) : mots + fournisseur sur le serveur ;
  //   • tant que ce SQL n'est pas exécuté : les 200 premiers résultats des autres mots, filtrés ici par fournisseur
  //     (seulement le nom du fournisseur : ses produits lus directement, par pages).
  let rpcFournAbsente = false;
  async function rechercheServeur(q, nb, cats) {
    const R = window.FMDERP && window.FMDERP.recherche; const a = R && S.crm ? R.analyser(S.crm, q) : null;
    if (a && a.fournisseurs.length) { try { const l = await rechercheFournisseur(a, nb || 60, cats); if (l) return l; } catch (e) { console.warn('recherche fournisseur', e); } }
    return rechercheMots(q, nb, cats);
  }
  async function rechercheFournisseur(a, nb, cats) {
    const R = window.FMDERP.recherche; const ids = a.fournisseurs.map((t) => String(t.id)); const reste = a.mots.join(' ');
    if (!rpcFournAbsente) {
      const { data, error } = await sb.rpc('crm_chercher_produits_fourn', { q: reste, nb, cats: cats && cats.length ? cats : null, fourn: ids });
      if (!error) return lignesProduits(data);
      if (error.code === 'PGRST202' || /crm_chercher_produits_fourn/.test(error.message || '')) rpcFournAbsente = true; else throw new Error(error.message);
    }
    if (reste.length >= 2) { const l = await rechercheMots(reste, 200, cats); return l ? l.filter((p) => R.duFournisseur(p, a.fournisseurs)).slice(0, nb) : null; }
    // nom du fournisseur seul : ses produits (prix d'achat chez lui), lus directement
    const tous = [];
    for (const id of ids.slice(0, 4)) { if (tous.length >= nb) break;
      let r = sb.from('crm_produits').select('id,data').eq('supprime', false).filter('data->fournisseurs', 'cs', JSON.stringify([{ tiers: id }]));
      if (cats && cats.length) r = r.in('data->>categorie', cats);
      const { data, error } = await r.limit(nb - tous.length); if (error) throw new Error(error.message);
      lignesProduits(data).forEach((p) => { if (!tous.some((y) => y.id === p.id)) tous.push(p); }); }
    return tous;
  }
  async function rechercheMots(q, nb, cats) {
    if (rpcRechercheAbsente) return null;
    const { data, error } = await sb.rpc('crm_chercher_produits_complet', { q, nb, cats: cats && cats.length ? cats : null });
    if (error) { if (error.code === 'PGRST202' || /crm_chercher_produits_complet/.test(error.message || '')) { rpcRechercheAbsente = true; return null; } throw new Error(error.message); }
    return lignesProduits(data);
  }
  const sourceInventaire = {
    db: () => S.crm || {},
    async produits(ids) {
      const l = []; const u = [...new Set(ids)].filter(Boolean);
      for (let i = 0; i < u.length; i += 150) {
        const { data, error } = await sb.from('crm_produits').select('id,data').eq('supprime', false).in('id', u.slice(i, i + 150));
        if (error) throw new Error(error.message);
        lignesProduits(data).forEach((p) => { l.push(p); S.produitsCache[p.id] = p; });
      }
      return l;
    },
    // Douchette / Entrée : code-barres ou référence exacts, sinon recherche large.
    async chercher(q) {
      const t = propreRech(q); if (!t) return [];
      const cb = t.replace(/\s/g, '');
      const rapide = await rechercheServeur(t, 8); if (rapide) { rapide.forEach((p) => { S.produitsCache[p.id] = p; }); return rapide; }
      const { data: ex, error } = await sb.from('crm_produits').select('id,data').eq('supprime', false).or(`ean.eq.${cb},ref.ilike.${t}`).limit(8);
      if (error) throw new Error(error.message);
      if (ex && ex.length) return lignesProduits(ex);
      const { data, error: e2 } = await sb.from('crm_produits').select('id,data').eq('supprime', false).or(`ref.ilike.%${t}%,ean.ilike.%${t}%,data->>libelle.ilike.%${t}%,marque.ilike.%${t}%`).limit(8);
      if (e2) throw new Error(e2.message);
      return lignesProduits(data);
    },
    // Menu déroulant : références et codes-barres qui commencent par la saisie, puis le reste.
    async suggestions(q) {
      const t = propreRech(q); if (t.length < 2) return [];
      const rapide = await rechercheServeur(t, 8); if (rapide) return rapide;
      const { data: deb } = await sb.from('crm_produits').select('id,data').eq('supprime', false).or(`ref.ilike.${t}%,ean.ilike.${t}%`).order('ref').limit(8);
      const l = lignesProduits(deb);
      if (l.length < 8) {
        const { data: aut } = await sb.from('crm_produits').select('id,data').eq('supprime', false).or(`ref.ilike.%${t}%,data->>libelle.ilike.%${t}%,marque.ilike.%${t}%`).limit(8);
        lignesProduits(aut).forEach((p) => { if (!l.some((y) => y.id === p.id)) l.push(p); });
      }
      return l.slice(0, 8);
    },
    modifier: (fn) => modifierCRM((db) => fn(db)),
    // 15/12/2026 : code-barres scanné pendant l'inventaire → écrit dans la fiche (crm_produits.data.code_barres ; la colonne ean suit).
    // 17/12/2026 : opt.remplacer = corriger un mauvais code-barres (toucher le code-barres dans l'inventaire).
    async codeBarres(p0, code, opt = {}) {
      const { data: dbl } = await sb.from('crm_produits').select('id,data').eq('supprime', false).eq('ean', code).limit(1);
      const autre = (dbl || []).find((x) => String(x.id) !== String(p0.id)); if (autre) throw new Error(`ce code-barres est déjà celui de ${(autre.data && autre.data.ref) || 'un autre article'}`);
      const { data, error } = await sb.from('crm_produits').select('id,data').eq('id', p0.id).maybeSingle(); if (error) throw error; if (!data || !data.data) throw new Error('article introuvable');
      if (data.data.code_barres && !opt.remplacer) throw new Error(`cet article a déjà le code-barres ${data.data.code_barres}`);
      const neuf = { ...data.data, code_barres: code, modifie: new Date().toISOString() };
      const { error: e2 } = await sb.from('crm_produits').update({ data: neuf, poste: 'mobile-' + moi() }).eq('id', p0.id); if (e2) throw e2;
      try { await sb.from('evenements').insert({ module: 'crm', cle: 'produits', poste: 'mobile-' + moi() }); } catch { /* les PC relisent toutes les minutes */ }
      S.produitsCache[p0.id] = neuf; return neuf;
    },
    // 23/12/2026 : article sans prix d'achat → prix saisi dans l'analyse de l'inventaire (même calcul que le PC : D.fixerPmp).
    async prixAchat(id, pu) {
      const { data, error } = await sb.from('crm_produits').select('id,data').eq('id', id).maybeSingle(); if (error) throw new Error(error.message); if (!data || !data.data) throw new Error('article introuvable');
      const neuf = data.data; window.FMDERP.fixerPmp(neuf, pu);
      const { error: e2 } = await sb.from('crm_produits').update({ data: neuf, poste: 'mobile-' + moi() }).eq('id', id); if (e2) throw new Error(e2.message);
      try { await sb.from('evenements').insert({ module: 'crm', cle: 'produits', poste: 'mobile-' + moi() }); } catch { /* les PC relisent toutes les minutes */ }
      S.produitsCache[id] = neuf; return neuf;
    },
    // 23/12/2026 : fiche complétée depuis le compte rendu de l'inventaire (calcul commun : D.inventaire.completerFiche). Écrite
    // seulement si la fiche n'a pas changé depuis sa lecture (colonne modifie), sinon relue et refaite.
    ouvrirFiche: (id) => ouvrirFicheProduit(id),
    async completer(id, c) {
      const D = window.FMDERP; const cb = String(c.code_barres || '').replace(/\s/g, ''); const ref = String(c.ref || '').trim();
      for (const [col, val, nom] of [['ean', cb, 'ce code-barres'], ['ref', ref, 'cette référence']]) { if (!val) continue;
        const { data, error } = await sb.from('crm_produits').select('id,data').eq('supprime', false).eq(col, val).limit(2); if (error) throw new Error(error.message);
        const autre = (data || []).find((y) => String(y.id) !== String(id)); if (autre) throw new Error(`${nom} est déjà celui de ${(autre.data && (autre.data.ref || autre.data.libelle)) || 'un autre article'}`); }
      return this.ecrireFiche(id, (p) => D.inventaire.completerFiche(S.crm || {}, p, c));
    },
    // 23/12/2026 : photo ou code-barres trouvé sur internet, validé ou refusé (calcul commun : D.inventaire.controlerFiche).
    async controler(id, k, ok, vu) {
      if (ok && k === 'cb') { const { data, error } = await sb.from('crm_produits').select('id,data').eq('supprime', false).eq('ean', vu).limit(2); if (error) throw new Error(error.message);
        const autre = (data || []).find((y) => String(y.id) !== String(id)); if (autre) throw new Error(`ce code-barres est déjà celui de ${(autre.data && (autre.data.ref || autre.data.libelle)) || 'un autre article'}`); }
      return this.ecrireFiche(id, (p) => window.FMDERP.inventaire.controlerFiche(S.crm || {}, p, k, ok, vu));
    },
    async ecrireFiche(id, changer) {
      const poste = 'mobile-' + moi();
      for (let essai = 0; essai < 4; essai++) {
        const { data, error } = await sb.from('crm_produits').select('id,data,modifie').eq('id', String(id)).eq('supprime', false).maybeSingle(); if (error) throw new Error(error.message); if (!data || !data.data) throw new Error('article introuvable');
        const p = data.data; changer(p);
        const { data: ok, error: e2 } = await sb.from('crm_produits').update({ data: p, poste }).eq('id', String(id)).eq('modifie', data.modifie).select('id'); if (e2) throw new Error(e2.message);
        if (!ok || !ok.length) continue;
        try { await sb.from('evenements').insert({ module: 'crm', cle: 'produits', poste }); } catch { /* les PC relisent toutes les minutes */ }
        S.produitsCache[id] = p; return p;
      }
      throw new Error('fiche modifiée ailleurs au même moment, réessayez');
    },
    // 18/12/2026 : article introuvable ajouté au catalogue depuis l'inventaire (même fiche que le PC : D.inventaire.produitInventaire).
    async creerProduit(c, invNom) {
      const D = window.FMDERP; const p = D.inventaire.produitInventaire(c, invNom);
      const { data: r1, error: er1 } = await sb.from('crm_produits').select('id,data').eq('supprime', false).eq('ref', p.ref).limit(1); if (er1) throw new Error(er1.message);
      let ex = lignesProduits(r1)[0];
      if (!ex && p.code_barres) { const { data: r2, error: er2 } = await sb.from('crm_produits').select('id,data').eq('supprime', false).eq('ean', p.code_barres).limit(1); if (er2) throw new Error(er2.message); ex = lignesProduits(r2)[0]; }
      if (ex) { S.produitsCache[ex.id] = ex; return { existe: ex }; }
      const { error } = await sb.from('crm_produits').insert({ id: String(p.id), data: p, supprime: false, poste: 'mobile-' + moi() }); if (error) throw new Error(error.message);
      try { await sb.from('evenements').insert({ module: 'crm', cle: 'produits', poste: 'mobile-' + moi() }); } catch { /* les PC relisent toutes les minutes */ }
      S.produitsCache[p.id] = p; return { produit: p };
    },
    // 23/12/2026 : rayon validé → stock de ses articles mis à jour (calcul commun : D.inventaire.validerParFiche). La fiche n'est
    // écrite que si elle n'a pas changé depuis sa lecture (colonne modifie, heure du serveur) : une vente faite au même instant
    // sur un PC n'est pas effacée.
    async validerRayons(id, cibles, lignes, quand) {
      const poste = 'mobile-' + moi(); let ecrits = 0;
      try {
        return await window.FMDERP.inventaire.validerParFiche({
          crm: async () => { const { data, error } = await sb.storage.from('donnees-fmd').download('crm/crm.json'); if (error || !data) throw new Error('CRM illisible (' + ((error && error.message) || 'vide') + ')'); return JSON.parse(await data.text()); },
          lire: async (ids) => { const l = []; const u = [...new Set(ids)].filter(Boolean);
            for (let i = 0; i < u.length; i += 150) { const { data, error } = await sb.from('crm_produits').select('id,data,modifie').eq('supprime', false).in('id', u.slice(i, i + 150)); if (error) throw new Error(error.message);
              (data || []).forEach((r) => { if (r.data && r.data.id) l.push({ p: r.data, v: r.modifie }); }); }
            return l; },
          ecrire: async (p, v) => { const { data, error } = await sb.from('crm_produits').update({ data: p, poste }).eq('id', String(p.id)).eq('modifie', v).select('id'); if (error) throw new Error(error.message);
            if (!data || !data.length) return false; S.produitsCache[p.id] = p; ecrits++; return true; },
          modifier: (fn) => modifierCRM(fn),
        }, id, cibles, lignes, quand);
      } finally { if (ecrits) { try { await sb.from('evenements').insert({ module: 'crm', cle: 'produits', poste }); } catch { /* les PC relisent toutes les minutes */ } } }
    },
    // Fin : articles relus sur le serveur, inventaire terminé dans crm.json (mouvements, bilan), puis fiches articles réécrites.
    async finir(id) {
      const D = window.FMDERP; const x0 = ((S.crm && S.crm.inventaires) || []).find((y) => y.id === id); if (!x0) throw new Error('Inventaire introuvable.');
      const frais = await sourceInventaire.produits(x0.lignes.map((l) => l.produit)); let finaux = [];
      await modifierCRM((db) => {
        const x = (db.inventaires || []).find((y) => y.id === id); if (!x || x.etat !== 'en_cours') throw new Error('Cet inventaire est déjà terminé ou supprimé.');
        if (!Array.isArray(db.mouvements)) db.mouvements = [];
        const copies = JSON.parse(JSON.stringify(frais)); D.inventaire.finir({ ...db, produits: copies }, x); finaux = copies;
      });
      let err = null;
      for (let essai = 0; essai < 3; essai++) {
        const { error } = await sb.from('crm_produits').upsert(finaux.map((p) => ({ id: String(p.id), data: p, supprime: false, poste: 'mobile-' + moi() })), { onConflict: 'id' });
        err = error; if (!error) break;
      }
      if (err) throw new Error('inventaire terminé mais stock des articles pas enregistré (' + err.message + ') : prévenez avant de recompter');
      try { await sb.from('evenements').insert({ module: 'crm', cle: 'produits', poste: 'mobile-' + moi() }); } catch { /* les PC relisent toutes les minutes */ }
    },
  };
  function placerInventaire() {
    const place = app.querySelector('[data-inv-place]'); if (!place || !window.FMDERP || !window.FMDERP.inventaire) return;
    const actif = INV.hote && INV.hote.contains(document.activeElement) ? document.activeElement : null;
    if (!INV.hote) { INV.hote = document.createElement('div'); INV.hote.className = 'inv-hote-mobile'; }
    place.replaceWith(INV.hote);
    window.FMDERP.MOI = nomDe(S.profil);
    if (!INV.module) INV.module = window.FMDERP.inventaire.monter(INV.hote, { source: window.FMDERP.inventaire.avecTable ? window.FMDERP.inventaire.avecTable(sourceInventaire, sb) : sourceInventaire, notifier: toast, marque: 'FMD · Stock' });
    if (actif && actif.isConnected) actif.focus({ preventScroll: true });
  }


  function dock() {
    const n = nonLus();
    const b = (r, nom, lib, autres = [], attr = '') => `<button type="button" ${attr || `data-aller="${r}"`} class="${S.route === r || autres.includes(S.route) ? 'actif' : ''}" aria-label="${lib}" title="${lib}">${ico(nom, 22)}<span>${lib}</span>${r === 'messages' && n ? `<span class="badge">${n}</span>` : ''}</button>`;
    return `<nav class="dock" aria-label="Navigation">${b('accueil', 'accueil', 'Accueil')}${b('clients', 'clients', 'Tiers', ['client'])}${b('commerce', 'devis', 'Commerce', ['devis', 'doc'])}${b('stock', 'stock', 'Catalogue', ['produit'])}${b('inventaire', 'codebarre', 'Inventaire')}${b('agenda', 'agenda', 'Agenda', ['taches'])}${b('notes', 'notes', 'Notes')}${b('messages', 'messages', 'Messages', ['conv'])}</nav>`;
  }
  const entete = (petit, titre, retour) => `<header class="entete"><div style="display:flex;align-items:flex-end;gap:12px">${retour ? `<button type="button" class="retour" data-aller="${retour}" aria-label="Retour">${ico('retour', 20, 2.2)}</button>` : ''}<div><small>${esc(petit)}</small><h1>${titre}</h1></div></div><button type="button" class="avatar" data-compte aria-label="Mon compte">${esc(nomDe(S.profil).charAt(0).toUpperCase())}</button></header>`;

  // ---------- accueil (maquette V2, page 1 du PDF « FMD Tablette V2 ») ----------
  // Recherche « Client, produit, commande… », anneau des ventes du mois (objectif de Farid, marge, commandes), aujourd'hui,
  // messages (+ documents en attente de contrôle), tâches, commandes à suivre (cartes avec photo), 4 actions rapides.
  let coutsEnCours = false;
  // Prix de revient (PMP, sinon meilleur prix fournisseur) et photo des produits des documents affichés : lus une fois.
  async function chargerCouts(ids) {
    const manque = [...new Set(ids)].filter((id) => id && !(id in S.couts)); if (!manque.length || coutsEnCours) return; coutsEnCours = true;
    try { for (let i = 0; i < manque.length; i += 150) { const { data } = await sb.from('crm_produits').select('id,data').in('id', manque.slice(i, i + 150)); (data || []).forEach((x) => { if (x.data && x.data.id) S.produitsCache[x.data.id] = x.data; }); } } catch { /* sans marge */ }
    manque.forEach((id) => { const p = S.produitsCache[id]; S.couts[id] = p ? prixRevient(p) : 0; });
    coutsEnCours = false; rendre(true);
  }
  // Marge HT d'une liste de documents (null tant que les prix de revient ne sont pas lus)
  const margeDocs = (docs) => { let cout = 0; for (const d of docs) for (const l of d.lignes || []) { if (!l.produit) continue; if (!(l.produit in S.couts)) return null; cout += S.couts[l.produit] * (+l.qte || 0); } return { ht: rond2(docs.reduce((s, d) => s + htD(d), 0)), cout: rond2(cout) }; };
  const idsLignes = (docs) => docs.flatMap((d) => (d.lignes || []).map((l) => l.produit)).filter(Boolean);
  // Photo d'un document : image du premier article qui en a une, sinon fond « studio » (comme la maquette)
  const photoDoc = (d, cls = '') => { const p = (d.lignes || []).map((l) => S.produitsCache[l.produit]).find((x) => x && x.image && /^(data:image|https:)/.test(x.image));
    return `<span class="photo-doc ${cls}">${p ? `<img src="${esc(p.image)}" alt="">` : ''}</span>`; };
  const anneauSVG = (pct, centre, sous, taille = 150, id = 'anneau') => { const circ = 2 * Math.PI * 82; const v = Math.max(0, Math.min(100, pct || 0));
    return `<svg width="${taille}" height="${taille}" viewBox="0 0 200 200" role="img" aria-label="${esc(centre + ' ' + sous)}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F7DAC5"></stop><stop offset=".5" stop-color="#C9987D"></stop><stop offset="1" stop-color="#6F4A3C"></stop></linearGradient></defs><circle cx="100" cy="100" r="82" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="14"></circle>${v ? `<circle cx="100" cy="100" r="82" fill="none" stroke="url(#${id})" stroke-width="14" stroke-linecap="round" stroke-dasharray="${(circ * v) / 100} ${circ}" transform="rotate(-90 100 100)"></circle>` : ''}<text x="100" y="${sous ? 104 : 112}" text-anchor="middle" fill="#F5EFEA" font-family="Montserrat Alternates, Montserrat, sans-serif" font-size="${String(centre).length > 7 ? 28 : 38}" font-weight="700">${esc(centre)}</text>${sous ? `<text x="100" y="130" text-anchor="middle" fill="#C9AFA0" font-family="Montserrat, sans-serif" font-size="13">${esc(sous)}</text>` : ''}</svg>`; };
  // Documents envoyés pour contrôle et pas encore contrôlés (par moi ou pour moi)
  function enAttenteControle() {
    const repondu = (m) => S.messages.some((x) => x.de === m.a && x.a === m.de && x.lien && x.lien.reponse && x.lien.route === m.lien.route && x.created_at >= m.created_at);
    const envoyes = S.messages.filter((m) => m.de === moi() && m.lien && m.lien.controle && !repondu(m));
    const recus = S.messages.filter((m) => m.a === moi() && m.lien && m.lien.controle && !dejaControle(m));
    const nom = (l) => { const t = new Set(l.map((m) => (m.lien.apercu || {}).type)); return t.size === 1 && t.has('prop') ? (l.length > 1 ? 'propositions commerciales' : 'proposition commerciale') : t.size === 1 && t.has('cmd') ? (l.length > 1 ? 'commandes' : 'commande') : (l.length > 1 ? 'documents' : 'document'); };
    return { envoyes, recus, nom };
  }
  let minuteurAcc = null; let minuteurAccLocal = null; let minuteurSaisie = null;
  function rechercheAccueil(q) {
    clearTimeout(minuteurAcc); clearTimeout(minuteurAccLocal);
    if (!q.trim()) { S.rechAccueil = q; S.accProduits = []; rendre(true); return; }
    // 21/12/2026 : tiers / documents redessinés 250 ms après la dernière lettre ; produits (serveur) : 2 caractères minimum
    minuteurAccLocal = setTimeout(() => { S.rechAccueil = q; rendre(true); }, 250);
    if (q.trim().length < 2) { S.accProduits = []; return; }
    minuteurAcc = setTimeout(async () => { try { S.accProduits = await chercherProduits(q, 8); } catch { S.accProduits = []; } if (S.route === 'accueil' && S.rechAccueil === q) rendre(true); }, 300);
  }
  const ETAT_DOC_TXT = (d) => (d._k === 'propositions' && d.etat === 'ouvert' ? ['Ouvert', 'bleu'] : ETATS_DOC[d.etat] || [d.etat || '', '']);
  function resultatsAccueil() {
    const q = normaliser(S.rechAccueil.trim()); const db = S.crm || {};
    // 18/12/2026 : recherche unique (recherche.js, la même que le PC) : chaque mot dans n'importe quel ordre ; devis et
    // commandes trouvés aussi par les articles de leurs lignes (« vis 12x40 »).
    const R = window.FMDERP && window.FMDERP.recherche;
    const clients = (R ? R.tiers(db, S.rechAccueil, (t) => t.client || t.prospect) : (db.tiers || []).filter((t) => (t.client || t.prospect) && normaliser([t.nom, t.alt, t.ville, t.code_client, t.tel].join(' ')).includes(q))).slice(0, 6);
    const ok = R ? new Set(R.documents(db, S.rechAccueil, ['prop', 'cmd']).flatMap((x) => x[2])) : null;
    let docs = [...(db.commandes || []).filter((d) => !ok || ok.has(d)).map((d) => ({ ...d, _t: 'Commande', _k: 'commandes' })), ...(db.propositions || []).filter((d) => !ok || ok.has(d)).map((d) => ({ ...d, _t: 'Proposition commerciale', _k: 'propositions' }))]
      .filter((d) => ok || normaliser([d.ref, (tiersDe(d.tiers) || {}).nom].join(' ')).includes(q)); docs = window.FMDERP.triDocs(docs).slice(0, 6); // date puis n° (18/12/2026)
    const prods = S.accProduits || [];
    return `<div class="grille acc-resultats">
      <section class="widget"><div class="tete"><h2>Tiers</h2><small>${clients.length}</small></div>${clients.length ? `<div class="convs">${clients.map((t) => `<button type="button" class="conv" data-fiche-client="${esc(t.id)}">${avatarTiers(t, 44)}<span class="txt"><b>${esc(t.nom)}</b><small>${esc([t.cp, t.ville].filter(Boolean).join(' ') || (t.prospect && !t.client ? 'Prospect' : 'Client'))}</small></span><span class="droite">›</span></button>`).join('')}</div>` : '<p class="vide">Aucun tiers.</p>'}</section>
      <section class="widget"><div class="tete"><h2>Propositions commerciales et commandes</h2><small>${docs.length}</small></div>${docs.length ? `<div class="convs">${docs.map((d) => { const e = ETAT_DOC_TXT(d); return `<button type="button" class="conv" data-voir-doc="${esc(d._k)}:${esc(d.id)}"><span class="txt"><b>${esc(d.ref)}</b><small>${esc(d._t)} · ${esc((tiersDe(d.tiers) || {}).nom || '—')} · ${euros(htD(d))} HT</small></span><span class="etat ${e[1]}">${esc(e[0])}</span></button>`; }).join('')}</div>` : '<p class="vide">Aucun document.</p>'}</section>
      <section class="widget"><div class="tete"><h2>Produits</h2><small>${prods.length}</small></div>${prods.length ? prods.map((p) => `<button type="button" class="ligne-produit" data-acc-produit="${esc(p.id)}">${imageProduit(p, 44)}<span class="txt"><b>${esc(p.libelle || p.ref)}</b><small>${esc(p.ref || '')}${emplacements(p)[0] ? ' · ' + esc(emplacements(p)[0]) : ''}</small></span><span class="droite"><b>${(+p.stock || 0).toLocaleString('fr-FR')}</b><small>en stock</small></span></button>`).join('') : '<p class="vide">Aucun produit.</p>'}</section></div>`;
  }
  function pageAccueil() {
    const date = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    const prenom = (S.profil.prenom || nomDe(S.profil).split(' ')[0]);
    const v = ventes(); const cmdsMois = v ? v.cmds : [];
    const evtsJour = S.evts.filter((e) => e.proprietaire === undefined || e.proprietaire === moi()).filter((e) => jourISO(new Date(e.debut)) === aujISO());
    const restantes = S.taches.filter((t) => !t.fait); const taches = restantes.slice(0, 4);
    const convs = conversations().filter((c) => c.dernier).slice(0, 2);
    const cmds = commandesASuivre();
    chargerCouts([...idsLignes(cmdsMois), ...idsLignes(cmds)]);
    const m = margeDocs(cmdsMois); const margePc = m && m.ht > 0 ? Math.round(((m.ht - m.cout) / m.ht) * 100) : null;
    const ctl = enAttenteControle();
    const pied = ctl.recus.length ? `<button type="button" class="pied-widget" data-conv="${esc(ctl.recus[0].de)}">${ctl.recus.length} ${ctl.nom(ctl.recus)} à contrôler ›</button>`
      : ctl.envoyes.length ? `<button type="button" class="pied-widget" data-conv="${esc(ctl.envoyes[0].a)}">${ctl.envoyes.length} ${ctl.nom(ctl.envoyes)} en attente de contrôle</button>` : '';
    const recherche = S.rechAccueil.trim();
    return `<header class="entete acc-entete"><div><small>${esc(date)}</small><h1>Bonjour ${esc(prenom)}<span>.</span></h1></div>
        <div class="entete-droite"><label class="recherche">${ico('cherche', 18)}<input type="search" data-recherche="accueil" value="${esc(S.rechAccueil)}" placeholder="Client, produit (+ fournisseur), commande…" aria-label="Chercher un client, un produit, une commande"></label><button type="button" class="avatar" data-compte aria-label="Mon compte">${esc(nomDe(S.profil).charAt(0).toUpperCase())}</button></div></header>
      ${recherche ? resultatsAccueil() : `<div class="grille accueil">
        <section class="widget chaud large" aria-label="Ventes du mois"><div class="ventes">${anneauSVG(v && v.pc !== null ? v.pc : 0, v && v.pc !== null ? v.pc + ' %' : '—', v && v.pc !== null ? 'de l’objectif' : 'sans objectif')}<div class="chiffres"><span class="eti">Ventes de ${esc(new Date().toLocaleDateString('fr-FR', { month: 'long' }))}</span><span class="gros">${v ? euros(v.ca) : '—'}</span><span class="sous">${v && v.objectif ? `Objectif fixé par Farid : ${euros(v.objectif)}` : 'Aucun objectif fixé pour ce mois'}</span><div class="pastilles">${margePc !== null && !margeCachee ? `<span class="pastille">Marge ${margePc} %</span>` : ''}<span class="pastille neutre">${v ? v.nb : 0} commande${v && v.nb > 1 ? 's' : ''}</span></div></div></div></section>
        <section class="widget" aria-label="Aujourd’hui"><div class="tete"><h2>Aujourd’hui</h2><small>${evtsJour.length} rendez-vous</small></div>${evtsJour.length ? evtsJour.slice(0, 3).map(ligneEvt).join('') : '<p class="vide">Rien de prévu aujourd’hui.</p>'}</section>
        <section class="widget chaud widget-messages" aria-label="Messages"><div class="tete"><h2>Messages</h2>${nonLus() ? `<span class="compteur">${nonLus()}</span>` : ''}</div>${convs.length ? convs.map(ligneConv).join('') : '<p class="vide">Aucun message.</p>'}${pied}</section>
        <section class="widget" aria-label="Tâches"><div class="tete"><h2>Tâches</h2><button type="button" class="lien" data-aller="taches">${restantes.length} restante${restantes.length > 1 ? 's' : ''} ›</button></div>${taches.length ? taches.map((t) => ligneTache(t, true)).join('') : '<p class="vide">Tout est fait.</p>'}</section>
        ${raccourciNotes()}
        <section class="widget large" aria-label="Commandes à suivre"><div class="tete"><h2>Commandes à suivre</h2>${cmds.length ? '<button type="button" class="lien-tout" data-toutes-commandes>Tout voir</button>' : ''}</div>${cmds.length ? `<div class="cartes-cmd">${cmds.slice(0, 3).map((c) => `<button type="button" class="carte-cmd" data-fiche-client="${esc(c.tiers)}">${photoDoc(c)}<span class="l1"><b>${esc(c.nomTiers)}</b><span class="etat ${c.etat[1]}">${esc(c.etat[0])}</span></span><small>${esc(c.ref)} · ${euros(c.ht)} HT</small></button>`).join('')}</div>` : '<p class="vide">Aucune commande en cours.</p>'}</section>
        <section class="widget" aria-label="Actions rapides"><div class="actions">
          <button type="button" class="action metal" data-nouveau-devis>${ico('devis', 24)}Nouvelle proposition commerciale</button>
          <button type="button" class="action" data-nouvelle-commande>${ico('commande', 24)}Commande</button>
          <button type="button" class="action" data-aller="clients">${ico('clientPlus', 24)}Client</button>
          <button type="button" class="action" data-scanner-accueil>${ico('codebarre', 24)}Scanner</button></div></section>
      </div>`}`;
  }
  function feuilleCommandes() {
    const l = commandesASuivre(true);
    ouvrirFeuille(`<h3>Commandes à suivre</h3><div class="liste-feuille">${l.length ? l.map((c) => `<button type="button" class="conv" data-fiche-client="${esc(c.tiers)}"><span class="txt"><b>${esc(c.nomTiers)}</b><small>${esc(c.ref)} · ${euros(c.ht)} HT · ${c.date ? new Date(c.date + 'T12:00:00').toLocaleDateString('fr-FR') : ''}</small></span><span class="etat ${c.etat[1]}">${esc(c.etat[0])}</span></button>`).join('') : '<p class="vide">Aucune commande en cours.</p>'}</div><button class="btn-verre" type="button" data-fermer>Fermer</button>`);
  }
  const couleurEvt = (e) => (e.masque ? 'gris' : e.couleur === 'bleu' ? 'bleu' : e.couleur === 'vert' ? 'vert' : '');
  const ligneEvt = (e) => `<div class="ligne-evt"><span class="barre ${couleurEvt(e)}"></span><div><b>${esc(e.titre)}</b><span>${e.journee ? 'Toute la journée' : heureFR(e.debut)}${e.lieu ? ' · ' + esc(e.lieu) : ''}</span></div></div>`;
  function ligneTache(t, simple) {
    const d = t.date_prevue ? new Date(t.date_prevue + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }) : '';
    const de = t.de && t.de !== moi() ? 'de ' + nomDe(profil(t.de)) : '';
    return `<div class="tache ${t.fait ? 'faite' : ''}"><button type="button" class="coche ${t.fait ? 'faite' : ''}" data-cocher="${t.id}" aria-label="${t.fait ? 'Marquer à faire' : 'Marquer fait'} : ${esc(t.titre)}">${t.fait ? ico('coche', 16, 3) : ''}</button><div class="txt"><b>${t.priorite === 'urgente' ? '<span class="urgent">Urgent</span>' : ''}${esc(t.titre)}</b>${!simple && (d || de || t.heure) ? `<small>${[d, t.heure ? String(t.heure).slice(0, 5) : '', de].filter(Boolean).join(' · ')}</small>` : ''}</div></div>`;
  }

  // ---------- agenda (maquette V2, page 5 du PDF) : Jour / Semaine / Mois, mini-calendrier, agendas des collègues ----------
  // Données : RPC agenda_voir (événements privés des autres = « Occupé », hachurés), lue pour la période affichée et chaque
  // agenda coché. Tablette : colonne de gauche (mois, agendas, tâches du jour) + grille. Téléphone : vue Jour par défaut.
  const COUL_AG = { rg: '#C9987D', vert: '#86c39f', bleu: '#7fa7d9', ambre: '#e0b45c', rouge: '#e8806d' };
  const COUL_QUI = ['#C9987D', '#7fa7d9', '#86c39f', '#e0b45c', '#e8806d', '#b89ad9'];
  const AG = { vue: null, ref: aujISO(), qui: null, evts: [], cle: '', charge: false, mois: null };
  try { const q = JSON.parse(localStorage.getItem('fmd-agenda-qui') || 'null'); if (Array.isArray(q)) AG.qui = q; } catch { /* moi seul */ }
  const dISO = (iso) => new Date(iso + 'T12:00:00');
  const plusJours = (iso, n) => { const d = dISO(iso); d.setDate(d.getDate() + n); return jourISO(d); };
  const lundiDe = (iso) => { const d = dISO(iso); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return jourISO(d); };
  const couleurQui = (id) => { const l = [moi(), ...S.profils.filter((p) => p.id !== moi()).map((p) => p.id)]; return COUL_QUI[Math.max(0, l.indexOf(id)) % COUL_QUI.length]; };
  function periodeAgenda() {
    const v = AG.vue;
    if (v === 'jour') { const l = lundiDe(AG.ref); return { debut: l, n: 7, jours: [AG.ref] }; }
    if (v === 'semaine') { const l = lundiDe(AG.ref); return { debut: l, n: 7, jours: Array.from({ length: 7 }, (_, i) => plusJours(l, i)) }; }
    const p = AG.ref.slice(0, 7) + '-01'; const l = lundiDe(p); return { debut: l, n: 42, jours: Array.from({ length: 42 }, (_, i) => plusJours(l, i)) };
  }
  async function chargerVueAgenda() {
    const per = periodeAgenda(); const qui = AG.qui; const cle = per.debut + per.n + qui.join(',');
    if (AG.cle === cle || AG.charge === cle) return; AG.charge = cle;
    const debut = dISO(per.debut); debut.setHours(0, 0, 0, 0); const fin = new Date(debut); fin.setDate(fin.getDate() + per.n);
    const l = [];
    await Promise.all(qui.map(async (q) => { const { data, error } = await sb.rpc('agenda_voir', { p_debut: debut.toISOString(), p_fin: fin.toISOString(), p_qui: q }); if (!error) (data || []).forEach((e) => l.push({ ...e, _qui: q })); }));
    if (AG.charge !== cle) return;
    AG.evts = l.sort((a, b) => String(a.debut).localeCompare(String(b.debut))); AG.cle = cle; AG.charge = false;
    if (S.route === 'agenda') rendre(true);
  }
  const evtsDuJour = (iso) => AG.evts.filter((e) => { const d = new Date(e.debut), f = new Date(e.fin); const j0 = dISO(iso); j0.setHours(0, 0, 0, 0); const j1 = new Date(j0); j1.setDate(j1.getDate() + 1); return d < j1 && f > j0; });
  const styleEvt = (e) => (e.masque ? '' : `--c:${e._qui && e._qui !== moi() ? couleurQui(e._qui) : COUL_AG[e.couleur] || COUL_AG.rg}`);
  const classeEvt = (e) => `ag-evt${e.masque ? ' masque' : ''}${!e.masque && (!e._qui || e._qui === moi()) && (!e.couleur || e.couleur === 'rg') ? ' metal' : ''}`;
  // Grille horaire (1 jour ou 7 jours) : événements placés à l'heure, chevauchements côte à côte, trait « maintenant »
  function grilleHoraire(jours) {
    const PX = 56; const ev = jours.map((j) => evtsDuJour(j).filter((e) => !e.journee));
    const heures = ev.flat().flatMap((e) => [new Date(e.debut).getHours(), new Date(e.fin).getHours() + (new Date(e.fin).getMinutes() ? 1 : 0)]);
    const h0 = Math.max(0, Math.min(8, ...heures)), h1 = Math.min(24, Math.max(18, ...heures));
    const auj = aujISO(); const now = new Date(); const minNow = (now.getHours() - h0) * 60 + now.getMinutes();
    const journees = jours.map((j) => evtsDuJour(j).filter((e) => e.journee));
    const colonnes = jours.map((j, k) => {
      const l = ev[k].map((e) => { const d = new Date(e.debut), f = new Date(e.fin); const j0 = dISO(j); j0.setHours(h0, 0, 0, 0);
        return { e, s: Math.max(0, (d - j0) / 60000), f: Math.min((h1 - h0) * 60, (f - j0) / 60000) }; }).filter((x) => x.f > x.s).sort((a, b) => a.s - b.s);
      const fins = []; l.forEach((x) => { let c = fins.findIndex((fn) => fn <= x.s); if (c < 0) { c = fins.length; fins.push(0); } fins[c] = x.f; x.c = c; }); const n = Math.max(1, fins.length);
      return `<div class="ag-col${j === auj ? ' auj' : ''}" data-ag-creneau="${j}" data-h0="${h0}">${l.map((x) => { const e = x.e; const court = x.f - x.s < 45;
        return `<button type="button" class="${classeEvt(e)}${court ? ' court' : ''}" data-ag-evt="${esc(e.id)}" style="${styleEvt(e)};top:${(x.s / 60) * PX}px;height:${Math.max(22, ((x.f - x.s) / 60) * PX - 3)}px;left:calc(${(x.c / n) * 100}% + 3px);width:calc(${100 / n}% - 6px)"><b>${esc(e.titre || 'Sans titre')}</b>${court ? ` <small>${heureFR(e.debut)}</small>` : `<small>${heureFR(e.debut)}${x.f - x.s >= 75 ? ' – ' + heureFR(e.fin) : ''}${e.masque && e._qui ? ' · ' + esc(nomDe(profil(e._qui)).split(' ')[0]) + ' (privé)' : e.lieu ? ' · ' + esc(e.lieu) : ''}</small>`}</button>`; }).join('')}
        ${j === auj && minNow > 0 && minNow < (h1 - h0) * 60 ? `<span class="ag-maintenant" style="top:${(minNow / 60) * PX}px"></span>` : ''}</div>`; }).join('');
    const tete = jours.length > 1 ? `<div class="ag-tete" style="--n:${jours.length}"><span></span>${jours.map((j) => { const d = dISO(j); const we = d.getDay() === 0 || d.getDay() === 6;
      return `<button type="button" data-ag-jour="${j}" data-ag-vers="jour" class="${j === auj ? 'auj' : ''}${we ? ' we' : ''}"><small>${d.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')}</small><b>${d.getDate()}</b></button>`; }).join('')}</div>` : '';
    const jt = journees.some((x) => x.length) ? `<div class="ag-journee" style="--n:${jours.length}"><span>Journée</span>${journees.map((x) => `<div>${x.map((e) => `<button type="button" class="${classeEvt(e)} puce" data-ag-evt="${esc(e.id)}" style="${styleEvt(e)}">${esc(e.titre)}</button>`).join('')}</div>`).join('')}</div>` : '';
    return `<div class="ag-grille" style="--n:${jours.length};--px:${PX}px">${tete}${jt}<div class="ag-corps"><div class="ag-heures">${Array.from({ length: h1 - h0 }, (_, i) => `<span style="top:${i * PX}px">${h0 + i}h</span>`).join('')}</div><div class="ag-cols" style="height:${(h1 - h0) * PX}px">${colonnes}</div></div></div>`;
  }
  function vueMois() {
    const per = periodeAgenda(); const m = AG.ref.slice(0, 7); const auj = aujISO();
    return `<div class="ag-mois"><div class="ag-mois-tete">${['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((x) => `<span>${x}</span>`).join('')}</div><div class="ag-mois-grille">${per.jours.map((j) => { const l = evtsDuJour(j);
      return `<button type="button" class="ag-case${j.slice(0, 7) !== m ? ' hors' : ''}${j === auj ? ' auj' : ''}" data-ag-jour="${j}" data-ag-vers="jour"><b>${dISO(j).getDate()}</b>${l.slice(0, 3).map((e) => `<span class="${classeEvt(e)} puce" style="${styleEvt(e)}">${esc(e.journee ? e.titre : heureFR(e.debut) + ' ' + (e.titre || ''))}</span>`).join('')}${l.length > 3 ? `<small>+${l.length - 3}</small>` : ''}</button>`; }).join('')}</div></div>`;
  }
  function miniCalendrier() {
    const m = AG.mois || AG.ref.slice(0, 7); const p = lundiDe(m + '-01'); const sem = lundiDe(AG.ref); const auj = aujISO();
    const jours = Array.from({ length: 42 }, (_, i) => plusJours(p, i)).filter((j, i) => i < 35 || j.slice(0, 7) === m);
    const titre = dISO(m + '-01').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    return `<section class="widget ag-mini"><div class="tete"><h2>${esc(titre.charAt(0).toUpperCase() + titre.slice(1))}</h2><span class="nav"><button type="button" data-ag-mois="-1" aria-label="Mois précédent">‹</button><button type="button" data-ag-mois="1" aria-label="Mois suivant">›</button></span></div>
      <div class="ag-mini-grille">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x) => `<small>${x}</small>`).join('')}${jours.map((j) => { const dans = AG.vue === 'semaine' ? lundiDe(j) === sem : AG.vue === 'jour' ? j === AG.ref : j.slice(0, 7) === AG.ref.slice(0, 7);
        return `<button type="button" data-ag-jour="${j}" class="${j.slice(0, 7) !== m ? 'hors' : ''}${dans && j.slice(0, 7) === m ? ' sel' : ''}${j === auj ? ' auj' : ''}">${j.slice(0, 7) === m ? dISO(j).getDate() : ''}</button>`; }).join('')}</div></section>`;
  }
  function blocAgendas() {
    const l = [{ id: moi(), nom: 'Moi' }, ...S.profils.filter((p) => p.id !== moi()).map((p) => ({ id: p.id, nom: nomDe(p) }))];
    return `<section class="widget ag-qui"><div class="tete"><h2>Agendas</h2></div>${l.map((p) => `<label class="case-qui" style="--c:${couleurQui(p.id)}"><input type="checkbox" data-ag-qui="${esc(p.id)}" ${AG.qui.includes(p.id) ? 'checked' : ''}><i>${ico('coche', 14, 3)}</i>${esc(p.nom)}</label>`).join('')}</section>`;
  }
  function pageAgenda() {
    if (!AG.vue) AG.vue = 'accueil';
    if (!AG.qui) AG.qui = [moi()];
    const bascule = `<div class="bascule" role="group" aria-label="Vue">${[['accueil', 'Accueil'], ['jour', 'Jour'], ['semaine', 'Semaine'], ['mois', 'Mois'], ['carte', 'Carte']].map(([k, t]) => `<button type="button" data-ag-vue="${k}" class="${!AG.dossier && AG.vue === k ? 'actif' : ''}">${t}</button>`).join('')}</div>`;
    if (AG.dossier || AG.vue === 'accueil' || AG.vue === 'carte') return `<header class="entete ag-entete"><div class="gauche"><button type="button" class="retour" ${AG.dossier ? 'data-ag-retour' : 'data-aller="accueil"'} aria-label="Retour">${ico('retour', 20, 2.2)}</button><h1>Agenda</h1></div>
      <div class="droite">${bascule}<button type="button" class="btn-metal" data-nouveau-rdv>${ico('plus', 18, 2.4)}Rendez-vous</button></div></header><div data-rdv-place></div>`;
    chargerVueAgenda();
    const per = periodeAgenda(); const v = AG.vue;
    const fmt = (iso, o) => dISO(iso).toLocaleDateString('fr-FR', o);
    const periode = v === 'jour' ? fmt(AG.ref, { weekday: 'long', day: 'numeric', month: 'long' }) : v === 'semaine' ? `Semaine du ${fmt(per.jours[0], { day: 'numeric', ...(per.jours[0].slice(5, 7) !== per.jours[6].slice(5, 7) ? { month: 'long' } : {}) })} au ${fmt(per.jours[6], { day: 'numeric', month: 'long' })}` : fmt(AG.ref, { month: 'long', year: 'numeric' });
    const tachesJour = S.taches.filter((t) => !t.fait && t.date_prevue && t.date_prevue <= aujISO());
    const bandeau = v === 'jour' ? `<div class="jours" role="group" aria-label="Choisir un jour">${Array.from({ length: 7 }, (_, i) => plusJours(lundiDe(AG.ref), i)).map((j) => { const d = dISO(j); const n = evtsDuJour(j).length;
      return `<button type="button" data-ag-jour="${j}" class="${j === AG.ref ? 'actif' : ''}"><span>${d.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')}</span><b>${d.getDate()}</b><i class="${n ? 'pt' : ''}"></i></button>`; }).join('')}</div>` : '';
    const vue = v === 'mois' ? vueMois() : grilleHoraire(per.jours);
    const cote = `${tablette() ? miniCalendrier() : ''}${blocAgendas()}<section class="widget ag-taches chaud"><div class="tete"><h2>Tâches d’aujourd’hui</h2><button type="button" class="lien" data-aller="taches">Toutes ›</button></div>${tachesJour.length ? tachesJour.slice(0, 5).map((t) => ligneTache(t, true)).join('') : '<p class="vide">Rien à faire aujourd’hui.</p>'}</section>`;
    return `<header class="entete ag-entete"><div class="gauche"><button type="button" class="retour" data-aller="accueil" aria-label="Retour">${ico('retour', 20, 2.2)}</button><h1>Agenda</h1><span class="periode"><button type="button" data-ag-dec="-1" aria-label="Période précédente">‹</button>${esc(periode.charAt(0).toUpperCase() + periode.slice(1))}<button type="button" data-ag-dec="1" aria-label="Période suivante">›</button></span></div>
        <div class="droite">${bascule}<button type="button" class="btn-metal" data-nouveau-rdv>${ico('plus', 18, 2.4)}Rendez-vous</button></div></header>
      <div class="ag-page"><aside class="ag-cote">${cote}</aside><section class="widget ag-vue">${bandeau}${vue}${AG.cle ? '' : '<p class="vide ag-charge">Chargement…</p>'}</section></div>`;
  }
  // Rendez-vous d'un collègue : lecture seule. Les miens ouvrent leur dossier.
  function feuilleEvt(id) {
    const e = AG.evts.find((x) => x.id === id) || S.evts.find((x) => x.id === id); if (!e) return; const qui = e._qui || e.proprietaire;
    if (qui === moi()) { ouvrirDossierRdv(id); return; }
    ouvrirFeuille(`<h3>${esc(e.titre || 'Sans titre')}</h3><p class="vide" style="padding:0">${esc(new Date(e.debut).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))}, ${e.journee ? 'toute la journée' : `${heureFR(e.debut)} – ${heureFR(e.fin)}`}</p>
      ${e.lieu ? `<a class="btn-verre" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.lieu)}" target="_blank" rel="noopener">${ico('carte', 18)}${esc(e.lieu)}</a>` : ''}
      ${e.description ? `<p style="margin:0;white-space:pre-wrap">${esc(e.description)}</p>` : ''}<p class="vide" style="padding:0">Agenda de ${esc(nomDe(profil(qui)))}${e.masque ? ' (événement privé)' : ''}</p>
      <button class="btn-verre" type="button" data-fermer>Fermer</button>`);
  }
  // Accueil, Carte et dossiers de rendez-vous : LE MÊME module que le PC (app/js/agenda-rdv.js, app/css/rdv.css).
  const RDV = { hote: null, module: null, cle: '', crm: null };
  const ctxRdv = { sb, get moi() { return { id: moi(), nom: nomDe(S.profil) }; }, admin: false, mobile: true, notifier: (m) => toast(m), crm: () => S.crm, qui: () => moi(),
    collegues: () => S.profils.filter((p) => p.id !== moi() && p.actif !== false).map((p) => ({ id: p.id, nom: nomDe(p) })),
    async envoyer(a, texte, lien) { try { await inserer({ de: moi(), a, texte, lien: lien || null }); return true; } catch (e) { console.warn('message', e); return false; } },
    async signerDevis(id) { const D = window.FMDERP; D.MOI = nomDe(S.profil); let r = null; await modifierCRM((db) => { r = (db.propositions || []).find((x) => x.id === id); if (!r) throw new Error('devis introuvable dans le CRM.'); if (r.etat === 'ouvert') D.signerProposition(db, r); }); await chargerCRM(); return r; },
    ouvrirDossier: (id) => ouvrirDossierRdv(id), retour: () => { AG.dossier = null; rendre(); window.scrollTo(0, 0); }, allerVue: (v) => { AG.vue = v; AG.dossier = null; AG.ref = aujISO(); AG.mois = null; rendre(); window.scrollTo(0, 0); },
    ouvrirCrm(route) { const id = route.split('/').pop(); if (route.startsWith('prop/')) ouvrirDoc('propositions:' + id); else { S.client = id; aller('client'); } },
    planifier: (d) => nouveauRdv(d), change: () => majAgenda() };
  async function majAgenda() { await chargerAgenda(); AG.cle = ''; rendre(true); if (RDV.module) RDV.module.relire(); }
  function ouvrirDossierRdv(id) { AG.dossier = id; S.route = 'agenda'; S.feuille = null; rendre(); window.scrollTo(0, 0); }
  async function nouveauRdv(d) { const r = await window.FMDRdv.formulaire(ctxRdv, null, d); if (r) { AG.ref = jourISO(new Date(r.debut)); AG.mois = null; majAgenda(); } }
  function placerRdv() {
    const place = app.querySelector('[data-rdv-place]'); if (!place) { if (RDV.module && S.route === 'agenda') { RDV.module.quitter(); RDV.cle = ''; } return; }
    const actif = RDV.hote && RDV.dernier && RDV.hote.contains(RDV.dernier) ? RDV.dernier : null;
    if (!RDV.hote) { RDV.hote = document.createElement('div'); ['click', 'input', 'change', 'submit', 'keydown'].forEach((x) => RDV.hote.addEventListener(x, (e) => e.stopPropagation())); } // ses boutons ne sont pas ceux de l'appli
    place.replaceWith(RDV.hote); if (actif) actif.focus({ preventScroll: true });
    if (!RDV.module) { window.FMDRdv.demarrer({ sb, moi: { id: moi() }, collegues: ctxRdv.collegues, envoyer: ctxRdv.envoyer }); RDV.module = window.FMDRdv.monter(RDV.hote, ctxRdv); }
    const cle = AG.dossier || AG.vue;
    if (cle !== RDV.cle) { RDV.cle = cle; RDV.crm = S.crm; RDV.module.afficher(AG.dossier ? 'dossier' : AG.vue, AG.dossier); } else if (RDV.crm !== S.crm) { RDV.crm = S.crm; RDV.module.relire(); }
  }
  function clicAgenda(t, e) {
    if (S.route !== 'agenda') return false;
    const vv = t.closest('[data-ag-vue]'); if (vv) { AG.dossier = null; AG.vue = vv.dataset.agVue; AG.mois = null; rendre(true); return true; }
    if (t.closest('[data-ag-retour]')) { ctxRdv.retour(); return true; }
    const ev = t.closest('[data-ag-evt]'); if (ev) { feuilleEvt(ev.dataset.agEvt); return true; }
    const j = t.closest('[data-ag-jour]'); if (j) { AG.ref = j.dataset.agJour; AG.mois = null; if (j.dataset.agVers && !tablette()) AG.vue = 'jour'; else if (j.dataset.agVers === 'jour' && AG.vue === 'mois') AG.vue = 'jour'; rendre(true); return true; }
    const dc = t.closest('[data-ag-dec]'); if (dc) { const s = +dc.dataset.agDec; if (AG.vue === 'jour') AG.ref = plusJours(AG.ref, s); else if (AG.vue === 'semaine') AG.ref = plusJours(AG.ref, 7 * s); else { const d = dISO(AG.ref.slice(0, 7) + '-01'); d.setMonth(d.getMonth() + s); AG.ref = jourISO(d); } AG.mois = null; rendre(true); return true; }
    const mm = t.closest('[data-ag-mois]'); if (mm) { const d = dISO((AG.mois || AG.ref.slice(0, 7)) + '-01'); d.setMonth(d.getMonth() + +mm.dataset.agMois); AG.mois = jourISO(d).slice(0, 7); rendre(true); return true; }
    const cr = t.closest('[data-ag-creneau]'); if (cr && t === cr) { const y = e.offsetY; const h = +cr.dataset.h0 + Math.floor(y / 56); feuilleRdv(cr.dataset.agCreneau, Math.min(22, h)); return true; }
    return false;
  }

  // ---------- tâches ----------
  function pageTaches() {
    const auj = aujISO(); const l = S.taches;
    const retard = l.filter((t) => !t.fait && t.date_prevue && t.date_prevue < auj), jour = l.filter((t) => t.date_prevue === auj), venir = l.filter((t) => !t.fait && t.date_prevue && t.date_prevue > auj), sans = l.filter((t) => !t.fait && !t.date_prevue);
    const g = (titre, x, cls = '') => (x.length ? `<div class="groupe ${cls}">${titre} ${x.length}</div><section class="widget">${x.map(ligneTache).join('')}</section>` : '');
    return `${entete('Mes tâches', 'Tâches')}${g('En retard', retard, 'retard')}${g('Aujourd’hui', jour)}${g('À venir', venir)}${g('Sans date', sans)}${!l.length ? '<section class="widget"><p class="vide">Aucune tâche. Touchez + pour en ajouter une.</p></section>' : ''}`;
  }

  // ---------- notes (02/12/2026, demande : « rajoute le [module Notes] dans la version web mobile ») ----------
  // Même données et mêmes règles que le PC (app/js/notes.js) : notes rangées par journée, couleur, épingle, partage
  // Toute l'équipe / Personnes choisies / Privée, échange (réponses). Seul l'auteur modifie ou supprime sa note.
  const NT_COUL = { rg: '#C9987D', vert: '#86c39f', bleu: '#7fa7d9', ambre: '#e0b45c', rouge: '#e8806d', violet: '#b48ad6' };
  const ntPartage = (n) => n.partage || 'equipe';
  const ntLibPartage = (n) => ntPartage(n) === 'choix' ? (n.auteur === moi() ? 'Avec ' + ((n.partage_avec || []).map((id) => nomDe(profil(id)).split(' ')[0]).join(', ') || 'personne') : 'Partagée avec moi') : ntPartage(n) === 'prive' ? 'Privée' : 'Toute l’équipe';
  const ntRep = (id) => S.notesRep.filter((r) => r.note_id === id);
  const ntJour = (iso) => { const auj = aujISO(); const hier = jourISO(new Date(Date.now() - 864e5)); const t = new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); return iso === auj ? 'Aujourd’hui' : iso === hier ? 'Hier' : t; };
  const ntHeure = (v) => new Date(v).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  function majNotesDirect() {
    chargerNotes().then(() => {
      if (S.noteOuverte != null && S.feuille) { const n = S.notes.find((x) => x.id === S.noteOuverte); if (n) feuilleNote(n, true); else { S.noteOuverte = null; S.feuille = null; toast('Cette note a été supprimée ou ne vous est plus partagée.'); } }
      if (S.route === 'notes' || S.route === 'accueil' || S.noteOuverte != null) rendre(true);
    });
  }
  // Écran complet, mêmes fonctions que le PC (02/12/2026, demande : « la version mobile n'a pas les mêmes fonctionnalités
  // que la version PC, je veux la même ») : 4 chiffres cliquables, note rapide (couleur + partage), filtres, jour ‹ ›,
  // recherche, cartes par journée (« Nouveau » depuis ma dernière visite), calendrier du mois, Épinglées, Derniers échanges.
  const ntCle = () => 'fmd-mobile-notes-vu-' + moi();
  const ntNouvelle = (n) => n.auteur !== moi() && S.notesVuAvant && n.created_at > S.notesVuAvant;
  function ntCarte(n) {
    const nb = ntRep(n.id).length;
    return `<button type="button" class="nt-carte${n.epingle ? ' epinglee' : ''}" data-note="${esc(String(n.id))}" style="--c:${NT_COUL[n.couleur] || NT_COUL.rg}">
      <span class="nt-tete"><span class="pastille ${ntPartage(n) === 'prive' ? 'neutre' : ''}">${esc(ntLibPartage(n))}</span>${ntNouvelle(n) ? '<span class="pastille nt-nouveau">Nouveau</span>' : ''}${n.epingle ? '<span class="nt-epingle" aria-label="Épinglée">📌</span>' : ''}</span>
      ${n.titre ? `<b class="nt-titre">${esc(n.titre)}</b>` : ''}<span class="nt-texte">${esc(n.contenu)}</span>
      <span class="nt-pied"><span class="nt-av">${esc((n.auteur_nom || '?').charAt(0).toUpperCase())}</span><span class="nt-qui">${esc(n.auteur === moi() ? 'Moi' : n.auteur_nom || '')} · ${ntHeure(n.created_at)}</span>${nb ? `<span class="nt-rep">💬 ${nb}</span>` : ''}</span></button>`;
  }
  function ntCalendrier() {
    const m0 = S.notesMois || new Date(); const an = m0.getFullYear(), m = m0.getMonth();
    const nbJ = new Date(an, m + 1, 0).getDate(); const decal = (new Date(an, m, 1).getDay() + 6) % 7;
    const compte = {}; S.notes.forEach((n) => { compte[n.jour] = (compte[n.jour] || 0) + 1; });
    let cases = '<span></span>'.repeat(decal);
    for (let j = 1; j <= nbJ; j++) { const iso = jourISO(new Date(an, m, j)); const nb = compte[iso] || 0; cases += `<button type="button" class="nt-cal-j${iso === aujISO() ? ' auj' : ''}${iso === S.notesJour ? ' choisi' : ''}${nb ? ' plein' : ''}" data-nt-cal="${iso}" aria-label="${j}${nb ? ` : ${nb} note${nb > 1 ? 's' : ''}` : ''}">${j}${nb ? `<i>${nb > 9 ? '9+' : nb}</i>` : ''}</button>`; }
    const titre = new Date(an, m, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    return `<section class="widget"><div class="tete"><h2>${esc(titre.charAt(0).toUpperCase() + titre.slice(1))}</h2><span class="nt-fleches"><button type="button" data-nt-mois="-1" aria-label="Mois précédent">‹</button><button type="button" data-nt-mois="1" aria-label="Mois suivant">›</button></span></div>
      <div class="nt-cal">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d) => `<span class="nt-cal-t">${d}</span>`).join('')}${cases}</div></section>`;
  }
  function pageNotes() {
    if (S.notesVuAvant === undefined) { try { S.notesVuAvant = localStorage.getItem(ntCle()) || ''; localStorage.setItem(ntCle(), new Date().toISOString()); } catch { S.notesVuAvant = ''; } }
    const auj = aujISO(); const v = S.notesVue; const q = (S.notesRech || '').trim().toLowerCase();
    const duJour = S.notes.filter((n) => n.jour === auj);
    const avecMoi = S.notes.filter((n) => n.auteur !== moi() && ntPartage(n) === 'choix');
    const nouvelles = S.notes.filter(ntNouvelle).length;
    const repJour = S.notesRep.filter((r) => jourISO(new Date(r.created_at)) === auj).length;
    const epinglees = S.notes.filter((n) => n.epingle);
    const l = S.notes.filter((n) => (v === 'moi' ? n.auteur === moi() : v === 'avec' ? n.auteur !== moi() && ntPartage(n) === 'choix' : v === 'equipe' ? ntPartage(n) === 'equipe' : v === 'epinglees' ? n.epingle : true)
      && (!S.notesJour || n.jour === S.notesJour) && (!q || `${n.titre || ''} ${n.contenu} ${n.auteur_nom || ''}`.toLowerCase().includes(q)));
    const jours = [...new Set(l.map((n) => n.jour))].sort((a, b) => b.localeCompare(a));
    const vues = [['toutes', 'Toutes'], ['moi', 'Mes notes'], ['avec', 'Partagées avec moi'], ['equipe', 'Équipe'], ['epinglees', 'Épinglées']];
    const kpi = (cls, cle, nb, lib, sous) => `<button type="button" class="widget nt-kpi ${cls}" data-nt-kpi="${cle}"><b>${nb}</b><small>${lib}</small>${sous ? `<em>${sous}</em>` : ''}</button>`;
    const liste = jours.length ? jours.map((j) => { const ns = l.filter((n) => n.jour === j).sort((a, b) => (b.epingle - a.epingle) || String(b.created_at).localeCompare(String(a.created_at)));
      return `<div class="groupe">${esc(ntJour(j))} · ${ns.length}</div><div class="nt-grille">${ns.map(ntCarte).join('')}</div>`; }).join('')
      : `<section class="widget"><p class="vide">${S.notesJour ? 'Aucune note ce jour-là.' : q ? 'Aucune note ne correspond à la recherche.' : v === 'toutes' ? 'Aucune note. Écrivez la première ci-dessus.' : 'Aucune note ici.'}</p></section>`;
    const lignesMini = (ns, vide, f) => ns.length ? ns.map(f).join('') : `<p class="vide">${vide}</p>`;
    const cote = `${ntCalendrier()}
      <section class="widget"><div class="tete"><h2>📌 Épinglées</h2><small>${epinglees.length}</small></div>${lignesMini(epinglees.slice(0, 6), 'Épinglez une note importante depuis sa fiche.', (n) => `<button type="button" class="nt-mini" data-note="${esc(String(n.id))}" style="--c:${NT_COUL[n.couleur] || NT_COUL.rg}"><b>${esc(n.titre || n.contenu.slice(0, 60))}</b><small>${esc(n.auteur === moi() ? 'Moi' : n.auteur_nom || '')} · ${esc(new Date(n.jour + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }))}</small></button>`)}</section>
      <section class="widget"><div class="tete"><h2>💬 Derniers échanges</h2><small>${S.notesRep.length}</small></div>${lignesMini([...S.notesRep].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 5).filter((r) => S.notes.some((n) => n.id === r.note_id)), 'Aucune réponse pour le moment.', (r) => { const n = S.notes.find((x) => x.id === r.note_id); return `<button type="button" class="nt-mini" data-note="${esc(String(n.id))}" style="--c:${NT_COUL[n.couleur] || NT_COUL.rg}"><b>${esc(r.auteur === moi() ? 'Moi' : r.auteur_nom || '')} · ${ntHeure(r.created_at)}</b><small>${esc(r.contenu.slice(0, 90))}</small><small class="nt-sur">sur « ${esc((n.titre || n.contenu).slice(0, 30))} »</small></button>`; })}</section>`;
    return `${entete('Par journée · partagées', 'Notes')}
      <div class="nt-kpis">${kpi('chaud large', 'jour', duJour.length, 'notes aujourd’hui', `${duJour.filter((n) => n.auteur === moi()).length} de moi · ${duJour.filter((n) => n.auteur !== moi()).length} de l’équipe`)}${kpi('', 'avec', avecMoi.length, 'partagées avec moi', nouvelles ? `${nouvelles} nouvelle${nouvelles > 1 ? 's' : ''}` : '')}${kpi('', 'echanges', repJour, 'échanges du jour', '')}${kpi('', 'epinglees', epinglees.length, 'épinglées', '')}</div>
      <form class="widget nt-rapide" data-form-nrapide><textarea name="nrapide" rows="2" maxlength="10000" placeholder="Écrire une note pour aujourd’hui…" aria-label="Nouvelle note"></textarea>
        <div class="nt-rapide-bas"><div class="nt-couleurs">${Object.keys(NT_COUL).map((c, i) => `<label><input type="radio" name="nr_couleur" value="${c}" ${i ? '' : 'checked'}><span style="--c:${NT_COUL[c]}"></span></label>`).join('')}</div>
        <select name="nr_partage" aria-label="Partage"><option value="equipe">Toute l’équipe</option><option value="prive">Privée</option><option value="choix">Choisir…</option></select><button class="btn-metal" type="submit">Ajouter</button></div></form>
      <div class="puces">${vues.map(([k, x]) => `<button type="button" class="${v === k ? 'actif' : ''}" data-nt-vue="${k}">${x}</button>`).join('')}</div>
      <div class="nt-outils"><div class="nt-jour-nav"><button type="button" data-nt-j="-1" aria-label="Jour précédent">‹</button><span>${S.notesJour ? esc(ntJour(S.notesJour)) : 'Tous les jours'}</span><button type="button" data-nt-j="1" aria-label="Jour suivant">›</button></div>${S.notesJour ? '<button type="button" class="btn-verre petit" data-nt-tous>Tous les jours</button>' : ''}
        <label class="recherche">${ico('cherche', 18)}<input type="search" data-recherche="notes" value="${esc(S.notesRech || '')}" placeholder="Rechercher une note…" aria-label="Rechercher une note"></label></div>
      <div class="nt-corps"><div class="nt-liste">${liste}</div><div class="nt-cote">${cote}</div></div>`;
  }
  // Raccourci « Notes » de l'accueil (02/12/2026, demande : « je veux le voir dans le dashboard aussi, un raccourci »)
  function raccourciNotes() {
    const auj = aujISO(); const nb = S.notes.filter((n) => n.jour === auj).length;
    const dernieres = S.notes.slice(0, 2);
    return `<section class="widget nt-raccourci" aria-label="Notes"><div class="tete"><h2>Notes</h2><button type="button" class="lien" data-nt-ouvrir>${nb} aujourd’hui ›</button></div>
      ${dernieres.length ? dernieres.map((n) => `<button type="button" class="nt-mini" data-note="${esc(String(n.id))}" style="--c:${NT_COUL[n.couleur] || NT_COUL.rg}"><b>${esc(n.titre || n.contenu.slice(0, 60))}</b><small>${esc(n.auteur === moi() ? 'Moi' : n.auteur_nom || '')} · ${esc(ntJour(n.jour))}</small></button>`).join('') : '<p class="vide">Aucune note.</p>'}
      <button type="button" class="pied-widget" data-nt-ouvrir>Ouvrir les notes ›</button></section>`;
  }
  function feuilleNote(n, garder, defauts) {
    const nouveau = !n; const mien = nouveau || n.auteur === moi();
    const x = n || { titre: '', contenu: '', jour: S.notesJour || aujISO(), couleur: 'rg', partage: 'equipe', partage_avec: [], epingle: false, ...(defauts || {}) };
    S.noteOuverte = nouveau ? null : n.id;
    const autres = S.profils.filter((p) => p.id !== moi());
    const form = mien ? `<form data-form-note="${nouveau ? '' : esc(String(n.id))}" class="nt-form" style="display:flex;flex-direction:column;gap:10px">
        <label class="champ">Titre (facultatif)<input name="titre" maxlength="200" value="${esc(x.titre || '')}"></label>
        <label class="champ">Note<textarea name="contenu" rows="5" maxlength="10000" required>${esc(x.contenu || '')}</textarea></label>
        <label class="champ">Journée<input name="jour" type="date" value="${esc(x.jour)}"></label>
        <div class="champ">Couleur<div class="nt-couleurs">${Object.keys(NT_COUL).map((c) => `<label><input type="radio" name="couleur" value="${c}" ${(x.couleur || 'rg') === c ? 'checked' : ''}><span style="--c:${NT_COUL[c]}"></span></label>`).join('')}</div></div>
        <label class="champ">Partage<select name="partage"><option value="equipe" ${ntPartage(x) === 'equipe' ? 'selected' : ''}>Toute l’équipe</option><option value="choix" ${ntPartage(x) === 'choix' ? 'selected' : ''}>Personnes choisies</option><option value="prive" ${ntPartage(x) === 'prive' ? 'selected' : ''}>Privée (moi seul)</option></select></label>
        <div class="champ nt-choix">Partager avec${autres.map((p) => `<label class="nt-case"><input type="checkbox" name="avec_${esc(p.id)}" value="${esc(p.id)}" ${(x.partage_avec || []).includes(p.id) ? 'checked' : ''}> ${esc(nomDe(p))}</label>`).join('')}</div>
        <label class="nt-case"><input type="checkbox" name="epingle" ${x.epingle ? 'checked' : ''}> Épingler cette note</label>
        <button class="btn-metal" type="submit">${nouveau ? 'Ajouter la note' : 'Enregistrer'}</button>
        ${nouveau ? '' : `<button class="btn-verre danger" type="button" data-suppr-note="${esc(String(n.id))}">Supprimer la note</button>`}
        <button class="btn-verre" type="button" data-fermer>${nouveau ? 'Annuler' : 'Fermer'}</button></form>`
      : `<div class="nt-lecture" style="--c:${NT_COUL[x.couleur] || NT_COUL.rg}">${x.titre ? `<b>${esc(x.titre)}</b>` : ''}<p>${esc(x.contenu)}</p></div>`;
    const rep = nouveau ? '' : `<div class="nt-echange"><h3>Échange</h3>${ntRep(n.id).map((r) => `<div class="nt-msg${r.auteur === moi() ? ' moi' : ''}"><div class="nt-msg-tete"><b>${esc(r.auteur === moi() ? 'Moi' : r.auteur_nom || '')}</b><small>${new Date(r.created_at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</small>${r.auteur === moi() ? `<button type="button" class="nt-x" data-suppr-rep="${esc(String(r.id))}" aria-label="Supprimer ma réponse">✕</button>` : ''}</div><p>${esc(r.contenu)}</p></div>`).join('') || '<p class="vide" style="padding:0">Pas encore de réponse.</p>'}
      <form data-form-rep="${esc(String(n.id))}" class="nt-repondre"><textarea name="reponse" rows="2" maxlength="4000" placeholder="Répondre…"></textarea><button class="btn-metal" type="submit">Envoyer</button></form>
      ${mien ? '' : '<button class="btn-verre" type="button" data-fermer>Fermer</button>'}</div>`;
    const html = `<h3>${nouveau ? 'Nouvelle note' : mien ? 'Ma note' : 'Note de ' + esc(n.auteur_nom || '')}</h3>${nouveau ? '' : `<p class="vide" style="padding:0">${esc(ntJour(x.jour))} · ${ntHeure(n.created_at)} · ${esc(ntLibPartage(n))}</p>`}${form}${rep}`;
    if (garder) S.feuille = `<div class="feuille" data-fermer-feuille><div class="panneau" role="dialog" aria-modal="true">${html}</div></div>`;
    else ouvrirFeuille(html);
  }
  function clicNotes(t) {
    const v = t.closest('[data-nt-vue]'); if (v) { S.notesVue = v.dataset.ntVue; rendre(true); return true; }
    const k = t.closest('[data-nt-kpi]'); if (k) {
      const c = k.dataset.ntKpi;
      if (c === 'jour') { S.notesVue = 'toutes'; S.notesJour = aujISO(); }
      else if (c === 'avec' || c === 'epinglees') { S.notesVue = c; S.notesJour = null; }
      else { const r = [...S.notesRep].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0]; const n = r && S.notes.find((x) => x.id === r.note_id); if (n) { feuilleNote(n); return true; } }
      rendre(true); return true;
    }
    const j = t.closest('[data-nt-j]'); if (j) { const d = S.notesJour ? new Date(S.notesJour + 'T12:00:00') : new Date(); if (S.notesJour) d.setDate(d.getDate() + Number(j.dataset.ntJ)); else if (Number(j.dataset.ntJ) < 0) d.setDate(d.getDate() - 1); S.notesJour = jourISO(d); S.notesMois = new Date(d.getFullYear(), d.getMonth(), 1); rendre(true); return true; }
    if (t.closest('[data-nt-tous]')) { S.notesJour = null; rendre(true); return true; }
    const cal = t.closest('[data-nt-cal]'); if (cal) { S.notesJour = S.notesJour === cal.dataset.ntCal ? null : cal.dataset.ntCal; rendre(true); return true; }
    const mo = t.closest('[data-nt-mois]'); if (mo) { const m = S.notesMois || new Date(); S.notesMois = new Date(m.getFullYear(), m.getMonth() + Number(mo.dataset.ntMois), 1); rendre(true); return true; }
    const raccourci = t.closest('[data-nt-ouvrir]'); if (raccourci) { S.notesJour = null; S.notesVue = 'toutes'; aller('notes'); return true; }
    const c = t.closest('[data-note]'); if (c) { const n = S.notes.find((x) => String(x.id) === c.dataset.note); if (n) feuilleNote(n); return true; }
    const sn = t.closest('[data-suppr-note]'); if (sn) {
      if (!window.confirm('Supprimer définitivement cette note et son échange ?')) return true;
      sb.from('notes').delete().eq('id', sn.dataset.supprNote).then(({ error }) => { if (error) { toast('Non supprimée : ' + error.message); return; } S.noteOuverte = null; S.feuille = null; chargerNotes().then(() => { rendre(); toast('Note supprimée.'); }); });
      return true;
    }
    const sr = t.closest('[data-suppr-rep]'); if (sr) { sb.from('notes_reponses').delete().eq('id', sr.dataset.supprRep).then(({ error }) => { if (error) toast('Non supprimée : ' + error.message); else majNotesDirect(); }); return true; }
    return false;
  }
  async function envoiNotes(f) {
    if (f.matches('[data-form-nrapide]')) {
      const champ = f.nrapide; const contenu = champ.value.trim(); const partage = f.nr_partage.value; const couleur = (f.querySelector('[name=nr_couleur]:checked') || {}).value || 'rg';
      if (partage === 'choix') { champ.value = ''; feuilleNote(null, false, { contenu, couleur, partage: 'choix' }); return true; }
      if (!contenu) return true;
      champ.value = '';
      const { error } = await sb.from('notes').insert({ contenu, couleur, partage, partage_avec: [], jour: aujISO(), auteur: moi(), auteur_nom: nomDe(S.profil) });
      if (error) { champ.value = contenu; toast('Non enregistrée : ' + error.message); return true; }
      await chargerNotes(); rendre(true); toast('Note ajoutée (visible aussi sur le PC).'); return true;
    }
    if (f.matches('[data-form-note]')) {
      const contenu = f.contenu.value.trim(); if (!contenu) { toast('Écrivez le texte de la note.'); return true; }
      const partage = f.partage.value; const avec = [...f.querySelectorAll('[name^="avec_"]:checked')].map((c) => c.value);
      if (partage === 'choix' && !avec.length) { toast('Cochez au moins une personne.'); return true; }
      const ligne = { titre: f.titre.value.trim() || null, contenu, jour: f.jour.value || aujISO(), couleur: (f.querySelector('[name=couleur]:checked') || {}).value || 'rg', partage, partage_avec: partage === 'choix' ? avec : [], epingle: f.epingle.checked };
      const id = f.dataset.formNote;
      const { error } = id ? await sb.from('notes').update(ligne).eq('id', id) : await sb.from('notes').insert({ ...ligne, auteur: moi(), auteur_nom: nomDe(S.profil) });
      if (error) { toast('Non enregistrée : ' + error.message); return true; }
      S.feuille = null; S.noteOuverte = null; await chargerNotes(); rendre(); toast(id ? 'Note enregistrée (visible aussi sur le PC).' : 'Note ajoutée (visible aussi sur le PC).'); return true;
    }
    if (f.matches('[data-form-rep]')) {
      const t = f.reponse; const contenu = t.value.trim(); if (!contenu) return true;
      const { error } = await sb.from('notes_reponses').insert({ note_id: Number(f.dataset.formRep) || f.dataset.formRep, contenu, auteur: moi(), auteur_nom: nomDe(S.profil) });
      if (error) { toast('Non envoyée : ' + error.message); return true; }
      t.value = ''; await chargerNotes(); const n = S.notes.find((x) => String(x.id) === f.dataset.formRep); if (n) feuilleNote(n, true); rendre(true); return true;
    }
    return false;
  }

  // ---------- messages ----------
  function conversations() {
    const derniers = {}; S.messages.forEach((m) => { if (visible(m)) derniers[m.de === moi() ? m.a : m.de] = m; });
    return S.profils.filter((p) => p.id !== moi()).map((p) => ({ p, dernier: derniers[p.id] || null, n: nonLus(p.id) }))
      .sort((a, b) => (b.dernier ? b.dernier.created_at : '').localeCompare(a.dernier ? a.dernier.created_at : '') || nomDe(a.p).localeCompare(nomDe(b.p), 'fr'));
  }
  const resume = (m) => (m.texte || (m.piece ? '📎 ' + m.piece.nom : ''));
  // ---------- messages (maquette V2, page 6 du PDF) ----------
  // Présence en direct (même canal que le PC, js/presence.js « presence-fmd ») : point vert + « En ligne ». Rien d'enregistré.
  let canalPresence = null, clePresence = '', depuisPresence = null, minuteurPresence = null;
  const abonnesPresence = new Set();
  // 22/12/2026 : type d'appareil + utilisation du serveur sur la dernière heure (panneau « Serveur », serveur-etat.js)
  function annoncerPresence() {
    if (!canalPresence) return null;
    return canalPresence.track({ id: moi(), nom: nomDe(S.profil), crm: null, studio: null, depuis: depuisPresence, appareil: window.FMDUsage ? window.FMDUsage.appareil() : 'Téléphone', usage: window.FMDUsage ? window.FMDUsage.resume() : null });
  }
  function appareilsPresence() {
    const st = (canalPresence && canalPresence.presenceState && canalPresence.presenceState()) || {};
    const l = [];
    Object.entries(st).forEach(([cle, metas]) => (metas || []).slice(0, 1).forEach((m) => { if (m && m.id) l.push({ nom: m.nom || 'Un collègue', appareil: m.appareil || 'PC', depuis: m.depuis, usage: cle === clePresence && window.FMDUsage ? window.FMDUsage.resume() : m.usage, moi: cle === clePresence }); }));
    return l.sort((a, b) => (b.moi - a.moi) || (((b.usage && b.usage.ko) || 0) - ((a.usage && a.usage.ko) || 0)));
  }
  function demarrerPresence() {
    try {
      if (canalPresence) sb.removeChannel(canalPresence);
      const cle = moi() + ':mobile-' + Math.random().toString(36).slice(2, 7);
      clePresence = cle; depuisPresence = new Date().toISOString();
      clearInterval(minuteurPresence); minuteurPresence = setInterval(() => { try { const r = annoncerPresence(); if (r && r.catch) r.catch(() => {}); } catch { /* sans présence */ } }, 60000);
      canalPresence = sb.channel('presence-fmd', { config: { presence: { key: cle } } });
      const lire = () => { const st = (canalPresence.presenceState && canalPresence.presenceState()) || {}; const l = new Set(); Object.values(st).forEach((m) => (m || []).forEach((x) => { if (x && x.id && x.id !== moi()) l.add(x.id); })); S.enLigne = l; abonnesPresence.forEach((f) => { try { f(); } catch { /* panneau */ } }); if (S.route === 'messages' || S.route === 'conv' || S.route === 'accueil') rendre(true); };
      canalPresence.on('presence', { event: 'sync' }, lire).on('presence', { event: 'join' }, lire).on('presence', { event: 'leave' }, lire)
        .subscribe((st) => { if (st === 'SUBSCRIBED') { try { const r = annoncerPresence(); if (r && r.catch) r.catch(() => {}); } catch { /* sans présence */ } } });
    } catch { /* sans présence */ }
    // Panneau « Serveur » (serveur-etat.js) : mémoire, disque, appareils connectés ; au-dessus du dock.
    // Ce qui bloque ou tombe en panne ici remonte dans le module Maintenance du PC (problemes.js).
    if (window.FMDProblemes) window.FMDProblemes.demarrer({ sb, version: VERSION, source: 'mobile', ou: () => ({ source: 'mobile', ecran: String(S.route || '').split('/')[0] }) });
    if (window.FMDServeurEtat) window.FMDServeurEtat.demarrer(sb, { appareils: appareilsPresence, surChange: (f) => { abonnesPresence.add(f); return () => abonnesPresence.delete(f); }, bas: 'calc(88px + var(--bas, 0px))' });
  }
  const enLigne = (id) => !!(S.enLigne && S.enLigne.has(id));
  const rondPersonne = (p, t = 48) => `<span class="rond${enLigne(p && p.id) ? ' en-ligne' : ''}" style="width:${t}px;height:${t}px;font-size:${Math.round(t / 2.7)}px">${esc(nomDe(p).charAt(0).toUpperCase())}</span>`;
  function ligneConv(c) {
    const d = c.dernier;
    const apercu = !d ? 'Aucun message' : `${d.de === moi() ? (d.lu_le ? '✓✓ Vu · ' : '✓ ') : ''}${d.lien && d.lien.controle ? '🔎 À contrôler : ' + ((d.lien.apercu || {}).ref || '') : resume(d)}`;
    return `<button type="button" class="conv ${S.conv === c.p.id && S.route === 'conv' ? 'actif' : ''}" data-conv="${c.p.id}">${rondPersonne(c.p)}<span class="txt"><b>${esc(nomDe(c.p))}</b><small>${esc(apercu)}</small></span><span class="droite">${d ? heureFR(d.created_at) : ''}${c.n ? `<span class="compteur">${c.n}</span>` : ''}</span></button>`;
  }
  function pageMessages() {
    const q = normaliser(S.rechCollegues || '');
    const l = conversations().filter((c) => !q || normaliser(nomDe(c.p)).includes(q));
    const liste = `<label class="recherche">${ico('cherche', 18)}<input type="search" data-recherche="collegues" value="${esc(S.rechCollegues || '')}" placeholder="Rechercher un collègue" aria-label="Rechercher un collègue"></label><div class="convs">${l.map(ligneConv).join('') || '<p class="vide">Aucun collègue.</p>'}</div>`;
    if (tablette()) {
      return `<div class="messages-split"><section class="widget panneau-convs"><div class="tete-convs"><button type="button" class="retour" data-aller="accueil" aria-label="Retour">${ico('retour', 20, 2.2)}</button><h1>Messages</h1></div>${liste}</section>
        <section class="widget panneau-fil">${S.route === 'conv' && S.conv ? pageFil() : '<p class="vide" style="margin:auto">Choisissez un collègue.</p>'}</section></div>`;
    }
    if (S.route === 'conv' && S.conv) return pageFil();
    return `${entete('Messagerie', 'Messages')}<section class="widget">${liste}</section>`;
  }
  const jourLib = (iso) => { const d = new Date(iso); const a = new Date(); const h = new Date(); h.setDate(h.getDate() - 1);
    return d.toDateString() === a.toDateString() ? 'Aujourd’hui' : d.toDateString() === h.toDateString() ? 'Hier' : d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); };
  function pageFil() {
    const p = profil(S.conv); const fil = S.messages.filter((m) => (m.de === S.conv || m.a === S.conv) && visible(m));
    const dernierMoi = [...fil].reverse().find((m) => m.de === moi());
    chargerCouts(fil.filter((m) => m.lien && m.lien.apercu).map((m) => docDeLien(m.lien)).filter(Boolean).flatMap((d) => idsLignes([d])));
    let jour = '';
    const bulles = fil.map((m) => {
      const j = jourLib(m.created_at); const sep = j !== jour ? `<div class="jour">${esc(j)}</div>` : ''; jour = j;
      const mien = m.de === moi();
      const etat = mien ? (m.lu_le ? ` · <b>✓✓ Vu à ${heureFR(m.lu_le)}</b>` : ` · ✓ Envoyé${m === dernierMoi ? ', pas encore vu' : ''}`) : '';
      const a = m.lien && m.lien.apercu;
      if (a) return `${sep}<div class="bulle bulle-carte ${mien ? 'moi' : 'lui'}" data-msg="${m.id}">${carteControle(m, a)}<div class="meta">${heureFR(m.created_at)}${etat}</div></div>`;
      const seulFichier = m.piece && !m.texte && !estImage(m.piece);
      return `${sep}<div class="bulle ${mien ? 'moi' : 'lui'}${seulFichier ? ' bulle-fichier' : ''}" data-msg="${m.id}">${piece(m.piece)}${m.texte ? esc(m.texte).replace(/\n/g, '<br>') : ''}${m.lien && m.lien.accord && !mien ? boutonsAccord(m) : m.lien && m.lien.controle && !mien && !dejaControle(m) ? `<div class="actions-carte"><button type="button" class="btn-verre" data-controle="${m.id}">✓ Contrôlé</button></div>` : ''}<div class="meta">${heureFR(m.created_at)}${etat}</div></div>`;
    }).join('');
    const prenom = nomDe(p).split(' ')[0];
    return `<div class="fil-page"><div class="fil-tete">${tablette() ? '' : `<button type="button" class="retour" data-aller="messages" aria-label="Retour">${ico('retour', 20, 2.2)}</button>`}${rondPersonne(p, 46)}<div><b>${esc(nomDe(p))}</b>${enLigne(S.conv) ? '<small class="statut">En ligne</small>' : ''}</div></div>
      <div class="fil">${bulles || `<p class="vide" style="align-self:center">Écrivez votre premier message à ${esc(nomDe(p))}.</p>`}</div>
      <form class="saisie" data-envoi><button type="button" class="rond-btn" data-joindre aria-label="Joindre un fichier">${ico('trombone', 20)}</button><button type="button" class="rond-btn" data-photo aria-label="Envoyer une photo">${ico('photo', 20)}</button>
        <input type="file" hidden data-fichier multiple><input type="file" hidden data-fichier-photo accept="image/*">
        <textarea data-texte rows="1" placeholder="Écrire à ${esc(prenom)}…" aria-label="Message"></textarea><button type="submit" class="rond-btn metal" aria-label="Envoyer">${ico('envoyer', 20, 2.2)}</button></form></div>`;
  }
  const dejaControle = (m) => S.messages.some((x) => x.de === moi() && x.a === m.de && x.lien && x.lien.reponse && x.lien.route === m.lien.route && x.created_at >= m.created_at);
  const reponseControle = (m) => S.messages.find((x) => x.de === m.a && x.a === m.de && x.lien && x.lien.reponse && x.lien.route === m.lien.route && x.created_at >= m.created_at);
  // Document du CRM désigné par un lien de message (route « cmd/fiche/<id> », « prop/fiche/<id> »)
  const docDeLien = (lien) => { const r = /^(cmd|prop)\/fiche\/(.+)$/.exec((lien && lien.route) || ''); if (!r || !S.crm) return null; return ((r[1] === 'cmd' ? S.crm.commandes : S.crm.propositions) || []).find((d) => d.id === r[2]) || null; };
  function carteControle(m, a) {
    const auteur = nomDe(profil(m.de)).split(' ')[0];
    if (a.type === 'tiers') return `<div class="controle-quoi">🔎 À contrôler · ${esc(a.titre)} — ${esc(auteur)}</div><div class="carte-controle"><div class="l1"><span class="rond carre">${esc(String(a.ref || '?').charAt(0))}</span><div><small>${esc(a.titre)}</small><b>${esc(a.ref)}</b></div></div><small>${esc([a.adresse, a.ville].filter(Boolean).join(', '))}${a.tel ? ' · ' + esc(a.tel) : ''}</small></div>${actionsControle(m)}`;
    const doc = docDeLien(m.lien); const t = doc ? tiersDe(doc.tiers) : null;
    const e = doc ? (m.lien.route.startsWith('prop') ? ETAT_DOC_TXT({ ...doc, _k: 'propositions' }) : ETATS_DOC[doc.etat] || ['', '']) : null;
    const pieces = (a.lignes || []).reduce((s, l) => s + (+l.qte || 0), 0);
    return `<div class="controle-quoi">🔎 À contrôler · ${esc(a.titre)} — ${esc(auteur)}</div><div class="carte-controle"><div class="l1">${t ? avatarTiers(t, 42) : `<span class="rond carre">${esc(String(a.tiers || '?').charAt(0))}</span>`}<div class="qui"><small>${esc(a.ref)}</small><b>${esc(a.tiers || '—')}</b></div>${e && e[0] ? `<span class="etat ${e[1]}">${esc(e[0])}</span>` : ''}</div>
      ${doc ? photoDoc(doc, 'large') : '<span class="photo-doc large"></span>'}<div class="bas"><small>${a.nb || (a.lignes || []).length} article${(a.nb || 0) > 1 ? 's' : ''} · ${pieces.toLocaleString('fr-FR')} pièce${pieces > 1 ? 's' : ''}</small><b>${euros(a.ht)} HT</b></div></div>${actionsControle(m)}`;
  }
  // ================= Demande d'accord de Farid (remise hors limite / encours) : Confirmer / Refuser (17/12/2026) =================
  // Demande de Yacine : « farid n'a pas reçu la confirmation par message, il faut un message confirmer ou refuser ».
  // Même résultat que « Accorder et valider » / « Refuser » sur la fiche du PC (js/erp-prix.js, js/erp-commerce.js) :
  // accord noté sur le document, document validé (référence définitive) ou laissé en brouillon, réponse au demandeur.
  const normN = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const estValideur = () => { const n = normN(nomDe(S.profil)); return (n === 'farid medegueb' || n === 'medegueb farid') && ['admin', 'super_admin'].includes((S.profil || {}).role); };
  const etatAccordDoc = (d) => { if (!d) return ''; const st = [d.accord_remise, d.accord_encours].filter(Boolean).map((a) => a.statut);
    return st.includes('demande') && d.etat === 'brouillon' ? 'demande' : st.includes('refuse') ? 'refuse' : st.includes('accorde') || d.etat !== 'brouillon' ? 'accorde' : ''; };
  function boutonsAccord(m, ouvrir = '') {
    const e = etatAccordDoc(docDeLien(m.lien));
    const b = e === 'demande' ? (estValideur() ? `<button type="button" class="btn-verre petit" data-accord="${m.id}" data-oui="1">✓ Confirmer</button><button type="button" class="btn-verre petit" data-accord="${m.id}">✕ Refuser</button>` : '<span class="attente-controle">En attente de l’accord</span>')
      : e === 'accorde' ? '<span class="ok-controle">✓ Accord donné</span>' : e === 'refuse' ? '<span class="attente-controle">⛔ Refusé</span>' : '';
    return ouvrir || b ? `<div class="actions-carte">${ouvrir}${b}</div>` : '';
  }
  async function deciderAccord(m, oui, motif) {
    const [tete, , id] = String(m.lien.route || '').split('/'); const cle = tete === 'cmd' ? 'commandes' : tete === 'prop' ? 'propositions' : '';
    if (!cle || !id) throw new Error('document inconnu');
    const auteur = nomDe(S.profil); const pad = (n, l) => String(n).padStart(l, '0');
    for (let essai = 0; essai < 12; essai++) {
      if (essai) await pauseCRM(essai);
      const { data: blob, error } = await sb.storage.from('donnees-fmd').download('crm/crm.json'); if (error || !blob) throw new Error('CRM illisible (' + ((error && error.message) || 'vide') + ')');
      const db = JSON.parse(await blob.text()); const rev = db._rev; db.compteurs = db.compteurs || {}; if (!Array.isArray(db.evenements)) db.evenements = [];
      const d = (db[cle] || []).find((x) => x.id === id); if (!d) throw new Error('document introuvable (supprimé ?)');
      if (etatAccordDoc(d) !== 'demande') throw new Error('déjà décidé (' + (d.etat !== 'brouillon' ? 'document validé' : 'plus de demande en attente') + ')');
      const maintenant = new Date().toISOString(); const ancien = d.ref; const dec = oui ? { statut: 'accorde', decide_par: auteur, decide_le: maintenant } : { statut: 'refuse', decide_par: auteur, decide_le: maintenant, motif: motif || '' };
      ['accord_remise', 'accord_encours'].forEach((k) => { if (d[k] && d[k].statut === 'demande') d[k] = { ...d[k], ...dec }; });
      const t = (db.tiers || []).find((x) => x.id === d.tiers) || {};
      const evts = [`Accord ${oui ? 'donné' : 'refusé'} par ${auteur} pour ${ancien}${!oui && motif ? ` : ${motif}` : ''} (téléphone)`];
      if (oui) {
        if (/^\(PROV/.test(d.ref || '')) d.ref = window.FMDERP.prochaineRef(db, tete === 'cmd' ? 'co' : 'pr', d.date || aujISO(), d.tiers); // 18/12 : suite des n° de l'ancien logiciel (erp-donnees.js)
        if (tete === 'cmd') { d.etat = 'validee'; if (t.id && !t.client) { t.client = true; t.prospect = false; t.statut_prospect = 'fait'; t.modifie = maintenant; } }
        else { const f = new Date((d.date || aujISO()) + 'T12:00:00'); f.setDate(f.getDate() + (+d.validite || 15)); d.etat = 'ouvert'; d.fin = jourISO(f); }
        evts.push(`${tete === 'cmd' ? 'Commande client' : 'Proposition commerciale'} ${d.ref} validée avec l’accord de ${auteur}${ancien !== d.ref ? ` (brouillon ${ancien})` : ''}`);
      }
      d.modifie = maintenant; d.modifie_par = auteur;
      evts.forEach((titre, i) => db.evenements.unshift({ id: 'ev' + Date.now().toString(36) + i, d: maintenant, par: auteur, tiers: d.tiers, objet: { type: tete, id }, titre }));
      if (db.evenements.length > 600) db.evenements.length = 600;
      marquerVersion(db);
      const { data: b2 } = await sb.storage.from('donnees-fmd').download('crm/crm.json');
      if (b2) { try { if (JSON.parse(await b2.text())._rev !== rev) continue; } catch { /* relu au prochain essai */ } }
      const { error: e2 } = await sb.storage.from('donnees-fmd').upload('crm/crm.json', new Blob([JSON.stringify(db)], { type: 'application/json' }), { upsert: true, contentType: 'application/json', cacheControl: '0' });
      if (e2) throw new Error(e2.message);
      if (!(await verifierEnvoiCRM(db._rev, rev))) continue;
      try { await sb.from('evenements').insert({ module: 'crm', cle: 'donnees', poste: 'mobile-' + moi() }); } catch { /* les PC relisent toutes les minutes */ }
      S.crm = db;
      const lib = `${tete === 'cmd' ? 'Commande' : 'Proposition commerciale'} ${d.ref}`;
      const a = (d.accord_remise || d.accord_encours || {}).demande_par_id || m.de;
      try { await inserer({ de: moi(), a, texte: oui ? `✅ Accord donné pour ${d.ref} : ${tete === 'cmd' ? 'la commande est validée' : 'la proposition commerciale est validée'}.` : `⛔ Accord refusé pour ${d.ref}${motif ? ` : ${motif}` : ''}. Le document reste en brouillon.`, lien: { module: 'crm', route: m.lien.route, libelle: lib, reponse: true } }); } catch { /* décision enregistrée quand même */ }
      return d.ref;
    }
    throw new Error('le CRM change en ce moment sur un autre poste, réessayez dans quelques secondes');
  }
  function actionsControle(m) {
    const ouvrir = docDeLien(m.lien) ? `<button type="button" class="btn-verre petit" data-ouvrir-doc="${esc(m.lien.route)}">Ouvrir ›</button>` : '';
    let ctrl = '';
    if (m.lien.accord && m.a === moi()) return boutonsAccord(m, ouvrir);
    if (m.lien.controle && m.a === moi()) ctrl = dejaControle(m) ? '<span class="ok-controle">✓ Contrôlé</span>' : `<button type="button" class="btn-verre petit" data-controle="${m.id}">✓ Contrôlé</button>`;
    else if (m.lien.controle && m.de === moi()) { const r = reponseControle(m); ctrl = r ? `<span class="ok-controle">✓ Contrôlé par ${esc(nomDe(profil(m.a)).split(' ')[0])}</span>` : '<span class="attente-controle">En attente de contrôle</span>'; }
    return ouvrir || ctrl ? `<div class="actions-carte">${ouvrir}${ctrl}</div>` : '';
  }
  const estImage = (pc) => !!pc && /^image\//i.test(pc.type || '');
  function piece(pc) {
    if (!pc) return '';
    if (estImage(pc)) return `<img class="photo" alt="${esc(pc.nom)}" data-img="${esc(pc.chemin)}" data-ouvrir="${esc(pc.chemin)}">`;
    const ext = (String(pc.nom).match(/\.([A-Za-z0-9]{1,5})$/) || [, ''])[1].toUpperCase() || 'FICHIER';
    const t = pc.taille || 0; const taille = t < 1048576 ? Math.round(t / 1024) + ' Ko' : (t / 1048576).toFixed(1).replace('.', ',') + ' Mo';
    return `<button type="button" class="fichier" data-telecharger="${esc(pc.chemin)}" data-nom="${esc(pc.nom)}"><span class="ext">${esc(ext)}</span><span><b>${esc(pc.nom)}</b><small>${taille} · Ouvrir</small></span></button>`;
  }
  async function lienFichier(chemin, nom) {
    const k = chemin + '|' + (nom || ''); const c = S.urls[k]; if (c && c.fin > Date.now()) return c.url;
    const { data, error } = await sb.storage.from(ESPACE).createSignedUrl(chemin, 600, nom ? { download: nom } : undefined);
    if (error || !data) throw new Error(error ? error.message : 'lien indisponible');
    S.urls[k] = { url: data.signedUrl, fin: Date.now() + 8 * 60000 }; return data.signedUrl;
  }
  function chargerImages() { app.querySelectorAll('img[data-img]:not([src])').forEach((img) => { lienFichier(img.dataset.img).then((u) => { img.src = u; }).catch(() => { img.alt = 'Image indisponible'; }); }); }
  async function marquerLus(id) {
    const a = S.messages.filter((m) => m.a === moi() && m.de === id && !m.lu_le); if (!a.length) return;
    const t = new Date().toISOString(); a.forEach((m) => { m.lu_le = t; });
    rendre(true); // compteurs à zéro tout de suite
    await sb.from('messages').update({ lu_le: t }).eq('a', moi()).eq('de', id).is('lu_le', null);
  }
  async function inserer(ligne) {
    const { data, error } = await sb.from('messages').insert(ligne).select().single();
    if (error) throw new Error(error.message);
    if (data && !S.messages.some((x) => x.id === data.id)) S.messages.push(data);
    rendre(); return data;
  }
  const nomPropre = (n) => String(n || 'fichier').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9._-]+/g, '_').slice(-80) || 'fichier';
  async function envoyerFichiers(fichiers) {
    for (const f of fichiers) {
      if (f.size > 50 * 1024 * 1024) { toast(`« ${f.name} » dépasse 50 Mo.`); continue; }
      toast(`Envoi de ${f.name}…`);
      const nom = f.name && f.name !== 'image.jpg' ? f.name : `photo-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}.jpg`;
      const chemin = `${moi()}/${S.conv}/${Date.now()}-${Math.random().toString(36).slice(2, 6)}-${nomPropre(nom)}`;
      const { error } = await sb.storage.from(ESPACE).upload(chemin, f, { upsert: false, contentType: f.type || 'application/octet-stream' });
      if (error) { toast('Envoi impossible : ' + error.message); continue; }
      try { await inserer({ de: moi(), a: S.conv, texte: '', piece: { chemin, nom, taille: f.size, type: f.type || '' } }); } catch (e) { toast('Envoi impossible : ' + e.message); }
    }
  }

  // ================= CRM : clients, stock, devis (24/11/2026) =================
  const tiersDe = (id) => ((S.crm && S.crm.tiers) || []).find((t) => t.id === id) || null;
  const rond2 = (n) => Math.round((+n || 0) * 100) / 100;
  const htL = (l) => rond2((+l.qte || 0) * (+l.pu || 0) * (1 - (+l.remise || 0) / 100));
  const htD = (d) => rond2((d.lignes || []).reduce((s, l) => s + htL(l), 0));
  const ttcD = (d) => rond2(htD(d) + (d.lignes || []).reduce((s, l) => s + htL(l) * ((l.tva ?? 20) / 100), 0));
  // Logo du client (16/12/2026, demande : « dans l'information du client de devis ou commande je veux pouvoir voir le logo
  // du client ») : logo de la fiche (lien https, lien http passé en https, ou image enregistrée), sinon l'initiale.
  // Image qui ne charge pas → l'initiale reprend sa place (onerror).
  const logoUrl = (t) => { const l = String((t && t.logo) || '').trim(); return /^(data:image|https:)/.test(l) ? l : /^http:\/\//i.test(l) ? 'https://' + l.slice(7) : /^\/\//.test(l) ? 'https:' + l : ''; };
  const initialeTiers = (t, taille) => `<span class="rond" style="width:${taille}px;height:${taille}px;background:linear-gradient(135deg,#9CC3E8,#4A78D0)">${esc(String((t && t.nom) || '?').charAt(0).toUpperCase())}</span>`;
  const avatarTiers = (t, taille = 48) => { const u = logoUrl(t); if (!u) return initialeTiers(t, taille);
    return `<span class="rond logo-tiers" data-ini="${esc(initialeTiers(t, taille))}" style="width:${taille}px;height:${taille}px;background:#fff;overflow:hidden"><img src="${esc(u)}" alt="Logo ${esc((t && t.nom) || '')}" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:contain" onerror="this.parentNode.outerHTML=this.parentNode.dataset.ini"></span>`; };
  // Bloc « client » d'un devis / d'une commande : grand logo, nom, adresse, code client.
  const blocClientDoc = (t, extra = '') => (t ? `<div class="client-doc">${avatarTiers(t, 64)}<div class="txt"><b>${esc(t.nom)}</b><small>${esc([t.adresse, [t.cp, t.ville].filter(Boolean).join(' ')].filter(Boolean).join(', '))}</small>${t.code_client ? `<small>Code client ${esc(t.code_client)}</small>` : ''}${extra}</div></div>` : '');
  const normaliser = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const ETATS_DOC = { brouillon: ['Brouillon', ''], ouvert: ['Ouvert', 'bleu'], signee: ['Signée', 'vert'], non_signee: ['Non signée', ''], facturee: ['Facturée', 'vert'], validee: ['Validée', ''], en_cours: ['En cours', 'bleu'], livree: ['Livrée', 'vert'], annulee: ['Annulée', ''], payee: ['Payée', 'vert'], impayee: ['À payer', ''] };

  // ---------- clients ----------
  function pageClients() {
    const q = normaliser(S.rechClients);
    // Filtre Tous / Clients / Prospects (17/12/2026, demande : « les tri client/prospect fait sur l'appli aussi », comme CRM › Tiers sur PC).
    const nat = S.clientsNat || 'tous'; const tous = ((S.crm && S.crm.tiers) || []).filter((t) => t.client || t.prospect);
    // Client = au moins une commande (hors brouillon / annulée), sinon prospect (17/12/2026, même règle que le PC, D.recalerNatures).
    const avecCmd = new Set(((S.crm && S.crm.commandes) || []).filter((c) => c.tiers && c.etat !== 'brouillon' && c.etat !== 'annulee').map((c) => c.tiers));
    const estCli = (t) => avecCmd.has(t.id) || t.generique === true; // compte « Particulier (sans nom) » toujours client (22/12/2026)
    const deNat = (t, k) => (k === 'C' ? estCli(t) : k === 'P' ? !estCli(t) : true);
    const R = window.FMDERP && window.FMDERP.recherche; const okT = q && R ? new Set(R.tiers(S.crm || {}, S.rechClients)) : null; // recherche unique (18/12/2026)
    const l = tous.filter((t) => deNat(t, nat) && (!q || (okT ? okT.has(t) : normaliser([t.nom, t.alt, t.ville, t.code_client, t.tel].join(' ')).includes(q))))
      .sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr')).slice(0, 80);
    // « Clients » renommé « Tiers » (17/12/2026, demande : « renomme client en tiers sur mobile »), comme CRM › Tiers sur PC.
    return `${entete('CRM', 'Tiers')}
      ${boutonsNouveauTiers()}
      <label class="recherche">${ico('cherche', 18)}<input type="search" data-recherche="clients" value="${esc(S.rechClients)}" placeholder="Nom, ville, téléphone…" aria-label="Rechercher un tiers"></label>
      ${S.crm ? `<div class="puces" role="group" aria-label="Clients ou prospects">${[['tous', 'Tous'], ['C', 'Clients'], ['P', 'Prospects']].map(([k, n]) => `<button type="button" data-clients-nat="${k}" class="${nat === k ? 'actif' : ''}" aria-pressed="${nat === k}">${n} · ${tous.filter((t) => deNat(t, k)).length}</button>`).join('')}</div>` : ''}
      <section class="widget">${!S.crm ? '<p class="vide">CRM indisponible (pas de connexion au serveur).</p>' : l.length ? `<div class="convs">${l.map((t) => `<button type="button" class="conv" data-fiche-client="${esc(t.id)}">${avatarTiers(t)}<span class="txt"><b>${esc(t.nom)}</b><small>${esc([avecCmd.has(t.id) ? 'Client' : 'Prospect', t.ville, t.tel].filter(Boolean).join(' · '))}</small></span><span class="droite">›</span></button>`).join('')}</div>` : '<p class="vide">Aucun tiers trouvé.</p>'}</section>`;
  }
  function pageClient() {
    const t = tiersDe(S.client); if (!t) return `${entete('CRM', 'Client', 'clients')}<section class="widget"><p class="vide">Fiche introuvable.</p></section>`;
    const db = S.crm; const an = aujISO().slice(0, 4);
    const docs = [...(db.propositions || []).map((d) => ({ ...d, _t: 'Proposition commerciale', _k: 'propositions' })), ...(db.commandes || []).map((d) => ({ ...d, _t: 'Commande', _k: 'commandes' })), ...(db.factures || []).map((d) => ({ ...d, _t: 'Facture', _k: 'factures', etat: d.payee ? 'payee' : 'impayee' }))]
      .filter((d) => d.tiers === t.id && d.etat !== 'annulee'); docs.splice(0, docs.length, ...window.FMDERP.triDocs(docs)); // date puis n°, comme le PC (18/12/2026)
    const vendues = (db.commandes || []).filter((c) => c.tiers === t.id && c.etat !== 'brouillon' && c.etat !== 'annulee');
    const cmdsAn = vendues.filter((c) => String(c.date).slice(0, 4) === an);
    const prods = produitsDuClient(t.id, docs);
    chargerCouts([...idsLignes(cmdsAn), ...idsLignes(docs.slice(0, 40)), ...prods.map((x) => x.id)]);
    const filtre = S.docsFiltre || 'tous'; const docsVus = filtre === 'tous' ? docs : docs.filter((d) => d._k === filtre);
    const ca = rond2(cmdsAn.reduce((s, c) => s + htD(c), 0)); const m = margeDocs(cmdsAn);
    const mois = Array.from({ length: 6 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 5 + i); return jourISO(d).slice(0, 7); });
    const parMois = mois.map((k) => vendues.filter((c) => String(c.date).slice(0, 7) === k).reduce((s, c) => s + htD(c), 0)); const mx = Math.max(...parMois, 1);
    // Encours (comme le PC, js/erp-encours.js) : factures non payées + commandes validées non facturées, TTC
    const nonFact = (c) => ['validee', 'en_cours', 'livree'].includes(c.etat) && !c.facturee && !(c.liens || []).some((x) => x.type === 'fact');
    const encours = rond2((db.factures || []).filter((f) => f.tiers === t.id && !f.payee).reduce((s, f) => s + ttcD(f), 0) + vendues.filter(nonFact).reduce((s, c) => s + ttcD(c), 0));
    const plafond = +t.encours_max || 0;
    const adresse = [t.adresse, t.cp, t.ville].filter(Boolean).join(' ');
    const contact = (db.contacts || []).find((k) => k.tiers === t.id && !(k.auto && !k.email && !k.tel_pro && !k.tel_perso && !k.portable)) || null; // pas une personne ajoutée par une commande, sans coordonnées
    const nomContact = contact ? [contact.prenom, contact.nom].filter(Boolean).join(' ') : '';
    const tel = (contact && (contact.tel || contact.portable)) || t.tel || t.portable; const mail = (contact && contact.email) || t.email;
    const niveaux = ['Prix net']; const niv = Math.max(1, +t.niveau || 1);
    const carteDoc = (d) => { const e = ETAT_DOC_TXT(d); const l = d.lignes || []; const pieces = l.reduce((s, x) => s + (+x.qte || 0), 0);
      return `<button type="button" class="carte-doc" data-voir-doc="${esc(d._k)}:${esc(d.id)}">${photoDoc(d)}<span class="txt"><b>${esc(d.ref)}</b><small>${esc((l[0] || {}).desc || d._t)} · ${l.length} article${l.length > 1 ? 's' : ''} · ${pieces.toLocaleString('fr-FR')} pièce${pieces > 1 ? 's' : ''}</small><small class="disc">${d.date ? new Date(d.date + 'T12:00:00').toLocaleDateString('fr-FR') : ''}${d.auteur ? ' · ' + esc(String(d.auteur).split(' ')[0]) : ''}</small></span><span class="droite"><span class="etat ${e[1]}">${esc(e[0])}</span><b>${euros(htD(d))}</b></span></button>`; };
    return `<header class="entete fiche-entete"><div class="gauche"><button type="button" class="retour" data-aller="clients" aria-label="Retour">${ico('retour', 20, 2.2)}</button><span class="avatar-carre">${avatarTiers(t, 76)}</span><div class="nom"><h1>${esc(t.nom)}</h1><div class="sous"><span class="pastille neutre">${t.prospect && !t.client ? 'Prospect' : t.client ? 'Client' : 'Simple tiers'}</span>${esc([[t.cp, t.ville].filter(Boolean).join(' '), t.code_client].filter(Boolean).join(' · '))}</div></div></div>
        <div class="boutons">${tel ? `<a class="btn-verre" href="tel:${esc(String(tel).replace(/\s/g, ''))}">${ico('tel', 18)}Appeler</a>` : ''}${adresse ? `<a class="btn-verre" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(adresse)}" target="_blank" rel="noopener">${ico('carte', 18)}Itinéraire</a>` : ''}<button type="button" class="btn-verre" data-rdv-client="${esc(t.id)}">${ico('agenda', 18)}Rendez-vous</button><button type="button" class="btn-verre" data-modifier-tiers="${esc(t.id)}">${ico('crayon', 18)}Modifier</button><button type="button" class="btn-verre" data-verifier-tiers="${esc(t.id)}">${ico('cherche', 18)}Vérifier</button><button type="button" class="btn-verre" data-nouvelle-commande="${esc(t.id)}">${ico('commande', 18)}Commande</button><button type="button" class="btn-metal" data-nouveau-devis="${esc(t.id)}">${ico('plus', 18, 2.4)}Nouvelle proposition commerciale</button></div></header>
      <div class="grille fiche-client">
        <section class="widget w-encours"><div class="tete"><h2>Encours</h2></div><div class="centre">${anneauSVG(plafond ? (encours / plafond) * 100 : 0, euros(encours), '', 150, 'anneau-encours')}<small>${plafond ? `Plafond ${euros(plafond)}` : 'Sans plafond'}</small></div></section>
        <section class="widget w-annee"><div class="tete"><h2>Cette année</h2></div><b class="gros">${euros(ca)}</b><small class="sous">${m && !margeCachee ? `Marge ${euros(m.ht - m.cout)}${m.cout > 0 ? ` · coef. ${(m.ht / m.cout).toLocaleString('fr-FR', { maximumFractionDigits: 2 })}` : ''}` : 'CA HT des commandes'}</small>
          <div class="barres" role="img" aria-label="CA des 6 derniers mois">${parMois.map((x, i) => `<i class="${i === 5 ? 'actuel' : ''}" style="height:${Math.max(10, Math.round((x / mx) * 100))}%" title="${esc(new Date(mois[i] + '-15').toLocaleDateString('fr-FR', { month: 'long' }))} : ${euros(x)}"></i>`).join('')}</div></section>
        <section class="widget w-docs"><div class="tete"><h2>Propositions commerciales, commandes et factures</h2><small class="compte-docs">${docs.length}</small></div>
          <div class="puces puces-docs" role="group" aria-label="Filtrer les documents">${[['tous', 'Tous'], ['propositions', 'Propositions commerciales'], ['commandes', 'Commandes'], ['factures', 'Factures']].map(([k, n]) => { const nb = k === 'tous' ? docs.length : docs.filter((d) => d._k === k).length; return `<button type="button" data-docs-filtre="${k}" class="${filtre === k ? 'actif' : ''}">${n} · ${nb}</button>`; }).join('')}</div>
          ${docsVus.length ? `<div class="docs docs-tous">${docsVus.slice(0, 200).map(carteDoc).join('')}</div>${docsVus.length > 200 ? `<p class="vide">200 plus récents affichés sur ${docsVus.length} : le reste sur le PC.</p>` : ''}` : '<p class="vide">Aucun document.</p>'}</section>
        <section class="widget w-contact"><div class="tete"><h2>Contact</h2></div>${nomContact || tel || mail ? `${nomContact ? `<div class="contact"><span class="rond">${esc(nomContact.charAt(0).toUpperCase())}</span><div><b>${esc(nomContact)}</b>${contact.poste ? `<small>${esc(contact.poste)}</small>` : ''}</div></div>` : ''}${tel ? `<a class="lien-contact" href="tel:${esc(String(tel).replace(/\s/g, ''))}">${esc(tel)}</a>` : ''}${mail ? `<a class="lien-contact" href="mailto:${esc(mail)}">${esc(mail)}</a>` : ''}` : '<p class="vide">Aucun contact.</p>'}</section>
        <section class="widget w-conditions"><div class="tete"><h2>Conditions</h2></div><dl class="conditions"><dt>Niveau de prix</dt><dd>${niv} · ${esc(niveaux[niv - 1] || 'Prix ' + niv)}</dd><dt>Remise</dt><dd>${+t.remise ? `${t.remise} %` : 'Aucune'}</dd><dt>Paiement</dt><dd>${esc([t.cond, t.mode].filter(Boolean).join(' · ') || '—')}</dd></dl></section>
        <section class="widget w-produits"><div class="tete"><h2>Produits du client</h2><button type="button" class="btn-verre petit" data-prix-client="">${ico('plus', 16, 2.4)}Prix client</button></div>
          ${prods.length ? `<div class="convs">${prods.map(ligneProduitClient).join('')}</div>` : '<p class="vide">Aucun produit acheté ni prix client pour l’instant.</p>'}</section>
      </div>`;
  }
  // ---------- Page d'un document (15/12/2026) ----------
  // Demande : « quand je clique sur un devis, je veux que ça me mette sur la page du devis avec les fichiers reliés à ce
  // devis comme la facture et tout, comme sur PC ». Avant : petite feuille (lignes + total). Maintenant : page entière
  // (infos, lignes, totaux) + « Documents liés » comme les « Objets liés » du PC : toute la chaîne devis → commande →
  // facture → avoir (liens dans les deux sens, `liens` [{ type: prop|cmd|fact, id }] et `origine` des avoirs). Toucher un
  // document lié ouvre sa page ; « Retour » revient au document précédent puis à la page d'où l'on venait.
  const CLE_TYPE = { prop: 'propositions', cmd: 'commandes', fact: 'factures' };
  const TYPE_CLE = { propositions: 'prop', commandes: 'cmd', factures: 'fact' };
  const docPar = (k, id) => ((S.crm && S.crm[k]) || []).find((x) => x.id === id) || null;
  const nomType = (k, d) => (k === 'factures' ? (d && d.avoir ? 'Avoir' : 'Facture') : k === 'commandes' ? 'Commande' : 'Proposition commerciale');
  const etatDoc = (k, d) => ETAT_DOC_TXT({ ...d, _t: nomType(k, d), etat: k === 'factures' ? (d.payee ? 'payee' : 'impayee') : d.etat });
  function docsLies(k, id) {
    const db = S.crm || {}; const vus = new Set([k + ':' + id]); const file = [[k, id]]; const res = [];
    const voisins = (k0, d) => { const v = (d.liens || []).filter((x) => CLE_TYPE[x.type]).map((x) => [CLE_TYPE[x.type], x.id]);
      if (k0 === 'factures' && d.origine) v.push(['factures', d.origine]);
      ['propositions', 'commandes', 'factures'].forEach((k2) => (db[k2] || []).forEach((o) => { if ((o.liens || []).some((x) => x.id === d.id && CLE_TYPE[x.type] === k0) || (k2 === 'factures' && k0 === 'factures' && o.origine === d.id)) v.push([k2, o.id]); }));
      return v; };
    while (file.length) { const [k0, id0] = file.shift(); const d = docPar(k0, id0); if (!d) continue;
      voisins(k0, d).forEach(([k2, id2]) => { const c = k2 + ':' + id2; if (vus.has(c)) return; vus.add(c); const o = docPar(k2, id2); if (!o) return; res.push({ k: k2, d: o }); file.push([k2, id2]); }); }
    const ordre = { propositions: 0, commandes: 1, factures: 2 };
    return res.sort((a, b) => ordre[a.k] - ordre[b.k] || String(a.d.date || '').localeCompare(String(b.d.date || '')));
  }
  function ouvrirDoc(cle, depuisDoc) {
    const [k, id] = cle.split(':'); if (!docPar(k, id)) { toast('Document introuvable.'); return; }
    if (depuisDoc && S.route === 'doc' && S.doc) S.docPile = [...(S.docPile || []), S.doc];
    else { S.docPile = []; S.docRetour = S.route === 'doc' ? (S.docRetour || 'commerce') : S.route === 'devis' ? 'commerce' : S.route; }
    S.doc = cle; S.route = 'doc'; S.feuille = null; rendre(); window.scrollTo(0, 0);
    const manque = [...new Set((docPar(k, id).lignes || []).map((l) => l.produit).filter((x) => x && !S.produitsCache[x]))].slice(0, 150);
    if (manque.length) sb.from('crm_produits').select('id,data').in('id', manque).then(({ data }) => { (data || []).forEach((x) => { if (x.data && x.data.id) S.produitsCache[x.data.id] = x.data; }); if (S.route === 'doc' && S.doc === cle) rendre(true); }, () => {});
  }
  const feuilleDoc = (cle) => ouvrirDoc(cle);
  // Petite photo à gauche de chaque article du panier et des documents (15/12/2026, demande de Yacine)
  // + la quantité tout à gauche (« avec quantité à gauche aussi »)
  const vignetteLigne = (l) => `<span class="qte-gauche">${(+l.qte || 0).toLocaleString('fr-FR')}</span>${S.produitsCache[l.produit] ? imageProduit(S.produitsCache[l.produit], 40) : `<span class="vignette-vide">${ico('stock', 16)}</span>`}`;
  // Modifier un devis / une commande déjà validé(e) (15/12/2026, demande : « quand je valide un devis je veux pouvoir quand même
  // le modifier, sur la même page »). Possible tant que rien n'en découle : devis brouillon ou ouvert, commande brouillon ou validée,
  // sans commande ni facture liée, pas importé. Le document garde son numéro ; il est rouvert dans le panier (étape Produits).
  // 24/12/2026 : commande avec des articles commandés au fournisseur (l.cf) : à modifier sur le PC, qui tient les deux commandes d'accord.
  const modifiable = (k, d) => !!d && !d.importe && !(d.lignes || []).some((l) => l.cf) && !(d.liens || []).some((x) => x.type === 'cmd' || x.type === 'fact')
    && ((k === 'propositions' && ['brouillon', 'ouvert'].includes(d.etat)) || (k === 'commandes' && ['brouillon', 'validee'].includes(d.etat) && !d.facturee));
  async function modifierDoc(cle) {
    const [k, id] = cle.split(':'); const d = docPar(k, id); if (!modifiable(k, d)) { toast('Ce document ne peut plus être modifié ici (commande ou facture déjà faite, ou article commandé au fournisseur) : voir le PC.'); return; }
    const manque = [...new Set((d.lignes || []).map((l) => l.produit).filter((x) => x && !S.produitsCache[x]))];
    try { for (let i = 0; i < manque.length; i += 150) { const { data } = await sb.from('crm_produits').select('id,data').in('id', manque.slice(i, i + 150)); (data || []).forEach((x) => { if (x.data && x.data.id) S.produitsCache[x.data.id] = x.data; }); } } catch { /* prix relus plus tard */ }
    if (S.devisCat !== 'tout') { S.devisCat = 'tout'; S.produitsCharges = false; }
    S.devis = { type: k === 'commandes' ? 'cmd' : 'prop', etape: 2, tiers: d.tiers, lignes: (d.lignes || []).map((l) => ({ produit: l.produit, desc: l.desc, tva: l.tva || 20, qte: +l.qte || 1, pu: +l.pu || 0, remise: +l.remise || 0, auto: l.auto })),
      note: d.note_pub || '', article: null, saisie: null, edite: { k, id, ref: d.ref, etat: d.etat } };
    if (!S.produitsCharges) lancerRechercheStock(); S.route = 'devis'; S.feuille = null; rendre(); window.scrollTo(0, 0);
  }
  // 16/12/2026 : page refaite comme la fiche du PC (demande de Yacine : « sur la partie mobile des commandes et propositions
  // commerciales je veux à peu près la même mise en page que sur PC, on garde le style mobile, mais les mêmes infos avec la
  // réf. etc. ») : informations (remises, dates, conditions, origine, encours, auteur), montants + marges, lignes avec la
  // référence, prix de base, type de prix, stock, P. achat, P.U., qté, réduc., total, marge, puis documents liés et les
  // 10 derniers événements. Bouton « Supprimer » (devis et commandes) : corbeille « Récemment supprimés » du PC (30 jours).
  const supprimable = (k, d) => !!d && !d.importe && (k === 'propositions' || k === 'commandes');
  async function supprimerDoc(cle) {
    const [k, id] = cle.split(':'); const auteur = nomDe(S.profil);
    return modifierCRM((db) => {
      const d = (db[k] || []).find((x) => x.id === id); if (!d) throw new Error('document introuvable (déjà supprimé sur un PC ?)');
      if (!supprimable(k, d)) throw new Error('ce document ne se supprime pas depuis le téléphone');
      // Comme D.jeter du PC (app/js/erp-corbeille.js) : retiré de la liste et des liens des autres documents, rangé dans la corbeille
      db[k] = db[k].filter((x) => x.id !== id); const liens = []; const maint = new Date().toISOString();
      ['propositions', 'commandes', 'factures', 'achats'].forEach((k2) => (db[k2] || []).forEach((x) => { if (!Array.isArray(x.liens) || !x.liens.some((l) => l.id === id)) return;
        x.liens.filter((l) => l.id === id).forEach((l) => liens.push({ cle: k2, id: x.id, lien: l })); x.liens = x.liens.filter((l) => l.id !== id); x.modifie = maint; }));
      db.corbeille = (db.corbeille || []).filter((x) => Date.now() - new Date(x.le) < 30 * 864e5);
      db.corbeille.push({ id: 'cb-' + id, cle: k, doc: d, liens, le: maint, par: auteur });
      db.evenements.unshift({ id: 'ev' + Date.now().toString(36), d: maint, par: auteur, tiers: d.tiers, objet: { type: TYPE_CLE[k], id }, titre: `${k === 'commandes' ? 'Commande client' : 'Proposition commerciale'} ${d.ref || ''} supprimée (téléphone, dans « Récemment supprimés »)`, texte: '', type: 'auto' });
      return d.ref || '';
    });
  }
  const TYPE_PRIX_TXT = { net: ['Prix net', 'vert'], promo: ['Prix promo', 'bleu'], reduction: ['Réduction', ''], hors: ['Hors limite', 'rouge'] };
  function pageDoc() {
    const [k, id] = String(S.doc || '').split(':'); const d = docPar(k, id); if (!d) return pageCommerce();
    const db = S.crm || {}; const t = tiersDe(d.tiers); const e = etatDoc(k, d); const type = nomType(k, d);
    const jour = (x) => (x ? new Date(String(x).slice(0, 10) + 'T12:00:00').toLocaleDateString('fr-FR') : '');
    const lib = k === 'propositions' ? 'proposition' : k === 'commandes' ? 'commande' : 'facture';
    // Encours du client (comme le PC js/erp-encours.js) : factures non payées + commandes validées non facturées, TTC
    const nonFact = (c) => ['validee', 'en_cours', 'livree'].includes(c.etat) && !c.facturee && !(c.liens || []).some((x) => x.type === 'fact');
    const encours = t ? rond2((db.factures || []).filter((f) => f.tiers === t.id && !f.payee).reduce((s, f) => s + ttcD(f), 0) + (db.commandes || []).filter((c) => c.tiers === t.id && nonFact(c)).reduce((s, c) => s + ttcD(c), 0)) : 0;
    const plafond = t ? +t.encours_max || 0 : 0;
    const infos = [['Client', t ? `<button type="button" class="lien-tout" data-fiche-client="${esc(t.id)}">${esc(t.nom)}</button>` : '—'],
      ['Réf. client', esc(d.ref_client || '—')],
      d.conducteur ? ['Conducteur de travaux', esc(d.conducteur)] : null,
      d.commande_par ? ['Commandé par', esc(d.commande_par)] : null,
      t && k !== 'factures' ? ['Remises', +t.remise ? `${esc(String(t.remise))} % sur le prix de base` : 'Ce client n’a pas de remise relative par défaut'] : null,
      [`Date de ${lib}`, esc(jour(d.date))],
      k === 'propositions' ? ['Date de fin de validité', esc(jour(d.fin)) || (d.validite ? `${esc(d.validite)} jours` : '—')] : null,
      k === 'factures' && d.echeance ? ['Échéance', esc(jour(d.echeance))] : null,
      d.livraison ? ['Livraison', esc(jour(d.livraison))] : null,
      ['Conditions de règlement', esc(d.cond || '—')], ['Mode de règlement', esc(d.mode || '—')],
      k !== 'factures' ? ['Origine', esc(d.origine || '—')] : null,
      k === 'factures' && d.payee && d.paiement ? ['Payée le', esc(jour(d.paiement))] : null,
      t && k !== 'factures' ? ['Encours du client', `${euros(encours)} <span class="pastille neutre petite">${plafond ? `plafond ${euros(plafond)}` : 'Sans plafond'}</span>`] : null,
      ['Auteur', esc(d.auteur || '—')]].filter(Boolean);
    const lignes = d.lignes || [];
    const paL = (l) => (l.pa != null && l.pa !== '' ? +l.pa : prixRevient(S.produitsCache[l.produit]));
    const ht = htD(d); const cout = rond2(lignes.reduce((s, l) => s + (l.produit || l.pa != null ? paL(l) * (+l.qte || 0) : 0), 0)); const marge = rond2(ht - cout);
    const coef = (a, b) => (b > 0 ? (a / b).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) : '—');
    const montants = `<dl class="doc-infos doc-montants"><dt>Montant HT</dt><dd>${euros(ht)}</dd><dt>Montant TVA</dt><dd>${euros(rond2(ttcD(d) - ht))}</dd><dt>Montant TTC</dt><dd class="ttc">${euros(ttcD(d))}</dd></dl>
      ${margeCachee || k === 'factures' && d.avoir ? '' : `<div class="doc-marges"><span><small>Prix de vente</small><b>${euros(ht)}</b></span><span><small>Prix de revient</small><b>${euros(cout)}</b></span><span><small>Marge</small><b class="${marge < 0 ? 'moins' : ''}">${euros(marge)}${ht ? ` <i>(${Math.round((marge / ht) * 100)} %)</i>` : ''}</b></span><span><small>Coef.</small><b>${coef(ht, cout)}</b></span></div>`}`;
    const ligneArt = (l) => { const p = S.produitsCache[l.produit]; const pa = paL(l); const htl = htL(l); const ml = rond2(htl - pa * (+l.qte || 0));
      const tp = l.type_prix ? { type: l.type_prix, remise: +l.remise_eff || 0 } : typePrix(l); const tpt = tp && TYPE_PRIX_TXT[tp.type];
      const base = l.prix_net != null ? +l.prix_net : p ? prixNet(p) : 0;
      const pills = [base ? `<span class="pastille neutre petite">Prix de base ${euros(base)}</span>` : '', tpt ? `<span class="etat ${tpt[1]}">${tpt[0]}${tp.type === 'reduction' || tp.type === 'hors' ? ` −${pc(tp.remise)}` : ''}</span>` : '', l.auto && !p ? `<span class="pastille neutre petite">${esc(l.auto)}</span>` : ''].join('');
      const cases = [['TVA', pc(l.tva ?? 20)], margeCachee ? null : ['P. achat', l.produit || l.pa != null ? euros(pa) : '—'], ['P.U. HT', euros(l.pu)], ['Qté', (+l.qte || 0).toLocaleString('fr-FR')], ['Réduc.', +l.remise ? pc(l.remise) : '—'], ['Total HT', `<b>${euros(htl)}</b>`],
        margeCachee || !(l.produit || l.pa != null) ? null : ['Marge', `<span class="${ml < 0 ? 'moins' : ''}">${euros(ml)}</span>${pa > 0 ? `<i>coef. ${coef(htl, pa * (+l.qte || 0))}</i>` : ''}`]].filter(Boolean);
      return `<div class="ligne-doc"><div class="ligne-devis">${vignetteLigne(l)}<span class="txt"><b>${p && p.ref ? `<span class="ref-doc">${esc(p.ref)}</span> ` : ''}${esc(l.desc || (p || {}).libelle || '')}</b>${pills ? `<span class="pills-doc">${pills}</span>` : ''}${p && k !== 'factures' ? `<small>Stock physique ${(+p.stock || 0).toLocaleString('fr-FR')}${p.emplacement ? ' · ' + esc(p.emplacement) : ''}</small>` : ''}</span></div>
        <dl class="cases-doc">${cases.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl></div>`; };
    const lies = docsLies(k, id);
    const ligneDoc = (x) => { const ex = etatDoc(x.k, x.d); return `<button type="button" class="conv" data-doc-lie="${esc(x.k)}:${esc(x.d.id)}"><span class="ico-doc">${ico(x.k === 'factures' ? 'notes' : 'devis', 20)}</span><span class="txt"><b>${esc(nomType(x.k, x.d))} ${esc(x.d.ref || '')}</b><small>${esc(jour(x.d.date))} · ${euros(htD(x.d))} HT</small></span><span class="etat ${ex[1]}">${esc(ex[0])}</span><span class="droite">›</span></button>`; };
    const evts = (db.evenements || []).filter((x) => x.objet && x.objet.id === id).slice(0, 10);
    const btnSuppr = supprimable(k, d) ? `<button type="button" class="btn-verre danger" data-supprimer-doc>Supprimer</button>` : '';
    return `<header class="entete entete-doc"><div style="display:flex;align-items:flex-end;gap:12px"><button type="button" class="retour" data-doc-retour aria-label="Retour">${ico('retour', 20, 2.2)}</button><div><small>${esc(type)}${t ? ' · ' + esc(t.nom) : ''}</small><h1>${esc(d.ref || type)}</h1></div></div><span style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:flex-end">${modifiable(k, d) ? `<button type="button" class="btn-metal" data-modifier-doc>${ico('crayon', 16)} Modifier</button>` : ''}${btnSuppr}<span class="etat ${e[1]}">${esc(e[0])}</span></span></header>
      <div class="doc-page">
        <div class="doc-col">
          <section class="widget"><div class="tete"><h2>Informations</h2></div>${blocClientDoc(t)}<dl class="doc-infos">${infos.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>${d.note_pub ? `<p class="doc-note">${esc(d.note_pub)}</p>` : ''}</section>
          <section class="widget"><div class="tete"><h2>Montants</h2></div>${montants}</section>
          <section class="widget"><div class="tete"><h2>Documents liés</h2><small>${lies.length}</small></div>${lies.length ? `<div class="convs">${lies.map(ligneDoc).join('')}</div>` : '<p class="vide">Aucun document lié (pas encore de commande ni de facture).</p>'}</section>
        </div>
        <div class="doc-col">
          <section class="widget doc-lignes"><div class="tete"><h2>Lignes</h2><small>${lignes.length}</small></div><div class="liste-feuille">${lignes.map(ligneArt).join('') || '<p class="vide">Aucune ligne.</p>'}</div>
            <div class="totaux"><span>Total HT <b>${euros(ht)}</b></span><span>TVA <b>${euros(rond2(ttcD(d) - ht))}</b></span><span class="ttc">TTC <b>${euros(ttcD(d))}</b></span></div>
            ${k !== 'factures' && d.etat !== 'brouillon' ? `<button type="button" class="btn-metal plein" data-envoyer-doc style="margin-top:10px">${ico('envoyer', 18, 2.2)} Envoyer le PDF par e-mail</button>${d.envoye ? `<p class="vide" style="padding:6px 0 0">Déjà envoyé le ${new Date(d.envoye).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}.</p>` : ''}` : k !== 'factures' ? '<p class="vide" style="padding:8px 0 0">Brouillon : validez-le pour l’envoyer au client.</p>' : '<p class="vide" style="padding:8px 0 0">Le PDF des factures se fabrique sur le PC.</p>'}</section>
          <section class="widget"><div class="tete"><h2>Les 10 derniers événements</h2></div>${evts.length ? `<div class="evts-doc">${evts.map((x) => `<div><small>${x.d ? new Date(x.d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : ''}${x.par ? ' · ' + esc(String(x.par)) : ''}</small><span>${esc(x.titre || '')}</span></div>`).join('')}</div>` : '<p class="vide">Aucun événement.</p>'}</section>
        </div>
      </div>`;
  }
  // ---------- produits du client + prix clients (25/11/2026, demande : « sur la fiche client, toutes les commandes et devis
  // effectués, tous les produits reliés au client, pouvoir faire un prix condition client, et voir le prix minimal accepté ») ----------
  // Produits reliés = lignes de ses devis / commandes / factures (hors annulés) + ses prix clients (crm.prixClients, comme le PC :
  // { id, tiers, produit, pu, depuis, par }). Prix minimum accepté = le plus haut entre « prix de référence (promo sinon net) −
  // remise maximale autorisée » (règles de app/js/erp-prix.js) et le « prix de vente minimum HT » de la fiche produit (p.prix_min).
  // En dessous : impossible sur le téléphone (sur le PC : accord de Farid).
  const plancherPrix = (p, qte = 1) => { if (!p) return 0; const ref = prixReference(p); return rond2(Math.max(ref ? ref * (1 - remiseAutorisee(p, qte) / 100) : 0, +p.prix_min || 0)); };
  const prixClientDe = (tiersId, prodId) => ((S.crm && S.crm.prixClients) || []).find((x) => x.tiers === tiersId && x.produit === prodId) || null;
  function produitsDuClient(tiersId, docs) {
    const m = new Map(); const ajoute = (id, desc) => { if (!m.has(id)) m.set(id, { id, desc: desc || '', qteCmd: 0, nbDevis: 0, dernier: null }); return m.get(id); };
    [...docs].reverse().forEach((d) => (d.lignes || []).forEach((l) => { if (!l.produit) return; const x = ajoute(l.produit, l.desc);
      if (d._k === 'commandes' && d.etat !== 'brouillon') x.qteCmd += +l.qte || 0; if (d._k === 'propositions') x.nbDevis += 1;
      x.dernier = { pu: rond2((+l.pu || 0) * (1 - (+l.remise || 0) / 100)), ref: d.ref, date: d.date }; if (l.desc) x.desc = l.desc; }));
    ((S.crm && S.crm.prixClients) || []).filter((x) => x.tiers === tiersId).forEach((x) => { ajoute(x.produit).prixClient = x; });
    m.forEach((x) => { if (!x.prixClient) x.prixClient = prixClientDe(tiersId, x.id); });
    return [...m.values()].sort((a, b) => (b.qteCmd - a.qteCmd) || String((b.dernier || {}).date || '').localeCompare(String((a.dernier || {}).date || '')));
  }
  function ligneProduitClient(x) {
    const p = S.produitsCache[x.id]; const nom = (p && (p.libelle || p.ref)) || x.desc || 'Produit';
    const infos = [p && p.ref, x.qteCmd ? `${x.qteCmd.toLocaleString('fr-FR')} commandé${x.qteCmd > 1 ? 's' : ''}` : '', x.nbDevis ? `${x.nbDevis} proposition${x.nbDevis > 1 ? 's' : ''} commerciale${x.nbDevis > 1 ? 's' : ''}` : '', x.dernier ? `dernier prix ${euros(x.dernier.pu)}` : ''].filter(Boolean).join(' · ');
    return `<button type="button" class="conv" data-prix-client="${esc(x.id)}">${p ? imageProduit(p, 44) : `<span class="rond">${ico('stock', 18)}</span>`}<span class="txt"><b>${esc(nom)}</b><small>${esc(infos)}</small></span><span class="droite">${x.prixClient ? `<span class="etat ok">Prix client ${euros(x.prixClient.pu)}</span>` : '<small>Prix client ›</small>'}</span></button>`;
  }
  // Feuille « Prix client » : choisir le produit (si besoin), voir prix net / promo / remise max / prix minimum, saisir le prix.
  async function feuillePrixClient(prodId) {
    const t = tiersDe(S.client); if (!t) return;
    if (!prodId) {
      ouvrirFeuille(`<h3>Prix client · ${esc(t.nom)}</h3><label class="recherche">${ico('cherche', 18)}<input type="search" data-pxc-recherche placeholder="Réf., libellé, code-barres…" aria-label="Chercher un produit"></label>
        <div class="liste-feuille" data-pxc-res><p class="vide">Tapez au moins 2 caractères.</p></div><button class="btn-verre" type="button" data-fermer>Annuler</button>`);
      return;
    }
    let p = S.produitsCache[prodId];
    if (!p) { try { const { data } = await sb.from('crm_produits').select('id,data').eq('id', prodId).maybeSingle(); if (data && data.data) { p = data.data; S.produitsCache[p.id] = p; } } catch { /* */ } }
    if (!p) { toast('Produit introuvable dans le catalogue.'); return; }
    const pxc = prixClientDe(t.id, p.id); const net = prixNet(p); const min = plancherPrix(p, 1);
    ouvrirFeuille(`<h3>Prix client · ${esc(t.nom)}</h3>
      <div class="pxc-produit">${imageProduit(p, 56)}<div><b>${esc(p.libelle || p.ref)}</b><small>${esc([p.ref, p.marque].filter(Boolean).join(' · '))}</small></div></div>
      <dl class="conditions"><dt>Prix net HT</dt><dd>${euros(net)}</dd>${promoActive(p) ? `<dt>Prix promo HT</dt><dd>${euros(+p.prix_promo)}</dd>` : ''}<dt>Remise max autorisée</dt><dd>${pc(remiseMaxUnite(p))}</dd>${+p.prix_min > 0 ? `<dt>Prix de vente minimum (fiche)</dt><dd>${euros(+p.prix_min)}</dd>` : ''}<dt class="fort">Prix minimum accepté HT</dt><dd class="fort">${euros(min)}</dd>${pxc ? `<dt>Prix client actuel</dt><dd>${euros(pxc.pu)}${pxc.depuis ? ` <small>(depuis le ${new Date(pxc.depuis + 'T12:00:00').toLocaleDateString('fr-FR')})</small>` : ''}</dd>` : ''}</dl>
      <form class="form-tiers" data-form-pxc="${esc(p.id)}" data-min="${min}">
        <label class="champ">Prix client HT (€)<input name="pu" type="number" inputmode="decimal" min="${min}" step="0.01" required value="${pxc ? pxc.pu : ''}" placeholder="${esc(String(net).replace('.', ','))}" data-pxc-prix></label>
        <p class="aide" data-pxc-info>${net ? 'Remise sur le prix net : —' : ''}</p>
        <p class="erreur-remise" data-pxc-erreur hidden>Prix inférieur au minimum accepté (${euros(min)}) : impossible. Au-delà, l’accord de Farid se fait sur le PC.</p>
        <button class="btn-metal" type="submit">${pxc ? 'Modifier le prix client' : 'Enregistrer le prix client'}</button>
        ${pxc ? '<button class="btn-verre danger" type="button" data-pxc-supprimer>Supprimer ce prix client</button>' : ''}
        <button class="btn-verre" type="button" data-fermer>Annuler</button></form>`);
    majPrixClient();
  }
  function majPrixClient() {
    const f = app.querySelector('[data-form-pxc]'); if (!f) return; const p = S.produitsCache[f.dataset.formPxc]; const min = +f.dataset.min || 0; const net = prixNet(p);
    const v = parseFloat(String(f.pu.value).replace(',', '.')); const ok = Number.isFinite(v) && v > 0; const trop = ok && v < min - 0.005;
    f.querySelector('[data-pxc-erreur]').hidden = !trop; f.pu.classList.toggle('trop', trop); f.querySelector('[type=submit]').disabled = !ok || trop;
    const i = f.querySelector('[data-pxc-info]'); if (i && net) i.textContent = ok ? `Remise sur le prix net : ${pc(Math.max(0, (1 - v / net) * 100))}${v > net ? ' (au-dessus du prix net)' : ''}` : 'Remise sur le prix net : —';
  }
  let minuteurPxc = null;
  let numPxc = 0;
  function chercherPrixClient(q) {
    clearTimeout(minuteurPxc); const z = app.querySelector('[data-pxc-res]'); if (!z) return;
    if (String(q).trim().length < 2) { z.innerHTML = '<p class="vide">Tapez au moins 2 caractères.</p>'; return; }
    const num = ++numPxc;
    minuteurPxc = setTimeout(async () => { let l = []; try { l = await chercherProduits(q, 30); } catch (e) { if (num === numPxc) z.innerHTML = `<p class="vide">${esc(e.message)}</p>`; return; }
      if (num !== numPxc) return; // réponse d'une recherche déjà dépassée
      const z2 = app.querySelector('[data-pxc-res]'); if (!z2) return; const t = tiersDe(S.client);
      z2.innerHTML = l.length ? l.map((p) => { const x = t && prixClientDe(t.id, p.id); return `<button type="button" class="conv" data-pxc-choisir="${esc(p.id)}">${imageProduit(p, 40)}<span class="txt"><b>${esc(p.libelle || p.ref)}</b><small>${esc([p.ref, `net ${euros(prixNet(p))}`, `min ${euros(plancherPrix(p))}`].filter(Boolean).join(' · '))}</small></span><span class="droite">${x ? `<span class="etat ok">${euros(x.pu)}</span>` : '›'}</span></button>`; }).join('') : '<p class="vide">Aucun produit trouvé.</p>'; }, 300);
  }
  // Écrit dans crm/crm.json comme le PC (relecture avant envoi, _rev / _parent, événement crm pour que les PC relisent).
  // 18/12/2026 : écritures en cours comptées (S.ecritures) : la mise à jour automatique attend qu'elles soient finies.
  // 18/12/2026 (« sur l'inventaire, quand je scanne une nouvelle réf ça supprime celle d'avant ») : deux enregistrements
  // lancés coup sur coup (douchette rapide) lisaient la même version et le 2e écrasait le 1er. Les écritures passent
  // maintenant une par une (file d'attente), et chaque envoi est vérifié après coup (verifierEnvoiCRM).
  // 18/12/2026 (« quand on est 3 sur l'inventaire ça bug, même pas sur les mêmes rayons ») : les 3 téléphones écrivent le
  // MÊME fichier crm.json (≈ 1,6 Mo) ; à 4 essais rapprochés, l'enregistrement abandonnait (« le CRM change en ce moment »).
  // Maintenant 12 essais, avec une attente au hasard qui grandit (les postes ne se recroisent pas au même instant).
  const pauseCRM = (essai) => new Promise((ok) => setTimeout(ok, 200 + Math.random() * 700 * Math.min(essai, 5)));
  let fileCRM = Promise.resolve();
  async function modifierCRM(maj) {
    S.ecritures = (S.ecritures || 0) + 1;
    const tour = fileCRM.then(() => modifierCRM1(maj)); fileCRM = tour.catch(() => {});
    try { return await tour; } finally { S.ecritures--; }
  }
  // Un autre poste a pu enregistrer au même instant par-dessus notre version (sa version ne part pas de la nôtre) :
  // false → la modification est refaite sur la nouvelle version au lieu d'être perdue.
  // 22/12/2026 : l'envoi d'un PC commencé juste avant le nôtre peut arriver APRÈS cette vérification (connexion lente) et effacer
  // notre saisie sans message → 2e vérification 1,5 s plus tard (ecraseApres). enFond : l'appelant la fait lui-même, sans attendre.
  async function verifierEnvoiCRM(rev, parent, enFond) {
    await new Promise((ok) => setTimeout(ok, 350));
    const { data: b3 } = await sb.storage.from('donnees-fmd').download('crm/crm.json'); if (!b3) return true;
    try { if (contient(JSON.parse(await b3.text()), rev, parent) !== true) return false; } catch { return true; }
    return enFond ? true : !(await ecraseApres(rev, parent, 1500));
  }
  // Nouvelle version de crm.json : _parent = celle dont elle part, _lignee = les 20 dernières qu'elle contient (comme js/erp-nuage.js).
  function marquerVersion(db) {
    const rev = db._rev || null; const avant = Array.isArray(db._lignee) && db._lignee[0] === db._parent ? db._lignee : [db._parent];
    db._lignee = [...new Set([rev, ...avant])].filter(Boolean).slice(0, 20); db._parent = rev;
    db._rev = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }
  // La version en ligne v contient-elle la nôtre ? true / false (écrasée, certain) / null (impossible à dire).
  function contient(v, rev, parent) {
    if (v._rev === rev || v._parent === rev) return true;
    if ((v._parent || null) === (parent || null)) return false;
    if (Array.isArray(v._lignee) && v._lignee[0] === v._parent) { if (v._lignee.includes(rev)) return true; if (parent && v._lignee.includes(parent)) return false; }
    return null;
  }
  async function ecraseApres(rev, parent, ms) {
    await new Promise((ok) => setTimeout(ok, ms));
    try {
      const { data } = await sb.storage.from('donnees-fmd').download('crm/crm.json'); if (!data) return false;
      return contient(JSON.parse(await data.text()), rev, parent) === false;
    } catch { return false; }
  }
  async function modifierCRM1(maj) {
    for (let essai = 0; essai < 12; essai++) {
      if (essai) await pauseCRM(essai);
      const { data: blob, error } = await sb.storage.from('donnees-fmd').download('crm/crm.json'); if (error || !blob) throw new Error('CRM illisible (' + ((error && error.message) || 'vide') + ')');
      const db = JSON.parse(await blob.text()); const rev = db._rev; ['evenements', 'prixClients', 'tiers'].forEach((k) => { if (!Array.isArray(db[k])) db[k] = []; });
      const r = maj(db); if (db.evenements.length > 600) db.evenements.length = 600;
      marquerVersion(db);
      const { data: b2 } = await sb.storage.from('donnees-fmd').download('crm/crm.json');
      if (b2) { try { if (JSON.parse(await b2.text())._rev !== rev) continue; } catch { /* relu au prochain essai */ } }
      const { error: e2 } = await sb.storage.from('donnees-fmd').upload('crm/crm.json', new Blob([JSON.stringify(db)], { type: 'application/json' }), { upsert: true, contentType: 'application/json', cacheControl: '0' });
      if (e2) throw new Error(e2.message);
      if (!(await verifierEnvoiCRM(db._rev, rev, true))) continue;
      try { await sb.from('evenements').insert({ module: 'crm', cle: 'donnees', poste: 'mobile-' + moi() }); } catch { /* les PC relisent toutes les minutes */ }
      // Dernière vérification sans faire attendre l'utilisateur : écrasée → la modification est refaite sur la nouvelle version.
      S.ecritures = (S.ecritures || 0) + 1;
      ecraseApres(db._rev, rev, 1500).then((perdu) => (perdu ? modifierCRM(maj) : null)).catch((e) => console.warn('CRM : reprise impossible', e)).finally(() => { S.ecritures--; });
      S.crm = db; return r;
    }
    throw new Error('le CRM change en ce moment sur un autre poste, réessayez dans quelques secondes');
  }
  async function enregistrerPrixClient(tiersId, prodId, pu) {
    const p = S.produitsCache[prodId]; const min = plancherPrix(p, 1); if (!(pu > 0)) throw new Error('prix invalide');
    if (pu < min - 0.005) throw new Error(`prix inférieur au minimum accepté (${euros(min)})`);
    const auteur = nomDe(S.profil); const maintenant = new Date().toISOString();
    return modifierCRM((db) => {
      db.prixClients = db.prixClients.filter((x) => !(x.tiers === tiersId && x.produit === prodId));
      if (pu != null) { const pa = prixRevient(p); db.prixClients.push({ id: 'px' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), tiers: tiersId, produit: prodId, pu: rond2(pu), depuis: aujISO(), par: auteur, ...(pa > 0 && pu > 0 ? { pa, coef: Math.round((rond2(pu) / pa) * 10000) / 10000 } : {}) }); } // coef : suit le prix d'achat (18/12/2026)
      db.evenements.unshift({ id: 'ev' + Date.now().toString(36), d: maintenant, par: auteur, tiers: tiersId, objet: { type: 'produit', id: prodId }, titre: `Prix client ajouté pour ${(p && p.ref) || 'un produit'} : ${euros(rond2(pu))} HT (téléphone)`, texte: '', type: 'auto' });
    });
  }
  async function supprimerPrixClient(tiersId, prodId) {
    const p = S.produitsCache[prodId]; const auteur = nomDe(S.profil);
    return modifierCRM((db) => { db.prixClients = db.prixClients.filter((x) => !(x.tiers === tiersId && x.produit === prodId));
      db.evenements.unshift({ id: 'ev' + Date.now().toString(36), d: new Date().toISOString(), par: auteur, tiers: tiersId, objet: { type: 'produit', id: prodId }, titre: `Prix client supprimé pour ${(p && p.ref) || 'un produit'} (téléphone)`, texte: '', type: 'auto' }); });
  }
  function feuilleDocsClient() {
    const t = tiersDe(S.client); if (!t) return; const db = S.crm;
    const docs = [...(db.propositions || []).map((d) => ({ ...d, _t: 'Proposition commerciale', _k: 'propositions' })), ...(db.commandes || []).map((d) => ({ ...d, _t: 'Commande', _k: 'commandes' })), ...(db.factures || []).map((d) => ({ ...d, _t: 'Facture', _k: 'factures', etat: d.payee ? 'payee' : 'impayee' }))]
      .filter((d) => d.tiers === t.id); docs.splice(0, docs.length, ...window.FMDERP.triDocs(docs)); // date puis n°, comme le PC (18/12/2026)
    ouvrirFeuille(`<h3>Documents de ${esc(t.nom)}</h3><div class="liste-feuille">${docs.map((d) => { const e = ETAT_DOC_TXT(d); return `<button type="button" class="conv" data-voir-doc="${esc(d._k)}:${esc(d.id)}"><span class="txt"><b>${esc(d.ref)}</b><small>${d.date ? new Date(d.date + 'T12:00:00').toLocaleDateString('fr-FR') : ''} · ${esc(d._t)} · ${euros(htD(d))} HT</small></span><span class="etat ${e[1]}">${esc(e[0])}</span></button>`; }).join('')}</div><button class="btn-verre" type="button" data-fermer>Fermer</button>`);
  }

  // ---------- stock (produits : table crm_produits) ----------
  const prixNet = (p) => +((p && p.prix) || [])[0] || 0;
  const emplacements = (p) => (p.emplacements3d || []).filter((e) => e && e.rayon).map((e) => `${e.rayon} · niv. ${e.niveau || 1} · case ${e.case || 1}${e.qte ? ` (${e.qte})` : ''}`);
  const imageProduit = (p, t = 64) => (p.image && /^(data:image|https:)/.test(p.image) ? `<img src="${esc(p.image)}" alt="" data-zoom="${esc(p.image)}" title="Voir la photo en grand" style="width:${t}px;height:${t}px;object-fit:contain;border-radius:14px;background:#fff">` : `<span style="width:${t}px;height:${t}px;flex:none;border-radius:14px;background:radial-gradient(120% 90% at 50% 15%,#fff,#f3ece7 45%,#d9cbc2);display:grid;place-items:center;color:#6F4A3C">${ico('stock', Math.round(t / 2.6))}</span>`);
  // Photo produit en grand (16/12/2026, demande : « je veux pouvoir visualiser la photo produit en grand quand je clique sur
  // la photo ») : toucher une photo (cartes du devis, panier, page article, page d'un document, stock) = plein écran sur fond
  // noir ; toucher n'importe où, la croix ou Échap = fermer.
  function photoEnGrand(src, titre) {
    if (!src) return; const f = document.createElement('div'); f.className = 'photo-grand'; f.setAttribute('role', 'dialog'); f.setAttribute('aria-modal', 'true'); f.setAttribute('aria-label', 'Photo en grand');
    f.innerHTML = `<button type="button" class="photo-grand-x" aria-label="Fermer">×</button><img src="${esc(src)}" alt="${esc(titre || 'Photo du produit')}">${titre ? `<p>${esc(titre)}</p>` : ''}`;
    const fin = () => { document.removeEventListener('keydown', ech, true); f.remove(); };
    const ech = (e) => { if (e.key === 'Escape') { e.preventDefault(); fin(); } };
    f.addEventListener('click', fin); document.addEventListener('keydown', ech, true); document.body.appendChild(f);
  }
  // ---------- Photo proposée pour les articles sans photo (14/12/2026) ----------
  // Demande : « pour tous les autres articles trouve une photo et lorsque je vais sur l'article pour la 1re fois demande-moi
  // si la photo correspond bien à l'article pour la sauvegarder ou non ». À l'ouverture d'un article sans photo (fiche du
  // Stock, page Article du devis), la fonction serveur « photo-article » (supabase/functions/photo-article) cherche des
  // images ; l'utilisateur répond Oui (photo écrite dans la fiche) / Autre photo / Aucune (« photo_verifiee » = non : on ne
  // redemande plus). Propositions gardées 30 jours sur l'appareil pour ne pas repayer la recherche.
  const PH = {}; // id → { etat: 'cherche' | 'choix' | 'fin' | 'erreur' | 'enreg', l: [propositions], i, err }
  let photoSansCle = false; // clé « brave » absente (Paramètres › Clés API) : on ne cherche plus pendant cette session
  const aPhoto = (p) => !!(p && p.image && /^(data:image|https:)/.test(p.image));
  const propPC = (p) => !!(p && p.photo_proposee && p.photo_proposee.url); // photo trouvée d'avance (outils/catalogue/photos.py), aussi à valider sur PC
  const photoAProposer = (p) => !!p && !aPhoto(p) && !p.photo_verifiee && (propPC(p) || (!photoSansCle && !!(p.ref || p.libelle)));
  const domaine = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
  function blocPhoto(p) { return p && (photoAProposer(p) || PH[p.id]) ? `<div class="photo-prop" data-photo-prop="${esc(p.id)}">${contenuPhoto(p)}</div>` : ''; }
  function contenuPhoto(p) {
    const st = PH[p.id];
    if (!st || st.etat === 'cherche') return `<p class="photo-prop-txt">${ico('photo', 18)} Recherche d’une photo pour cet article…</p>`;
    if (st.etat === 'enreg') return `<p class="photo-prop-txt">Enregistrement…</p>`;
    if (st.etat === 'erreur') return `<p class="photo-prop-txt">Recherche de photo impossible (${esc(st.err || 'erreur')}).</p><div class="photo-prop-btns"><button type="button" class="btn-verre petit" data-photo-reessayer="${esc(p.id)}">Réessayer</button></div>`;
    if (st.etat === 'fin' || !st.l[st.i]) return `<p class="photo-prop-txt">${st.l.length ? 'Plus d’autre photo proposée.' : 'Aucune photo trouvée pour cet article.'}</p><div class="photo-prop-btns">${st.l.length ? `<button type="button" class="btn-verre petit" data-photo-revoir="${esc(p.id)}">Revoir les photos</button>` : ''}<button type="button" class="btn-verre petit" data-photo-aucune="${esc(p.id)}">Ne plus demander</button></div>`;
    const c = st.l[st.i];
    return `<b class="photo-prop-q">Cette photo correspond-elle bien à l’article ?</b>
      <div class="photo-prop-img"><img src="${esc(c.vignette || c.image)}" alt="Photo proposée" referrerpolicy="no-referrer" data-photo-cand="${esc(p.id)}"></div>
      <small class="photo-prop-src">${st.i + 1} / ${st.l.length}${domaine(c.page || c.image) ? ' · ' + esc(domaine(c.page || c.image)) : ''}${c.titre ? ' · ' + esc(c.titre) : ''}</small>
      <div class="photo-prop-btns"><button type="button" class="btn-metal" data-photo-oui="${esc(p.id)}">Oui, enregistrer</button><button type="button" class="btn-verre" data-photo-autre="${esc(p.id)}">Autre photo</button></div>
      <button type="button" class="lien-tout" data-photo-aucune="${esc(p.id)}">Aucune ne correspond (ne plus demander)</button>`;
  }
  function majPhoto(id) {
    const p = S.produitsCache[id];
    app.querySelectorAll('[data-photo-prop]').forEach((el) => { if (el.dataset.photoProp !== String(id)) return; const h = p && (photoAProposer(p) || PH[id]) ? contenuPhoto(p) : ''; if (h) el.innerHTML = h; else el.remove(); });
  }
  async function lancerPhoto(id) {
    const p = S.produitsCache[id]; if (!photoAProposer(p) || (PH[id] && PH[id].etat !== 'erreur')) return;
    if (propPC(p)) { const x = p.photo_proposee; PH[id] = { etat: 'choix', l: [{ image: x.url, vignette: x.url, page: x.page || '', titre: x.source || '' }], i: 0 }; majPhoto(id); return; }
    try { const c = JSON.parse(localStorage.getItem('fmd-photo-' + id) || 'null'); if (c && Array.isArray(c.l) && Date.now() - c.t < 30 * 864e5) { PH[id] = { etat: c.l.length ? 'choix' : 'fin', l: c.l, i: 0 }; majPhoto(id); return; } } catch { /* pas de mémoire */ }
    PH[id] = { etat: 'cherche', l: [], i: 0 }; majPhoto(id);
    try {
      const { data, error } = await sb.functions.invoke('photo-article', { body: { marque: p.marque || '', ref: p.ref || '', libelle: p.libelle || '' } });
      if (error) throw new Error(error.message || 'serveur');
      if (data && data.erreur === 'cle') { photoSansCle = true; delete PH[id]; majPhoto(id); return; }
      if (data && data.erreur) throw new Error(data.erreur === 'quota' ? 'quota de recherche atteint' : 'service de recherche');
      const l = ((data && data.propositions) || []).filter((x) => x && /^https:/.test(x.vignette || x.image));
      PH[id] = { etat: l.length ? 'choix' : 'fin', l, i: 0 };
      try { localStorage.setItem('fmd-photo-' + id, JSON.stringify({ t: Date.now(), l })); } catch { /* plein */ }
    } catch (e) { PH[id] = { etat: 'erreur', l: [], i: 0, err: e.message || String(e) }; }
    majPhoto(id);
  }
  // L'image d'origine (site du fabricant / marchand) s'affiche-t-elle ? Sinon on garde la vignette du moteur de recherche.
  const imageChargeable = (u) => new Promise((ok) => { if (!/^https:/.test(u || '')) { ok(false); return; } const i = new Image(); i.referrerPolicy = 'no-referrer'; const m = setTimeout(() => ok(false), 8000); i.onload = () => { clearTimeout(m); ok(i.naturalWidth > 1); }; i.onerror = () => { clearTimeout(m); ok(false); }; i.src = u; });
  async function enregistrerPhoto(id, choix) { // choix = proposition retenue, ou null = « aucune ne correspond »
    const st = PH[id] || { l: [], i: 0 }; const avant = st.etat; st.etat = 'enreg'; PH[id] = st; majPhoto(id);
    try {
      let url = '';
      if (choix) { url = (await imageChargeable(choix.image)) ? choix.image : (await imageChargeable(choix.vignette)) ? choix.vignette : ''; if (!url) throw new Error('cette photo ne se charge pas, choisissez-en une autre'); }
      const { data, error } = await sb.from('crm_produits').select('id,data').eq('id', id).maybeSingle();
      if (error) throw error; if (!data || !data.data) throw new Error('article introuvable');
      const frais = data.data; let neuf = frais;
      if (!aPhoto(frais) && !frais.photo_verifiee) { // un collègue a pu répondre entre-temps : on ne réécrit pas
        neuf = { ...frais, ...(choix ? { image: url } : {}), photo_proposee: undefined, photo_verifiee: { etat: choix ? 'oui' : 'non', le: new Date().toISOString(), par: nomDe(S.profil), source: choix ? (choix.page || choix.image) : '' }, modifie: new Date().toISOString() };
        const { error: e2 } = await sb.from('crm_produits').update({ data: neuf, poste: 'mobile-' + moi() }).eq('id', id);
        if (e2) throw e2;
        try { await sb.from('evenements').insert({ module: 'crm', cle: 'produits', poste: 'mobile-' + moi() }); } catch { /* les PC relisent toutes les minutes */ }
      }
      S.produitsCache[id] = neuf; if (Array.isArray(S.produits)) S.produits = S.produits.map((x) => (x && String(x.id) === String(id) ? neuf : x));
      delete PH[id]; try { localStorage.removeItem('fmd-photo-' + id); } catch { /* */ }
      toast(choix ? 'Photo enregistrée sur la fiche de l’article.' : 'Compris : plus de proposition pour cet article.');
      rendre(true);
    } catch (e) { st.etat = avant === 'enreg' ? 'choix' : avant; majPhoto(id); toast('Photo : ' + (e.message || e)); }
  }
  // Clics des boutons de la question (renvoie true si le clic est traité)
  function clicPhoto(t) {
    const b = t.closest('[data-photo-oui],[data-photo-autre],[data-photo-aucune],[data-photo-revoir],[data-photo-reessayer]'); if (!b) return false;
    const d = b.dataset; const id = d.photoOui || d.photoAutre || d.photoAucune || d.photoRevoir || d.photoReessayer; const st = PH[id];
    if (d.photoOui !== undefined && st && st.l[st.i]) enregistrerPhoto(id, st.l[st.i]);
    else if (d.photoAutre !== undefined && st) { st.i += 1; if (st.i >= st.l.length) st.etat = 'fin'; majPhoto(id); }
    else if (d.photoRevoir !== undefined && st) { st.i = 0; st.etat = 'choix'; majPhoto(id); }
    else if (d.photoAucune !== undefined) enregistrerPhoto(id, null);
    else if (d.photoReessayer !== undefined) lancerPhoto(id);
    return true;
  }
  // Vignette proposée qui ne s'affiche pas : on passe à la suivante sans rien demander
  app.addEventListener('error', (e) => { const im = e.target; if (!im || !im.matches || !im.matches('img[data-photo-cand]')) return; const id = im.dataset.photoCand; const st = PH[id]; if (!st || st.etat !== 'choix') return; st.l.splice(st.i, 1); if (st.i >= st.l.length) st.etat = 'fin'; majPhoto(id); }, true);
  // Familles du devis (puces de la maquette) → catégories de l'arborescence du PC (app/js/erp-arbo.js)
  const FAMILLES_DEVIS = [['tout', 'Tout'], ['fixation', 'Fixation', ['visserie']], ['outillage', 'Outillage', ['outillage', 'electroportatif']], ['chimie', 'Chimie', ['collage', 'masquage']], ['genie', 'Génie climatique', ['genie_climatique']], ['vendus', 'Les + vendus'], ['historique', 'Historique']];
  // Rayons en images, comme la boutique (22/12/2026, demande : « j'aimerais que la recherche de produits sur le CRM tablette soit
  // à peu près pareille que sur la boutique, pour que ce soit visuel ») : tuiles faites par js/rayons-visuels.js (commun avec le
  // PC), produits lus par la fonction crm_produits_rayon et comptés dans crm_rayons_nombre (infra/vps/rangement/rayons.sql).
  // Famille choisie = « r:rayon/famille/sous-famille » dans S.stkCat ou S.devisCat. Serveur sans ces fonctions : anciennes puces.
  const RV = () => (window.FMDERP && window.FMDERP.rayonsVisuels) || null;
  const choixRayon = (f) => (String(f || '').startsWith('r:') ? RV().lireCle(f.slice(2)) : null);
  const RAY = { lignes: null, etat: '', le: 0 };
  function rayonsPrets() {
    if (!RV() || !S.crm || !Array.isArray(S.crm.arbo) || !S.crm.arbo.length) return false;
    if (RAY.etat !== 'charge' && Date.now() - RAY.le > (RAY.etat === 'ok' ? 600000 : 60000)) { const avant = RAY.etat; RAY.le = Date.now(); if (avant !== 'ok') RAY.etat = 'charge';
      sb.from('crm_rayons_nombre').select('categorie,souscat,soussouscat,nombre,en_stock').limit(2000).then(({ data, error }) => { if (!error && data && data.length) { RAY.lignes = data; RAY.etat = 'ok'; } else if (avant !== 'ok') RAY.etat = 'absent'; })
        .catch(() => { if (avant !== 'ok') RAY.etat = 'absent'; }).then(() => { if (avant !== 'ok' && (S.route === 'stock' || S.route === 'devis')) rendre(true); }); }
    return RAY.etat === 'ok';
  }
  const nombresRayons = (enStock) => RV().compterLignes(RAY.lignes || [], enStock);
  // Une page de produits d'un rayon : en stock d'abord, puis avec photo ; « apres » = dernier produit de la page précédente.
  async function pageRayon(x, enStock, apres, nb) {
    const { data, error } = await sb.rpc('crm_produits_rayon', { cat: x.cat, sous: x.sous || null, ssous: x.ssous || null, en_stock: !!enStock, apres_rang: apres ? apres.rang : null, apres_id: apres ? apres.id : null, nb });
    if (error) throw new Error(error.message);
    const l = data || []; const items = l.map((y) => y.data).filter((p) => p && p.id); items.forEach((p) => { S.produitsCache[p.id] = p; });
    const d = l[l.length - 1]; return { items, suite: l.length === nb ? { rang: d.rang, id: d.id } : null };
  }
  // Puces + tuiles au-dessus des produits (Catalogue › Produits, et étape Produits d'une proposition ou d'une commande)
  function blocRayons(cat, puces, attr, enStock, cherche) {
    const x = choixRayon(cat); const tuiles = cat === 'tout' || x;
    return `<div class="puces" role="group" aria-label="Familles"><button type="button" ${attr}="tout" class="${tuiles ? 'actif' : ''}">Rayons</button>${puces.map(([k, n]) => `<button type="button" ${attr}="${k}" class="${cat === k ? 'actif' : ''}">${n}</button>`).join('')}</div>
      ${tuiles && (x || !cherche) ? RV().html(S.crm.arbo, x, nombresRayons(enStock), 'rayons/', cherche) : ''}`;
  }
  // Toucher une tuile, une sous-famille ou le fil « Tous les rayons ›… »
  function clicRayon(t) {
    const b = t.closest('[data-ray]'); if (!b || (S.route !== 'stock' && S.route !== 'devis')) return false;
    const f = b.dataset.ray ? 'r:' + b.dataset.ray : 'tout'; S.produits = []; S.produitsCharges = false;
    if (S.route === 'stock') { S.stkCat = f; S.stkPage = 0; S.stkListe = null; } else { S.devisCat = f; lancerRechercheStock(); }
    rendre(true); const z = app.querySelector('.ray-zone'); if (z && z.getBoundingClientRect().top < 0) z.scrollIntoView({ block: 'start' }); return true;
  }
  async function suiteRayon() {
    const f = S.devisCat; const x = choixRayon(f); if (!x || !S.devisSuite || S.devisAttend) return; S.devisAttend = true;
    try { const r = await pageRayon(x, false, S.devisSuite, 40); if (S.devisCat === f && !S.rechStock.trim()) { S.produits = S.produits.concat(r.items); S.devisSuite = r.suite; } } catch (e) { toast('Catalogue : ' + e.message); }
    S.devisAttend = false; if (S.route === 'devis') rendre(true);
  }
  const plusVendus = () => { const n = {}; const rendu = FD().quantitesRendues(S.crm || {}); FD().ventes(S.crm || {}).filter((c) => c.etat !== 'brouillon' && c.etat !== 'annulee').forEach((c) => (c.lignes || []).forEach((l) => { if (l.produit) n[l.produit] = (n[l.produit] || 0) + FD().qteVendue(rendu, l); }));
    return Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, 60); };
  // Historique du client (15/12/2026, demande : « un filtre Historique propre à chaque client : tous les articles qu'il a déjà
  // pris et à quel prix ») : commandes validées + factures (dont l'historique importé), avoirs exclus. Par article : quantité
  // totale, dernier prix unitaire HT payé (remise déduite) et sa date. Les factures issues d'une commande ne recomptent pas la quantité.
  function historiqueClient(tiersId) {
    const h = {}; if (!tiersId) return h; const db = S.crm || {}; const rendu = FD().quantitesRendues(db); // articles repris en avoir déduits (24/12/2026)
    const docs = [...(db.commandes || []).filter((c) => c.tiers === tiersId && c.etat !== 'brouillon' && c.etat !== 'annulee').map((c) => ({ d: c, compte: true })),
      ...(db.factures || []).filter((f) => f.tiers === tiersId && !f.avoir && f.etat !== 'brouillon').map((f) => ({ d: f, compte: !(f.liens || []).length && !f.origine }))];
    docs.forEach(({ d, compte }) => (d.lignes || []).forEach((l) => { if (!l.produit) return; const x = h[l.produit] || (h[l.produit] = { qte: 0, pu: 0, date: '' });
      if (compte) x.qte += FD().qteVendue(rendu, l); const dt = String(d.date || ''); if (dt >= x.date) { x.date = dt; x.pu = rond2((+l.pu || 0) * (1 - (+l.remise || 0) / 100)); } }));
    return h;
  }
  async function chercherProduits(q, limite = 60, famille = 'tout') {
    const propre = String(q || '').replace(/[,()*%\\]/g, ' ').trim();
    const ry = choixRayon(famille);
    if (ry && !propre) { const pg = await pageRayon(ry, false, null, 40); if (S.devisCat === famille) S.devisSuite = pg.suite; return pg.items; }
    if (ry) { S.devisSuite = null; const l = (await rechercheServeur(propre, 200, [ry.cat])) || (await chercherProduits(q, 200)); const g = l.filter((p) => p.en_vente !== false && RV().dans(p, ry)); g.forEach((p) => { S.produitsCache[p.id] = p; }); return g.slice(0, Math.max(limite, 60)); }
    let r = sb.from('crm_produits').select('id,data').eq('supprime', false).limit(limite);
    const fam = FAMILLES_DEVIS.find((x) => x[0] === famille); let ordre = null;
    if (fam && fam[2]) r = r.in('data->>categorie', fam[2]);
    if (famille === 'vendus') { ordre = plusVendus(); if (!ordre.length) return []; r = r.in('id', ordre); }
    if (famille === 'historique') { const h = historiqueClient(S.devis && S.devis.tiers); ordre = Object.keys(h).sort((a, b) => h[b].date.localeCompare(h[a].date)).slice(0, 150); if (!ordre.length) return []; r = r.in('id', ordre).limit(150); }
    if (propre && famille !== 'vendus' && famille !== 'historique') {
      const rapide = await rechercheServeur(propre, limite, fam && fam[2]);
      if (rapide) { const l = rapide.filter((p) => p.en_vente !== false); l.forEach((p) => { S.produitsCache[p.id] = p; }); return l; }
    }
    if (propre) r = r.or(`ref.ilike.%${propre}%,ean.ilike.%${propre}%,data->>libelle.ilike.%${propre}%,marque.ilike.%${propre}%`);
    const { data, error } = await r; if (error) throw new Error(error.message);
    const l = (data || []).map((x) => x.data).filter((p) => p && p.id && p.en_vente !== false);
    l.forEach((p) => { S.produitsCache[p.id] = p; }); if (ordre) l.sort((a, b) => ordre.indexOf(a.id) - ordre.indexOf(b.id)); return l;
  }
  // Liste du stock par pages de 20 (15/12/2026, demande : « fais par page de 20 articles ») : sans recherche, la page est lue
  // sur le serveur (count exact + range, triée par référence) pour parcourir TOUT le catalogue ; avec une recherche ou
  // « Les + vendus », les résultats sont découpés par 20 ici.
  const PAGE_STK = 20;
  let jetonListe = 0;
  async function chargerListeStock() {
    const cat = S.stkCat || 'tout'; const q = String(S.rechStock || '').trim(); const page = S.stkPage || 0; const pos = !!S.stkPositif; const cle = [cat, q, page, pos].join('|');
    if (S.stkListe && S.stkListe.cle === cle && S.stkListe.etat !== 'erreur') return;
    const j = ++jetonListe; S.stkListe = { cle, etat: 'charge', items: (S.stkListe && S.stkListe.items) || [], total: (S.stkListe && S.stkListe.total) || 0 };
    if (q) { await new Promise((ok) => setTimeout(ok, 300)); if (j !== jetonListe) return; }
    try {
      let items; let total;
      if (q || cat === 'vendus') { const tous = (await chercherProduits(q, 200, cat)).filter((p) => !pos || (+p.stock || 0) > 0); total = tous.length; items = tous.slice(page * PAGE_STK, page * PAGE_STK + PAGE_STK); }
      else if (choixRayon(cat)) { const x = choixRayon(cat); const cc = cat + (pos ? '+stock' : ''); S.stkCurseurs = S.stkCurseurs || {}; const cur = S.stkCurseurs[cc] || (S.stkCurseurs[cc] = [null]);
        if (page > 0 && !cur[page]) { S.stkPage = 0; S.stkListe = null; return chargerListeStock(); }
        const pg = await pageRayon(x, pos, cur[page], PAGE_STK); items = pg.items; cur[page + 1] = pg.suite; S.stkSuite = !!pg.suite;
        total = Math.max(nombresRayons(pos)[cat.slice(2)] || 0, page * PAGE_STK + items.length); }
      else { // 15/12/2026 (0.4.236) : « count exact » + tri par référence + range() sur les 84 000 fiches = « statement timeout » (bug
        // vu sur la tablette). Pages lues « après le dernier id » (index, comme chargerStatsStock) ; total = nombre de références
        // des statistiques du stock (famille « Tout »), sinon « page suivante » tant qu'une page est pleine.
        const fam = FAMILLES_DEVIS.find((x) => x[0] === cat); const cc = cat + (pos ? '+stock' : ''); const cur = (S.stkCurseurs && S.stkCurseurs[cc]) || (S.stkCurseurs = { ...(S.stkCurseurs || {}), [cc]: [null] })[cc];
        if (page > 0 && cur[page] === undefined) { S.stkPage = 0; S.stkListe = null; return chargerListeStock(); }
        let r = sb.from('crm_produits').select('id,data').eq('supprime', false);
        if (fam && fam[2]) r = r.in('data->>categorie', fam[2]);
        // « En stock seulement » (17/12/2026, demande : « un filtre pour voir que les articles avec stock positif ») :
        // index partiel crm_produits_en_stock (supabase/catalogue-en-stock.sql), sinon la base relit les 84 000 fiches.
        if (pos) r = r.gt('data->stock', 0);
        if (cur[page]) r = r.gt('id', cur[page]);
        const { data, error } = await r.order('id').limit(PAGE_STK); if (error) throw new Error(error.message);
        const brut = (data || []).map((x) => x.data).filter((p) => p && p.id); if (brut.length) cur[page + 1] = (data[data.length - 1] || {}).id;
        items = brut.filter((p) => p.en_vente !== false); items.forEach((p) => { S.produitsCache[p.id] = p; });
        const plein = (data || []).length === PAGE_STK;
        total = cat === 'tout' && !pos && STK.stats && !STK.stats.erreur && STK.stats.refs ? Math.max(STK.stats.refs, page * PAGE_STK + items.length) : page * PAGE_STK + items.length + (plein ? 1 : 0);
        S.stkSuite = plein; }
      if (j !== jetonListe) return; S.stkListe = { cle, etat: 'ok', items, total };
    } catch (e) { if (j !== jetonListe) return; S.stkListe = { cle, etat: 'erreur', items: [], total: 0 }; toast('Catalogue : ' + e.message); }
    if (S.route === 'stock') rendre(true);
  }
  let minuteurStock = null;
  // 21/12/2026 : n° de recherche : une réponse arrivée après une recherche plus récente est ignorée (plus de liste qui
  // « revient en arrière » quand le serveur répond dans le désordre).
  let numRechStock = 0;
  function lancerRechercheStock() {
    clearTimeout(minuteurStock); const num = ++numRechStock;
    minuteurStock = setTimeout(async () => { try { const fam = S.route === 'devis' ? S.devisCat : S.route === 'stock' ? (S.stkCat || 'tout') : 'tout'; const res = await chercherProduits(S.rechStock, S.rechStock ? 60 : 400, fam); if (num !== numRechStock) return; S.produits = res; S.produitsFam = fam; S.produitsCharges = true; } catch (e) { S.produits = []; S.produitsCharges = 'erreur'; toast('Catalogue : ' + e.message); } if (S.route === 'stock' || (S.route === 'devis' && S.devis && S.devis.etape === 2)) rendre(true); }, 300);
  }
  // ---------- page Stock (25/11/2026) : même écran que la maquette tablette — chiffres, magasin 3D / plan, à réapprovisionner,
  // derniers mouvements, puis tout le catalogue. Données : crm_produits (stock, pmp, alerte, emplacements3d) + crm.json
  // (planMagasin, mouvements, achats, livraisonsMagasin). Sur téléphone, les blocs s'empilent dans le même ordre.
  const ECH_PLAN = 0.015, PX0 = 75, PY0 = 150, PX1 = 1245, PY1 = 1915;
  const LARG_MAG = (PX1 - PX0) * ECH_PLAN, PROF_MAG = (PY1 - PY0) * ECH_PLAN;
  const rayonDefaut = (id, x, y, w, h, face, haut = 1.8) => { const ns = face === 'n' || face === 's';
    return { id, x: (x + w / 2 - PX0) * ECH_PLAN - LARG_MAG / 2, z: (y + h / 2 - PY0) * ECH_PLAN - PROF_MAG / 2, rot: { s: 0, n: 180, e: 90, o: -90 }[face], long: (ns ? w : h) * ECH_PLAN, prof: (ns ? h : w) * ECH_PLAN, haut }; };
  // plan d'origine du magasin (même que le module Stock du PC) quand aucun plan n'a été enregistré dans le CRM
  const PLAN_DEFAUT = [['A1', 418, 282, 184, 100, 's'], ['B1', 203, 392, 97, 95, 's'], ['B2', 310, 392, 99, 95, 's'], ['C1', 203, 568, 63, 62, 'n'], ['C2', 275, 568, 133, 62, 'n'],
    ['C3', 417, 568, 85, 62, 'n'], ['C4', 511, 568, 69, 62, 'n'], ['C5', 589, 568, 75, 62, 'n'], ['C6', 203, 638, 133, 75, 's'], ['C7', 344, 638, 158, 75, 's'], ['C8', 511, 638, 153, 75, 's'],
    ['D1', 953, 158, 85, 164, 'o', 2.4], ['D2', 953, 330, 85, 163, 'o', 2.4], ['D3', 953, 502, 85, 233, 'o', 2.4], ['D4', 953, 743, 85, 275, 'o', 2.4], ['E1', 822, 843, 42, 112, 'o', 1.6],
    ['E2', 822, 963, 123, 55, 'n', 1.6], ['F1', 83, 999, 77, 93, 'n'], ['F2', 170, 999, 75, 93, 'n'], ['F3', 255, 999, 93, 93, 'n'], ['F4', 357, 999, 69, 93, 'n'], ['F5', 435, 999, 132, 93, 'n'],
    ['T1', 400, 813, 198, 124, 's', 0.9], ['T2', 942, 1120, 108, 238, 'o', 0.9], ['K1', 577, 1092, 166, 28, 's', 1.05], ['S1', 1150, 170, 80, 270, 'o', 3], ['S2', 1150, 450, 80, 270, 'o', 3],
    ['S3', 1150, 730, 80, 280, 'o', 3], ['P1', 1150, 1420, 80, 220, 'o', 3], ['P2', 1150, 1660, 80, 220, 'o', 3], ['R1', 95, 1570, 420, 55, 's', 2.5], ['R2', 95, 1842, 420, 55, 'n', 2.5]].map((a) => rayonDefaut(...a));
  const planMagasin = () => { const p = S.crm && S.crm.planMagasin; const l = Array.isArray(p) ? p.filter((r) => r && r.id && Number.isFinite(+r.x) && Number.isFinite(+r.z)) : [];
    return (l.length ? l : PLAN_DEFAUT).map((r) => ({ id: String(r.id), nom: r.nom || '', x: +r.x, z: +r.z, rot: +r.rot || 0, long: Math.max(0.2, +r.long || 2), prof: Math.max(0.2, +r.prof || 0.6), haut: Math.max(0.3, +r.haut || 1.8) })); };
  const enAlerte = (p) => +p.alerte > 0 && (+p.stock || 0) < +p.alerte;
  const STK = { stats: null, chargement: false, sel: null, rayon: null, vue: '3d', flux: null };
  try { if (localStorage.getItem('fmd-stock-vue') === 'plan') STK.vue = 'plan'; } catch { /* vue 3D */ }

  // Chiffres sur TOUT le catalogue (pas seulement les 400 produits affichés) : lecture légère, par paquets de 1000.
  async function chargerStatsStock(force) {
    if (STK.chargement || (STK.stats && !force)) return; STK.chargement = true;
    try {
      const l = [];
      // 14/12/2026 : pages lues « après le dernier id » (index) au lieu de range() : avec offset, Postgres relisait toutes les
      // fiches déjà passées (offset 23 000 : 3 s, au-delà : « statement timeout »).
      // 17/12/2026 : plafond de 30 pages (= 30 000 articles) retiré, demande : « pourquoi j'ai que 30000 article sur tablette ? » ;
      // tout le catalogue est lu (84 000 fiches = 85 pages), garde-fou à 500 pages.
      let dernier = null;
      for (let i = 0; i < 500; i++) {
        let r = sb.from('crm_produits').select('id,stock:data->stock,pmp:data->pmp,alerte:data->alerte,ev:data->en_vente,ea:data->en_achat,pv:data->prix->0,pu:data->fournisseurs->0->pu').eq('supprime', false).order('id').limit(1000);
        if (dernier !== null) r = r.gt('id', dernier);
        const { data, error } = await r;
        if (error) throw new Error(error.message); l.push(...(data || [])); if (!data || data.length < 1000) break; dernier = data[data.length - 1].id;
      }
      const prods = l.filter((x) => x.ev !== false);
      const valeur = prods.reduce((s, x) => s + Math.max(0, +x.stock || 0) * (+x.pmp || +x.pu || 0), 0);
      const vente = prods.reduce((s, x) => s + Math.max(0, +x.stock || 0) * (+x.pv || 0), 0);
      // Répartition du catalogue (comme le PC, Espace produits) : en vente / en achat (absent = oui).
      const parts = [['En vente et en achat', (x) => x.ev !== false && x.ea !== false, 'c1'], ['En vente seulement', (x) => x.ev !== false && x.ea === false, 'c2'], ['En achat seulement', (x) => x.ev === false && x.ea !== false, 'c3'], ['Hors vente et hors achat', (x) => x.ev === false && x.ea === false, 'c4']].map(([lib, f, c]) => ({ l: lib, v: l.filter(f).length, c }));
      const bas = prods.filter((x) => +x.alerte > 0 && (+x.stock || 0) < +x.alerte).sort((a, b) => (+a.stock || 0) / +a.alerte - (+b.stock || 0) / +b.alerte);
      // fiches complètes des produits à afficher (à réapprovisionner + derniers mouvements)
      const ids = [...new Set([...bas.slice(0, 12).map((x) => x.id), ...((S.crm && S.crm.mouvements) || []).slice(0, 8).map((m) => m.produit)])].filter((id) => id && !S.produitsCache[id]);
      if (ids.length) { const { data } = await sb.from('crm_produits').select('id,data').in('id', ids); (data || []).forEach((x) => { if (x.data && x.data.id) S.produitsCache[x.data.id] = x.data; }); }
      STK.stats = { valeur, vente, parts, total: l.length, refs: prods.length, bas: bas.map((x) => x.id) };
    } catch (e) { STK.stats = STK.stats || { erreur: e.message }; }
    STK.chargement = false; if (S.route === 'stock') rendre(true);
  }
  const commandesEnRoute = () => { const db = S.crm || {};
    return (db.achats || []).filter((a) => ['commande', 'ar_recu', 'recue_partiel'].includes(a.etat)).length
      + (db.livraisonsMagasin || []).filter((l) => l.sens === 'entrante' && l.statut !== 'livree' && l.statut !== 'annulee').length; };

  // Magasin : vue 3D isométrique (rayons en volumes) ou plan vu de dessus ; les rayons du produit choisi s'allument.
  function dessinMagasin(allumes, choisi) {
    const plan = planMagasin(); const iso = STK.vue === '3d'; const C = Math.cos(Math.PI / 6), SN = 0.5, H = 1.15;
    const P = (x, z, y = 0) => (iso ? [(x - z) * C, (x + z) * SN - y * H] : [x, z]);
    const coins = (r) => { const a = (r.rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), L = r.long / 2, W = r.prof / 2;
      return [[-L, -W], [L, -W], [L, W], [-L, W]].map(([u, v]) => [r.x + u * c - v * s, r.z + u * s + v * c]); };
    const pts = (l) => l.map((p) => p.map((n) => n.toFixed(2)).join(',')).join(' ');
    const sol = [[-LARG_MAG / 2, -PROF_MAG / 2], [LARG_MAG / 2, -PROF_MAG / 2], [LARG_MAG / 2, PROF_MAG / 2], [-LARG_MAG / 2, PROF_MAG / 2]];
    const tous = [...sol.map(([x, z]) => P(x, z)), ...plan.flatMap((r) => coins(r).map(([x, z]) => P(x, z, r.haut)))];
    const mnX = Math.min(...tous.map((p) => p[0])) - 1.2, mxX = Math.max(...tous.map((p) => p[0])) + 1.2, mnY = Math.min(...tous.map((p) => p[1])) - 2.2, mxY = Math.max(...tous.map((p) => p[1])) + 1;
    const ordre = (iso ? [...plan].sort((a, b) => a.x + a.z - (b.x + b.z)) : [...plan]).sort((a, b) => allumes.has(a.id) - allumes.has(b.id)); // le rayon allumé passe devant
    let svg = `<polygon points="${pts(sol.map(([x, z]) => P(x, z)))}" class="mg-sol"/>`; let etiquettes = '';
    for (const r of ordre) {
      const k = coins(r); const on = allumes.has(r.id); const cl = `mg-r${on ? ' on' : ''}${STK.rayon === r.id ? ' choisi' : ''}`;
      let g = '';
      if (iso) {
        for (let i = 0; i < 4; i++) { const a = k[i], b = k[(i + 1) % 4]; const nx = b[1] - a[1], nz = -(b[0] - a[0]); // normale extérieure (sens horaire)
          const cx = (a[0] + b[0]) / 2 - r.x, cz = (a[1] + b[1]) / 2 - r.z; const sens = nx * cx + nz * cz > 0 ? 1 : -1;
          if ((nx + nz) * sens > 0) g += `<polygon points="${pts([P(a[0], a[1]), P(b[0], b[1]), P(b[0], b[1], r.haut), P(a[0], a[1], r.haut)])}" class="mg-cote${Math.abs(nx * sens) > Math.abs(nz * sens) ? ' d' : ''}"/>`; }
        g += `<polygon points="${pts(k.map(([x, z]) => P(x, z, r.haut)))}" class="mg-dessus"/>`;
      } else g += `<polygon points="${pts(k.map(([x, z]) => P(x, z)))}" class="mg-dessus"/>`;
      svg += `<g class="${cl}" data-rayon="${esc(r.id)}"><title>${esc(r.id + (r.nom ? ' — ' + r.nom : ''))}</title>${g}</g>`;
      const [ex, ey] = P(r.x, r.z, iso ? r.haut : 0);
      if (on && r.id === choisi) etiquettes += `<g class="mg-bulle" transform="translate(${ex.toFixed(2)} ${(ey - (iso ? 1.3 : 1.1)).toFixed(2)})"><rect x="-1.5" y="-0.62" width="3" height="1.24" rx="0.62"/><text y="0.32">${esc(r.id)}</text></g>`;
      else if (!iso || /1$/.test(r.id)) etiquettes += `<text class="mg-id" x="${ex.toFixed(2)}" y="${(iso ? P(r.x, r.z)[1] + 0.9 : ey + 0.3).toFixed(2)}">${esc(r.id)}</text>`;
    }
    return `<svg class="magasin-svg" viewBox="${mnX.toFixed(1)} ${mnY.toFixed(1)} ${(mxX - mnX).toFixed(1)} ${(mxY - mnY).toFixed(1)}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Plan du magasin">
      <defs><linearGradient id="mg-or" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FBE6D6"/><stop offset="1" stop-color="#E2B497"/></linearGradient>
      <radialGradient id="mg-solg" cx="0.5" cy="0.45" r="0.6"><stop offset="0" stop-color="#6F4A3C" stop-opacity="0.35"/><stop offset="1" stop-color="#6F4A3C" stop-opacity="0.08"/></radialGradient>
      <filter id="mg-halo" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="0.45" result="f"/><feMerge><feMergeNode in="f"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>${svg}${etiquettes}</svg>`;
  }
  const lieuTexte = (e) => `rayon ${e.rayon} · niveau ${e.niveau || 1} · case ${e.case || 1}`;
  function blocMagasin() {
    const l = S.produits; let p = STK.sel && S.produitsCache[STK.sel];
    if (S.rechStock && S.produitsCharges === true && l.length && !(p && l.includes(p))) p = l.find((x) => emplacements(x).length) || l[0];
    if (!p && !S.rechStock) p = l.find((x) => emplacements(x).length && +x.stock > 0) || null;
    const empl = p ? (p.emplacements3d || []).filter((e) => e && e.rayon) : [];
    const allumes = new Set(STK.rayon ? [STK.rayon] : empl.map((e) => e.rayon));
    const choisi = STK.rayon || (empl[0] && empl[0].rayon);
    let barre;
    if (STK.rayon) { const n = l.filter((x) => (x.emplacements3d || []).some((e) => e && e.rayon === STK.rayon)).length; const r = planMagasin().find((x) => x.id === STK.rayon);
      barre = `<button type="button" class="mg-barre" data-voir-rayon="${esc(STK.rayon)}"><span class="pt"></span><span class="txt"><b>Rayon ${esc(STK.rayon)}</b>${r && r.nom ? ' · ' + esc(r.nom) : ''}</span><span class="nb">${n} produit${n > 1 ? 's' : ''}</span></button>`; }
    else if (p) barre = `<button type="button" class="mg-barre" data-fiche-produit="${esc(p.id)}"><span class="pt"></span><span class="txt"><b>${esc(p.libelle || p.ref)}</b> · ${empl.length ? esc(lieuTexte(empl[0])) + (empl.length > 1 ? ` (+${empl.length - 1})` : '') : 'pas encore rangé'}</span><span class="nb">${(+p.stock || 0).toLocaleString('fr-FR')} en stock</span></button>`;
    else barre = `<div class="mg-barre"><span class="txt">${S.rechStock ? (S.produitsCharges === true ? 'Aucun produit trouvé.' : 'Recherche…') : 'Cherchez un produit pour le voir dans le magasin.'}</span></div>`;
    return `<section class="widget stk-magasin"><div class="tete"><h2>Magasin 3D</h2><div class="bascule" role="group" aria-label="Vue">${[['3d', '3D'], ['plan', 'Plan']].map(([k, t]) => `<button type="button" data-vue-magasin="${k}" class="${STK.vue === k ? 'actif' : ''}">${t}</button>`).join('')}</div></div>
      <div class="mg-zone">${dessinMagasin(allumes, choisi)}</div>${barre}</section>`;
  }
  function blocReappro() {
    const st = STK.stats; const ids = st && st.bas ? st.bas : S.produits.filter(enAlerte).map((p) => p.id);
    const l = ids.map((id) => S.produitsCache[id]).filter(Boolean).slice(0, window.innerWidth >= 900 ? 3 : 4);
    const carte = (p) => { const s = Math.max(0, +p.stock || 0), a = +p.alerte || 1; const pct = Math.min(100, Math.round((s / a) * 100));
      return `<div class="reappro"><button type="button" class="photo" data-fiche-produit="${esc(p.id)}" aria-label="Voir ${esc(p.libelle || p.ref)}">${imageProduit(p, 58)}</button><div class="txt"><b>${esc(p.libelle || p.ref)}</b><span class="jauge"><i style="width:${Math.max(4, pct)}%" class="${pct < 50 ? 'rouge' : ''}"></i></span><small>${s.toLocaleString('fr-FR')} en stock · seuil ${p.alerte}</small></div><button type="button" class="commander" data-commander="${esc(p.id)}">Commander</button></div>`; };
    return `<div class="tete"><h2>À réapprovisionner</h2>${ids.length > l.length ? `<button type="button" class="lien-tout" data-tout-reappro>Tout voir (${ids.length})</button>` : ''}</div>
      ${l.length ? l.map(carte).join('') : `<p class="vide">${!st && STK.chargement ? 'Chargement…' : st && st.erreur ? 'Indisponible : ' + esc(st.erreur) : 'Rien sous le seuil d’alerte.'}</p>`}`;
  }
  function blocMouvements() {
    const l = ((S.crm && S.crm.mouvements) || []).slice(0, 4); if (!l.length) return '';
    const heure = (d) => { const x = new Date(d); if (isNaN(x)) return ''; return x.toDateString() === new Date().toDateString() ? x.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : x.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); };
    return `<div class="mouvements"><b class="titre">Derniers mouvements</b>${l.map((m) => { const p = S.produitsCache[m.produit]; const q = +m.qte || 0;
      const nom = m.produit_nom || (p && (p.libelle || p.ref)) || 'Produit'; const mo = String(m.motif || ''); const refDoc = (/\b(?:CO|PO|AV|FA|RF|PR)-\d+/.exec(mo) || [])[0];
      const quoi = /^réception|commande fournisseur/i.test(mo) || m.nature === 'commande' ? 'réception' : refDoc || mo;
      return `<div class="mv"><span><b class="${q >= 0 ? 'plus' : 'moins'}">${q > 0 ? '+' : q < 0 ? '−' : ''}${Math.abs(q).toLocaleString('fr-FR')}</b> ${esc(nom)}${quoi ? ' · ' + esc(quoi) : ''}</span><small>${esc(String(m.par || '').split(' ')[0])}${m.par ? ' · ' : ''}${heure(m.d)}</small></div>`; }).join('')}</div>`;
  }
  // ---------- Catalogue (17/12/2026, demande : « stock ça va être catalogue comme sur pc, un accueil avec les stats, un truc
  // avec la liste des produits et quand je clique sur un produit ça me ramène sur la fiche produit »). Même découpage que
  // CRM › Catalogue sur PC (js/erp-catalogue.js : Espace produits, Liste, Fiche). Route interne « stock » gardée (#stock,
  // liens existants) : onglet Accueil (chiffres, ventes, répartition du catalogue, plus vendus, magasin 3D, réappro,
  // mouvements) et onglet Produits (familles + pages de 20). Toucher un produit = page « fiche produit » (route « produit »).
  const htLigneV = (l) => (+l.qte || 0) * (+l.pu || 0) * (1 - (+l.remise || 0) / 100);
  // Ventes comme le PC (D.ventes) : commandes hors brouillon / annulées. 24/12/2026 : sans les factures importées, qui comptaient
  // deux fois la même vente (règle « commandes seulement partout » du 17/12) ; avoirs déduits des quantités (D.quantitesRendues).
  const ventesCat = () => { const db = S.crm || {};
    return FD().ventes(db).filter((c) => c.etat !== 'brouillon' && c.etat !== 'annulee'); };
  const moisCles = (n) => { const d = new Date(); return Array.from({ length: n }, (_, i) => { const x = new Date(d.getFullYear(), d.getMonth() - (n - 1 - i), 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; }); };
  const nomMois = (cle) => new Date(cle + '-15T12:00:00').toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '');
  function statsVentes(produitId) {
    const cles = moisCles(6); const ca = cles.map(() => 0), qte = cles.map(() => 0); const top = {}; const docs = []; const rendu = FD().quantitesRendues(S.crm || {});
    const an = (() => { const d = new Date(); d.setFullYear(d.getFullYear() - 1); return d.toISOString().slice(0, 10); })();
    let caAn = 0, qAn = 0;
    ventesCat().forEach((c) => { const m = String(c.date || '').slice(0, 7); const i = cles.indexOf(m); let vu = false;
      (c.lignes || []).forEach((l) => { if (!l.produit || (produitId && l.produit !== produitId)) return; const h = htLigneV(l), q = FD().qteVendue(rendu, l);
        if (i >= 0) { ca[i] += h; qte[i] += q; } if (String(c.date || '') >= an) { caAn += h; qAn += q; if (!produitId) top[l.produit] = (top[l.produit] || 0) + q; } vu = true; });
      if (produitId && vu) docs.push(c); });
    const plus = Object.entries(top).filter(([, q]) => q > 0).sort((a, b) => b[1] - a[1]).slice(0, 5);
    return { cles, ca, qte, caAn, qAn, plus, rendu, docs: window.FMDERP.triDocs(docs) };
  }
  // Petit histogramme (barres en CSS) : 6 mois, valeur au survol / sous la barre du mois en cours.
  const barresMois = (cles, vals, fmt) => { const mx = Math.max(...vals, 0);
    return `<div class="cat-barres" role="img" aria-label="${esc(cles.map((c, i) => nomMois(c) + ' : ' + fmt(vals[i])).join(', '))}">${cles.map((c, i) => `<div class="b${i === cles.length - 1 ? ' cour' : ''}" title="${esc(nomMois(c) + ' : ' + fmt(vals[i]))}"><span class="v">${vals[i] ? esc(fmt(vals[i])) : ''}</span><i style="height:${mx ? Math.max(3, Math.round((vals[i] / mx) * 100)) : 3}%"></i><small>${esc(nomMois(c))}</small></div>`).join('')}</div>`; };
  const eurosCourt = (n) => (Math.abs(n) >= 10000 ? `${Math.round(n / 1000).toLocaleString('fr-FR')} k€` : euros(n));
  // Fiches complètes à afficher (plus vendus, mouvements…) : lues une fois sur le serveur, puis l'écran est redessiné.
  const fichesEnCours = new Set();
  async function chargerFiches(ids) {
    const l = [...new Set(ids)].filter((id) => id && !S.produitsCache[id] && !fichesEnCours.has(id)); if (!l.length) return;
    l.forEach((id) => fichesEnCours.add(id));
    try { const { data } = await sb.from('crm_produits').select('id,data').in('id', l); (data || []).forEach((x) => { if (x.data && x.data.id) S.produitsCache[x.data.id] = x.data; }); } catch { /* affiché sans la fiche */ }
    l.forEach((id) => fichesEnCours.delete(id)); if (S.route === 'stock' || S.route === 'produit') rendre(true);
  }
  function ongletsCatalogue(vue) {
    return `<div class="cat-onglets" role="tablist" aria-label="Catalogue">${[['accueil', 'Accueil'], ['produits', 'Produits']].map(([k, n]) => `<button type="button" role="tab" aria-selected="${vue === k}" class="${vue === k ? 'actif' : ''}" data-cat-vue="${k}">${n}</button>`).join('')}</div>`;
  }
  function accueilCatalogue() {
    const st = STK.stats || {}; const pret = STK.stats && !st.erreur; const nb = (v) => (pret ? v : '…');
    const kpis = `<div class="stk-kpis">
        <section class="widget chaud kpi valeur"><small class="etq">Valeur du stock</small><b class="gros">${pret ? euros(st.valeur) : '…'}</b><small>au prix de revient · ${nb((st.refs || 0).toLocaleString('fr-FR'))} références${pret && st.vente ? ` · ${euros(st.vente)} au prix de vente${margeCachee ? '' : ` · marge potentielle ${euros(st.vente - st.valeur)}`}` : ''}</small></section>
        <section class="widget kpi"><span class="ic alerte">${ico('alerte', 20)}</span><div><b class="gros">${nb((st.bas || []).length)}</b><small>produits sous le seuil d’alerte</small></div></section>
        <section class="widget kpi"><span class="ic route">${ico('camion', 20)}</span><div><b class="gros">${S.crm ? commandesEnRoute() : '—'}</b><small>commandes fournisseurs en route</small></div></section></div>`;
    const v = statsVentes(); chargerFiches(v.plus.map(([id]) => id));
    const ventesW = `<section class="widget cat-ventes"><div class="tete"><h2>Ventes HT</h2><small>6 derniers mois</small></div>${S.crm ? barresMois(v.cles, v.ca, eurosCourt) : '<p class="vide">Chargement…</p>'}
        <div class="cat-chiffres"><span><b>${euros(v.ca[v.ca.length - 1])}</b><small>ce mois-ci</small></span><span><b>${v.qte[v.qte.length - 1].toLocaleString('fr-FR')}</b><small>articles vendus ce mois-ci</small></span><span><b>${euros(v.caAn)}</b><small>sur 12 mois</small></span></div></section>`;
    const parts = pret && st.parts ? st.parts : null; const tot = parts ? parts.reduce((s, x) => s + x.v, 0) : 0;
    const repart = `<section class="widget cat-repart"><div class="tete"><h2>Catalogue</h2><small>${pret ? (st.total || 0).toLocaleString('fr-FR') + ' produits' : '…'}</small></div>
        ${parts && tot ? `<div class="cat-pile">${parts.filter((x) => x.v).map((x) => `<i class="${x.c}" style="flex:${x.v}" title="${esc(x.l)} : ${x.v.toLocaleString('fr-FR')}"></i>`).join('')}</div>
        <ul class="cat-legende">${parts.map((x) => `<li><span class="pt ${x.c}"></span>${esc(x.l)}<b>${x.v.toLocaleString('fr-FR')}</b></li>`).join('')}</ul>` : `<p class="vide">${st.erreur ? 'Indisponible : ' + esc(st.erreur) : 'Chargement…'}</p>`}</section>`;
    const plus = `<section class="widget cat-plus"><div class="tete"><h2>Les plus vendus</h2><small>12 derniers mois</small></div>${v.plus.length ? `<div class="convs">${v.plus.map(([id, q], i) => { const p = S.produitsCache[id];
        return `<button type="button" class="ligne-produit" data-fiche-produit="${esc(id)}"><span class="rang">${i + 1}</span>${p ? imageProduit(p, 44) : `<span class="vignette-vide">${ico('stock', 16)}</span>`}<span class="txt"><b>${esc(p ? p.libelle || p.ref : 'Produit')}</b><small>${esc(p ? p.ref || '' : '')}</small></span><span class="droite"><b>${q.toLocaleString('fr-FR')}</b><small>vendus</small></span></button>`; }).join('')}</div>` : `<p class="vide">${S.crm ? 'Aucune vente sur 12 mois.' : 'Chargement…'}</p>`}</section>`;
    return `${kpis}<div class="cat-grille">${ventesW}${repart}${plus}</div>
      <div class="stk-grille">${blocMagasin()}<section class="widget stk-reappro">${blocReappro()}${blocMouvements()}</section></div>`;
  }
  function listeCatalogue() {
    const cat = S.stkCat || 'tout';
    const pos = !!S.stkPositif; const LS = S.stkListe || { etat: 'charge', items: [], total: 0 }; const page = S.stkPage || 0; const visuel = rayonsPrets(); const ray = visuel && choixRayon(cat); const connu = !(S.rechStock || cat === 'vendus' || ray) ? !!(cat === 'tout' && !pos && STK.stats && STK.stats.refs) : true; const tot = connu && !(S.rechStock || cat === 'vendus' || ray) ? Math.max(STK.stats.refs, LS.total) : LS.total; const nbPages = Math.max(1, Math.ceil(tot / PAGE_STK));
    const pager = tot > PAGE_STK || page > 0 || S.stkSuite ? `<div class="stk-pages"><button type="button" class="btn-verre petit" data-stk-page="${page - 1}" ${page <= 0 ? 'disabled' : ''} aria-label="Page précédente">‹ Précédente</button><span>Page <b>${page + 1}</b>${connu ? ` / ${nbPages}` : ''}</span><button type="button" class="btn-verre petit" data-stk-page="${page + 1}" ${(connu ? page + 1 >= nbPages : !S.stkSuite) ? 'disabled' : ''} aria-label="Page suivante">Suivante ›</button></div>` : '';
    const carteStk = (p) => { const st = +p.stock || 0; return `<div class="widget-produit" data-fiche-produit="${esc(p.id)}" role="button" tabindex="0" aria-label="${esc(p.libelle || p.ref)}"><div class="visuel"><span class="photo-doc">${p.image && /^(data:image|https:)/.test(p.image) ? `<img src="${esc(p.image)}" alt="">` : ''}</span>${enAlerte(p) ? '<span class="badge-promo">Alerte</span>' : ''}</div><b class="nom">${esc(p.libelle || p.ref)}</b><small>${esc(p.ref || '')}${emplacements(p)[0] ? ' · ' + esc(emplacements(p)[0]) : ''}</small><div class="bas"><b class="prix">${euros(prixNet(p))}</b><span class="stk-qte ${st > 0 ? 'en-stock' : 'rupture'}">${st > 0 ? `${st.toLocaleString('fr-FR')} en stock` : 'rupture'}</span></div></div>`; };
    const titre = `<div class="groupe">${S.rechStock ? 'Résultats' : ray ? esc(RV().nom(S.crm.arbo, ray)) : 'Tous les produits'} ${LS.etat === 'ok' && connu ? `· ${tot.toLocaleString('fr-FR')} article${tot > 1 ? 's' : ''}` : ''}</div>`;
    return `${visuel ? blocRayons(cat, [['vendus', 'Les + vendus']], 'data-stk-famille', pos, !!S.rechStock) + titre : `${titre}
      <div class="puces" role="group" aria-label="Familles">${FAMILLES_DEVIS.filter(([k]) => k !== 'historique').map(([k, n]) => `<button type="button" data-stk-famille="${k}" class="${cat === k ? 'actif' : ''}">${n}</button>`).join('')}</div>`}
      <label class="cat-filtre-stock"><input type="checkbox" data-stk-positif ${pos ? 'checked' : ''}><span>En stock seulement</span><small>stock supérieur à 0</small></label>
      ${LS.etat === 'erreur' ? `<p class="vide">${pos ? 'Filtre « En stock » indisponible pour le moment.' : 'Catalogue indisponible.'}</p>` : LS.items.length ? `<div class="produits-widgets${LS.etat === 'charge' ? ' charge' : ''}">${LS.items.map(carteStk).join('')}</div>${pager}` : LS.etat === 'ok' ? `<p class="vide">${pos ? 'Aucun article en stock' + (cat !== 'tout' || S.rechStock ? ' ici' : '') + '.' : 'Aucun produit trouvé.'}</p>` : '<p class="vide">Chargement du catalogue…</p>'}`;
  }
  function pageStock() {
    const cat = S.stkCat || 'tout'; if (S.rechStock && (!S.produitsCharges || (S.produitsFam && S.produitsFam !== cat))) { if (S.produitsFam !== cat) { S.produitsFam = cat; S.produitsCharges = false; } lancerRechercheStock(); }
    const vue = S.rechStock ? 'produits' : S.catVue || 'accueil';
    if (vue === 'produits') chargerListeStock();
    chargerStatsStock();
    return `<header class="entete stk-entete"><div class="titre-stk"><button type="button" class="retour" data-aller="accueil" aria-label="Retour">${ico('retour', 20, 2.2)}</button><h1>Catalogue</h1></div>
        <div class="stk-cherche"><label class="recherche">${ico('cherche', 18)}<input type="search" data-recherche="stock" value="${esc(S.rechStock)}" placeholder="Chercher un produit (réf., nom, code-barres, + fournisseur)" aria-label="Chercher un produit"></label>
        <button type="button" class="scan" data-scanner aria-label="Scanner un code-barres">${ico('codebarre', 22)}</button></div></header>
      ${ongletsCatalogue(vue)}
      ${vue === 'produits' ? listeCatalogue() : accueilCatalogue()}`;
  }
  // Fiche produit (page entière, comme CRM › Catalogue › fiche sur PC) : photo, prix, stock et emplacement (magasin 3D),
  // ventes, mouvements, fournisseurs, textes (description, utilisation, caractéristiques, avantages), remises par quantité.
  async function ouvrirFicheProduit(id) {
    if (!id) return; if (S.route !== 'produit') S.ficheRetour = S.route === 'doc' ? 'stock' : S.route; S.catProduit = id; S.feuille = null; S.route = 'produit'; rendre(); window.scrollTo(0, 0);
    if (!S.produitsCache[id]) { try { const { data } = await sb.from('crm_produits').select('id,data').eq('id', id).maybeSingle(); if (data && data.data) S.produitsCache[id] = data.data; } catch { /* */ } if (S.route === 'produit') rendre(true); }
    lancerPhoto(id);
  }
  function pageProduit() {
    const p = S.produitsCache[S.catProduit]; const retour = `<button type="button" class="retour" data-fiche-retour aria-label="Retour">${ico('retour', 20, 2.2)}</button>`;
    if (!p) return `<header class="entete"><div style="display:flex;align-items:flex-end;gap:12px">${retour}<div><small>Catalogue</small><h1>Fiche produit</h1></div></div></header><p class="vide">Chargement de la fiche…</p>`;
    const st = +p.stock || 0; const empl = (p.emplacements3d || []).filter((e) => e && e.rayon); const net = prixNet(p); const pr = prixRevient(p);
    const v = statsVentes(p.id); const db = S.crm || {};
    const mvts = (db.mouvements || []).filter((m) => m.produit === p.id).slice(0, 6);
    const paliers = (p.remises_qte || []).filter((q) => +q.qte > 0 && +q.remise > 0).sort((m, n) => m.qte - n.qte);
    const desc = String(p.description || '').replace(/<[^>]*>/g, ' ').replace(/[ \t]+/g, ' ').trim();
    const ligne = (t, x) => `<div class="ligne-prix"><span>${t}</span><b>${x}</b></div>`;
    const etatStock = st <= 0 ? ['rupture', 'Rupture de stock'] : enAlerte(p) ? ['alerte', `${st.toLocaleString('fr-FR')} en stock · à recommander`] : ['ok', `${st.toLocaleString('fr-FR')} en stock`];
    const fourn = (p.fournisseurs || []).filter(Boolean);
    const heure = (d) => { const x = new Date(d); return isNaN(x) ? '' : x.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: '2-digit' }); };
    return `<header class="entete cat-fiche-tete"><div style="display:flex;align-items:flex-end;gap:12px;min-width:0">${retour}<div style="min-width:0"><small>Catalogue · ${esc(p.ref || '')}</small><h1>${esc(p.libelle || p.ref)}</h1></div></div></header>
      <div class="cat-fiche"><div class="cat-col">
        <section class="widget cat-visuel"><div class="visuel">${imageProduit(p, 260)}</div>${blocPhoto(p)}
          <div class="pastilles"><span class="pastille cat-etat ${etatStock[0]}">${esc(etatStock[1])}</span>${p.en_vente === false ? '<span class="pastille neutre">Hors vente</span>' : ''}${p.marque ? `<span class="pastille neutre">${esc(p.marque)}</span>` : ''}</div>
          <p class="cat-ids">${esc([p.ref && 'Réf. ' + p.ref, p.code_barres && 'Code-barres ' + p.code_barres].filter(Boolean).join(' · '))}</p></section>
        <section class="widget chaud cat-prix"><div class="tete"><h2>Prix</h2>${boutonMarge()}</div>
          ${ligne('Prix net HT', euros(net))}${promoActive(p) ? ligne('Prix promo HT', euros(+p.prix_promo) + (p.promo_au ? ` <small>jusqu’au ${new Date(p.promo_au + 'T12:00:00').toLocaleDateString('fr-FR')}</small>` : '')) : ''}${ligne('Prix TTC', euros(net * 1.2))}${FD().boitageVente(p) ? ligne('Boîtage de vente', `${esc(texteBoitage(p))} <small>stock à l’unité</small>`) : ''}
          ${margeCachee ? '' : `${ligne('Prix de revient', pr ? euros(pr) : '—')}${pr && net ? ligne('Marge', `${euros(net - pr)} · coef. ${(net / pr).toLocaleString('fr-FR', { maximumFractionDigits: 2 })}`) : ''}`}
          <div class="remises-qte">${blocPaliers(paliers, 0)}</div></section>
        <section class="widget cat-fourn"><div class="tete"><h2>Fournisseurs</h2></div>${fourn.length ? fourn.map((f) => { const t = tiersDe(f.tiers); return `<div class="ligne-prix"><span>${esc((t && t.nom) || p.marque || 'Fournisseur')}${f.ref ? ` <small>réf. ${esc(f.ref)}</small>` : ''}</span><b>${margeCachee || !+f.pu ? '' : euros(f.pu) + ' HT'}${+f.delai ? ` <small>${f.delai} j</small>` : ''}</b></div>`; }).join('') : '<p class="vide">Aucun fournisseur sur la fiche.</p>'}</section>
        </div><div class="cat-col">
        <section class="widget cat-stock"><div class="tete"><h2>Stock et emplacement</h2></div>
          <div class="cat-chiffres"><span><b class="${enAlerte(p) || st <= 0 ? 'bas' : ''}">${st.toLocaleString('fr-FR')}</b><small>en stock</small></span><span><b>${+p.alerte ? (+p.alerte).toLocaleString('fr-FR') : '—'}</b><small>seuil d’alerte</small></span></div>
          <p class="vide" style="padding:4px 0">${empl.length ? empl.map((e) => esc(lieuTexte(e)) + (e.qte ? ` (${e.qte})` : '')).join('<br>') : 'Pas encore rangé dans le magasin 3D.'}</p>
          ${empl.length ? `<div class="mg-zone petit">${dessinMagasin(new Set(empl.map((e) => e.rayon)), empl[0].rayon)}</div>` : ''}
          ${enAlerte(p) || st <= 0 ? `<button class="btn-metal" type="button" data-commander="${esc(p.id)}">Commander</button>` : ''}</section>
        <section class="widget cat-ventes"><div class="tete"><h2>Ventes</h2><small>6 derniers mois</small></div>${barresMois(v.cles, v.qte, (n) => n.toLocaleString('fr-FR'))}
          <div class="cat-chiffres"><span><b>${v.qAn.toLocaleString('fr-FR')}</b><small>vendus sur 12 mois</small></span><span><b>${euros(v.caAn)}</b><small>CA HT sur 12 mois</small></span></div>
          ${v.docs.length ? `<div class="convs">${v.docs.slice(0, 4).map((d) => { const t = tiersDe(d.tiers); const q = (d.lignes || []).filter((l) => l.produit === p.id).reduce((s, l) => s + FD().qteVendue(v.rendu, l), 0); const k = (db.commandes || []).includes(d) ? 'commandes' : 'factures';
            const tag = k === 'commandes' ? 'button' : 'div'; return `<${tag} ${k === 'commandes' ? `type="button" data-voir-doc="commandes:${esc(d.id)}"` : ''} class="conv"><span class="txt"><b>${esc(d.ref || '—')} · ${esc((t || {}).nom || '—')}</b><small>${d.date ? new Date(d.date + 'T12:00:00').toLocaleDateString('fr-FR') : ''} · ${q.toLocaleString('fr-FR')} vendu${q > 1 ? 's' : ''}</small></span></${tag}>`; }).join('')}</div>` : ''}</section>
        <section class="widget cat-mvts"><div class="tete"><h2>Derniers mouvements</h2></div>${mvts.length ? mvts.map((m) => { const q = +m.qte || 0; return `<div class="mv"><span><b class="${q >= 0 ? 'plus' : 'moins'}">${q > 0 ? '+' : q < 0 ? '−' : ''}${Math.abs(q).toLocaleString('fr-FR')}</b> ${esc(m.motif || '')}</span><small>${esc(String(m.par || '').split(' ')[0])}${m.par ? ' · ' : ''}${heure(m.d)}</small></div>`; }).join('') : '<p class="vide">Aucun mouvement.</p>'}</section>
        </div>
        <section class="widget article-desc cat-textes">${textesArticle(p, desc)}</section>
      </div>`;
  }
  // « Commander » : fournisseur principal de la fiche (Tiers du CRM), quantité conseillée, appel ou e-mail prérempli.
  // La commande fournisseur (PO) elle-même reste créée sur le PC.
  function feuilleCommander(id) {
    const p = S.produitsCache[id]; if (!p) return;
    const f = (p.fournisseurs || [])[0] || {}; const t = tiersDe(f.tiers) || ((S.crm && S.crm.tiers) || []).find((x) => x.fournisseur && p.marque && normaliser(x.nom) === normaliser(p.marque)) || null;
    const qte = Math.max(+f.qte_min || 1, Math.ceil((+p.alerte || 0) * 2 - Math.max(0, +p.stock || 0)));
    const corps = `Bonjour,\n\nMerci de nous livrer :\n- ${qte} × ${p.libelle || ''} (réf. ${f.ref || p.ref || ''})\n\nCordialement,\n${nomDe(S.profil)}\nFMD`;
    const tel = t && (t.tel || t.portable);
    ouvrirFeuille(`<h3>Commander</h3><p class="vide" style="padding:0">${esc(p.libelle || p.ref)} · ${(+p.stock || 0).toLocaleString('fr-FR')} en stock · seuil ${esc(p.alerte || 0)}</p>
      <div class="pastilles"><span class="pastille">Quantité conseillée : ${qte}</span>${+f.pu ? `<span class="pastille neutre">${euros(f.pu)} HT l’unité</span>` : ''}${+f.delai ? `<span class="pastille neutre">délai ${f.delai} j</span>` : ''}</div>
      <p class="vide" style="padding:0">Fournisseur : <b>${t ? esc(t.nom) : 'non renseigné sur la fiche'}</b></p>
      ${tel ? `<a class="btn-verre" href="tel:${esc(String(tel).replace(/\s/g, ''))}">${ico('tel', 18)}Appeler ${esc(t.nom)}</a>` : ''}
      ${t && t.email ? `<a class="btn-verre" href="mailto:${esc(t.email)}?subject=${encodeURIComponent('Commande FMD — ' + (p.ref || p.libelle || ''))}&body=${encodeURIComponent(corps)}">${ico('mail', 18)}Envoyer la commande par e-mail</a>` : ''}
      <p class="vide" style="padding:0;font-size:12px">Le bon de commande fournisseur se crée dans le CRM sur le PC.</p>
      <button class="btn-verre" type="button" data-fermer>Fermer</button>`);
  }
  function feuilleListe(titre, ids) {
    const l = ids.map((id) => S.produitsCache[id]).filter(Boolean);
    ouvrirFeuille(`<h3>${esc(titre)}</h3><div class="liste-feuille">${l.length ? l.map((p) => `<button type="button" class="ligne-produit" data-fiche-produit="${esc(p.id)}">${imageProduit(p, 44)}<span class="txt"><b>${esc(p.libelle || p.ref)}</b><small>${esc(p.ref || '')}</small></span><span class="droite"><b class="${enAlerte(p) ? 'bas' : ''}">${(+p.stock || 0).toLocaleString('fr-FR')}</b><small>${+p.alerte ? 'seuil ' + p.alerte : 'en stock'}</small></span></button>`).join('') : '<p class="vide">Aucun produit.</p>'}</div><button class="btn-verre" type="button" data-fermer>Fermer</button>`);
  }
  // Scanner : lecteur de code-barres du navigateur (Chrome Android…) ; sinon le champ de recherche (clavier du téléphone).
  function arreterScan() { if (STK.flux) { STK.flux.getTracks().forEach((t) => t.stop()); STK.flux = null; } }
  async function ouvrirScanner() {
    const champ = () => app.querySelector('[data-recherche="stock"]');
    if (!('BarcodeDetector' in window) || !navigator.mediaDevices) { const c = champ(); if (c) { c.focus(); c.select(); } toast('Lecteur de code-barres non disponible sur ce navigateur : tapez ou collez le code.'); return; }
    let det; try { det = new window.BarcodeDetector(); } catch { toast('Lecteur de code-barres indisponible.'); return; }
    try { STK.flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); } catch { toast('Caméra refusée : autorisez-la dans les réglages du navigateur.'); return; }
    ouvrirFeuille('<h3>Scanner un code-barres</h3><video class="video-scan" playsinline muted autoplay></video><button class="btn-verre" type="button" data-fermer>Annuler</button>');
    const v = app.querySelector('.video-scan'); if (!v) { arreterScan(); return; } v.srcObject = STK.flux;
    const boucle = async () => { if (!STK.flux) return; const v2 = app.querySelector('.video-scan'); if (!v2) { arreterScan(); return; }
      try { const r = await det.detect(v2); if (r && r[0] && r[0].rawValue) { arreterScan(); if (S.route === 'devis' && S.devis && S.devis.etape === 2) { S.feuille = null; rendre(true); if (await scanDevis(r[0].rawValue)) return; } S.rechStock = r[0].rawValue; STK.sel = null; STK.rayon = null; S.feuille = null; lancerRechercheStock(); rendre(true); return; } } catch { /* image suivante */ }
      setTimeout(boucle, 250); };
    v.onloadedmetadata = () => { v.play().catch(() => {}); boucle(); };
  }
  function clicStock(t) {
    if (S.route !== 'stock') return false;
    const vm = t.closest('[data-vue-magasin]'); if (vm) { STK.vue = vm.dataset.vueMagasin; try { localStorage.setItem('fmd-stock-vue', STK.vue); } catch { /* */ } rendre(true); return true; }
    const ry = t.closest('[data-rayon]'); if (ry) { STK.rayon = STK.rayon === ry.dataset.rayon ? null : ry.dataset.rayon; rendre(true); return true; }
    const vr = t.closest('[data-voir-rayon]'); if (vr) { const id = vr.dataset.voirRayon; feuilleListe('Rayon ' + id, S.produits.filter((p) => (p.emplacements3d || []).some((e) => e && e.rayon === id)).map((p) => p.id)); return true; }
    const cv = t.closest('[data-cat-vue]'); if (cv) { S.catVue = cv.dataset.catVue; if (S.rechStock) { S.rechStock = ''; S.produits = []; S.produitsCharges = false; } rendre(); window.scrollTo(0, 0); return true; }
    const sfa = t.closest('[data-stk-famille]'); if (sfa) { S.stkCat = sfa.dataset.stkFamille; S.stkPage = 0; S.produitsCharges = false; S.produits = []; rendre(true); return true; }
    const sp = t.closest('[data-stk-page]'); if (sp && !sp.disabled) { S.stkPage = Math.max(0, +sp.dataset.stkPage || 0); rendre(true); const g = app.querySelector('.groupe'); if (g) g.scrollIntoView({ behavior: 'smooth', block: 'start' }); return true; }
    if (t.closest('[data-tout-reappro]')) { feuilleListe('À réapprovisionner', (STK.stats && STK.stats.bas) || []); return true; }
    if (t.closest('[data-scanner]')) { ouvrirScanner(); return true; }
    return false;
  }

  // ---------- devis en 3 étapes (même logique que le CRM du PC : js/erp-commerce.js, erp-donnees.js, erp-prix.js) ----------
  function nouveauDevis(tiersId, type = 'prop') { if (S.devisCat !== 'tout') { S.devisCat = 'tout'; S.produitsCharges = false; } S.devis = { type, etape: tiersId ? 2 : 1, tiers: tiersId || null, lignes: [], note: '', article: null, saisie: null }; if (!S.produitsCharges) lancerRechercheStock(); S.route = 'devis'; S.feuille = null; rendre(); window.scrollTo(0, 0); }
  function prixPour(tiersId, p) { // D.prixPour : prix négocié client > prix promo en cours > prix net (+ remise client)
    const t = tiersDe(tiersId) || {}; const remise = +t.remise || 0; const j = aujISO();
    const spec = ((S.crm && S.crm.prixClients) || []).find((x) => x.tiers === tiersId && x.produit === p.id);
    // condition qui suit le prix d'achat (18/12/2026, comme le PC D.puClient) : coef × prix de revient s'il a augmenté
    if (spec) { let pu = +spec.pu; if (+spec.coef > 0 && +spec.pa > 0) { const pa = prixRevient(p); if (pa > +spec.pa + 0.005) pu = Math.max(pu, rond2(+spec.coef * pa)); } return { pu, remise, auto: 'prix client' }; }
    if (+p.prix_promo > 0 && (!p.promo_du || p.promo_du <= j) && (!p.promo_au || p.promo_au >= j)) return { pu: +p.prix_promo, remise: 0, auto: 'prix promo' };
    return { pu: prixNet(p), remise, auto: 'prix net' };
  }
  // ---------- remises autorisées (mêmes règles que le PC : app/js/erp-prix.js) ----------
  // Demande du 25/11/2026 : « en cliquant sur l'article, une page avec le prix net et pouvoir saisir une remise jusqu'à la remise
  // maximale, bloquer la remise supérieure au maximum autorisé ». Remise max = p.remise_max (vide = 40 %) ou plus selon la quantité
  // (p.remises_qte), comptée sur le prix promo s'il y en a un, sinon sur le prix net. Au-delà : impossible sur le téléphone.
  const REMISE_MAX_DEFAUT = 40;
  const remiseMaxUnite = (p) => (p && p.remise_max !== undefined && p.remise_max !== null && p.remise_max !== '' ? +p.remise_max : REMISE_MAX_DEFAUT);
  const remiseAutorisee = (p, qte) => ((p && p.remises_qte) || []).filter((x) => +qte >= +x.qte && +x.qte > 0).reduce((m, x) => Math.max(m, +x.remise || 0), remiseMaxUnite(p));
  const promoActive = (p) => { const j = aujISO(); return !!(p && +p.prix_promo > 0 && (!p.promo_du || p.promo_du <= j) && (!p.promo_au || p.promo_au >= j)); };
  const prixReference = (p) => { const net = prixNet(p); const promo = promoActive(p) ? +p.prix_promo : 0; return promo && promo < net ? promo : net; };
  // Remise maximale (%) possible sur le prix unitaire de la ligne (prix net, promo ou prix client) : le prix remisé ne descend
  // jamais sous « prix de référence − remise autorisée ».
  // 15/12/2026 : en pourcentage ROND (« tu appliques les remises en décimal ») : 39,98 % dû aux arrondis du prix = 40 % ;
  // le vrai contrôle reste le prix (jamais sous le prix minimum accepté, voir saisieArticle).
  const remiseMaxLigne = (p, pu, qte) => { if (!p || !(+pu > 0)) return 0; const plancher = plancherPrix(p, qte); if (!plancher) return 0; let m = Math.max(0, Math.floor((1 - plancher / pu) * 100)); if (rond2(pu * (1 - (m + 1) / 100)) >= plancher - 0.005) m += 1; return m; };
  // Type de prix figé à la validation (comme D.figerPrix du PC : commissions)
  function typePrix(l) { const p = S.produitsCache[l.produit]; if (!p) return null; const net = prixNet(p); const eff = (+l.pu || 0) * (1 - (+l.remise || 0) / 100); const autorise = remiseAutorisee(p, l.qte);
    if (!net) return { type: 'net', remise: 0, autorise, net };
    const promo = promoActive(p) ? +p.prix_promo : 0;
    if (promo && eff >= promo - 0.005 && eff < net - 0.005) return { type: 'promo', remise: (1 - eff / net) * 100, autorise, net };
    if (eff >= net - 0.005) return { type: 'net', remise: 0, autorise, net };
    const remise = (1 - eff / net) * 100; const base = promo && promo < net ? (1 - eff / promo) * 100 : remise;
    return { type: base <= autorise + 0.05 ? 'reduction' : 'hors', remise, autorise, net }; }
  const pc = (x) => `${(Math.round((+x || 0) * 10) / 10).toLocaleString('fr-FR')} %`;
  const prixRevient = (p) => { if (!p) return 0; if (+p.pmp > 0) return +p.pmp; const f = (p.fournisseurs || []).map((x) => (+x.pu || 0) * (1 - (+x.remise || 0) / 100)).filter((x) => x > 0); return f.length ? rond2(Math.min(...f)) : 0; };
  // ---------- Commerce (15/12/2026) ----------
  // Demande de Yacine : l'onglet « Devis » du bas s'appelle « Commerce » ; la page propose « Nouveau devis » et
  // « Nouvelle commande » (à la place de « Nouveau client » / « Nouveau prospect ») et montre la liste des devis et
  // commandes (les plus récents d'abord, filtre Tout / Devis / Commandes, recherche). Un devis commencé et pas fini
  // reste proposé en haut (« Reprendre »).
  function pageCommerce() {
    const db = S.crm || {}; const f = S.comFiltre || 'tout'; const q = normaliser(S.rechCommerce || '');
    // recherche unique (18/12/2026, recherche.js) : n°, client, réf. client et articles des lignes, mots dans n'importe quel ordre
    const R = window.FMDERP && window.FMDERP.recherche; const okD = q && R ? new Set(R.documents(db, S.rechCommerce, ['prop', 'cmd']).flatMap((x) => x[2].map((d) => d.id))) : null;
    let docs = [...(f !== 'cmd' ? (db.propositions || []).map((d) => ({ ...d, _t: 'Proposition commerciale', _k: 'propositions' })) : []), ...(f !== 'prop' ? (db.commandes || []).map((d) => ({ ...d, _t: 'Commande', _k: 'commandes' })) : [])]
      .filter((d) => !q || (okD ? okD.has(d.id) : normaliser([d.ref, (tiersDe(d.tiers) || {}).nom, d.auteur].join(' ')).includes(q)));
    // date puis n° (18/12/2026, erp-donnees.js) ; tout est accessible : « Voir plus » (avant : 80 au maximum, les plus anciens n'apparaissaient pas)
    const tousDocs = window.FMDERP.triDocs(docs); docs = tousDocs.slice(0, S.comMax || 80);
    const enCours = S.devis ? `<section class="widget com-encours"><div class="txt"><b>${S.devis.type === 'cmd' ? 'Commande' : 'Proposition commerciale'} en cours</b><small>${esc([(tiersDe(S.devis.tiers) || {}).nom || 'client à choisir', `${S.devis.lignes.length} article${S.devis.lignes.length > 1 ? 's' : ''}`].join(' · '))}</small></div><button type="button" class="btn-verre petit" data-reprendre-devis>Reprendre ›</button></section>` : '';
    const pil = (k, lib) => `<button type="button" class="${f === k ? 'actif' : ''}" data-com-filtre="${k}">${lib}</button>`;
    return `${entete('Ventes', 'Commerce')}${enCours}
      <div class="actions-tiers com-actions"><button type="button" class="btn-verre" data-nouveau-doc="prop">${ico('devis', 18)}Nouvelle proposition commerciale</button><button type="button" class="btn-verre" data-nouveau-doc="cmd">${ico('plus', 18, 2.4)}Nouvelle commande</button></div>
      <label class="recherche">${ico('cherche', 18)}<input type="search" data-recherche="commerce" value="${esc(S.rechCommerce || '')}" placeholder="Chercher une proposition commerciale, une commande, un client…" aria-label="Chercher une proposition commerciale ou une commande"></label>
      <div class="com-filtres" role="group" aria-label="Filtrer">${pil('tout', 'Tout')}${pil('prop', 'Propositions commerciales')}${pil('cmd', 'Commandes')}</div>
      <section class="widget"><div class="tete"><h2>${f === 'prop' ? 'Propositions commerciales' : f === 'cmd' ? 'Commandes' : 'Propositions commerciales et commandes'}</h2><small>${tousDocs.length}</small></div>${docs.length ? `<div class="convs">${docs.map((d) => { const e = ETAT_DOC_TXT(d); const t = tiersDe(d.tiers); return `<button type="button" class="conv" data-voir-doc="${esc(d._k)}:${esc(d.id)}">${t ? avatarTiers(t, 44) : ''}<span class="txt"><b>${esc(d.ref || '—')} · ${esc((t || {}).nom || '—')}</b><small>${d.date ? new Date(d.date + 'T12:00:00').toLocaleDateString('fr-FR') : ''} · ${esc(d._t)} · ${euros(htD(d))} HT</small></span><span class="etat ${e[1]}">${esc(e[0])}</span></button>`; }).join('')}</div>${tousDocs.length > docs.length ? `<button type="button" class="btn-verre plein" data-com-plus>Voir plus (${tousDocs.length - docs.length} de plus)</button>` : ''}` : '<p class="vide">Aucun document.</p>'}</section>`;
  }
  function pageDevis() {
    const d = S.devis; if (!d) return pageAccueil();
    if (d.article && S.produitsCache[d.article]) return pageArticle(d);
    const t = tiersDe(d.tiers); const cmd = d.type === 'cmd';
    const etapes = `<ol class="etapes" aria-label="Étapes">${['Client', 'Produits', 'Envoyer'].map((n, i) => `<li class="${d.etape === i + 1 ? 'actif' : d.etape > i + 1 ? 'fait' : ''}"><i>${d.etape > i + 1 ? '✓' : i + 1}</i><span>${n}</span></li>`).join('')}</ol>`;
    const tete = `<header class="entete devis-entete"><div class="gauche"><button type="button" class="retour" data-devis-retour aria-label="Retour">${ico('retour', 20, 2.2)}</button><h1>${d.edite ? `Modifier ${cmd ? 'la commande' : 'la proposition commerciale'} ${esc(d.edite.ref || '')}` : cmd ? 'Nouvelle commande' : 'Nouvelle proposition commerciale'}</h1></div>${etapes}</header>`;
    const total = { ht: htD(d), ttc: ttcD(d), marge: rond2(htD(d) - d.lignes.reduce((s, l) => s + prixRevient(S.produitsCache[l.produit]) * l.qte, 0)) };
    if (d.etape === 1) {
      const q = normaliser(S.rechClients);
      const R = window.FMDERP && window.FMDERP.recherche; const okT = q && R ? new Set(R.tiers(S.crm || {}, S.rechClients)) : null;
      const l = ((S.crm && S.crm.tiers) || []).filter((x) => (x.client || x.prospect) && (!q || (okT ? okT.has(x) : normaliser([x.nom, x.ville, x.code_client].join(' ')).includes(q)))).sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr')).slice(0, 60);
      return `${tete}<label class="recherche">${ico('cherche', 18)}<input type="search" data-recherche="clients" value="${esc(S.rechClients)}" placeholder="Choisir le client…" aria-label="Choisir le client"></label>${boutonsNouveauTiers(true)}
        <section class="widget"><div class="convs">${l.map((x) => `<button type="button" class="conv" data-devis-client="${esc(x.id)}">${avatarTiers(x)}<span class="txt"><b>${esc(x.nom)}</b><small>${esc([x.ville, x.remise ? `remise ${x.remise} %` : 'prix net'].filter(Boolean).join(' · '))}</small></span><span class="droite">›</span></button>`).join('') || '<p class="vide">Aucun client.</p>'}</div></section>`;
    }
    const recap = `<section class="widget panier"><div class="client-devis">${avatarTiers(t, 56)}<div style="flex:1;min-width:0"><b>${esc(t ? t.nom : '—')}</b><small>${esc([t && t.ville, `niveau de prix ${(t && +t.niveau) || 1}`, t && +t.remise ? `remise ${t.remise} %` : ''].filter(Boolean).join(' · '))}</small></div>${d.etape === 2 ? '<button type="button" class="btn-verre petit" data-devis-etape="1">Changer</button>' : ''}</div><div class="lignes-panier">
      ${d.lignes.map((l, i) => `<div class="ligne-devis">${vignetteLigne(l)}<button type="button" class="txt" data-voir-article="${esc(l.produit)}" title="Prix et remise"><b>${esc(l.desc)}</b><small class="trio-prix">${esc(trioTxt(trioPrix(S.produitsCache[l.produit], l.pu, l.remise)))}${l.auto ? ` · ${esc(l.auto)}` : ''}${l.remise ? '' : ' · remise ›'}</small>${FD().boitageVente(S.produitsCache[l.produit]) ? `<small class="boitage">${esc(texteBoitage(S.produitsCache[l.produit], l.qte))}</small>` : ''}</button><div class="stepper" role="group" aria-label="Quantité"><button type="button" data-qte="${i}" data-pas="-1" aria-label="Retirer un">−</button><span>${l.qte}</span><button type="button" data-qte="${i}" data-pas="1" aria-label="Ajouter un">+</button></div></div>`).join('') || '<p class="vide">Ajoutez des produits.</p>'}</div>
      <div class="totaux-devis"><div><span>Total HT</span><b>${euros(total.ht)}</b></div><div class="ligne-marge">${blocMarge(total.marge)}</div><div class="ttc"><span>Total TTC</span><b>${euros(total.ttc)}</b></div></div>
      ${d.etape === 2 ? `<button type="button" class="btn-metal plein" data-devis-etape="3" ${d.lignes.length ? '' : 'disabled'}>Suivant : envoyer au client ${ico('envoyer', 18, 2.2)}</button>` : ''}</section>`;
    if (d.etape === 2) {
      // « Rayons » sans recherche : les tuiles seulement, comme l'accueil de la boutique (rien à lire sur le serveur)
      const visuel = rayonsPrets(); const ray = visuel && choixRayon(S.devisCat); const accueilRayons = visuel && S.devisCat === 'tout' && !S.rechStock.trim();
      if (!S.produitsCharges && !accueilRayons) lancerRechercheStock();
      const dans = new Map(d.lignes.map((l) => [l.produit, l.qte]));
      // Articles en widgets (25/11/2026) : toucher l'article = page article (prix net, remise) ; « + » = ajout direct
      const histo = S.devisCat === 'historique' ? historiqueClient(d.tiers) : null;
      const filtre = histo && S.rechStock.trim() ? normaliser(S.rechStock.trim()) : '';
      const liste = (histo ? S.produits.filter((p) => histo[p.id] && (!filtre || normaliser([p.ref, p.libelle, p.code_barres, p.marque].join(' ')).includes(filtre))) : S.produits).slice(0, histo ? 150 : ray ? 2000 : 40);
      // Prix affiché (15/12/2026) : condition du client (prix négocié ou remise client) = prix client en bronze lumineux ;
      // sinon prix de vente de base en noir.
      const prods = S.produitsCharges === true ? liste.map((p) => { const px = prixPour(d.tiers, p); const st = +p.stock || 0; const cond = px.auto === 'prix client' || +px.remise > 0; const tr = trioPrix(p, px.pu, px.remise); const aff = tr.net; const hx = histo && histo[p.id]; return `<div class="widget-produit" data-voir-article="${esc(p.id)}" role="button" tabindex="0" aria-label="${esc(p.libelle || p.ref)} : prix et remise"><div class="visuel"><span class="photo-doc">${p.image && /^(data:image|https:)/.test(p.image) ? `<img src="${esc(p.image)}" alt="" data-zoom="${esc(p.image)}" title="Voir la photo en grand">` : ''}</span>${promoActive(p) ? '<span class="badge-promo">Promo</span>' : ''}</div><b class="nom">${esc(p.libelle || p.ref)}</b><small>${esc(p.ref || '')} · <span class="${st > 0 ? 'en-stock' : 'rupture'}">${st > 0 ? `stock ${st.toLocaleString('fr-FR')}` : 'rupture'}</span>${FD().boitageVente(p) ? ` · <span class="boitage">${esc(texteBoitage(p).toLowerCase())}</span>` : ''}</small><small class="trio-prix">Base ${euros(tr.base)} · remise ${tr.remise ? pc(tr.remise) : '0 %'}</small>${hx ? `<small class="histo-ligne">Déjà pris : ${hx.qte.toLocaleString('fr-FR')} · ${euros(hx.pu)}${hx.date ? ` le ${new Date(hx.date).toLocaleDateString('fr-FR')}` : ''}</small>` : ''}<div class="bas"><b class="prix${cond ? ' cond' : ''}" title="${cond ? 'Prix client' : 'Prix de vente'}">${euros(aff)}${cond ? '<small>prix client</small>' : ''}</b><button type="button" class="ajout ${dans.has(p.id) ? 'dans' : ''}" data-ajout-produit="${esc(p.id)}" aria-label="Ajouter ${esc(p.libelle || p.ref)}">${dans.has(p.id) ? `× ${dans.get(p.id)} ajouté${dans.get(p.id) > 1 ? 's' : ''}` : '+'}</button></div></div>`; }).join('') : '<p class="vide">Chargement du catalogue…</p>';
      return `${tete}<div class="devis-grille"><div><div class="stk-cherche"><label class="recherche">${ico('cherche', 18)}<input type="search" data-recherche="stock" value="${esc(S.rechStock)}" placeholder="Chercher un produit ou scanner un code-barres" aria-label="Chercher un produit"></label><button type="button" class="scan verre" data-scanner-devis aria-label="Scanner un code-barres">${ico('codebarre', 22)}</button></div>
        ${visuel ? blocRayons(S.devisCat, [['vendus', 'Les + vendus'], ['historique', 'Historique']], 'data-famille', false, !!S.rechStock.trim()) : `<div class="puces" role="group" aria-label="Familles">${FAMILLES_DEVIS.map(([k, n]) => `<button type="button" data-famille="${k}" class="${S.devisCat === k ? 'actif' : ''}">${n}</button>`).join('')}</div>`}
        ${accueilRayons ? '' : `<div class="produits-widgets">${prods || `<p class="vide">${S.produitsCharges === true && S.rechStock.trim() && S.devisCat !== 'historique' ? `Aucun produit ne correspond à « ${esc(S.rechStock.trim())} ».` : S.devisCat === 'historique' ? 'Ce client n’a encore rien acheté (ou aucun article ne correspond à la recherche).' : S.produitsCharges ? 'Aucun produit dans cette famille.' : 'Chargement des produits…'}</p>`}</div>${ray && S.devisSuite && S.produitsCharges === true && !S.rechStock.trim() ? '<button type="button" class="btn-verre plein" data-ray-suite>Afficher plus de produits</button>' : ''}`}${boutonCreerProduit(liste)}</div>
        <div class="colonne-panier">${recap}</div></div>`;
    }
    const modif = d.edite && d.edite.etat !== 'brouillon';
    return `${tete}${recap}
      <section class="widget"><label class="champ">Note sur ${cmd ? 'la commande' : 'la proposition commerciale'} (visible par le client)<textarea data-devis-note rows="3" maxlength="2000">${esc(d.note)}</textarea></label><p class="vide">${cmd ? 'Commande client : préparation et livraison suivies sur le PC.' : 'Valable 15 jours.'} ${t && t.cond ? 'Paiement : ' + esc(t.cond) + '.' : ''}</p></section>
      <section class="widget envoi-etape"><div class="tete"><h2>Envoyer au client</h2></div>${blocClientDoc(t)}
        <p>${cmd ? 'La confirmation de commande' : 'La proposition commerciale'} part en PDF par e-mail à <b>${esc(emailsClient(d.tiers)[0] || 'l’adresse que vous indiquerez')}</b>${patron() && patron().email !== (S.user && S.user.email) ? `, avec <b>${esc(nomDe(patron()))}</b> en copie` : ''}. Vous relisez le message et le PDF avant l’envoi.</p></section>
      <button type="button" class="btn-metal plein" data-devis-valider data-et-envoyer>${modif ? 'Enregistrer et envoyer au client' : cmd ? 'Valider la commande et l’envoyer' : 'Valider la proposition et l’envoyer'} ${ico('envoyer', 18, 2.2)}</button>
      <button type="button" class="btn-verre plein" data-devis-valider>${modif ? 'Enregistrer sans envoyer' : 'Valider sans envoyer'}</button>
      <button type="button" class="btn-verre plein" data-devis-brouillon>Enregistrer en brouillon</button>`;
  }
  // Confirmation d'ajout / de retrait (15/12/2026, demande : « quand j'ajoute un produit je veux une confirmation d'ajout, et
  // pareil quand j'en enlève un ») : bandeau en haut de l'écran (vert = ajouté, rouge = retiré) + petite vibration.
  function confirmer(texte, retrait) {
    let el = document.getElementById('confirm-panier');
    if (!el) { el = document.createElement('div'); el.id = 'confirm-panier'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
    el.className = retrait ? 'retrait' : 'ajout'; el.innerHTML = `<b>${retrait ? '−' : '✓'}</b><span>${esc(texte)}</span>`;
    el.classList.add('vu'); clearTimeout(confirmer.m); confirmer.m = setTimeout(() => el.classList.remove('vu'), 2200);
    try { if (navigator.vibrate) navigator.vibrate(retrait ? [30, 40, 30] : 40); } catch { /* */ }
  }
  // Fenêtre au milieu de l'écran (15/12/2026, demande : « le message de confirmation je le veux en plein milieu : voulez-vous
  // valider l'ajout de ce produit au panier, avec un bouton Valider ou Refuser ») → Promise<boolean>. Aucun bouton n'a le
  // focus : un scan de douchette pendant la question ne valide rien par erreur (Échap = Refuser).
  function demanderPanier(titre, p, detail, retrait) {
    return new Promise((ok) => {
      const f = document.createElement('div'); f.className = 'modale-panier';
      f.innerHTML = `<div class="modale-panier-boite ${retrait ? 'retrait' : 'ajout'}" role="dialog" aria-modal="true" aria-label="${esc(titre)}">
        <h3>${esc(titre)}</h3><div class="modale-panier-art">${p ? imageProduit(p, 64) : ''}<div><b>${esc(p ? p.libelle || p.ref : '')}</b><small>${esc(detail || '')}</small></div></div>
        <div class="modale-panier-boutons"><button type="button" class="btn-verre" data-non>${retrait ? 'Non' : 'Refuser'}</button><button type="button" class="btn-metal${retrait ? ' danger' : ''}" data-oui>${retrait ? 'Oui, supprimer' : 'Valider'}</button></div></div>`;
      const fin = (v) => { document.removeEventListener('keydown', esc2, true); f.remove(); ok(v); };
      const esc2 = (e) => { if (e.key === 'Escape') { e.preventDefault(); fin(false); } };
      f.addEventListener('click', (e) => { if (e.target.closest('[data-oui]')) fin(true); else if (e.target.closest('[data-non]') || e.target === f) fin(false); });
      document.addEventListener('keydown', esc2, true); document.body.appendChild(f);
    });
  }
  // 18/12/2026 (demande : « dans l'étape 2 et l'étape 3, je veux voir le prix de base, la remise et le prix après remise ») :
  // base = prix net du catalogue (ou le prix de la ligne libre), remise = écart total avec la base (prix client, promo, remise),
  // net = prix unitaire facturé (P.U. × (1 − remise)).
  const trioPrix = (p, pu, remise) => { const net = rond2((+pu || 0) * (1 - (+remise || 0) / 100)); const base = (p && prixNet(p)) || +pu || 0;
    return { base, net, remise: base > 0 && net < base ? Math.round((1 - net / base) * 1000) / 10 : 0 }; };
  const trioTxt = (x) => `Base ${euros(x.base)} · remise ${x.remise ? pc(x.remise) : '0 %'} · ${euros(x.net)} HT`;
  const detailPrix = (d, p, qte) => { const px = prixPour(d.tiers, p); const pu = rond2(px.pu * (1 - (+px.remise || 0) / 100)); return `${p.ref || ''} · ${euros(pu)} HT${qte ? ` · quantité ${qte}` : ''}`; };
  // Ajout d'un article au devis / à la commande : déjà présent = quantité + 1 (pas de 2e ligne), remise ramenée au maximum.
  // Rupture de stock (18/12/2026, même règle que le PC : FMDERP.manqueStock) : pas de proposition ni de commande sur un
  // article qui n'est pas en stock, ni plus que le stock physique (quantité totale de l'article sur le document).
  const qteDoc = (d, id, sauf) => d.lignes.reduce((a, x) => a + (x !== sauf && x.produit === id ? +x.qte || 0 : 0), 0);
  const manqueStock = (p, qte) => (window.FMDERP && window.FMDERP.manqueStock ? window.FMDERP.manqueStock(p, qte, window.FMDERP.misDeCote(S.crm || {}, p && p.id)) : ''); // sans ce qui est mis de côté pour des clients
  // Boîtage de vente (22/12/2026, même règle que le PC : erp-donnees.js) : stock à l'unité, quantité vendue par multiple.
  const FD = () => window.FMDERP;
  const texteBoitage = (p, qte) => (p ? FD().texteBoitage(p, qte) : '');
  // Créer un produit introuvable (22/12/2026, comme le PC : FMDERP.devinerSaisie, FMDERP.produitRapide) : bouton sous les résultats,
  // sauf si la référence ou le code-barres tapé existe déjà à l'identique.
  function boutonCreerProduit(liste) {
    const q = S.rechStock.trim(); if (!q || S.produitsCharges !== true || ['historique', 'vendus'].includes(S.devisCat)) return '';
    const qn = q.toLowerCase(); const cb = q.replace(/\s/g, '');
    if (liste.some((p) => String(p.ref || '').trim().toLowerCase() === qn || String(p.code_barres || '').replace(/\s/g, '') === cb)) return '';
    return `<button type="button" class="btn-verre creer-produit" data-creer-produit>${ico('plus', 18, 2.4)}<span>Créer un produit<small>${window.FMDERP.devinerSaisie(q).nom} : ${esc(q)}</small></span></button>`;
  }
  function feuilleProduit(q) {
    const s = window.FMDERP.devinerSaisie(q); const val = (k) => (s.champ === k ? esc(s.texte) : '');
    const fourns = ((S.crm && S.crm.tiers) || []).filter((t) => t.fournisseur).sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr'));
    ouvrirFeuille(`<h3>Créer un produit</h3><form class="form-tiers" data-form-produit autocomplete="off">
      <label class="champ">Nom *<input name="libelle" value="${val('libelle')}" required maxlength="140"></label>
      <label class="champ">Référence *<input name="ref" value="${val('ref')}" required maxlength="60"></label>
      <label class="champ">Fournisseur *<input name="fourn_nom" list="liste-fourn" required placeholder="Tapez son nom" autocomplete="off"><datalist id="liste-fourn">${fourns.map((t) => `<option value="${esc(t.nom)}"></option>`).join('')}</datalist></label>
      <div class="deux"><label class="champ">Prix d’achat HT *<input name="pa" inputmode="decimal" required></label><label class="champ">Prix de vente HT<input name="pv" inputmode="decimal"></label></div>
      <label class="champ">Code-barres<input name="code_barres" value="${val('code_barres')}" inputmode="numeric" maxlength="20"></label>
      <label class="champ">Quantité en stock<input name="stock" inputmode="numeric" placeholder="0"></label><p class="aide">Un produit à 0 est créé, mais ne peut pas être ajouté au document.</p>
      <button class="btn-metal" type="submit">Créer le produit</button><button class="btn-verre" type="button" data-fermer>Annuler</button></form>`);
  }
  async function creerProduitDevis(f) {
    const D = window.FMDERP; const nomF = normNom(f.fourn_nom.value); D.MOI = nomDe(S.profil);
    const fo = ((S.crm && S.crm.tiers) || []).filter((t) => t.fournisseur && normNom(t.nom) === nomF)[0]; if (!fo) throw new Error('choisissez le fournisseur dans la liste proposée');
    const p = D.produitRapide({ libelle: f.libelle.value, ref: f.ref.value, fournisseur: fo.id, pa: f.pa.value, pv: f.pv.value, code_barres: f.code_barres.value });
    // Déjà au catalogue (même référence ou même code-barres) : pas de doublon, la fiche existante n'est pas modifiée.
    const lire = async (k, l) => { const { data, error } = await sb.from('crm_produits').select('id,data').eq('supprime', false).in(k, l).limit(1); if (error) throw new Error(error.message); return lignesProduits(data)[0]; };
    const ex = (await lire('ref', [...new Set([p.ref, p.ref.toUpperCase(), p.ref.toLowerCase()])])) || (p.code_barres ? await lire('ean', [p.code_barres]) : null);
    if (ex) { S.produitsCache[ex.id] = ex; return { p: ex, existe: true }; }
    const st = Math.floor(parseFloat(String(f.stock.value).replace(',', '.')) || 0); let mvt = null;
    if (st > 0) { const tmp = { produits: [p], mouvements: [] }; D.mouvement(tmp, p.id, st, 'Stock initial'); mvt = tmp.mouvements[0]; }
    const { error } = await sb.from('crm_produits').insert({ id: String(p.id), data: p, supprime: false, poste: 'mobile-' + moi() }); if (error) throw new Error(error.message);
    try { await sb.from('evenements').insert({ module: 'crm', cle: 'produits', poste: 'mobile-' + moi() }); } catch { /* les PC relisent toutes les minutes */ }
    S.produitsCache[p.id] = p;
    // Journal du CRM (mouvement « Stock initial » + événement) en arrière-plan : le produit est déjà enregistré.
    const ev = { id: 'ev' + Date.now().toString(36), d: p.cree, par: D.MOI, objet: { type: 'produit', id: p.id }, titre: `Produit ${p.ref} créé (téléphone)`, texte: '', type: 'auto' };
    modifierCRM((db) => { if (!db.evenements.some((x) => x.id === ev.id)) db.evenements.unshift(ev);
      if (mvt) { if (!Array.isArray(db.mouvements)) db.mouvements = []; if (!db.mouvements.some((x) => x.id === mvt.id)) db.mouvements.unshift(mvt); if (db.mouvements.length > 500) db.mouvements.length = 500; } }).catch((e) => console.warn('journal du produit', e));
    return { p, existe: false };
  }
  function ajouterAuDevis(d, p) {
    const l = d.lignes.find((x) => x.produit === p.id); const pas = FD().pasVente(p); const suivante = l ? FD().qteSuivante(p, l.qte, 1) : pas;
    const m = manqueStock(p, qteDoc(d, p.id, l) + suivante); if (m) { toast(m); return 0; }
    if (l) { l.qte = suivante; const mx = remiseMaxLigne(p, l.pu, l.qte); if ((+l.remise || 0) > mx) l.remise = mx; return l.qte; }
    const px = prixPour(d.tiers, p); d.lignes.push({ produit: p.id, desc: p.libelle || [p.modele, p.couleur, p.taille].filter(Boolean).join(' ') || p.ref, tva: 20, qte: pas, ...px, remise: Math.min(+px.remise || 0, remiseMaxLigne(p, px.pu, pas)) });
    return pas;
  }
  // Douchette / caméra sur l'étape « articles » du devis (15/12/2026, demande : « si je scanne plusieurs fois le même article
  // sur la même commande, que ça ajoute en quantité au lieu de faire une nouvelle ligne ») : code-barres ou référence EXACTS
  // → article ajouté tout de suite (ou quantité + 1), champ vidé pour le scan suivant. Sinon : simple recherche.
  async function scanDevis(code) {
    const d = S.devis; const q = String(code || '').trim(); if (!d || d.etape !== 2 || !q) return false;
    const cb = q.replace(/\s/g, ''); const qn = q.toLowerCase();
    let l = []; try { l = await chercherProduits(q, 8, 'tout'); } catch { return false; }
    const ex = l.filter((p) => String(p.code_barres || '').replace(/\s/g, '') === cb || String(p.ref || '').trim().toLowerCase() === qn);
    if (ex.length !== 1 || S.devis !== d) return false;
    const p = ex[0]; S.produitsCache[p.id] = p; S.rechStock = ''; const c0 = app.querySelector('[data-recherche="stock"]'); if (c0) c0.value = '';
    // 16/12/2026 (demande : « on va enlever le message de validation quand j'ajoute un produit ») : ajout direct.
    const n = ajouterAuDevis(d, p); if (!n) return true;
    S.rechStock = ''; lancerRechercheStock(); rendre(true);
    const c = app.querySelector('[data-recherche="stock"]'); if (c) c.focus();
    confirmer(n > 1 ? `Quantité ${n} : ${p.libelle || p.ref}` : `Ajouté au panier : ${p.libelle || p.ref}`); return true;
  }
  // Page article (25/11/2026) : prix net, prix de la ligne, quantité, remise (bloquée au maximum autorisé)
  function saisieArticle(d) {
    const p = S.produitsCache[d.article]; const l = d.lignes.find((x) => x.produit === p.id);
    if (!d.saisie || d.saisie.produit !== p.id) { const px = l ? { pu: l.pu, auto: l.auto, remise: l.remise } : prixPour(d.tiers, p); const q = l ? l.qte : FD().pasVente(p);
      d.saisie = { produit: p.id, pu: +px.pu || 0, auto: px.auto, qte: q, remise: String(Math.min(+px.remise || 0, remiseMaxLigne(p, px.pu, q)) || '') }; }
    const x = d.saisie; const max = remiseMaxLigne(p, x.pu, x.qte); const r = x.remise === '' ? 0 : Number(String(x.remise).replace(',', '.'));
    const invalide = !Number.isFinite(r) || r < 0; const trop = !invalide && r > max + 1e-9 && rond2(x.pu * (1 - r / 100)) < plancherPrix(p, x.qte) - 0.005;
    const pu = rond2(x.pu * (1 - (invalide || trop ? 0 : r) / 100));
    return { p, l, x, max, r, invalide, trop, pu, ht: rond2(pu * x.qte), ttc: rond2(pu * x.qte * 1.2) };
  }
  // Fiche article du devis (15/12/2026, croquis de l'utilisateur) : à gauche un pavé de remises qui se suivent (−10 % sur
  // 10 € = 9 €, encore −10 % = 8,10 €) ; au centre le tarif (comme avant, sans « Prix minimum accepté » ni « Remise maximale
  // autorisée ») + les remises selon la quantité (p.remises_qte, réglées sur la fiche produit du PC) ; à droite la photo puis
  // la description. La remise reste bloquée au maximum autorisé (message seulement quand on le dépasse).
  function pageArticle(d) {
    const a = saisieArticle(d); const { p, l, x } = a; const net = prixNet(p); const cmd = d.type === 'cmd';
    const paliers = (p.remises_qte || []).filter((q) => +q.qte > 0 && +q.remise > 0).sort((m, n) => m.qte - n.qte);
    const st = +p.stock || 0; const emp = emplacements(p);
    const touches = (signe) => [1, 5, 10, 20].map((k) => `<button type="button" class="${signe < 0 ? 'moins' : 'plus'}" data-art-pave="${signe * k}" aria-label="${signe < 0 ? 'Remise de' : 'Augmenter de'} ${k} %">${signe < 0 ? '−' : '+'}${k}<small>%</small></button>`).join('');
    const desc = String(p.description || '').replace(/<[^>]*>/g, ' ').replace(/[ \t]+/g, ' ').trim();
    return `<div class="fil-tete" style="border:0;padding:0 0 8px"><button type="button" class="retour" data-article-retour aria-label="Retour">${ico('retour', 20, 2.2)}</button><b style="font:700 20px var(--titre)">${esc(p.libelle || p.ref)}</b></div>
      <div class="article-3col">
      <section class="widget article-pave"><h3>Remise rapide</h3><p class="aide-remise">Les pourcentages s’additionnent : −20 puis −20 = 40 % de remise.</p>
        <div class="pave">${touches(-1)}${touches(1)}</div>
        <div class="pave-etat"><span>Remise totale</span><b data-art-rtot>${pc(a.invalide || a.trop ? 0 : a.r)}</b></div>
        <button type="button" class="btn-verre plein" data-art-pave="0">Annuler la remise</button></section>
      <section class="widget chaud article-prix">
        <div class="ligne-prix"><span>Prix net HT</span><b>${euros(net)}</b></div>
        ${promoActive(p) ? `<div class="ligne-prix"><span>Prix promo HT</span><b>${euros(+p.prix_promo)}</b></div>` : ''}
        ${x.auto === 'prix client' ? `<div class="ligne-prix"><span>Prix négocié pour ce client</span><b>${euros(x.pu)}</b></div>` : ''}
        <div class="ligne-prix"><span>Quantité</span><div class="stepper" role="group" aria-label="Quantité"><button type="button" data-art-qte="-1" aria-label="Retirer un">−</button><span data-art-q>${x.qte}</span><button type="button" data-art-qte="1" aria-label="Ajouter un">+</button></div></div>
        ${FD().boitageVente(p) ? `<p class="boitage" data-art-boitage>${esc(texteBoitage(p, x.qte))}</p>` : ''}
        <label class="champ">Remise (%)<input type="number" inputmode="decimal" min="0" max="${a.max}" step="0.5" data-art-remise value="${esc(x.remise)}" placeholder="0"></label>
        <label class="champ">ou prix unitaire HT souhaité (€)<input type="number" inputmode="decimal" min="0" step="0.01" data-art-prix value="${a.r > 0 && !a.trop && !a.invalide ? a.pu : ''}" placeholder="${esc(String(x.pu).replace('.', ','))}"></label>
        <p class="erreur-remise" data-art-erreur ${a.trop || a.invalide ? '' : 'hidden'}>${a.invalide ? 'Remise invalide.' : `Prix sous le minimum accepté (remise maximale ${pc(a.max)}) : impossible.`}</p>
        <div class="totaux"><span>Prix unitaire HT <b data-art-pu>${euros(a.pu)}</b></span><span>Total HT <b data-art-ht>${euros(a.ht)}</b></span><span class="ttc">TTC <b data-art-ttc>${euros(a.ttc)}</b></span></div>
        ${d.tiers ? `<label class="coche-cond"><input type="checkbox" data-art-cond ${x.cond ? 'checked' : ''}><span>Enregistrer ce prix en condition client<small>${esc((tiersDe(d.tiers) || {}).nom || 'Ce client')} retrouvera ce prix sur ce produit (propositions commerciales, commandes, PC et mobile)${x.auto === 'prix client' ? ' · remplace le prix client actuel' : ''}.</small></span></label>` : ''}
        <button type="button" class="btn-metal plein" data-art-ok ${a.trop || a.invalide ? 'disabled' : ''}>${l ? 'Mettre à jour la ligne' : cmd ? 'Ajouter à la commande' : 'Ajouter à la proposition'}</button>
        ${l ? '<button type="button" class="btn-verre plein danger" data-art-retirer>Retirer cet article</button>' : ''}
        <div class="remises-qte" data-art-paliers>${blocPaliers(paliers, x.qte)}</div></section>
      <div class="article-droite">
        <section class="widget article-fiche"><div class="visuel">${imageProduit(p, 220)}</div><small>${esc([p.ref, p.marque].filter(Boolean).join(' · '))}</small>
          <small class="${st > 0 ? 'en-stock' : 'rupture'}">${st > 0 ? `${st.toLocaleString('fr-FR')} en stock` : 'Rupture de stock'}${emp.length ? ' · ' + esc(emp[0]) : ''}</small>${blocPhoto(p)}</section>
        <section class="widget article-desc">${textesArticle(p, desc)}</section>
      </div></div>`;
  }
  // Fiche produit en 4 parties (15/12/2026, comme sur le PC) : description, utilisation, caractéristiques (p.donnees_techniques,
  // « Nom : valeur » par ligne), avantages.
  function textesArticle(p, desc) {
    const part = (t, x) => `<div class="texte-p"><h3>${t}</h3>${String(x || '').trim() ? `<p>${esc(String(x).trim())}</p>` : '<p class="vide" style="padding:0">Non renseigné.</p>'}</div>`;
    const dt = String(p.donnees_techniques || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const carac = dt.length ? `<div class="texte-p"><h3>Caractéristiques</h3><table class="carac">${dt.map((l) => { const i = l.indexOf(':'); return i > 0 ? `<tr><th>${esc(l.slice(0, i).trim())}</th><td>${esc(l.slice(i + 1).trim())}</td></tr>` : `<tr><td colspan="2">${esc(l)}</td></tr>`; }).join('')}</table></div>` : part('Caractéristiques', '');
    return part('Description', desc) + part('Utilisation', p.utilisation) + carac + part('Avantages', p.avantages);
  }
  // Remises selon la quantité commandée (p.remises_qte = [{ qte, remise }]) : palier atteint mis en avant.
  function blocPaliers(paliers, qte) {
    if (!paliers.length) return '<h4>Remise selon la quantité</h4><p class="vide" style="padding:0">Pas de remise selon la quantité pour cet article.</p>';
    const atteint = paliers.filter((q) => +qte >= +q.qte).pop();
    return `<h4>Remise selon la quantité</h4><ul>${paliers.map((q) => `<li class="${q === atteint ? 'atteint' : ''}"><span>Dès ${(+q.qte).toLocaleString('fr-FR')} unités</span><b>jusqu’à ${pc(q.remise)}</b></li>`).join('')}</ul>`;
  }
  // Mise à jour en direct pendant la saisie de la remise (sans redessiner l'écran : le clavier reste ouvert)
  function majArticle() {
    const d = S.devis; if (!d || !d.article) return; const a = saisieArticle(d);
    const q = (s2) => app.querySelector(s2);
    const e = q('[data-art-erreur]'); if (e) { e.hidden = !(a.trop || a.invalide); e.textContent = a.invalide ? 'Remise invalide.' : `Prix sous le minimum accepté (remise maximale ${pc(a.max)}) : impossible.`; }
    const ch = q('[data-art-remise]'); if (ch) { ch.max = a.max; ch.classList.toggle('trop', a.trop || a.invalide); ch.setAttribute('aria-invalid', String(a.trop || a.invalide)); }
    const b = q('[data-art-ok]'); if (b) b.disabled = a.trop || a.invalide;
    const m = q('[data-art-max] b'); if (m) m.textContent = pc(a.max);
    const rt = q('[data-art-rtot]'); if (rt) rt.textContent = pc(a.trop || a.invalide ? 0 : a.r);
    const pl = q('[data-art-paliers]'); if (pl) pl.innerHTML = blocPaliers((a.p.remises_qte || []).filter((x2) => +x2.qte > 0 && +x2.remise > 0).sort((m2, n2) => m2.qte - n2.qte), a.x.qte);
    const mn = q('[data-art-min] b'); if (mn) mn.textContent = euros(plancherPrix(a.p, a.x.qte));
    const px = q('[data-art-prix]'); if (px && document.activeElement !== px) px.value = a.r > 0 && !a.trop && !a.invalide ? a.pu : '';
    [['[data-art-pu]', a.pu], ['[data-art-ht]', a.ht], ['[data-art-ttc]', a.ttc]].forEach(([k, v]) => { const el = q(k); if (el) el.textContent = euros(v); });
  }
  async function clicDevis(t) {
    const d = S.devis; if (!d) return false;
    const va = t.closest('[data-voir-article]'); if (va && !t.closest('[data-ajout-produit]')) { if (!S.produitsCache[va.dataset.voirArticle]) return true; d.article = va.dataset.voirArticle; d.saisie = null; rendre(); window.scrollTo(0, 0); lancerPhoto(d.article); return true; }
    const fa = t.closest('[data-famille]'); if (fa) { S.devisCat = fa.dataset.famille; S.produitsCharges = false; S.produits = []; lancerRechercheStock(); rendre(true); return true; }
    if (t.closest('[data-scanner-devis]')) { ouvrirScanner(); return true; }
    if (t.closest('[data-article-retour]')) { d.article = null; d.saisie = null; rendre(); return true; }
    // Pavé de remises (15/12/2026, rectifié par l'utilisateur : « −20 puis −20 = 40 %, pas 36 % ») : les pourcentages
    // s'ADDITIONNENT sur le prix de départ de la ligne (−k ajoute k points de remise, +k en retire, jamais sous 0) ; 0 = sans remise.
    const pv = t.closest('[data-art-pave]'); if (pv && d.saisie) { const a = saisieArticle(d); const k = +pv.dataset.artPave; const base = a.x.pu;
      if (!(base > 0)) return true; const avant = a.trop || a.invalide ? 0 : a.r;
      let r = k === 0 ? 0 : Math.max(0, Math.round((avant - k) * 100) / 100);
      // Au-delà du maximum : on applique le maximum (rond) au lieu de refuser.
      if (r > a.max + 1e-9) { r = a.max; toast(`Remise maximale appliquée : ${pc(a.max)} (le plus possible pour ${a.x.qte} unité${a.x.qte > 1 ? 's' : ''}).`); }
      d.saisie.remise = r ? String(r) : ''; const ch = app.querySelector('[data-art-remise]'); if (ch) ch.value = d.saisie.remise; majArticle(); return true; }
    const aq = t.closest('[data-art-qte]'); if (aq && d.saisie) { { const p = S.produitsCache[d.saisie.produit]; d.saisie.qte = Math.max(FD().pasVente(p), FD().qteSuivante(p, d.saisie.qte, +aq.dataset.artQte)); const z = app.querySelector('[data-art-boitage]'); if (z) z.textContent = texteBoitage(p, d.saisie.qte); } const sp = app.querySelector('[data-art-q]'); if (sp) sp.textContent = d.saisie.qte; majArticle(); return true; }
    if (t.closest('[data-art-ok]') && d.saisie) { const a = saisieArticle(d); if (a.trop || a.invalide) { toast(`Remise bloquée : maximum autorisé ${pc(a.max)}.`); return true; }
      if (!a.l || a.x.qte > a.l.qte) { const m = manqueStock(a.p, qteDoc(d, a.p.id, a.l) + a.x.qte); if (m) { toast(m); return true; } }
      if (a.l && a.x.qte < a.l.qte && !(await demanderPanier('Êtes-vous sûr de supprimer cette quantité ?', a.p, `Quantité ${a.l.qte} → ${a.x.qte}`, true))) return true;
      if (d.saisie.cond) { const t0 = tiersDe(d.tiers); const rc = (t0 && +t0.remise) || 0; const min = plancherPrix(a.p, 1);
        if (a.pu < min - 0.005) { toast(`Prix client non enregistré : ${euros(a.pu)} est sous le minimum accepté à l’unité (${euros(min)}).`); return true; }
        // Prix client = prix avant la remise du client (le devis applique ensuite sa remise, comme le PC D.prixPour) : le client retrouve ce prix.
        const puCond = rc > 0 && rc < 100 ? rond2(a.pu / (1 - rc / 100)) : a.pu;
        try { await enregistrerPrixClient(d.tiers, a.p.id, puCond); toast(`Condition client enregistrée : ${a.p.ref || a.p.libelle} à ${euros(a.pu)} HT pour ${(t0 && t0.nom) || 'ce client'}.`); }
        catch (er) { toast('Prix client non enregistré : ' + er.message); return true; } }
      const val = { produit: a.p.id, desc: a.p.libelle || [a.p.modele, a.p.couleur, a.p.taille].filter(Boolean).join(' ') || a.p.ref, tva: 20, qte: a.x.qte, pu: a.x.pu, remise: Math.round(a.r * 100) / 100, auto: a.x.auto };
      if (a.l) Object.assign(a.l, val); else d.lignes.push(val); d.article = null; d.saisie = null; rendre(); confirmer(a.l ? `Ligne mise à jour : ${val.desc}` : `Ajouté au panier : ${val.desc}`); return true; }
    if (t.closest('[data-art-retirer]') && d.saisie) { if (!(await demanderPanier('Êtes-vous sûr de supprimer ce produit du panier ?', S.produitsCache[d.saisie.produit], '', true))) return true;
      const i = d.lignes.findIndex((x) => x.produit === d.saisie.produit); const desc = i >= 0 ? d.lignes[i].desc : ''; if (i >= 0) d.lignes.splice(i, 1); d.article = null; d.saisie = null; rendre(); confirmer(`Retiré du panier : ${desc}`, true); return true; }
    if (t.closest('[data-devis-retour]')) { if (d.edite && d.etape <= 2) { if (window.confirm('Abandonner les modifications ?')) { const c0 = d.edite.k + ':' + d.edite.id; S.devis = null; ouvrirDoc(c0); } return true; } if (d.etape > 1) d.etape -= 1; else if (!d.lignes.length || window.confirm(d.type === 'cmd' ? 'Abandonner cette commande ?' : 'Abandonner cette proposition commerciale ?')) { S.devis = null; S.route = 'commerce'; } else S.route = 'commerce'; rendre(); return true; }
    const c = t.closest('[data-devis-client]'); if (c) { d.tiers = c.dataset.devisClient; d.lignes.forEach((l) => { const p = S.produitsCache[l.produit]; if (p) Object.assign(l, prixPour(d.tiers, p)); }); d.etape = 2; S.rechStock = ''; lancerRechercheStock(); rendre(); return true; }
    if (t.closest('[data-creer-produit]')) { feuilleProduit(S.rechStock.trim()); return true; }
    const e = t.closest('[data-devis-etape]'); if (e) { d.etape = +e.dataset.devisEtape; rendre(); window.scrollTo(0, 0); return true; }
    const a = t.closest('[data-ajout-produit]');
    if (a) { const p = S.produitsCache[a.dataset.ajoutProduit]; if (!p) return true;
      const n = ajouterAuDevis(d, p); if (!n) return true; rendre(true); confirmer(n > 1 ? `Quantité ${n} : ${p.libelle || p.ref}` : `Ajouté au panier : ${p.libelle || p.ref}`); return true; }
    const q = t.closest('[data-qte]'); if (q) { const l = d.lignes[+q.dataset.qte]; if (!l) return true;
      const pq = l.produit ? S.produitsCache[l.produit] : null; const delta = FD().qteSuivante(pq, l.qte, +q.dataset.pas) - l.qte; // un boîtage à la fois
      if (delta > 0 && l.produit) { const m = manqueStock(S.produitsCache[l.produit], qteDoc(d, l.produit) + delta); if (m) { toast(m); return true; } }
      // 16/12/2026 : seule question gardée = « Êtes-vous sûr de supprimer… » (une référence ou une quantité)
      if (delta < 0 && !(await demanderPanier(l.qte + delta <= 0 ? 'Êtes-vous sûr de supprimer ce produit du panier ?' : 'Êtes-vous sûr de supprimer cette quantité ?', S.produitsCache[l.produit] || { libelle: l.desc }, l.qte + delta <= 0 ? '' : `Quantité ${l.qte} → ${l.qte + delta}`, true))) return true;
      l.qte += delta; if (l.qte <= 0) { d.lignes.splice(+q.dataset.qte, 1); confirmer(`Retiré du panier : ${l.desc}`, true); }
      else confirmer(`${delta > 0 ? 'Ajouté' : 'Retiré'} : ${l.desc} (quantité ${l.qte})`, delta < 0);
      if (l.qte > 0) { const p = S.produitsCache[l.produit]; const mx = p ? remiseMaxLigne(p, l.pu, l.qte) : +l.remise || 0; if ((+l.remise || 0) > mx) { l.remise = mx; toast(`Remise ramenée à ${pc(mx)} (maximum pour ${l.qte} unité${l.qte > 1 ? 's' : ''}).`); } }
      rendre(true); return true; }
    if (t.closest('[data-devis-valider]') || t.closest('[data-devis-brouillon]')) { const b = t.closest('button'); b.disabled = true; const valider = !!t.closest('[data-devis-valider]');
      const n = app.querySelector('[data-devis-note]'); if (n) d.note = n.value;
      const etEnvoyer = valider && !!t.closest('[data-et-envoyer]');
      try { const r = await enregistrerDevis(d, valider, etEnvoyer); S.devis = null; S.route = 'commerce'; ouvrirDoc((r.cmd ? 'commandes:' : 'propositions:') + r.id);
        if (etEnvoyer) { feuilleEnvoi((r.cmd ? 'commandes:' : 'propositions:') + r.id); return true; }
        toast(r.modif ? `${r.cmd ? 'Commande' : 'Proposition commerciale'} ${r.ref} modifiée : visible sur le PC.` : valider ? `${r.cmd ? 'Commande' : 'Proposition commerciale'} ${r.ref} validée${r.envoye ? ' et envoyée pour contrôle' : ''} : visible sur le PC.` : `Brouillon ${r.ref} enregistré : à finir sur le PC.`); }
      catch (er) { b.disabled = false; toast((d.type === 'cmd' ? 'Commande' : 'Proposition commerciale') + ' non enregistrée : ' + er.message); } return true; }
    return false;
  }
  // Enregistrement dans le CRM en ligne (donnees-fmd/crm/crm.json), comme un PC : lecture de la dernière version du serveur,
  // ajout du devis, nouvelle révision (_rev / _parent) → les PC la fusionnent. Si un PC enregistre entre la lecture et l'envoi,
  // le téléphone relit et recommence (jamais d'écrasement). Puis signal « crm » aux PC ouverts et carte « À contrôler ».
  async function enregistrerDevis(d, valider, sansControle) {
    const auteur = nomDe(S.profil); const pad = (n, l) => String(n).padStart(l, '0'); const cmd = d.type === 'cmd';
    // Contrôle avant validation (comme le PC) : remise au-delà de l'autorisé (ex. prix négocié trop bas) → accord de Farid sur le PC
    if (valider) { const hors = d.lignes.filter((l) => { const x = typePrix(l); return x && x.type === 'hors'; });
      if (hors.length) throw new Error(`remise au-delà de l’autorisé sur ${hors.map((l) => l.desc).join(', ')} : enregistrez en brouillon, l’accord de Farid se fait sur le PC`); }
    for (let essai = 0; essai < 12; essai++) {
      if (essai) await pauseCRM(essai);
      const { data: blob, error } = await sb.storage.from('donnees-fmd').download('crm/crm.json'); if (error || !blob) throw new Error('CRM illisible (' + ((error && error.message) || 'vide') + ')');
      const db = JSON.parse(await blob.text()); const rev = db._rev;
      ['propositions', 'commandes', 'factures', 'evenements', 'tiers'].forEach((k) => { if (!Array.isArray(db[k])) db[k] = []; }); db.compteurs = db.compteurs || {};
      const date = aujISO(); const maintenant = new Date().toISOString(); const id = (cmd ? 'cmd' : 'prop') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const prov = (db.compteurs.prov || 0) + 1; let ref;
      const cle = cmd ? 'co' : 'pr'; const pre = cmd ? 'CO' : 'PR';
      const ancien = d.edite ? (cmd ? db.commandes : db.propositions).find((x) => x.id === d.edite.id) : null;
      if (d.edite && !modifiable(cmd ? 'commandes' : 'propositions', ancien)) throw new Error('le document a changé sur le PC (commande ou facture faite, ou supprimé) : modification impossible');
      if (ancien && (ancien.etat !== 'brouillon' || !valider)) ref = ancien.ref; // modification : le document garde son numéro
      else if (valider) ref = window.FMDERP.prochaineRef(db, cle, date, d.tiers); // 18/12 : suite des n° de l'ancien logiciel (erp-donnees.js)
      else ref = window.FMDERP.refBrouillon(db, cmd ? 'cmd' : 'prop'); // brouillon : (PROV-CO…) à la suite des brouillons de l'ancien logiciel
      const t = db.tiers.find((x) => x.id === d.tiers) || {};
      // Encours client (commande validée, comme le PC js/erp-encours.js) : > +5 % du maximum = accord de Farid sur le PC
      if (cmd && valider && +t.encours_max > 0) {
        const nonFact = (c) => ['validee', 'en_cours', 'livree'].includes(c.etat) && !c.facturee && !(c.liens || []).some((x) => x.type === 'fact');
        const avant = db.factures.filter((x) => x.tiers === t.id && !x.payee).reduce((s2, x) => s2 + ttcD(x), 0) + db.commandes.filter((x) => x.tiers === t.id && nonFact(x) && !(ancien && x.id === ancien.id)).reduce((s2, x) => s2 + ttcD(x), 0);
        const apres = rond2(avant + ttcD(d)); const dep = (apres - t.encours_max) / t.encours_max;
        if (dep > 0.05) throw new Error(`encours du client dépassé (${euros(apres)} pour ${euros(t.encours_max)} autorisés) : enregistrez en brouillon, l’accord de Farid se fait sur le PC`);
        if (dep > 0 && essai === 0 && !window.confirm(`Encours après cette commande : ${euros(apres)} pour ${euros(t.encours_max)} autorisés. Valider quand même ?`)) throw new Error('validation annulée');
      }
      const fin = new Date(date + 'T12:00:00'); fin.setDate(fin.getDate() + 15);
      const lignes = d.lignes.map((l) => { const x = { produit: l.produit, desc: l.desc, tva: 20, pu: rond2(l.pu), qte: l.qte, remise: +l.remise || 0, auto: l.auto };
        if (valider) { const tp = typePrix(l); if (tp) Object.assign(x, { prix_net: rond2(tp.net), type_prix: tp.type, remise_eff: rond2(tp.remise), remise_autorisee: tp.autorise }); } return x; });
      const o = cmd
        ? { id, ref, tiers: d.tiers, ref_client: '', date, livraison: '', cond: t.cond || '', mode: t.mode || '', expedition: '', origine: 'Mobile', etat: valider ? 'validee' : 'brouillon', facturee: false,
          lignes, note_pub: d.note || '', note_priv: '', auteur, liens: [], cree: maintenant, modifie: maintenant }
        : { id, ref, tiers: d.tiers, ref_client: '', ref_fourn: '', date, cond: t.cond || '', mode: t.mode || '', expedition: '', origine: 'Mobile', delai: '', livraison: '',
          note_pub: d.note || '', note_priv: '', etat: valider ? 'ouvert' : 'brouillon', lignes, liens: [], auteur, cree: maintenant, validite: 15, fin: jourISO(fin), modifie: maintenant };
      const dejaValide = !!(ancien && ancien.etat !== 'brouillon');
      if (ancien) { // modification : même document, même numéro (un brouillon validé ici reçoit son numéro)
        Object.assign(ancien, { tiers: o.tiers, lignes: o.lignes, note_pub: o.note_pub, etat: valider ? (cmd ? 'validee' : 'ouvert') : 'brouillon', ref, modifie: maintenant, modifie_par: auteur });
        if (!cmd && valider && !dejaValide) Object.assign(ancien, { date, fin: o.fin, validite: 15 });
      } else (cmd ? db.commandes : db.propositions).push(o);
      const oid = ancien ? ancien.id : id;
      if (cmd && valider && t.id && t.prospect) { t.prospect = false; t.client = true; t.statut_prospect = 'fait'; } // première commande d'un prospect → client
      db.evenements.unshift({ id: 'ev' + Date.now().toString(36), d: maintenant, par: auteur, tiers: o.tiers, objet: { type: cmd ? 'cmd' : 'prop', id: oid }, titre: ancien ? `${cmd ? 'Commande client' : 'Proposition commerciale'} ${ref} modifiée${valider ? '' : ' (brouillon)'} (téléphone)` : valider ? `${cmd ? 'Commande client' : 'Proposition commerciale'} ${ref} validée (téléphone)` : `${cmd ? 'Commande client' : 'Proposition commerciale'} ${ref} créée (brouillon, téléphone)`, texte: '', type: 'auto' });
      if (db.evenements.length > 600) db.evenements.length = 600;
      marquerVersion(db);
      // Personne n'a enregistré entre-temps ? (sinon on recommence sur la nouvelle version)
      const { data: b2 } = await sb.storage.from('donnees-fmd').download('crm/crm.json');
      if (b2) { try { if (JSON.parse(await b2.text())._rev !== rev) continue; } catch { /* relu au prochain essai */ } }
      const { error: e2 } = await sb.storage.from('donnees-fmd').upload('crm/crm.json', new Blob([JSON.stringify(db)], { type: 'application/json' }), { upsert: true, contentType: 'application/json', cacheControl: '0' });
      if (e2) throw new Error(e2.message);
      if (!(await verifierEnvoiCRM(db._rev, rev))) continue;
      try { await sb.from('evenements').insert({ module: 'crm', cle: 'donnees', poste: 'mobile-' + moi() }); } catch { /* les PC relisent toutes les minutes */ }
      S.crm = db;
      let envoye = false;
      // 16/12/2026 : envoyé directement au client avec Farid en copie → plus de carte « À contrôler » (restriction levée).
      if (valider && !dejaValide && !sansControle && S.profil && S.profil.controle_par && S.profil.controle_par !== moi()) {
        const lignes = o.lignes.map((l) => { const p = S.produitsCache[l.produit]; return { ref: p ? p.ref : '', desc: l.desc, qte: l.qte, pu: l.pu, remise: l.remise, ht: htL(l) }; });
        const apercu = { type: cmd ? 'cmd' : 'prop', titre: cmd ? 'Commande client' : 'Proposition commerciale', ref, role: 'Client', tiers: t.nom || '', ville: [t.cp, t.ville].filter(Boolean).join(' '), date, lignes: lignes.slice(0, 25), nb: lignes.length, ht: htD(o), ttc: ttcD(o), marge: rond2(htD(o) - o.lignes.reduce((s, l) => s + prixRevient(S.produitsCache[l.produit]) * l.qte, 0)) };
        const libelle = cmd ? `La commande client ${ref}` : `La proposition commerciale ${ref}`;
        try { await sb.from('messages').insert({ de: moi(), a: S.profil.controle_par, texte: `🔎 À contrôler : ${auteur} vient de valider ${libelle.toLowerCase()} (${t.nom || ''}) — ${lignes.length} ligne${lignes.length > 1 ? 's' : ''}, ${euros(apercu.ht)} HT.`, lien: { module: 'crm', route: `${cmd ? 'cmd' : 'prop'}/fiche/${oid}`, libelle, controle: true, apercu } }); envoye = true; } catch { /* devis enregistré quand même */ }
      }
      return { ref, id: oid, tiers: o.tiers, envoye, cmd, modif: dejaValide };
    }
    throw new Error('le CRM change en ce moment sur un autre poste, réessayez dans quelques secondes');
  }

  // ================= Envoi d'un devis / d'une commande par e-mail, PDF joint (16/12/2026) =================
  // Demande de Yacine : « il y a une 3e étape "envoyer", elle n'est pas fonctionnelle car on avait décidé que c'est le patron
  // qui contrôle le devis ou la commande ; on enlève cette restriction : le commercial envoie le devis ou la commande en PDF
  // au client comme sur PC, et en copie par défaut tu mets Farid le patron ».
  // • PDF : MÊME mise en page que le PC (app/js/erp-documents.js, D.htmlDoc, copié tel quel par construire.js), dessiné sur
  //   le téléphone (html2canvas) puis mis en pages A4 (jsPDF) : en-tête rose gold sur chaque page, pied de page FMD.
  // • Message : même texte que le PC (D.mailDoc, signature du compte). À = e-mail du contact / du client ; Copie = Farid.
  // • Envoi direct : boîte IONOS du commercial (comme « Envoyer depuis FMD » sur le PC), par la fonction serveur
  //   supabase/functions/envoyer-document. Mot de passe tapé une fois par le commercial, gardé SEULEMENT sur ce téléphone.
  // • Sans boîte IONOS : « Partager le PDF » (Mail, Gmail… du téléphone) ou « Ouvrir ma messagerie » (À, Copie, Objet et
  //   message déjà remplis + lien de téléchargement du PDF valable 30 jours).
  const PATRON_EMAIL = 'farid.medegueb@fmdistrib.fr';
  const patron = () => (S.profils || []).find((p) => /farid/i.test(nomDe(p)) && p.email) || (S.profil && S.profil.controle_par && profil(S.profil.controle_par)) || { nom: 'Farid Medegueb', email: PATRON_EMAIL };
  const emailsClient = (tiersId) => { const db = S.crm || {}; const t = tiersDe(tiersId) || {}; const ks = (db.contacts || []).filter((k) => k.tiers === tiersId); const k = ks.find((x) => x.defaut) || ks[0];
    return [...new Set([k && k.email, t.email, ...ks.map((x) => x.email)].filter(Boolean).map((x) => String(x).trim()))]; };
  const CLE_BOITE = () => 'fmd-mobile-boite-' + moi();
  const boite = () => { try { const b = JSON.parse(localStorage.getItem(CLE_BOITE()) || 'null'); return b && b.adresse && b.motdepasse ? b : null; } catch { return null; } };
  const scripts = {};
  const chargerScript = (src) => scripts[src] || (scripts[src] = new Promise((ok, ko) => { const el = document.createElement('script'); el.src = src; el.onload = ok; el.onerror = () => { delete scripts[src]; ko(new Error('fichier ' + src + ' introuvable (connexion ?)')); }; document.head.appendChild(el); }));
  async function outilsPdf() {
    const D = (window.FMDERP = window.FMDERP || {}); if (!D.ui) D.ui = { esc };
    // Compte connecté (comme window.FMDCompte du PC) : nom, fonction, téléphone et signature de l'utilisateur dans le message.
    if (!window.FMDCompte) window.FMDCompte = { get id() { return moi(); }, get nom() { return nomDe(S.profil); }, get email() { return (S.user && S.user.email) || ''; }, profil: () => S.profil, preference: (k) => (S.profil && S.profil.preferences ? S.profil.preferences[k] : undefined), ecrirePreference: async () => false };
    await chargerScript('erp-documents.js'); await Promise.all([chargerScript('html2canvas.min.js'), chargerScript('jspdf.umd.min.js')]);
    if (!D.htmlDoc || !window.html2canvas || !window.jspdf) throw new Error('outils PDF indisponibles');
    return D;
  }
  const enDataUrl = async (url) => { const r = await fetch(url, { mode: 'cors', referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error('image'); const b = await r.blob(); return new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); }); };
  // Base du PC reconstituée pour D.htmlDoc / D.mailDoc : CRM du téléphone + fiches des produits du document.
  async function baseDoc(d) {
    const ids = [...new Set((d.lignes || []).map((l) => l.produit).filter(Boolean))]; const manque = ids.filter((x) => !S.produitsCache[x]);
    if (manque.length) { try { await sourceInventaire.produits(manque); } catch { /* lignes sans fiche : désignation seule */ } }
    const db0 = S.crm || {}; const t0 = tiersDe(d.tiers); let tiers = db0.tiers || [];
    if (t0) { let lg = logoUrl(t0); if (lg && !/^data:/.test(lg)) { try { lg = await enDataUrl(lg); } catch { lg = ''; } } // logo d'un autre site sans autorisation : PDF sans logo
      tiers = tiers.map((x) => (x.id === t0.id ? { ...x, logo: lg } : x)); }
    const produits = ids.map((x) => S.produitsCache[x]).filter(Boolean).map((p) => ({ ...p, prix: Array.isArray(p.prix) && p.prix.length ? p.prix : [prixNet(p)] }));
    return { ...db0, tiers, contacts: db0.contacts || [], produits, prixClients: db0.prixClients || [], parebrise: db0.parebrise || {} };
  }
  const nomPdf = (d) => `${String(d.ref || 'document').replace(/[()]/g, '')} - ${((tiersDe(d.tiers) || {}).nom || '').replace(/[\\/:*?"<>|]/g, '-')}.pdf`;
  async function fabriquerPdf(k, d) {
    const D = await outilsPdf(); const db = await baseDoc(d); const type = k === 'commandes' ? 'cmd' : 'prop';
    const html = D.htmlDoc(db, type, d, await D.ressourcesDocs());
    const fr = document.createElement('iframe'); fr.setAttribute('aria-hidden', 'true'); fr.style.cssText = 'position:fixed;left:-12000px;top:0;width:794px;height:1123px;border:0;background:#fff';
    document.body.appendChild(fr);
    try {
      const doc = fr.contentDocument; doc.open(); doc.write(html); doc.close();
      await new Promise((r) => setTimeout(r, 60)); try { await doc.fonts.ready; } catch { /* police du système */ }
      await Promise.all([...doc.images].map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; }))));
      const h2c = (el, o = {}) => window.html2canvas(el, { scale: 2, backgroundColor: '#ffffff', logging: false, useCORS: true, ...o });
      const PX = 210 / 794; const PAGE = 297 / PX; // 1 px CSS = 0,2645 mm ; page A4 = 1123 px
      // En-tête (filet rose gold) et pied de page : dessinés à part puis remis sur CHAQUE page (comme l'impression du PC).
      const pied = doc.querySelector('.pied'); const filet = doc.querySelector('.filet');
      const piedC = pied ? await h2c(pied) : null; const piedH = pied ? pied.getBoundingClientRect().height : 0;
      if (pied) pied.style.display = 'none'; if (filet) filet.style.display = 'none';
      const H = Math.max(doc.documentElement.scrollHeight, doc.body.scrollHeight); fr.style.height = H + 'px'; await new Promise((r) => setTimeout(r, 60));
      const coupes = [...doc.querySelectorAll('tr, .bas, .perso, .note, .accord, .legal, .sous, .haut, h1')].map((el) => el.getBoundingClientRect().bottom).sort((a, b) => a - b);
      // Fin réelle du contenu (la page du PC a une hauteur minimum d'une feuille A4 : pas de page blanche en plus)
      const finContenu = Math.min(H, Math.ceil(Math.max(0, ...[...doc.querySelectorAll('.page > *')].filter((el) => getComputedStyle(el).position !== 'fixed').map((el) => el.getBoundingClientRect().bottom))) + 16);
      const zonePied = piedH + 8 / PX + 4 / PX; const haut2 = 12 / PX;
      const pages = []; let y = 0;
      while (y < finContenu - 2) { const dispo = (pages.length ? PAGE - haut2 : PAGE) - zonePied; const lim = y + dispo;
        if (lim >= finContenu) { pages.push([y, finContenu]); break; }
        const c = coupes.filter((b) => b > y + 60 && b <= lim).pop(); const fin = c || lim; pages.push([y, fin]); y = fin; }
      const C = await h2c(doc.documentElement, { width: 794, height: H, windowWidth: 794, windowHeight: H });
      const ech = C.width / 794; const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
      const apercus = []; const km = C.width / 210; // aperçu à l'écran (16/12/2026) : mêmes pages que le PDF, en images
      pages.forEach(([a, b], i) => { if (i) pdf.addPage();
        const s = document.createElement('canvas'); s.width = C.width; s.height = Math.max(1, Math.round((b - a) * ech)); const g = s.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, s.width, s.height);
        g.drawImage(C, 0, Math.round(a * ech), C.width, s.height, 0, 0, s.width, s.height);
        pdf.addImage(s.toDataURL('image/jpeg', 0.9), 'JPEG', 0, i ? 12 : 0, 210, (b - a) * PX);
        // filet rose gold en haut de chaque page
        [['#F7DAC5', 0], ['#EAC2A9', 0.24], ['#C9987D', 0.48], ['#A3735C', 0.78], ['#6F4A3C', 1]].reduce((prev, cur) => { if (prev) { const [c0, x0] = prev; const [, x1] = cur; pdf.setFillColor(c0); pdf.rect(x0 * 210, 0, (x1 - x0) * 210 + 0.2, 2, 'F'); } return cur; }, null);
        if (piedC) pdf.addImage(piedC.toDataURL('image/jpeg', 0.92), 'JPEG', 14, 297 - 8 - piedH * PX, 182, piedH * PX);
        if (pages.length > 1) { pdf.setFontSize(7); pdf.setTextColor('#75655b'); pdf.text(`Page ${i + 1} / ${pages.length}`, 196, 293, { align: 'right' }); }
        const ap = document.createElement('canvas'); ap.width = C.width; ap.height = Math.round(297 * km); const ga = ap.getContext('2d'); ga.fillStyle = '#fff'; ga.fillRect(0, 0, ap.width, ap.height);
        ga.drawImage(s, 0, Math.round((i ? 12 : 0) * km)); const gr = ga.createLinearGradient(0, 0, ap.width, 0);
        [['#F7DAC5', 0], ['#EAC2A9', 0.24], ['#C9987D', 0.48], ['#A3735C', 0.78], ['#6F4A3C', 1]].forEach(([c0, x0]) => gr.addColorStop(x0, c0)); ga.fillStyle = gr; ga.fillRect(0, 0, ap.width, Math.round(2 * km));
        if (piedC) ga.drawImage(piedC, Math.round(14 * km), Math.round((297 - 8 - piedH * PX) * km), Math.round(182 * km), Math.round(piedH * PX * km));
        apercus.push(ap.toDataURL('image/jpeg', 0.8)); });
      const blob = pdf.output('blob'); const b64 = String(pdf.output('datauristring')).replace(/^data:[^,]*,/, '');
      return { blob, b64, nom: nomPdf(d), url: URL.createObjectURL(blob), pages: pages.length, apercus, mail: D.mailDoc(db, type, d) };
    } finally { fr.remove(); }
  }
  // ---------- feuille « Envoyer par e-mail » ----------
  function htmlEnvoi() {
    const E = S.envoi; const [k, id] = E.cle.split(':'); const d = docPar(k, id); const t = d && tiersDe(d.tiers); const b = boite();
    const typeTxt = k === 'commandes' ? 'la commande' : 'la proposition commerciale'; const sugg = emailsClient(d && d.tiers);
    const pj = E.pdfEtat === 'ok' ? `<span>${ico('devis', 16)} <b>${esc(E.pdf.nom)}</b> · ${E.pdf.pages} page${E.pdf.pages > 1 ? 's' : ''} · ${Math.max(1, Math.round(E.pdf.blob.size / 1024))} Ko</span><button type="button" class="lien" data-env-voir>Voir le PDF</button>`
      : E.pdfEtat === 'err' ? `<span class="erreur-remise" style="margin:0">PDF impossible : ${esc(E.pdfErr || '')}</span><button type="button" class="lien" data-env-refaire>Réessayer</button>` : '<span>Préparation du PDF…</span>';
    const boiteHtml = b ? `<p class="env-boite">✉ Envoyé depuis <b>${esc(b.adresse)}</b> (IONOS) · <button type="button" class="lien" data-env-boite-changer>changer</button></p>
        <button type="button" class="btn-metal plein" data-env-envoyer ${E.pdfEtat === 'ok' && !E.enCours ? '' : 'disabled'}>${ico('envoyer', 18, 2.2)} ${E.enCours ? 'Envoi en cours…' : 'Envoyer'}</button>`
      : `<div class="env-boite-form"><p><b>Envoyer directement depuis FMD</b> : connectez une fois votre boîte e-mail IONOS sur ce téléphone (comme sur le PC). Le mot de passe reste sur ce téléphone.</p>
        <label class="champ">Adresse e-mail IONOS<input type="email" data-env="badr" value="${esc(E.badr || '')}" placeholder="prenom.nom@fmdistrib.fr" autocomplete="username"></label>
        <label class="champ">Mot de passe de la boîte mail<input type="password" data-env="bmdp" value="${esc(E.bmdp || '')}" autocomplete="current-password"></label>
        <button type="button" class="btn-metal plein" data-env-boite-ok ${E.pdfEtat === 'ok' && !E.enCours ? '' : 'disabled'}>${E.enCours ? 'Connexion à IONOS…' : 'Connecter ma boîte et envoyer'}</button></div>`;
    return `<h3>Envoyer ${esc(typeTxt)} ${esc((d && d.ref) || '')} par e-mail</h3>${blocClientDoc(t)}
      <div class="env-pj">${pj}</div>
      <div class="form-tiers">
        <label class="champ">À<input type="email" multiple data-env="a" value="${esc(E.a)}" list="env-mails" placeholder="adresse@client.fr" autocomplete="off"><datalist id="env-mails">${sugg.map((x) => `<option value="${esc(x)}">`).join('')}</datalist></label>
        <label class="champ">Copie (Cc)<input type="email" multiple data-env="cc" value="${esc(E.cc)}" placeholder="vide = pas de copie" autocomplete="off"></label>
        <label class="champ">Objet<input data-env="sujet" value="${esc(E.sujet)}"></label>
        <label class="champ">Message<textarea data-env="corps" rows="9">${esc(E.corps)}</textarea></label>
        <label class="coche-cond"><input type="checkbox" data-env-copie-moi ${E.copieMoi ? 'checked' : ''}><span>M’envoyer une copie</span></label>
      </div>
      ${boiteHtml}
      <p class="env-info ${E.infoErr ? 'erreur' : ''}" data-env-info ${E.info ? '' : 'hidden'}>${esc(E.info || '')}</p>
      <div class="env-autres"><small>Ou avec l’appli e-mail du téléphone :</small><button type="button" class="btn-verre" data-env-partager ${E.pdfEtat === 'ok' ? '' : 'disabled'}>Partager le PDF</button><button type="button" class="btn-verre" data-env-mailto ${E.pdfEtat === 'ok' ? '' : 'disabled'}>Ouvrir ma messagerie</button>${E.externe ? '<button type="button" class="btn-verre" data-env-fait>✓ J’ai envoyé l’e-mail</button>' : ''}</div>
      <button class="btn-verre" type="button" data-fermer>Fermer</button>`;
  }
  function majEnvoi() { if (!S.envoi) return; const h = htmlEnvoi(); S.feuille = `<div class="feuille" data-fermer-feuille><div class="panneau" role="dialog" aria-modal="true" data-envoi>${h}</div></div>`;
    const p = app.querySelector('.panneau[data-envoi]'); if (p) { const sc = p.scrollTop; p.innerHTML = h; p.scrollTop = sc; } else rendre(true); }
  function infoEnvoi(t, err) { if (!S.envoi) return; S.envoi.info = t; S.envoi.infoErr = !!err; majEnvoi(); }
  async function feuilleEnvoi(cle) {
    const [k, id] = cle.split(':'); const d = docPar(k, id); if (!d) { toast('Document introuvable.'); return; }
    const p = patron(); const moiEmail = (S.user && S.user.email) || ''; const pm = (S.profil && S.profil.preferences && S.profil.preferences.mail_ionos) || {};
    S.envoi = { cle, a: emailsClient(d.tiers)[0] || '', cc: p.email && p.email !== moiEmail ? p.email : '', sujet: '', corps: '', copieMoi: true, pdf: null, pdfEtat: 'prep',
      badr: pm.adresse || (/@fmdistrib\.fr$/i.test(moiEmail) ? moiEmail : ''), bmdp: '', info: '', externe: false };
    S.feuille = `<div class="feuille" data-fermer-feuille><div class="panneau" role="dialog" aria-modal="true" data-envoi>${htmlEnvoi()}</div></div>`; rendre(true);
    preparerPdfEnvoi();
  }
  async function preparerPdfEnvoi() {
    const E = S.envoi; if (!E) return; const [k, id] = E.cle.split(':'); const d = docPar(k, id);
    E.pdfEtat = 'prep'; majEnvoi();
    try { const r = await fabriquerPdf(k, d); if (S.envoi !== E) { URL.revokeObjectURL(r.url); return; }
      E.pdf = r; E.pdfEtat = 'ok'; if (!E.sujet) E.sujet = r.mail.sujet; if (!E.corps) E.corps = r.mail.corps; if (!E.a && r.mail.a) E.a = r.mail.a; }
    catch (er) { if (S.envoi !== E) return; E.pdfEtat = 'err'; E.pdfErr = er.message; }
    majEnvoi();
  }
  const listeMails = (x) => String(x || '').split(/[;,\s]+/).map((m) => m.trim()).filter(Boolean);
  const mailOk = (m) => /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(m);
  function verifierAdresses(E) { const a = listeMails(E.a), cc = listeMails(E.cc); if (!a.length) return 'Indiquez l’adresse e-mail du client.'; const m = [...a, ...cc].find((x) => !mailOk(x)); return m ? `Adresse invalide : ${m}` : ''; }
  async function appelEnvoi(corps) {
    const { data, error } = await sb.functions.invoke('envoyer-document', { body: corps });
    if (!error) return data || { ok: false, erreur: 'réponse vide' };
    try { const j = await error.context.json(); if (j && j.erreur) return j; } catch { /* message générique */ }
    return { ok: false, erreur: /Failed to send|fetch/i.test(error.message || '') ? 'pas de connexion au serveur (réseau ?)' : error.message };
  }
  async function envoyerDirect(nouvelle) {
    const E = S.envoi; if (!E || E.enCours || E.pdfEtat !== 'ok') return; const err = verifierAdresses(E); if (err) { infoEnvoi(err, true); return; }
    let b = boite();
    if (nouvelle) { const adr = String(E.badr || '').trim(); if (!mailOk(adr) || !E.bmdp) { infoEnvoi('Indiquez l’adresse et le mot de passe de votre boîte IONOS.', true); return; }
      b = { adresse: adr, motdepasse: E.bmdp, serveur: 'smtp.ionos.fr', nom: nomDe(S.profil) }; }
    if (!b) return;
    E.enCours = true; infoEnvoi(nouvelle ? 'Connexion à IONOS…' : 'Envoi en cours…');
    const [k, id] = E.cle.split(':'); const d = docPar(k, id);
    const r = await appelEnvoi({ boite: b, a: listeMails(E.a), cc: listeMails(E.cc), sujet: E.sujet, corps: E.corps, pdf: E.pdf.b64, nomPdf: E.pdf.nom, copieMoi: !!E.copieMoi });
    if (S.envoi !== E) return; E.enCours = false;
    if (!r.ok) { if (nouvelle && /refuse/i.test(r.erreur || '')) E.bmdp = '';
      infoEnvoi('Non envoyé : ' + (r.erreur || 'erreur inconnue'), true); return; }
    if (nouvelle) { try { localStorage.setItem(CLE_BOITE(), JSON.stringify(b)); } catch { /* gardée pour cet envoi seulement */ } E.bmdp = ''; }
    const dest = listeMails(E.a).join(', '); const copie = listeMails(E.cc);
    infoEnvoi(`✓ E-mail envoyé à ${dest}${copie.length ? ` (copie : ${copie.join(', ')})` : ''} avec le PDF.`);
    toast(`${d ? d.ref : 'Document'} envoyé à ${dest}.`);
    noterEnvoi(E, `depuis ${r.de || b.adresse}`);
  }
  async function noterEnvoi(E, via) {
    const [k, id] = E.cle.split(':'); const auteur = nomDe(S.profil); const dest = listeMails(E.a).join(', '); const copie = listeMails(E.cc);
    try { await modifierCRM((db) => { const d = (db[k] || []).find((x) => x.id === id); if (!d) return; const m = new Date().toISOString(); d.envoye = m; d.modifie = m;
      db.evenements.unshift({ id: 'ev' + Date.now().toString(36), d: m, par: auteur, tiers: d.tiers, objet: { type: TYPE_CLE[k], id }, type: 'mail',
        titre: `E-mail envoyé à ${dest || '—'} : ${k === 'commandes' ? 'confirmation de commande' : 'proposition commerciale'} ${d.ref} (PDF joint)${copie.length ? ` · copie ${copie.join(', ')}` : ''} ${via} (téléphone)`, texte: 'Objet : ' + E.sujet + '\n\n' + E.corps }); });
      if (S.route === 'doc') { const p = app.querySelector('.panneau[data-envoi]'); if (!p) rendre(true); } }
    catch (er) { toast('Envoi fait, mais pas noté dans le CRM : ' + er.message); }
  }
  // Aperçu du PDF DANS l'appli (16/12/2026, retour de Yacine : « je peux pas visualiser le PDF sur Voir le PDF ») : l'appli
  // installée (iPhone / Android) n'ouvre pas un fichier fabriqué sur le téléphone dans un autre onglet. Les pages du PDF sont
  // affichées en images, plein écran, en défilant ; « Partager / enregistrer » donne le vrai fichier.
  function voirPdf() {
    const E = S.envoi; if (!E || !E.pdf) return;
    const f = document.createElement('div'); f.className = 'pdf-apercu'; f.setAttribute('role', 'dialog'); f.setAttribute('aria-modal', 'true'); f.setAttribute('aria-label', 'Aperçu du PDF');
    f.innerHTML = `<div class="pdf-apercu-barre"><b>${esc(E.pdf.nom)}</b><button type="button" class="btn-verre" data-pdf-partager>Partager / enregistrer</button><button type="button" class="photo-grand-x" data-pdf-fermer aria-label="Fermer">×</button></div>
      <div class="pdf-apercu-pages">${(E.pdf.apercus || []).map((u, i) => `<img src="${u}" alt="Page ${i + 1} sur ${E.pdf.pages}">`).join('')}</div>`;
    const fin = () => { document.removeEventListener('keydown', ech, true); f.remove(); };
    const ech = (e) => { if (e.key === 'Escape') { e.preventDefault(); fin(); } };
    f.addEventListener('click', (e) => { if (e.target.closest('[data-pdf-fermer]')) fin(); else if (e.target.closest('[data-pdf-partager]')) partagerPdf(); });
    document.addEventListener('keydown', ech, true); document.body.appendChild(f);
  }
  async function partagerPdf() {
    const E = S.envoi; if (!E || !E.pdf) return; const f = new File([E.pdf.blob], E.pdf.nom, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      try { await navigator.share({ files: [f], title: E.sujet, text: E.corps }); E.externe = true; infoEnvoi(`PDF partagé. Pensez à mettre ${listeMails(E.a).join(', ') || 'le client'} en destinataire${listeMails(E.cc).length ? ` et ${listeMails(E.cc).join(', ')} en copie` : ''}, puis touchez « J’ai envoyé l’e-mail ».`); }
      catch (er) { if (er && er.name !== 'AbortError') infoEnvoi('Partage impossible : ' + er.message, true); }
      return; }
    const a = document.createElement('a'); a.href = E.pdf.url; a.download = E.pdf.nom; document.body.appendChild(a); a.click(); a.remove();
    E.externe = true; infoEnvoi('Ce téléphone ne sait pas partager un fichier : le PDF est téléchargé, joignez-le à votre e-mail.');
  }
  async function ouvrirMessagerie() {
    const E = S.envoi; if (!E || !E.pdf) return; const err = verifierAdresses(E); if (err) { infoEnvoi(err, true); return; }
    infoEnvoi('Préparation du lien du PDF…'); let lien = '';
    try { const [, id] = E.cle.split(':'); const chemin = `crm/pdf-envoyes/${id}-${Date.now().toString(36)}.pdf`;
      const { error } = await sb.storage.from('donnees-fmd').upload(chemin, E.pdf.blob, { contentType: 'application/pdf', upsert: true }); if (error) throw error;
      const { data, error: e2 } = await sb.storage.from('donnees-fmd').createSignedUrl(chemin, 30 * 86400); if (e2) throw e2; lien = data.signedUrl; }
    catch (er) { infoEnvoi('Lien du PDF impossible (' + er.message + ') : utilisez « Partager le PDF ».', true); return; }
    const corps = `${E.corps}\n\nLe document en PDF (lien valable 30 jours) :\n${lien}`;
    const url = 'mailto:' + listeMails(E.a).map(encodeURIComponent).join(',') + '?' + [listeMails(E.cc).length ? 'cc=' + listeMails(E.cc).map(encodeURIComponent).join(',') : '', 'subject=' + encodeURIComponent(E.sujet), 'body=' + encodeURIComponent(corps)].filter(Boolean).join('&');
    E.externe = true; infoEnvoi('Votre messagerie s’ouvre avec le message prêt (lien du PDF dedans). Une fois envoyé, touchez « J’ai envoyé l’e-mail ».');
    window.location.href = url;
  }
  async function clicEnvoi(t) {
    if (t.closest('[data-envoyer-doc]')) { if (S.doc) feuilleEnvoi(S.doc); return true; }
    if (!S.envoi || !t.closest('.panneau[data-envoi]')) return false;
    if (t.closest('[data-env-envoyer]')) { envoyerDirect(false); return true; }
    if (t.closest('[data-env-boite-ok]')) { envoyerDirect(true); return true; }
    if (t.closest('[data-env-boite-changer]')) { try { localStorage.removeItem(CLE_BOITE()); } catch { /* */ } majEnvoi(); return true; }
    if (t.closest('[data-env-partager]')) { partagerPdf(); return true; }
    if (t.closest('[data-env-voir]')) { voirPdf(); return true; }
    if (t.closest('[data-env-mailto]')) { ouvrirMessagerie(); return true; }
    if (t.closest('[data-env-refaire]')) { preparerPdfEnvoi(); return true; }
    if (t.closest('[data-env-fait]')) { const E = S.envoi; E.externe = false; await noterEnvoi(E, 'depuis la messagerie du téléphone'); infoEnvoi('✓ Envoi noté dans le CRM (visible sur le PC).'); return true; }
    return false;
  }

  // ---------- feuilles (formulaires et menus) ----------
  function ouvrirFeuille(html) { S.feuille = `<div class="feuille" data-fermer-feuille><div class="panneau" role="dialog" aria-modal="true">${html}</div></div>`; rendre(true); const i = app.querySelector('.panneau input'); if (i) i.focus(); }
  function fermerFeuille() { arreterScan(); if (S.envoi) { if (S.envoi.pdf) setTimeout(((u) => () => URL.revokeObjectURL(u))(S.envoi.pdf.url), 60000); S.envoi = null; } S.feuille = null; S.noteOuverte = null; rendre(true); }
  function feuilleRdv(jour, heure) {
    const d = jour || (S.route === 'agenda' ? AG.ref : aujISO()); const h = Number.isFinite(heure) ? heure : 9;
    nouveauRdv({ quand: new Date(`${d}T${pad(h)}:00:00`) });
  }
  function feuilleTache() {
    ouvrirFeuille(`<h3>Nouvelle tâche</h3><form data-form-tache style="display:flex;flex-direction:column;gap:10px">
      <label class="champ">Tâche<input name="titre" required maxlength="300"></label>
      <label class="champ">Pour le<input name="date" type="date" value="${S.route === 'agenda' ? S.jour : aujISO()}"></label>
      <label style="display:flex;align-items:center;gap:10px;min-height:44px"><input type="checkbox" name="urgente" style="width:22px;height:22px;accent-color:#C9987D"> Urgente</label>
      <button class="btn-metal" type="submit">Ajouter</button><button class="btn-verre" type="button" data-fermer>Annuler</button></form>`);
  }
  function feuilleCompte() {
    ouvrirFeuille(`<h3>${esc(nomDe(S.profil))}</h3><p class="vide" style="padding:0">${esc(S.user.email || '')}</p><p class="vide" style="padding:0">Données synchronisées avec le logiciel FMD sur PC.</p><p class="vide" style="padding:0">Version FMD ${esc(VERSION)}</p><button class="btn-verre" type="button" data-marge>${margeCachee ? 'Afficher la marge' : 'Cacher la marge'}</button><button class="btn-verre" type="button" data-chercher-maj>Rechercher une mise à jour</button>${blocInstaller()}
      <button class="btn-verre danger" type="button" data-deconnexion>Se déconnecter</button><button class="btn-verre" type="button" data-fermer>Fermer</button>`);
  }
  // ---------- nouveau client / prospect + modifier (25/11/2026, demande : « sur la version web je ne peux pas créer un
  // nouveau client ou un nouveau prospect, il me faudrait les mêmes fonctions que sur le logiciel PC ») ----------
  // Mêmes champs et mêmes règles que le PC (app/js/erp-tiers.js, formTiers) : code client CUaamm-nnnnn (compteurs.cu,
  // comme D.prochaineRef), compte 411 + 5 lettres du nom, événement « Tiers … créé / modifié », carte « À contrôler » au
  // contrôleur (comme FMDMessagerie.signalerCreation). Écrit dans crm/crm.json comme un devis (relecture avant envoi).
  // Listes recopiées d'app/js/erp-donnees.js (D.TYPES_TIERS…) : à garder identiques.
  const TL = {
    types: ['TPE', 'PME/PMI', 'Grand compte', 'Particulier', 'Administration'],
    statuts: [['jamais', 'Jamais contacté'], ['a_contacter', 'À contacter'], ['en_cours', 'Contact en cours'], ['fait', 'Contact réalisé'], ['ne_pas', 'Ne pas contacter']],
    potentiels: ['—', 'Faible', 'Moyen', 'Fort'],
    conditions: ['À réception', '30 jours', '30 jours fin de mois', '45 jours fin de mois', '60 jours'],
    modes: ['Virement', 'Chèque', 'Carte bancaire', 'Prélèvement', 'Espèces'],
    commerciaux: ['Farid MEDEGUEB', 'Benoît CRASNIER'],
    effectifs: ['', '1-5', '6-10', '11-50', '51-100', '100+'],
  };
  const boutonsNouveauTiers = (pourDevis) => (S.crm ? `<div class="actions-tiers"><button type="button" class="btn-verre" data-nouveau-tiers="C"${pourDevis ? ' data-pour-devis' : ''}>${ico('clientPlus', 18)}Nouveau client</button><button type="button" class="btn-verre" data-nouveau-tiers="P"${pourDevis ? ' data-pour-devis' : ''}>${ico('plus', 18, 2.4)}Nouveau prospect</button></div>` : '');
  const optionsSel = (l, v) => l.map((x) => { const [k, t] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(k)}"${String(k) === String(v) ? ' selected' : ''}>${esc(t || '—')}</option>`; }).join('');
  const normNom = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  function feuilleTiers(id, nat, pourDevis) {
    const t0 = id ? tiersDe(id) : null; if (id && !t0) { toast('Fiche introuvable.'); return; }
    const moiNom = nomDe(S.profil); const moiCom = TL.commerciaux.find((c) => normNom(c) === normNom(moiNom)) || TL.commerciaux[0];
    const t = t0 || { nom: '', alt: '', prospect: nat !== 'C', client: nat === 'C', adresse: '', cp: '', ville: '', pays: 'France', tel: '', portable: '', email: '', web: '', siren: '', siret: '', tva_num: '', assujetti: true,
      type: 'TPE', effectif: '', commercial: moiCom, statut_prospect: 'jamais', potentiel: 0, remise: 0, cond: '30 jours', mode: 'Virement', encours_max: 0, tags: [] };
    const estClient = !!t.client; const coms = [...new Set([...TL.commerciaux, ...(t.commercial ? [t.commercial] : [])])];
    const ch = (lib, nom, v, o = {}) => `<label class="champ">${lib}<input name="${nom}" value="${esc(v == null ? '' : v)}"${o.type ? ` type="${o.type}"` : ''}${o.req ? ' required' : ''}${o.ph ? ` placeholder="${esc(o.ph)}"` : ''}${o.mode ? ` inputmode="${o.mode}"` : ''}${o.type === 'number' ? ' min="0" step="any"' : ''} maxlength="300"></label>`;
    const sel = (lib, nom, l, v) => `<label class="champ">${lib}<select name="${nom}">${optionsSel(l, v)}</select></label>`;
    ouvrirFeuille(`<h3>${t0 ? `Modifier ${esc(t0.nom)}` : estClient ? 'Nouveau client' : 'Nouveau prospect'}</h3>
      <form class="form-tiers" data-form-tiers="${esc(t0 ? t0.id : '')}"${pourDevis ? ' data-pour-devis' : ''}>
      <div class="nature" role="radiogroup" aria-label="Nature"><label><input type="radio" name="nature" value="P"${estClient ? '' : ' checked'}><span>Prospect</span></label><label><input type="radio" name="nature" value="C"${estClient ? ' checked' : ''}><span>Client</span></label></div>
      ${t0 && t0.code_client ? `<p class="aide">Code client ${esc(t0.code_client)}</p>` : '<p class="aide">Code client attribué automatiquement.</p>'}
      <h4>Identité</h4>
      ${ch('Nom du tiers *', 'nom', t.nom, { req: true })}${ch('Nom alternatif', 'alt', t.alt, { ph: 'Nom commercial, marque…' })}
      <h4>Coordonnées</h4>
      <label class="champ">Adresse<textarea name="adresse" rows="2" maxlength="500">${esc(t.adresse || '')}</textarea></label>
      <div class="deux">${ch('Code postal', 'cp', t.cp, { mode: 'numeric' })}${ch('Ville', 'ville', t.ville)}</div>
      ${ch('Pays', 'pays', t.pays || 'France')}
      <div class="deux">${ch('Téléphone', 'tel', t.tel, { type: 'tel' })}${ch('Portable', 'portable', t.portable, { type: 'tel' })}</div>
      ${ch('E-mail', 'email', t.email, { type: 'email' })}${ch('Site web', 'web', t.web, { mode: 'url' })}
      <h4>Identifiants professionnels</h4>
      <div class="deux">${ch('SIREN', 'siren', t.siren, { mode: 'numeric' })}${ch('SIRET', 'siret', t.siret, { mode: 'numeric' })}</div>
      <div class="deux">${sel('Assujetti à la TVA', 'assujetti', [['1', 'Oui'], ['', 'Non']], t.assujetti ? '1' : '')}${ch('N° de TVA', 'tva_num', t.tva_num, { ph: 'FR…' })}</div>
      <h4>Suivi commercial</h4>
      <div class="deux">${sel('Type', 'type', TL.types, t.type)}${sel('Effectif', 'effectif', TL.effectifs, t.effectif)}</div>
      ${sel('Commercial', 'commercial', coms, t.commercial)}
      <div class="deux">${sel('Statut de prospection', 'statut_prospect', TL.statuts, t.statut_prospect || 'jamais')}${sel('Potentiel', 'potentiel', TL.potentiels.map((x, i) => [i, x]), +t.potentiel || 0)}</div>
      ${ch('Tags / catégories', 'tags', (t.tags || []).join(', '), { ph: 'Ex. : chantier, VIP' })}
      ${ch('Remise client (%)', 'remise', t.remise || '', { type: 'number', mode: 'decimal' })}<p class="aide">Appliquée sur le prix net ; compte comme une réduction (commission 12 %).</p>
      <div class="deux">${sel('Conditions de règlement', 'cond', TL.conditions, t.cond || '30 jours')}${sel('Mode de règlement', 'mode', TL.modes, t.mode || 'Virement')}</div>
      ${ch('Encours autorisé (€)', 'encours_max', t.encours_max || '', { type: 'number', mode: 'decimal' })}
      <button class="btn-metal" type="submit">${t0 ? 'Enregistrer' : 'Créer le tiers'}</button><button class="btn-verre" type="button" data-fermer>Annuler</button></form>`);
  }
  async function enregistrerTiers(id, f) {
    const auteur = nomDe(S.profil); const nom = f.nom.value.trim(); if (!nom) throw new Error('le nom est obligatoire');
    const client = f.querySelector('[name="nature"]:checked').value === 'C';
    const num = (n) => { const x = parseFloat(String(f[n].value).replace(',', '.')); return Number.isFinite(x) && x > 0 ? x : 0; };
    const champs = { nom, alt: f.alt.value.trim(), prospect: !client, client, adresse: f.adresse.value.trim(), cp: f.cp.value.trim(), ville: f.ville.value.trim(), pays: f.pays.value.trim() || 'France',
      tel: f.tel.value.trim(), portable: f.portable.value.trim(), email: f.email.value.trim(), web: f.web.value.trim(), siren: f.siren.value.trim(), siret: f.siret.value.trim(), assujetti: f.assujetti.value === '1',
      tva_num: f.tva_num.value.trim(), type: f.type.value, effectif: f.effectif.value, commercial: f.commercial.value, statut_prospect: f.statut_prospect.value, potentiel: +f.potentiel.value || 0,
      tags: f.tags.value.split(',').map((s) => s.trim()).filter(Boolean), remise: num('remise'), cond: f.cond.value, mode: f.mode.value, encours_max: num('encours_max') };
    const compta = (n) => n.normalize('NFD').replace(/[^A-Za-z]/g, '').slice(0, 5).toUpperCase();
    for (let essai = 0; essai < 12; essai++) {
      if (essai) await pauseCRM(essai);
      const { data: blob, error } = await sb.storage.from('donnees-fmd').download('crm/crm.json'); if (error || !blob) throw new Error('CRM illisible (' + ((error && error.message) || 'vide') + ')');
      const db = JSON.parse(await blob.text()); const rev = db._rev;
      ['tiers', 'evenements'].forEach((k) => { if (!Array.isArray(db[k])) db[k] = []; }); db.compteurs = db.compteurs || {};
      const maintenant = new Date().toISOString(); const neuf = !id;
      let o = neuf ? null : db.tiers.find((x) => x.id === id); if (!neuf && !o) throw new Error('fiche introuvable (supprimée sur un PC ?)');
      if (neuf) {
        const doublon = db.tiers.find((x) => normNom(x.nom) === normNom(nom) && (x.client || x.prospect));
        if (doublon && essai === 0 && !window.confirm(`« ${doublon.nom} » existe déjà${doublon.ville ? ` (${doublon.ville})` : ''}. Créer quand même un nouveau tiers ?`)) throw new Error('création annulée');
        o = { id: 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), contacts: [], comptes: [], note_pub: '', note_priv: '', etat: 'ouvert', cree: maintenant, code_client: '', code_fourn: '', compta_client: '', compta_fourn: '',
          fournisseur: false, fax: '', pas_mail: false, naf: '', rcs: '', niveau: 1, logo: '' };
        db.tiers.push(o);
      }
      Object.assign(o, champs);
      if (o.client) o.prospect = false;
      if (!o.code_client) { const d = new Date(); db.compteurs.cu = (db.compteurs.cu || 0) + 1;
        o.code_client = `CU${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}-${String(db.compteurs.cu).padStart(5, '0')}`; o.compta_client = o.compta_client || '411' + compta(o.nom); }
      o.modifie = maintenant;
      db.evenements.unshift({ id: 'ev' + Date.now().toString(36), d: maintenant, par: auteur, tiers: o.id, objet: { type: 'tiers', id: o.id }, titre: `Tiers ${o.nom} ${neuf ? 'créé' : 'modifié'} (téléphone)`, texte: '', type: 'auto' });
      if (db.evenements.length > 600) db.evenements.length = 600;
      marquerVersion(db);
      const { data: b2 } = await sb.storage.from('donnees-fmd').download('crm/crm.json');
      if (b2) { try { if (JSON.parse(await b2.text())._rev !== rev) continue; } catch { /* relu au prochain essai */ } }
      const { error: e2 } = await sb.storage.from('donnees-fmd').upload('crm/crm.json', new Blob([JSON.stringify(db)], { type: 'application/json' }), { upsert: true, contentType: 'application/json', cacheControl: '0' });
      if (e2) throw new Error(e2.message);
      if (!(await verifierEnvoiCRM(db._rev, rev))) continue;
      try { await sb.from('evenements').insert({ module: 'crm', cle: 'donnees', poste: 'mobile-' + moi() }); } catch { /* les PC relisent toutes les minutes */ }
      S.crm = db;
      if (neuf && S.profil && S.profil.controle_par && S.profil.controle_par !== moi()) {
        const quoi = o.client ? 'le client' : 'le prospect'; const libelle = `${quoi} ${o.nom}`;
        const apercu = { type: 'tiers', titre: o.client ? 'Client' : 'Prospect', ref: o.nom, adresse: o.adresse || '', ville: [o.cp, o.ville].filter(Boolean).join(' '), tel: o.tel || o.portable || '', email: o.email || '', siret: o.siret || '', code: o.code_client || '' };
        try { await sb.from('messages').insert({ de: moi(), a: S.profil.controle_par, texte: `🔎 À contrôler : ${auteur} vient de créer ${libelle}.`, lien: { module: 'crm', route: `tiers/fiche/${o.id}`, libelle: libelle.charAt(0).toUpperCase() + libelle.slice(1), controle: true, apercu } }); } catch { /* fiche créée quand même */ }
      }
      return o;
    }
    throw new Error('le CRM change en ce moment sur un autre poste, réessayez dans quelques secondes');
  }
  // ---------- vérifier un tiers (22/12/2026) : mêmes règles que le PC (app/js/verif-tiers.js), une fiche à la fois ----------
  function feuilleVerif(id) {
    const D = window.FMDERP; const V = D.verif; const db = S.crm; const t = tiersDe(id); if (!t || !db) { toast('Fiche introuvable.'); return; }
    ['tiers', 'commandes', 'propositions', 'factures', 'achats'].forEach((k) => { if (!Array.isArray(db[k])) db[k] = []; });
    const x = V.etat(db, V.indexer(db), t); const e = x.encours; const nat = V.natureDe(t);
    const refus = (k) => (k === nat ? '' : t.fournisseur && (k === 'client' || k === 'tiers') ? 'Retirer « fournisseur » se fait sur le PC.' : V.refusNature(db, t, k));
    const etatEnc = { depasse: 'Plafond dépassé', proche: 'Proche du plafond', retard: 'Factures en retard', ok: 'Dans le plafond', sans: 'Sans plafond' }[e.statut];
    ouvrirFeuille(`<h3>Vérifier ${esc(t.nom)}</h3>
      <form class="form-tiers form-verif" data-form-verif="${esc(id)}">
      <p class="aide">${x.verifie ? `Vérifié le ${new Date(t.verif.d).toLocaleDateString('fr-FR')}${t.verif.par ? ` par ${esc(t.verif.par)}` : ''}.` : 'Jamais vérifié.'} Rien ne change tant que vous n’avez pas validé.</p>
      <h4>Client ou simple tiers ?</h4>
      <div class="vt-nat" role="radiogroup" aria-label="Nature">${V.NATURES.map(([k, l, a]) => { const r = refus(k); return `<label class="${r ? 'bloque' : ''}"><input type="radio" name="nature" value="${k}"${k === nat ? ' checked' : ''}${r ? ' disabled' : ''}><span><b>${esc(l)}</b><small>${esc(r || a)}</small></span></label>`; }).join('')}</div>
      <h4>Doublons</h4>
      ${x.doublons.length ? x.doublons.slice(0, 8).map((d) => `<label class="vt-dbl"><input type="checkbox" data-pas-doublon="${esc(d.t.id)}"><span><b>${esc(d.t.nom)}</b><small>${esc([d.t.code_client || d.t.code_fourn, [d.t.cp, d.t.ville].filter(Boolean).join(' ')].filter(Boolean).join(' · '))}</small><small>${esc(V.NIVEAUX[d.niveau][1])} : ${esc(d.raisons.join(', '))}</small></span></label>`).join('') + '<p class="aide">Cochez ceux qui ne sont pas des doublons.</p>' : '<p class="aide">Aucune autre fiche avec le même SIRET, nom, e-mail ou téléphone.</p>'}
      <h4>Encours</h4>
      <p class="vt-enc"><b>${euros(e.total)}</b> ${e.max ? `sur ${euros(e.max)} · ` : ''}${esc(etatEnc)}${e.echu ? `<br>En retard : ${euros(e.echu)}, jusqu’à ${e.retard} jours` : ''}</p>
      <label class="champ">Encours autorisé (€)<input name="encours_max" type="number" min="0" step="any" inputmode="decimal" value="${esc(+t.encours_max || '')}" placeholder="Pas de plafond"></label>
      <h4>Catégorie</h4>
      <label class="champ">SIRET<input name="siret" inputmode="numeric" value="${esc(t.siret || '')}" placeholder="14 chiffres" maxlength="20"></label>
      <button type="button" class="btn-verre" data-verif-chercher>${ico('cherche', 18)}Chercher le code APE</button>
      <p class="aide" data-verif-etat role="status"></p><div class="vt-res" data-verif-choix></div>
      <label class="champ">Code APE / NAF<input name="naf" value="${esc(t.naf || '')}" placeholder="Ex. : 43.21A" maxlength="8" autocapitalize="characters"></label>
      <label class="champ">Catégorie d’activité<select name="categorie">${optionsSel([['', 'À choisir…'], ...V.CATEGORIES], t.categorie || x.propose)}</select></label>
      <button class="btn-metal" type="submit">Valider la vérification</button><button class="btn-verre" type="button" data-fermer>Annuler</button></form>`);
    const f = app.querySelector('[data-form-verif]'); if (document.activeElement && f.contains(document.activeElement)) document.activeElement.blur();
    S.verif = { id, liste: [], plus: null, choisie: !!t.categorie };
  }
  const majVerif = (f) => { const V = window.FMDERP.verif; const t = tiersDe(f.dataset.formVerif) || {}; const p = V.proposer({ type: t.type, naf: f.naf.value }); if (p && !S.verif.choisie) f.categorie.value = p; };
  function prendreVerif(f, c) {
    f.siret.value = c.siret; f.naf.value = c.naf; S.verif.plus = c; f.querySelector('[data-verif-choix]').innerHTML = '';
    f.querySelector('[data-verif-etat]').textContent = `${c.ferme ? '⚠ Établissement FERMÉ. ' : ''}${[c.nom, c.cp, c.ville].filter(Boolean).join(' · ')}`; majVerif(f);
  }
  async function chercherVerif(f, b) {
    const Si = window.FMDSiret; const t = tiersDe(f.dataset.formVerif) || {}; const n = Si.nettoyer(f.siret.value); const info = f.querySelector('[data-verif-etat]');
    if (!n && t.type === 'Particulier') { info.textContent = 'Particulier : pas de recherche dans l’annuaire des entreprises.'; return; }
    b.disabled = true; info.textContent = 'Recherche dans la base Sirene…';
    const r = n ? await Si.chercher(n) : await Si.chercherNom(t.nom, t.cp); b.disabled = false; if (!f.isConnected) return;
    if (!r.ok) { info.textContent = r.message; return; }
    if (r.champs) { prendreVerif(f, r.champs); return; }
    S.verif.liste = r.liste; info.textContent = 'Laquelle est-ce ?';
    f.querySelector('[data-verif-choix]').innerHTML = r.liste.map((c, i) => `<button type="button" class="btn-verre" data-verif-c="${i}"><span><b>${esc(c.nom)}</b><small>${esc([c.adresse, c.cp, c.ville].filter(Boolean).join(' '))}${c.ferme ? ' · fermé' : ''}</small><small>${esc(c.naf ? `APE ${c.naf}` : 'Pas de code APE')}</small></span></button>`).join('');
  }
  async function enregistrerVerif(f) {
    const V = window.FMDERP.verif; const id = f.dataset.formVerif; const t = tiersDe(id); if (!t) throw new Error('fiche introuvable'); const ch = {};
    const nature = (f.querySelector('[name="nature"]:checked') || {}).value; if (nature && nature !== V.natureDe(t)) ch.nature = nature;
    const naf = V.normNaf(f.naf.value); if (f.naf.value.trim() && !naf) throw new Error('code APE illisible (exemple : 43.21A)'); if (naf !== V.normNaf(t.naf)) ch.naf = naf;
    const siret = window.FMDSiret.nettoyer(f.siret.value); if (f.siret.value !== (t.siret || '')) { if (siret && siret.length !== 14) throw new Error('le SIRET doit faire 14 chiffres'); ch.siret = siret; if (siret) ch.siren = siret.slice(0, 9); }
    const c = S.verif.plus; if (c && c.siret === siret) { if (!t.siren) ch.siren = c.siren; if (!t.tva_num) ch.tva_num = c.tva_num; }
    if (f.categorie.value !== (t.categorie || '')) ch.categorie = f.categorie.value;
    const max = Math.max(0, parseFloat(f.encours_max.value) || 0); if (max !== (+t.encours_max || 0)) ch.encours_max = max;
    ch.pas_doublon = [...f.querySelectorAll('[data-pas-doublon]:checked')].map((x) => x.dataset.pasDoublon);
    const auteur = nomDe(S.profil);
    await modifierCRM((db) => { ['commandes', 'propositions', 'factures', 'achats'].forEach((k) => { if (!Array.isArray(db[k])) db[k] = []; }); db.compteurs = db.compteurs || {}; return V.valider(db, id, ch, auteur); });
  }
  function feuilleMessage(m) {
    const mien = m.de === moi();
    ouvrirFeuille(`<h3>Message</h3>${m.texte ? '<button class="btn-verre" type="button" data-copier="' + m.id + '">Copier le texte</button>' : ''}<button class="btn-verre" type="button" data-masquer="${m.id}">Supprimer pour moi</button>${mien ? `<button class="btn-verre danger" type="button" data-supprimer="${m.id}">Supprimer pour tout le monde</button>` : ''}<button class="btn-verre" type="button" data-fermer>Annuler</button>`);
  }

  // ================= actions =================
  app.addEventListener('click', async (e) => {
    const t = e.target;
    // Inventaire (16/12/2026, bug : « quand je veux saisir un texte ou une quantité ça me met le menu de paramètres ») :
    // le module partagé avec le PC utilise les mêmes noms (data-compte = formulaire de quantité, data-ajouter, data-rayon,
    // data-supprimer…) que les boutons de l'appli (data-compte = menu Compte). Ses clics sont gérés par le module seul.
    if (INV.hote && INV.hote.contains(t) && !t.closest('.feuille')) return;
    const zm = t.closest('[data-zoom]'); if (zm) { e.preventDefault(); e.stopPropagation(); const va = zm.closest('[data-voir-article]'); photoEnGrand(zm.dataset.zoom, va ? (S.produitsCache[va.dataset.voirArticle] || {}).libelle : zm.alt); return; }
    if (clicPhoto(t)) return;
    if (clicRayon(t)) return; if (t.closest('[data-ray-suite]')) { suiteRayon(); return; }
    if (await clicEnvoi(t)) return;
    if (t.closest('[data-fermer]') || t.matches('[data-fermer-feuille]')) { fermerFeuille(); return; }
    const al = t.closest('[data-aller]'); if (al) { aller(al.dataset.aller); return; }
    if (t.closest('[data-compte]')) { feuilleCompte(); return; }
    if (t.closest('[data-marge]')) { margeCachee = !margeCachee; try { localStorage.setItem(CLE_MARGE, margeCachee ? '1' : '0'); } catch { /* préférence non gardée */ } if (S.feuille) feuilleCompte(); else rendre(true); toast(margeCachee ? 'Marge cachée.' : 'Marge affichée.'); return; }
    if (t.closest('[data-deconnexion]')) { S.feuille = null; if (S.canal) sb.removeChannel(S.canal); try { localStorage.removeItem(CACHE_CRM); } catch { /* ignoré */ } await sb.auth.signOut(); return; }
    if (t.closest('[data-chercher-maj]')) { const b = t.closest('[data-chercher-maj]'); b.disabled = true; b.textContent = 'Recherche…'; const r = await rechargerSiNouvelle(null, true); S.feuille = null; rendre(true); if (!r) toast(`FMD est à jour (version ${VERSION}).`); return; }
    if (clicNotes(t)) return;
    if (t.closest('[data-actualiser]')) { S.feuille = null; await Promise.all([chargerProfils(), chargerMessages(), chargerTaches(), chargerAgenda(), chargerCRM(), chargerNotes()]); STK.stats = null; S.produitsCharges = false; rendre(); toast('À jour avec le serveur.'); return; }
    if (t.closest('[data-ajouter]')) { if (S.route === 'notes') feuilleNote(null); else if (S.route === 'agenda') feuilleRdv(); else if (S.route === 'clients' || S.route === 'client') nouveauDevis(S.route === 'client' ? S.client : null); else feuilleTache(); return; }
    if (t.closest('[data-reprendre-devis]')) { if (S.devis) { S.route = 'devis'; S.feuille = null; rendre(); window.scrollTo(0, 0); } return; }
    const nd = t.closest('[data-nouveau-doc]'); if (nd) { if (S.devis && S.devis.lignes.length && !window.confirm(S.devis.type === 'cmd' ? 'Une commande est en cours. L\'abandonner pour en commencer une nouvelle ?' : 'Une proposition commerciale est en cours. L\'abandonner pour en commencer une nouvelle ?')) return; nouveauDevis(null, nd.dataset.nouveauDoc); return; }
    const cf = t.closest('[data-com-filtre]'); if (cf) { S.comFiltre = cf.dataset.comFiltre; S.comMax = 80; rendre(true); return; }
    if (t.closest('[data-com-plus]')) { S.comMax = (S.comMax || 80) + 80; rendre(true); return; }
    if (clicAgenda(t, e)) return;
    const ap = t.closest('[data-acc-produit]'); if (ap) { S.rechAccueil = ''; ouvrirFicheProduit(ap.dataset.accProduit); return; }
    if (t.closest('[data-toutes-commandes]')) { feuilleCommandes(); return; }
    if (t.closest('[data-scanner-accueil]')) { S.route = 'stock'; S.catVue = 'produits'; rendre(); ouvrirScanner(); return; }
    const vd = t.closest('[data-voir-doc]'); if (vd) { ouvrirDoc(vd.dataset.voirDoc); return; }
    const dl = t.closest('[data-doc-lie]'); if (dl) { ouvrirDoc(dl.dataset.docLie, true); return; }
    if (t.closest('[data-modifier-doc]')) { if (S.doc) modifierDoc(S.doc); return; }
    if (t.closest('[data-supprimer-doc]')) { const cle = S.doc; const [k, id] = String(cle || '').split(':'); const d = docPar(k, id); if (!d) return;
      if (!window.confirm(`Supprimer ${d.ref || 'ce document'} ? Il ira dans « Récemment supprimés » (sur le PC, CRM › Outils) : il pourra être restauré pendant 30 jours.`)) return;
      try { const ref = await supprimerDoc(cle); if (S.devis && S.devis.edite && S.devis.edite.id === id) S.devis = null; S.docPile = []; aller(S.docRetour && S.docRetour !== 'doc' ? S.docRetour : 'commerce'); toast(`${ref || 'Document'} supprimé (restaurable 30 jours sur le PC).`); } catch (er) { toast('Non supprimé : ' + er.message); } return; }
    if (t.closest('[data-doc-retour]')) { if ((S.docPile || []).length) { S.doc = S.docPile.pop(); rendre(); window.scrollTo(0, 0); } else aller(S.docRetour || 'commerce'); return; }
    if (t.closest('[data-tous-docs]')) { feuilleDocsClient(); return; }
    const od = t.closest('[data-ouvrir-doc]'); if (od) { const doc = docDeLien({ route: od.dataset.ouvrirDoc }); if (doc) { ouvrirDoc((od.dataset.ouvrirDoc.startsWith('cmd') ? 'commandes:' : 'propositions:') + doc.id); } return; }
    if (t.closest('[data-nouveau-devis]')) { nouveauDevis(t.closest('[data-nouveau-devis]').dataset.nouveauDevis || null); return; }
    if (t.closest('[data-nouvelle-commande]')) { nouveauDevis(t.closest('[data-nouvelle-commande]').dataset.nouvelleCommande || null, 'cmd'); return; }
    const nt = t.closest('[data-nouveau-tiers]'); if (nt) { feuilleTiers(null, nt.dataset.nouveauTiers, nt.hasAttribute('data-pour-devis')); return; }
    const vt = t.closest('[data-verifier-tiers]'); if (vt) { feuilleVerif(vt.dataset.verifierTiers); return; }
    const vc = t.closest('[data-verif-chercher]'); if (vc) { chercherVerif(vc.closest('form'), vc); return; }
    const vr = t.closest('[data-verif-c]'); if (vr) { prendreVerif(vr.closest('form'), S.verif.liste[+vr.dataset.verifC]); return; }
    const mt = t.closest('[data-modifier-tiers]'); if (mt) { feuilleTiers(mt.dataset.modifierTiers); return; }
    const cnat = t.closest('[data-clients-nat]'); if (cnat) { S.clientsNat = cnat.dataset.clientsNat; rendre(true); return; }
    const dfl = t.closest('[data-docs-filtre]'); if (dfl) { S.docsFiltre = dfl.dataset.docsFiltre; rendre(true); return; }
    const pxb = t.closest('[data-prix-client]'); if (pxb) { feuillePrixClient(pxb.dataset.prixClient || null); return; }
    const pxch = t.closest('[data-pxc-choisir]'); if (pxch) { feuillePrixClient(pxch.dataset.pxcChoisir); return; }
    if (t.closest('[data-pxc-supprimer]')) { const f = app.querySelector('[data-form-pxc]'); if (!f || !window.confirm('Supprimer ce prix client ? Les prochaines propositions commerciales reprendront le prix net (ou la promo).')) return;
      try { await supprimerPrixClient(S.client, f.dataset.formPxc); S.feuille = null; rendre(true); toast('Prix client supprimé (aussi sur le PC).'); } catch (er) { toast('Non supprimé : ' + er.message); } return; }
    const fc = t.closest('[data-fiche-client]'); if (fc) { S.client = fc.dataset.ficheClient; S.route = 'client'; rendre(); window.scrollTo(0, 0); return; }
    if (clicStock(t)) return;
    const fo = t.closest('[data-fiche-produit]'); if (fo && !t.closest('[data-zoom]')) { ouvrirFicheProduit(fo.dataset.ficheProduit); return; }
    if (t.closest('[data-fiche-retour]')) { aller(S.ficheRetour && S.ficheRetour !== 'produit' ? S.ficheRetour : 'stock'); return; }
    const cm = t.closest('[data-commander]'); if (cm) { feuilleCommander(cm.dataset.commander); return; }
    if (await clicDevis(t)) return;
    const rc = t.closest('[data-rdv-client]'); if (rc) { const x = tiersDe(rc.dataset.rdvClient); if (x) { const d = new Date(Date.now() + 36e5); d.setMinutes(0, 0, 0); nouveauRdv({ tiers: x.id, tiers_nom: x.nom, quand: d }); } return; }
    if (t.closest('[data-nouveau-rdv]')) { feuilleRdv(); return; }
    if (t.closest('[data-nouvelle-tache]')) { feuilleTache(); return; }
    const j = t.closest('[data-jour]'); if (j) { S.jour = j.dataset.jour; rendre(true); return; }
    const cv = t.closest('[data-conv]'); if (cv) { S.conv = cv.dataset.conv; S.route = 'conv'; rendre(); marquerLus(S.conv); return; }
    const co = t.closest('[data-cocher]');
    if (co) {
      const ta = S.taches.find((x) => x.id === co.dataset.cocher); if (!ta) return;
      const fait = !ta.fait; ta.fait = fait; ta.fait_le = fait ? new Date().toISOString() : null; rendre(true);
      const { error } = await sb.from('taches').update({ fait, fait_le: ta.fait_le }).eq('id', ta.id);
      if (error) { ta.fait = !fait; rendre(true); toast('Non enregistré : ' + error.message); } return;
    }
    if (t.closest('[data-joindre]')) { app.querySelector('[data-fichier]').click(); return; }
    if (t.closest('[data-photo]')) { app.querySelector('[data-fichier-photo]').click(); return; }
    const acc = t.closest('[data-accord]');
    if (acc) { const m = S.messages.find((x) => x.id === acc.dataset.accord); if (!m) return; const oui = !!acc.dataset.oui;
      let motif = '';
      if (oui) { if (!window.confirm('Confirmer la remise et valider le document ? (commission 0 % sur les lignes hors limite)')) return; }
      else { const r = window.prompt('Refuser : motif envoyé à la personne qui a demandé (facultatif)', ''); if (r === null) return; motif = r.trim(); }
      acc.disabled = true;
      try { const ref = await deciderAccord(m, oui, motif); toast(oui ? `Accord donné : ${ref} validé(e).` : `Refusé : ${ref} reste en brouillon.`); rendre(true); }
      catch (er) { acc.disabled = false; toast('Non enregistré : ' + er.message); } return; }
    const ct = t.closest('[data-controle]');
    if (ct) { const m = S.messages.find((x) => x.id === ct.dataset.controle); if (!m) return; ct.disabled = true;
      try { await inserer({ de: moi(), a: m.de, texte: `✅ Contrôlé : ${m.lien.libelle || 'votre création'}. Merci !`, lien: { module: m.lien.module, route: m.lien.route, libelle: m.lien.libelle, reponse: true } }); } catch (er) { ct.disabled = false; toast('Non envoyé : ' + er.message); } return; }
    const o = t.closest('[data-ouvrir], [data-telecharger]');
    if (o) { try { const u = o.dataset.ouvrir ? await lienFichier(o.dataset.ouvrir) : await lienFichier(o.dataset.telecharger, o.dataset.nom); window.open(u, '_blank'); } catch (er) { toast('Fichier indisponible : ' + er.message); } return; }
    const cp = t.closest('[data-copier]'); if (cp) { const m = S.messages.find((x) => x.id === cp.dataset.copier); try { await navigator.clipboard.writeText(m.texte); toast('Texte copié.'); } catch { toast('Copie impossible.'); } fermerFeuille(); return; }
    const ms = t.closest('[data-masquer]');
    if (ms) { const m = S.messages.find((x) => x.id === ms.dataset.masquer); if (!m) return; const champ = m.de === moi() ? 'masque_de' : 'masque_a'; m[champ] = true; S.feuille = null; rendre(true);
      const { error } = await sb.from('messages').update({ [champ]: true }).eq('id', m.id); if (error) { m[champ] = false; rendre(true); toast('Non supprimé : ' + error.message); } return; }
    const sp = t.closest('[data-supprimer]');
    if (sp) { const m = S.messages.find((x) => x.id === sp.dataset.supprimer); if (!m || m.de !== moi()) return; if (!window.confirm('Supprimer ce message pour tout le monde ?')) return;
      const { error } = await sb.from('messages').delete().eq('id', m.id); if (error) { toast('Non supprimé : ' + error.message); return; }
      if (m.piece && m.piece.chemin) sb.storage.from(ESPACE).remove([m.piece.chemin]).catch(() => {});
      S.messages = S.messages.filter((x) => x.id !== m.id); S.feuille = null; rendre(true); return; }
  });
  // Appui long sur un message → menu (copier, supprimer pour moi / pour tout le monde)
  let appui = null;
  app.addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-msg]'); if (!b) return; clearTimeout(appui); appui = setTimeout(() => { const m = S.messages.find((x) => x.id === b.dataset.msg); if (m) feuilleMessage(m); }, 550); });
  ['pointerup', 'pointercancel', 'pointermove'].forEach((ev) => app.addEventListener(ev, () => clearTimeout(appui)));
  app.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-msg]')) e.preventDefault(); });

  app.addEventListener('input', (e) => {
    if (e.target.matches('[data-art-remise]') && S.devis && S.devis.saisie) { S.devis.saisie.remise = e.target.value; majArticle(); return; }
    // Prix souhaité (25/11/2026) : converti en remise sur le prix de la ligne, même blocage au prix minimum accepté
    if (e.target.matches('[data-art-prix]') && S.devis && S.devis.saisie) { const s = S.devis.saisie; const v = parseFloat(String(e.target.value).replace(',', '.'));
      s.remise = Number.isFinite(v) && v > 0 && s.pu > 0 ? String(Math.max(0, Math.round((1 - v / s.pu) * 10000) / 100)) : ''; const r = app.querySelector('[data-art-remise]'); if (r) r.value = s.remise; majArticle(); return; }
    if (e.target.matches('[data-env]') && S.envoi) { S.envoi[e.target.dataset.env] = e.target.value; S.feuille = `<div class="feuille" data-fermer-feuille><div class="panneau" role="dialog" aria-modal="true" data-envoi>${htmlEnvoi()}</div></div>`; return; }
    if (e.target.matches('[data-pxc-prix]')) { majPrixClient(); return; }
    if (e.target.matches('[data-pxc-recherche]')) { chercherPrixClient(e.target.value); return; }
    const r = e.target.closest('[data-recherche]'); if (!r) return;
    // 21/12/2026 (« à chaque lettre tapée… ça bug ») : la page est redessinée 250 ms après la dernière lettre, plus à chaque lettre
    const plusTard = (fn) => { clearTimeout(minuteurSaisie); minuteurSaisie = setTimeout(fn, 250); };
    if (r.dataset.recherche === 'clients') { const v = r.value; plusTard(() => { S.rechClients = v; rendre(true); }); }
    if (r.dataset.recherche === 'commerce') { const v = r.value; plusTard(() => { S.rechCommerce = v; rendre(true); }); }
    if (r.dataset.recherche === 'accueil') rechercheAccueil(r.value);
    if (r.dataset.recherche === 'collegues') { const v = r.value; plusTard(() => { S.rechCollegues = v; rendre(true); }); }
    if (r.dataset.recherche === 'notes') { const v = r.value; plusTard(() => { S.notesRech = v; rendre(true); }); }
    if (r.dataset.recherche === 'stock') { S.stkPage = 0; S.rechStock = r.value; STK.sel = null; STK.rayon = null; lancerRechercheStock(); }
  });
  app.addEventListener('change', (e) => {
    if (e.target.matches('[data-art-cond]') && S.devis && S.devis.saisie) { S.devis.saisie.cond = e.target.checked; return; }
    if (e.target.matches('[data-stk-positif]')) { S.stkPositif = e.target.checked; S.stkPage = 0; S.stkListe = null; rendre(true); return; }
    if (e.target.matches('[data-env-copie-moi]') && S.envoi) { S.envoi.copieMoi = e.target.checked; S.feuille = `<div class="feuille" data-fermer-feuille><div class="panneau" role="dialog" aria-modal="true" data-envoi>${htmlEnvoi()}</div></div>`; return; }
    const aq = e.target.closest('[data-ag-qui]'); if (aq) { const id = aq.dataset.agQui; AG.qui = aq.checked ? [...new Set([...AG.qui, id])] : AG.qui.filter((x) => x !== id); if (!AG.qui.length) AG.qui = [moi()]; try { localStorage.setItem('fmd-agenda-qui', JSON.stringify(AG.qui)); } catch { /* */ } AG.cle = ''; rendre(true); return; }
    if (e.target.matches('[data-fichier], [data-fichier-photo]')) { const f = [...e.target.files]; e.target.value = ''; envoyerFichiers(f); } });
  // Entrée dans la recherche du devis (douchette) : article exact ajouté directement (voir scanDevis).
  app.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('[data-recherche="stock"]') && S.route === 'devis' && S.devis && S.devis.etape === 2) { e.preventDefault(); scanDevis(e.target.value); } });
  app.addEventListener('keydown', (e) => { if (e.target.matches('[data-texte]') && e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) { e.preventDefault(); e.target.form.requestSubmit(); } });
  app.addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.target;
    if (f.matches('[data-envoi]')) {
      const t = f.querySelector('[data-texte]'); const texte = t.value.trim(); if (!texte || !S.conv) return;
      t.value = ''; try { await inserer({ de: moi(), a: S.conv, texte }); } catch (er) { t.value = texte; toast('Non envoyé : ' + er.message); } return;
    }
    if (f.matches('[data-form-produit]')) {
      const b = f.querySelector('[type="submit"]'); if (b.disabled) return; b.disabled = true;
      try { const { p, existe } = await creerProduitDevis(f); const d = S.devis; S.feuille = null; S.rechStock = p.ref; lancerRechercheStock();
        // Ajouté tout de suite s'il a un prix de vente et du stock ; sinon la recherche montre sa fiche.
        const pret = d && d.etape === 2 && !existe && prixNet(p) > 0 && +p.stock > 0; const n = pret ? ajouterAuDevis(d, p) : 0; rendre();
        if (n) confirmer(`Créé et ajouté au panier : ${p.libelle}`);
        else toast(existe ? `Déjà au catalogue : ${p.ref} ${p.libelle || ''}.` : `Produit ${p.ref} créé.${prixNet(p) > 0 ? '' : ' Prix de vente à compléter sur le PC.'}${+p.stock > 0 ? '' : ' Pas de stock : il ne peut pas encore être ajouté.'}`); }
      catch (er) { b.disabled = false; toast('Produit non créé : ' + er.message); } return;
    }
    if (f.matches('[data-form-pxc]')) {
      const b = f.querySelector('[type=submit]'); if (b.disabled) return; const lib = b.textContent; b.disabled = true; b.textContent = 'Enregistrement…';
      const pu = parseFloat(String(f.pu.value).replace(',', '.'));
      try { await enregistrerPrixClient(S.client, f.dataset.formPxc, pu); S.feuille = null; rendre(true); toast(`Prix client enregistré : ${euros(rond2(pu))} HT (aussi sur le PC).`); }
      catch (er) { b.disabled = false; b.textContent = lib; toast('Non enregistré : ' + er.message); }
      return;
    }
    if (f.matches('[data-form-verif]')) {
      const b = f.querySelector('[type=submit]'); if (b.disabled) return; const lib = b.textContent; b.disabled = true; b.textContent = 'Enregistrement…';
      try { await enregistrerVerif(f); S.feuille = null; rendre(true); toast('Tiers vérifié (visible aussi sur le PC).'); }
      catch (er) { b.disabled = false; b.textContent = lib; toast('Non enregistré : ' + er.message); }
      return;
    }
    if (f.matches('[data-form-tiers]')) {
      const b = f.querySelector('[type=submit]'); if (b.disabled) return; const lib = b.textContent; b.disabled = true; b.textContent = 'Enregistrement…';
      try {
        const id = f.dataset.formTiers || null; const o = await enregistrerTiers(id, f); S.feuille = null;
        if (f.hasAttribute('data-pour-devis') && S.devis) { const d = S.devis; d.tiers = o.id; d.lignes.forEach((l) => { const p = S.produitsCache[l.produit]; if (p) Object.assign(l, prixPour(d.tiers, p)); }); d.etape = 2; S.rechStock = ''; lancerRechercheStock(); S.route = 'devis'; }
        else { S.client = o.id; S.route = 'client'; }
        rendre(); window.scrollTo(0, 0); toast(id ? 'Modifications enregistrées (visibles aussi sur le PC).' : `${o.client ? 'Client' : 'Prospect'} ${o.nom} créé (${o.code_client}), visible aussi sur le PC.`);
      } catch (er) { b.disabled = false; b.textContent = lib; toast('Non enregistré : ' + er.message); }
      return;
    }
    if (await envoiNotes(f)) return;
    if (f.matches('[data-form-tache]')) {
      const { error } = await sb.from('taches').insert({ titre: f.titre.value.trim(), date_prevue: f.date.value || null, priorite: f.urgente.checked ? 'urgente' : 'normale', pour: moi() });
      if (error) { toast('Non enregistré : ' + error.message); return; }
      S.feuille = null; await chargerTaches(); rendre(); toast('Tâche ajoutée.'); return;
    }
  });
  app.addEventListener('input', (e) => { const f = e.target.closest('[data-form-verif]'); if (!f || !S.verif) return; if (e.target.name === 'categorie') S.verif.choisie = !!e.target.value; else if (e.target.name === 'naf') majVerif(f); });
  window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (S.profil && ROUTES.test(h) && h !== 'devis' && h !== S.route) aller(h); });
  // Barre des modules cachée pendant la saisie (16/12/2026, bug : « la barre de dessous avec les modules se met au-dessus du
  // clavier numérique et me gêne la vision ») : écran tactile + champ de saisie actif → classe « clavier » sur <body>.
  const estSaisie = (el) => !!el && (el.tagName === 'TEXTAREA' || el.isContentEditable || (el.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|reset|file|range|color|image|hidden)$/i.test(el.type || '')));
  const tactile = () => window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  document.addEventListener('focusin', (e) => { if (tactile() && estSaisie(e.target)) document.body.classList.add('clavier'); });
  document.addEventListener('focusout', () => { setTimeout(() => { if (!estSaisie(document.activeElement)) document.body.classList.remove('clavier'); }, 120); });
  // Clavier du téléphone (25/11/2026, bug : « le clavier s'ouvre et se referme aussitôt » sur la remise) : ouvrir le clavier change
  // la HAUTEUR de la fenêtre ; on ne redessine que si la LARGEUR change (rotation, fenêtre) et jamais pendant une saisie.
  let largeurVue = window.innerWidth;
  window.addEventListener('resize', () => { if (!S.profil || window.innerWidth === largeurVue || champActif()) return; largeurVue = window.innerWidth; rendre(true); });

  // ================= mises à jour (même version que le logiciel FMD sur PC) =================
  // outils/deployer.ps1 publie le PC ET cette appli avec le même numéro, puis envoie le signal « nouvelle-version » (canal
  // fmd-deploiement). L'appli attend que la nouvelle version soit en ligne (version.json) puis se recharge toute seule —
  // jamais pendant une saisie. Au retour dans l'appli, version.json est aussi vérifié (signal manqué, téléphone en veille).
  let versionAttendue = null; let surveillance = null;
  async function versionEnLigne() { try { const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); return r.ok ? (await r.json()).version : null; } catch { return null; } }
  // 18/12/2026 (« les mises à jour ne doivent pas toucher à l'inventaire ») : jamais de rechargement automatique pendant un
  // enregistrement ni quand l'inventaire est ouvert à l'écran (le bouton « Mettre à jour » reste possible, après l'envoi).
  const inventaireOuvert = () => !!(INV.hote && INV.hote.isConnected);
  const occupe = () => { const t = app.querySelector('[data-texte]'); return !!S.ecritures || inventaireOuvert() || !!S.feuille || !!champActif() || !!(t && t.value.trim()); };
  // Comme sur PC : alerte « Nouvelle mise à jour » (Mettre à jour / Plus tard), installée toute seule après 30 s si on ne
  // touche à rien et qu'aucune saisie n'est en cours. « Plus tard » : rappel 30 min plus tard (ou au retour dans l'appli).
  let alerteMaj = null; let reporteJusqua = 0;
  async function installerMaj(v) {
    for (let i = 0; i < 40 && S.ecritures; i++) await new Promise((r) => setTimeout(r, 500)); // enregistrement en cours : on attend sa fin
    const b = document.getElementById('alerte-maj'); if (b) b.querySelector('[data-maj-texte]').textContent = `Installation de FMD ${v}…`;
    try { const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (reg) await reg.update(); } catch { /* rechargement simple */ }
    setTimeout(() => location.reload(), 800);
  }
  function montrerAlerteMaj(v) {
    if (document.getElementById('alerte-maj')) return;
    const b = document.createElement('div'); b.id = 'alerte-maj'; b.className = 'alerte-maj'; b.setAttribute('role', 'alertdialog'); b.setAttribute('aria-label', 'Nouvelle mise à jour');
    b.innerHTML = `<div><b data-maj-texte>Nouvelle mise à jour : FMD ${esc(v)}</b><small data-maj-compte>Installation automatique dans 30 s</small></div><div class="alerte-maj-boutons"><button type="button" class="btn-verre" data-maj-plus-tard>Plus tard</button><button type="button" class="btn-metal" data-maj-ok>Mettre à jour</button></div>`;
    document.body.appendChild(b);
    let reste = 30;
    alerteMaj = setInterval(() => { reste--; const c = b.querySelector('[data-maj-compte]'); if (occupe()) { if (c) c.textContent = inventaireOuvert() ? 'Installation en quittant l’inventaire (ou touchez « Mettre à jour »)' : 'Installation à la fin de votre saisie'; reste = Math.max(reste, 5); return; }
      if (c) c.textContent = `Installation automatique dans ${reste} s`; if (reste <= 0) { clearInterval(alerteMaj); installerMaj(v); } }, 1000);
    b.querySelector('[data-maj-ok]').onclick = () => { clearInterval(alerteMaj); installerMaj(v); };
    b.querySelector('[data-maj-plus-tard]').onclick = () => { clearInterval(alerteMaj); b.remove(); reporteJusqua = Date.now() + 30 * 60000; };
  }
  async function rechargerSiNouvelle(attendue, bouton) {
    const v = await versionEnLigne(); if (!v || v === VERSION || (attendue && v !== attendue)) return false;
    if (!bouton && Date.now() < reporteJusqua) return true;
    montrerAlerteMaj(v); return true;
  }
  function attendreVersion(v) {
    versionAttendue = v; clearInterval(surveillance); let n = 0;
    surveillance = setInterval(async () => { n++; if (await rechargerSiNouvelle(versionAttendue) || n > 40) clearInterval(surveillance); }, 15000);
    rechargerSiNouvelle(v);
  }
  sb.channel('fmd-deploiement').on('broadcast', { event: 'nouvelle-version' }, (m) => { const v = m && m.payload && m.payload.version; if (v && v !== VERSION) attendreVersion(v); }).subscribe();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') rechargerSiNouvelle(null); });
  window.FMDMobile = { version: VERSION, rechargerSiNouvelle };

  // ================= démarrage =================
  let demarre = null;
  sb.auth.onAuthStateChange((evt, session) => {
    if (session && session.user) { if (demarre !== session.user.id) { demarre = session.user.id; demarrer(session).catch((e) => { console.error(e); ecranConnexion('Erreur de chargement : ' + e.message); }); } }
    else { demarre = null; S.user = null; S.profil = null; if (window.FMDProblemes) window.FMDProblemes.arreter(); if (window.FMDServeurEtat) window.FMDServeurEtat.arreter(); ecranConnexion(); }
  });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
