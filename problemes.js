// FMD — relevé automatique des problèmes (24/12/2026, demande de Yacine : module Maintenance). PC et FMD Mobile.
// Note ce qui bloque l'utilisateur, sans rien lui demander : erreurs du logiciel, refus du serveur, messages « impossible »,
// « refusé », « il faut d'abord »… Affichage : js/maintenance.js. Données : table problemes (infra/vps/maintenance/maintenance.sql).
// Seul le message affiché part, avec le module, la version et le type d'appareil. Jamais ce qui est tapé dans les champs.
// Une petite file sur l'appareil attend le retour d'Internet. Ce fichier ne doit jamais gêner le logiciel : toute erreur ici est tue.
(function () {
  'use strict';
  const CLE = 'fmd-problemes-file', MAX = 60, LOT = 20;
  const S = { sb: null, version: '', source: 'logiciel', ou: () => ({}), minuteur: null, envoi: false, pause: 0 };
  let file = []; try { const l = JSON.parse(localStorage.getItem(CLE) || '[]'); if (Array.isArray(l)) file = l.filter((x) => x && x.message).slice(-MAX); } catch { /* illisible : on repart de zéro */ }
  const garder = () => { try { localStorage.setItem(CLE, JSON.stringify(file)); } catch { /* stockage plein */ } };
  const net = (x, n) => String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, n);

  // ---------- quel message est un problème ? ----------
  const ACTION = /^(choisissez|donnez|remplissez|indiquez|écrivez|cochez|saisissez|sélectionnez|renseignez|ajoutez|entrez|tapez|laissez|retirez|mettez)\b/i;
  const BLOCAGE = /refus|n[’']a pas accès|n[’']avez pas|pas le droit|réservé (à|aux)|obligatoire|d[’']abord|ne (peut|peuvent|pouvez) (pas|plus)|dépasse|au maximum|il faut|il manque|existe déjà|est déjà|trop (lourd|gros|long)|non autorisé|réservée?s? aux|seuls les administrateurs|\bdoi(t|vent) (faire|commencer|aller|être)|attendu :|plus partagée|modifiée? sur un autre poste|au moins une? |déjà dans/i;
  const PANNE = /impossible|erreur|échou|échec|injoignable|illisible|introuvable|pas pu |indisponible|hors ligne|pas de connexion|\b(non|pas) (enregistr|envoy|valid|cré|li|supprim|ajout)[ée]+s?\b|interrompu|en cours de route|fichier vide|n[’']existe plus|reportée : vos|ne répond pas/i;
  function classer(texte) { const t = net(texte, 1000); if (!t) return null; return ACTION.test(t) || BLOCAGE.test(t) ? 'blocage' : PANNE.test(t) ? 'panne' : null; }

  function noter(p) {
    try {
      const message = net(p.message, 1000); if (!message) return;
      const ou = S.ou() || {}; const o = { source: p.source || ou.source || S.source, genre: p.genre || 'panne', ecran: net(p.ecran || ou.ecran, 200), message, detail: String(p.detail || '').slice(0, 2000), version: S.version, appareil: window.FMDUsage ? window.FMDUsage.appareil() : 'PC', le: new Date().toISOString(), fois: 1 };
      if (p.signale) o.signale = 'true';
      // Le même message répété avant l'envoi : une seule ligne, comptée.
      const deja = !p.signale && file.find((x) => !x.signale && x.message === o.message && x.source === o.source && x.ecran === o.ecran);
      if (deja) { deja.fois = Math.min(999, deja.fois + 1); deja.le = o.le; } else { file.push(o); if (file.length > MAX) file.splice(Math.max(0, file.findIndex((x) => !x.signale)), 1); }
      garder(); programmer(p.signale ? 0 : 8000);
    } catch { /* jamais gênant */ }
  }
  function programmer(ms) { clearTimeout(S.minuteur); S.minuteur = setTimeout(() => { envoyer().catch(() => {}); }, ms); }
  async function envoyer() {
    if (!S.sb || S.envoi || !file.length || Date.now() < S.pause) return false;
    S.envoi = true; const lot = file.slice(0, LOT); let erreur = null;
    const envoye = lot.map((x) => x.fois);
    try { ({ error: erreur } = await S.sb.rpc('probleme_noter', { p_liste: lot })); } catch (e) { erreur = e; } finally { S.envoi = false; }
    // Échec (Internet coupé, base pas encore prête) : gardé, nouvel essai dans cinq minutes.
    if (erreur) { S.pause = Date.now() + 300000; programmer(300500); return false; }
    // Répété pendant l'envoi : le surplus reste à envoyer.
    lot.forEach((x, i) => { if (x.fois > envoye[i]) x.fois -= envoye[i]; else { const k = file.indexOf(x); if (k >= 0) file.splice(k, 1); } });
    garder(); if (file.length) programmer(2000); return true;
  }

  // ---------- écoute ----------
  const court = (s) => String(s || '').split('\n').slice(0, 5).map((l) => l.replace(/(https?|file|fmd):\/\/[^\s)]*\//g, '')).join('\n');
  const BRUIT = /ResizeObserver loop|^Script error\.?$|AbortError|The play\(\) request/i;
  window.addEventListener('error', (e) => { if (!e.message || BRUIT.test(e.message)) return; noter({ genre: 'panne', message: `Erreur du logiciel : ${e.message.replace(/^Uncaught (Error: )?/, '')}`, detail: court(e.error && e.error.stack) || court(`${e.filename}:${e.lineno}`) }); });
  window.addEventListener('unhandledrejection', (e) => { const r = e.reason; const m = net((r && r.message) || r, 500); if (!m || BRUIT.test(m) || (r && r.name === 'AbortError')) return; noter({ genre: 'panne', message: `Erreur du logiciel : ${m}`, detail: court(r && r.stack) }); });
  // Refus ou panne du serveur, même quand l'écran n'affiche rien. Adresse sans paramètres ni identifiants.
  if (window.FMDUsage && window.FMDUsage.fetch) { const avant = window.FMDUsage.fetch; window.FMDUsage.fetch = (entree, options) => avant(entree, options).then((r) => {
    try { if (r.status === 403 || r.status >= 500) { const c = new URL(typeof entree === 'string' ? entree : entree.url || String(entree)).pathname.split('/').filter(Boolean).slice(0, 4).map((x) => (/\d{3,}|[0-9a-f]{8}-/i.test(x) ? '…' : x)).join('/'); if (!/probleme/.test(c)) noter({ genre: r.status === 403 ? 'blocage' : 'panne', message: r.status === 403 ? `Le serveur a refusé une demande (${c})` : `Le serveur a répondu par une erreur (${c})`, detail: `Code ${r.status}` }); } } catch { /* sans importance */ }
    return r; }); }
  // Messages rouges affichés dans les formulaires (ils ne passent pas par le bandeau du bas). Un même texte : une fois par dix minutes.
  const ROUGE = '.message.erreur, .rv-erreur, .erreur-remise, .erp-av-err, .fr-erreur, .cp-imp-err, .env-info.erreur, .erp-achats-refus, p.erreur, [role="alert"]'; const vus = new Map(); let regard = null;
  const regarder = () => { regard = null; try { document.querySelectorAll(ROUGE).forEach((e) => { if (!e.getClientRects().length || e.closest('.mt')) return; const t = net(e.textContent, 400); const q = Date.now(); if (t.length < 4 || (vus.get(t) || 0) > q - 600000) return; if (vus.size > 300) vus.clear(); vus.set(t, q); if (S.sb) noter({ genre: classer(t) || 'blocage', message: t }); }); } catch { /* sans importance */ } };
  const surveiller = () => new MutationObserver(() => { if (!regard) regard = setTimeout(regarder, 700); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  if (typeof document !== 'undefined') { if (document.body) surveiller(); else document.addEventListener('DOMContentLoaded', surveiller); }
  window.addEventListener('online', () => { S.pause = 0; programmer(1500); });

  window.FMDProblemes = {
    // o : { sb, version, source, ou: () => ({ source, ecran }) }
    demarrer(o) { Object.assign(S, o, { pause: 0 }); programmer(3000);
      const N = window.FMDERPNuage; if (N && N.surEtat && !S.crm) S.crm = N.surEtat((e) => { if (e && e.statut === 'erreur') noter({ source: 'crm', genre: 'panne', ecran: 'Enregistrement en ligne', message: e.texte }); }); },
    arreter() { S.sb = null; clearTimeout(S.minuteur); },
    // Message court affiché en bas de l'écran (notifier, toast) : noté seulement s'il annonce un problème.
    message(t) { const genre = classer(t); if (genre) noter({ genre, message: t }); },
    // Signalement écrit par une personne : attend la réponse du serveur. true = arrivé ; false = gardé, envoyé plus tard.
    async signaler(p) { noter({ ...p, signale: true }); S.pause = 0; while (S.envoi) await new Promise((r) => setTimeout(r, 100)); await envoyer().catch(() => {}); clearTimeout(S.minuteur); if (file.length) programmer(2000); return !file.some((x) => x.signale); },
    noter, classer, envoyer,
  };
})();
