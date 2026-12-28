// FMD — Agenda : accueil, carte et dossiers de rendez-vous, D.A. V4 (24/12/2026, demande de Yacine). LE MÊME module sur le PC
// (js/agenda.js) et sur FMD Mobile (mobile/app.js), styles css/rdv.css.
// - Accueil : prochain rendez-vous, journée (entreprise, but, distance), clients à voir près d'ici, dossiers récents.
// - Dossier : notes avant / après enregistrées toutes seules, fichiers et images, devis lié, envoi par messagerie.
// - Devis accepté : la proposition passe en « Signée » dans le CRM et Tylio reçoit un seul message (agenda.devis_message).
// - Carte : fond IGN, un rond avec le logo de chaque entreprise. Adresses situées par le service de l'État (data.geopf.fr).
// - Toutes les fiches du CRM sur la carte : clients en vert, prospects en bleu. « Y aller » : trajet et entreprises à voir en route.
// - Tournée du jour : ordre des visites calculé ici, route mesurée par l'IGN (positions seulement), lien Google Maps tout prêt.
// - La position de l'appareil n'est demandée qu'au clic, reste sur l'appareil et n'est jamais enregistrée en ligne.
// Données : infra/vps/agenda/*.sql (table agenda, agenda_fichiers, espace privé « rendez-vous »).
(function () {
  'use strict';
  const MAGASIN = { lat: 47.487904, lon: -0.546032, nom: 'le magasin FMD', adresse: '3 quai Félix Faure, Angers' };
  const LIEU_FMD = '3 quai Félix Faure, 49100 Angers'; // rendez-vous au magasin (28/12/2026, demande de Yacine)
  const GEO = 'https://data.geopf.fr/geocodage/search';
  const TUILES = 'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}';
  const ESPACE = 'rendez-vous', MAX_FICHIER = 50 * 1024 * 1024;
  const GESTIONNAIRE_DEVIS = 'tylio'; // prénom du compte prévenu quand un devis lié est accepté
  const SILENCE = 60; // jours sans commande avant de proposer une visite
  const COULEURS = [['rg', 'Rose gold', '#C9987D'], ['vert', 'Vert', '#86c39f'], ['bleu', 'Bleu', '#7fa7d9'], ['ambre', 'Ambre', '#e0b45c'], ['rouge', 'Rouge', '#e8806d']];

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const pad = (n) => String(n).padStart(2, '0');
  const jourISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const heure = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const fmt = (d, o) => d.toLocaleDateString('fr-FR', o);
  const maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const plat = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const lire = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const ecrire = (k, v) => { try { localStorage.setItem(k, v); } catch { /* stockage plein : refait au prochain lancement */ } };
  const nomRdv = (e) => e.tiers_nom || e.titre;
  const taille = (o) => (o < 1048576 ? `${Math.max(1, Math.round(o / 1024))} Ko` : `${(o / 1048576).toFixed(1).replace('.', ',')} Mo`);
  const euros = (n) => (+n || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  const ht = (d) => (d.lignes || []).reduce((s, l) => s + (+l.qte || 0) * (+l.pu || 0) * (1 - (+l.remise || 0) / 100), 0);
  function quand(e) {
    const d = new Date(e.debut), f = new Date(e.fin), auj = new Date(), dem = new Date(auj.getFullYear(), auj.getMonth(), auj.getDate() + 1);
    const jour = jourISO(d) === jourISO(auj) ? 'aujourd’hui' : jourISO(d) === jourISO(dem) ? 'demain' : fmt(d, { weekday: 'long', day: 'numeric', month: 'long' });
    return e.journee ? `${jour}, toute la journée` : `${jour}, ${heure(d)} – ${jourISO(d) === jourISO(f) ? '' : fmt(f, { day: 'numeric', month: 'short' }) + ' '}${heure(f)}`;
  }

  // ---------- Entreprises : logo et position ----------
  const logoUrl = (t) => { const l = String((t && t.logo) || '').trim(); return /^(data:image|https:)/.test(l) ? l : /^http:\/\//i.test(l) ? 'https://' + l.slice(7) : /^\/\//.test(l) ? 'https:' + l : ''; };
  const initiales = (nom) => String(nom || '?').replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(Boolean).slice(0, 2).map((m) => m[0]).join('').toUpperCase() || '?';
  const rond = (t, nom, cls = '') => { const u = logoUrl(t); return `<span class="rv-rond ${cls}${u ? ' logo' : ''}"><b>${esc(initiales(nom))}</b>${u ? `<img src="${esc(u)}" alt="" referrerpolicy="no-referrer">` : ''}</span>`; };
  // Logo illisible : les initiales, écrites dessous, reprennent la place.
  document.addEventListener('error', (e) => { const r = e.target.closest && e.target.matches('.rv-rond img') && e.target.closest('.rv-rond'); if (r) { r.classList.remove('logo'); e.target.remove(); } }, true);

  const distance = (a, b) => { const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
  const km = (n) => (n < 1 ? `${Math.max(50, Math.round(n * 20) * 50)} m` : `${n.toFixed(n < 10 ? 1 : 0).replace('.', ',')} km`);
  const adresseTiers = (t) => (t ? [t.adresse, [t.cp, t.ville].filter(Boolean).join(' ')].filter(Boolean).join(', ') : '');
  const cleAdresse = (a) => plat(typeof a === 'string' ? a : [a.adresse, a.cp, a.ville].filter(Boolean).join(' '));
  const POS = (() => { try { return JSON.parse(lire('fmd-positions') || '{}') || {}; } catch { return {}; } })(); // adresse → [lat, lon, approchée] ; 0 = introuvable
  POS[cleAdresse(LIEU_FMD)] = [MAGASIN.lat, MAGASIN.lon, 0]; // le magasin est déjà situé
  const position = (a) => { const p = POS[cleAdresse(a || '')]; return p ? { lat: p[0], lon: p[1], approche: !!p[2] } : null; };
  const lignesCsv = (texte) => { const l = [], champs = /("(?:[^"]|"")*"|[^,\r\n]*)(,|\r?\n|$)/g; let c = [], m;
    while ((m = champs.exec(texte)) && (m[0] || c.length)) { c.push(m[1].startsWith('"') ? m[1].slice(1, -1).replace(/""/g, '"') : m[1]); if (m[2] !== ',') { l.push(c); c = []; } } return l; };
  let geoEnCours = Promise.resolve();
  // Situe toutes les adresses inconnues en une demande (service groupé). Rend vrai si une position a été ajoutée.
  function situer(adresses) {
    const suite = geoEnCours.then(async () => {
      const m = new Map(); adresses.forEach((a) => { const k = cleAdresse(a); if (k && !(k in POS)) m.set(k, typeof a === 'string' ? { adresse: a } : a); });
      const l = [...m].slice(0, 10000); if (!l.length) return false;
      const q = (s) => `"${String(s || '').replace(/\s+/g, ' ').replace(/"/g, '""').slice(0, 180)}"`;
      const f = new FormData(); f.append('data', new Blob([['n,rue,cp,ville', ...l.map(([, a], i) => [i, q(a.adresse), /^\d{5}$/.test(String(a.cp || '').trim()) ? String(a.cp).trim() : '', q(a.ville)].join(','))].join('\n')], { type: 'text/csv' }), 'adresses.csv');
      f.append('columns', 'rue'); f.append('columns', 'ville'); f.append('postcode', 'cp');
      const r = await fetch(`${GEO}/csv`, { method: 'POST', body: f }); if (!r.ok) throw new Error(`service des adresses indisponible (${r.status})`);
      const [tete, ...lignes] = lignesCsv(await r.text()); const col = (n) => tete.indexOf(n);
      const n = col('n'), la = col('latitude'), lo = col('longitude'), sc = col('result_score'), ty = col('result_type');
      lignes.forEach((c) => { const x = l[+c[n]]; if (!x) return; POS[x[0]] = +c[la] && +c[sc] >= 0.5 ? [+c[la], +c[lo], ['housenumber', 'street', 'locality'].includes(c[ty]) ? 0 : 1] : 0; });
      ecrire('fmd-positions', JSON.stringify(POS)); return true;
    });
    geoEnCours = suite.catch(() => {}); return suite;
  }

  // ---------- Tournée : ordre des visites, route, lien Google Maps ----------
  const ROUTE = 'https://data.geopf.fr/navigation/itineraire';
  const duree = (min) => { const m = Math.max(1, Math.round(min)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + pad(m % 60) : ''}`; };
  const longueur = (depart, l, retour) => { let d = 0, p = depart; l.forEach((x) => { d += distance(p, x.p); p = x.p; }); return retour && l.length ? d + distance(p, depart) : d; };
  // Arrêts = [{ p, debut (ms), fixe }]. « horaires » : les rendez-vous à heure fixe gardent leur ordre, les autres se glissent là où ils coûtent le moins.
  function ordreHoraires(depart, arrets, retour) {
    let l = arrets.filter((x) => x.fixe).sort((a, b) => a.debut - b.debut);
    arrets.filter((x) => !x.fixe).forEach((x) => { let m = null; for (let i = 0; i <= l.length; i++) { const e = [...l.slice(0, i), x, ...l.slice(i)], d = longueur(depart, e, retour); if (!m || d < m.d - 1e-9) m = { d, e }; } l = m.e; });
    return l;
  }
  // Les ordres les plus courts à vol d'oiseau, quelle que soit l'heure (au plus « nb ») : la route réelle les départage ensuite.
  function ordresCourts(depart, arrets, retour, nb = 3) {
    if (arrets.length > 7) { // plus proche voisin, puis inversions de tronçons tant qu'elles raccourcissent
      const reste = [...arrets]; let l = [], p = depart; while (reste.length) { reste.sort((a, b) => distance(p, a.p) - distance(p, b.p)); const x = reste.shift(); l.push(x); p = x.p; }
      for (let mieux = true; mieux;) { mieux = false; for (let i = 0; i < l.length - 1; i++) for (let j = i + 1; j < l.length; j++) { const e = [...l.slice(0, i), ...l.slice(i, j + 1).reverse(), ...l.slice(j + 1)]; if (longueur(depart, e, retour) < longueur(depart, l, retour) - 1e-6) { l = e; mieux = true; } } }
      return [l];
    }
    const tous = []; const suite = (l, reste) => { if (!reste.length) { tous.push(l); return; } reste.forEach((x, i) => suite([...l, x], [...reste.slice(0, i), ...reste.slice(i + 1)])); }; suite([], arrets);
    const retards = (l) => { let n = 0; const f = l.filter((x) => x.fixe); f.forEach((a, i) => f.slice(i + 1).forEach((b) => { if (b.debut < a.debut) n++; })); return n; }; // à longueur égale, le sens le plus proche des horaires
    const notes = tous.map((l) => ({ l, d: Math.round(longueur(depart, l, retour) * 1000), r: retards(l) })).sort((a, b) => a.d - b.d || a.r - b.r);
    const pris = []; for (const { l } of notes) { if (pris.length >= nb) break; if (!(retour && pris.some((q) => q.every((x, i) => x === l[l.length - 1 - i])))) pris.push(l); } return pris;
  }
  const MESURES = new Map(); // points → promesse { km, min, etapes: [{ km, min }], trace }
  function mesurer(points) {
    const xy = points.map((p) => `${p.lon.toFixed(6)},${p.lat.toFixed(6)}`), cle = xy.join('|');
    if (!MESURES.has(cle)) {
      const q = new URLSearchParams({ resource: 'bdtopo-osrm', profile: 'car', optimization: 'fastest', start: xy[0], end: xy[xy.length - 1], getSteps: 'false', geometryFormat: 'geojson', distanceUnit: 'kilometer', timeUnit: 'minute', crs: 'EPSG:4326' }); if (xy.length > 2) q.set('intermediates', xy.slice(1, -1).join('|'));
      const m = fetch(`${ROUTE}?${q}`).then(async (r) => { if (!r.ok) throw new Error(`service des itinéraires indisponible (${r.status})`); const d = await r.json();
        return { km: d.distance, min: d.duration, etapes: d.portions.map((p) => ({ km: p.distance, min: p.duration })), trace: d.geometry.coordinates.map(([x, y]) => [y, x]) }; });
      m.catch(() => MESURES.delete(cle)); MESURES.set(cle, m);
    }
    return MESURES.get(cle);
  }
  // Google Maps accepte 9 étapes entre le départ et l'arrivée (3 dans le navigateur d'un téléphone) : au-delà, plusieurs liens qui se suivent.
  // points = [{ texte, p, ici }] ; « ici » = position de l'appareil, que Google retrouve tout seul.
  function liensGoogle(points, etapes) {
    const net = (t) => String(t || '').replace(/[|\s]+/g, ' ').trim(); const l = points.filter((x, i) => !i || net(x.texte) !== net(points[i - 1].texte)); const liens = [];
    const url = (b, ecrit) => { const q = new URLSearchParams({ api: '1', travelmode: 'driving' }); if (!b[0].ici) q.set('origin', ecrit(b[0])); q.set('destination', ecrit(b[b.length - 1])); if (b.length > 2) q.set('waypoints', b.slice(1, -1).map(ecrit).join('|')); return `https://www.google.com/maps/dir/?${q}`; };
    const xy = (x) => `${x.p.lat.toFixed(6)},${x.p.lon.toFixed(6)}`;
    for (let i = 0; i < l.length - 1; i += etapes + 1) { const b = l.slice(i, i + etapes + 2), u = url(b, (x) => (x.ici ? xy(x) : net(x.texte))); liens.push(u.length <= 2000 ? u : url(b, xy)); }
    return liens;
  }

  // Distance (km) d'un point à une route, et avancée le long de celle-ci. La route est allégée : un point tous les 150 m environ.
  function leLongDe(trace) {
    const cos = Math.cos(trace[0][0] * Math.PI / 180) * 111.32, l = []; let av = 0; const xy = (la, lo) => [lo * cos, la * 110.57];
    trace.forEach(([la, lo], i) => { const q = xy(la, lo), z = l[l.length - 1]; const d = z ? Math.hypot(q[0] - z[0], q[1] - z[1]) : 0; if (z && d < 0.15 && i < trace.length - 1) return; av += d; l.push([...q, av]); });
    return (p) => { const [x, y] = xy(p.lat, p.lon); let m = { d: Infinity, av: 0 };
      if (l.length === 1) return { d: Math.hypot(x - l[0][0], y - l[0][1]), av: 0 };
      for (let i = 1; i < l.length; i++) { const [ax, ay, a] = l[i - 1], [bx, by, b] = l[i], n = (bx - ax) ** 2 + (by - ay) ** 2; const k = n ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / n)) : 0;
        const d = Math.hypot(x - ax - k * (bx - ax), y - ay - k * (by - ay)); if (d < m.d) m = { d, av: a + k * (b - a) }; } return m; };
  }
  // Entreprises à voir le long d'une route : prospects d'abord, puis clients à relancer, les plus proches de la route en tête.
  function surLaRoute(db, trace, rayon, exclus) {
    const ecart = leLongDe(trace), vus = new Map(); const l = proches(db, (p) => { const m = ecart(p); vus.set(`${p.lat},${p.lon}`, m.av); return m.d; }, rayon, exclus);
    return l.map((x) => { const p = position(x.t); return { ...x, av: vus.get(`${p.lat},${p.lon}`) }; }).sort((a, b) => !!a.t.client - !!b.t.client || !a.devis - !b.devis || a.d - b.d);
  }

  // ---------- Clients à voir près d'ici. Pur calcul. ----------
  // Raison, dans l'ordre : devis ouvert sans réponse, client silencieux depuis SILENCE jours, prospect sans commande.
  // centre = un point, ou une fonction position → distance (le long d'une route).
  function proches(db, centre, rayon, dejaPrevus) {
    if (!db) return []; const ecart = typeof centre === 'function' ? centre : (p) => distance(centre, p);
    const auj = new Date(); const cmd = new Map(), dev = new Map();
    (db.commandes || []).forEach((c) => { if (c.tiers && c.date && c.etat !== 'brouillon' && c.etat !== 'annulee' && String(c.date) > (cmd.get(c.tiers) || '')) cmd.set(c.tiers, String(c.date)); });
    (db.propositions || []).forEach((d) => { if (d.tiers && d.etat === 'ouvert' && String(d.date) > String((dev.get(d.tiers) || {}).date || '')) dev.set(d.tiers, d); });
    return (db.tiers || []).filter((t) => (t.client || t.prospect) && t.etat !== 'ferme' && !t.generique && !dejaPrevus.has(t.id)).map((t) => {
      const p = position(t); if (!p || p.approche) return null; const d = ecart(p); if (d > rayon) return null;
      const devis = dev.get(t.id), derniere = cmd.get(t.id); const silence = derniere ? Math.floor((auj - new Date(derniere.slice(0, 10) + 'T12:00:00')) / 864e5) : 0;
      const but = devis ? `Relancer le devis ${devis.ref}` : derniere ? (silence >= SILENCE ? 'Reprendre contact' : '') : 'Premier rendez-vous';
      if (!but) return null;
      return { t, d, but, devis: devis ? devis.id : null, detail: devis ? `Devis de ${euros(ht(devis))} HT, sans réponse` : derniere ? `Dernière commande il y a ${silence < 90 ? `${silence} jours` : `${Math.round(silence / 30.4)} mois`}` : 'Prospect, jamais commandé' };
    }).filter(Boolean).sort((a, b) => a.d - b.d);
  }

  // ---------- Devis accepté : un seul message à la personne qui gère les devis ----------
  let G = null; // { sb, moi, collegues(), envoyer(id, texte, lien), notifier }
  const gestionnaire = () => (G ? G.collegues().find((c) => plat(c.nom).split(' ')[0] === GESTIONNAIRE_DEVIS) : null);
  async function devisAccepte(devis, tiersNom) {
    if (!G || !devis) return null;
    // devis_message est pris avant l'envoi, par une écriture qui ne passe qu'une fois : deux postes n'envoient pas deux messages.
    const { data, error } = await G.sb.from('agenda').update({ devis_message: new Date().toISOString() }).eq('devis', devis.id).is('devis_message', null).select();
    if (error || !data || !data.length) return null; // aucun rendez-vous lié, ou message déjà parti
    const e = data[0], g = gestionnaire(); const nom = tiersNom || e.tiers_nom || e.titre;
    if (g && g.id === G.moi.id) return 'moi';
    const ok = g && await G.envoyer(g.id, `✅ Devis ${devis.ref} accepté par ${nom} (${euros(ht(devis))} HT), suite au rendez-vous du ${fmt(new Date(e.debut), { day: 'numeric', month: 'long' })}. À toi de créer la commande et la suite.`,
      { module: 'crm', route: `prop/fiche/${devis.id}`, libelle: `Devis ${devis.ref}` });
    if (ok) return 'envoye';
    await G.sb.from('agenda').update({ devis_message: null }).in('id', data.map((x) => x.id));
    return 'echec';
  }
  const direEnvoi = (r) => ({ envoye: 'Devis accepté. Tylio est prévenu.', moi: 'Devis accepté.', echec: 'Devis accepté, mais le message à Tylio n’est pas parti. Réessayez depuis le dossier du rendez-vous.' }[r] || '');

  // ---------- Icônes et fichiers ----------
  const IC = { route: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>', tel: '<path d="M6 3h3l2 5-2.5 1.8a12 12 0 0 0 5.700 5.700L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z"/>', fiche: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    crayon: '<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z"/>', envoyer: '<path d="M21 4 3 11l7 3 3 7z"/><path d="M10 14 21 4"/>', plus: '<path d="M12 5v14M5 12h14"/>', photo: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10H3V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>', loupe: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>' };
  const ic = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;
  // Range des fichiers dans un dossier ; rend la liste des échecs, en clair.
  async function deposer(ctx, rdv, l, avance = () => {}) {
    const rates = []; let n = 0;
    for (const f of l) {
      n += 1; if (f.size > MAX_FICHIER) { rates.push(`« ${f.name} » dépasse 50 Mo.`); continue; } avance(`Envoi ${n} sur ${l.length} : ${f.name}`);
      const propre = f.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9._-]+/g, '_').slice(-80) || 'fichier'; const chemin = `${rdv}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${propre}`;
      const r = await ctx.sb.storage.from(ESPACE).upload(chemin, f, { upsert: false, contentType: f.type || 'application/octet-stream' });
      if (r.error) { rates.push(`« ${f.name} » non envoyé : ${r.error.message}`); continue; }
      const r2 = await ctx.sb.from('agenda_fichiers').insert({ rdv, chemin, nom: f.name.slice(-200), type: f.type || null, taille: f.size });
      if (r2.error) { await ctx.sb.storage.from(ESPACE).remove([chemin]); rates.push(`« ${f.name} » non enregistré : ${r2.error.message}`); }
    }
    return rates;
  }

  // ---------- Nouveau rendez-vous ou modification : grande feuille façon tablette, aperçu du dossier à gauche ----------
  // ctx : { sb, moi, admin, crm(), collegues(), notifier } ; d = valeurs de départ ; rend le rendez-vous enregistré, 'supprime' ou null.
  const BUTS = ['Présenter nos produits', 'Prendre des mesures', 'Relancer un devis', 'Signer un devis', 'Livrer du matériel', 'Faire le point'];
  const DUREES = [[30, '30 min'], [60, '1 h'], [90, '1 h 30'], [120, '2 h']];
  function formulaire(ctx, e, d = {}) {
    return new Promise((fini) => {
      const v = { couleur: 'rg', ...d, ...(e || {}) }; const base = d.quand || new Date(); const db = ctx.crm();
      const deb = v.debut ? new Date(v.debut) : base, fin = v.fin ? new Date(v.fin) : new Date(+base + 36e5);
      const tiers = db ? (db.tiers || []).filter((t) => t.nom && t.etat !== 'ferme' && !t.generique) : [];
      const derniere = new Map(); if (db) (db.commandes || []).forEach((c) => { if (c.tiers && String(c.date || '') > (derniere.get(c.tiers) || '')) derniere.set(c.tiers, String(c.date)); });
      const recents = [...tiers].sort((a, b) => (derniere.get(b.id) || '').localeCompare(derniere.get(a.id) || ''));
      const dlg = document.createElement('dialog'); dlg.className = 'rv-dlg rv rv-feuille';
      dlg.innerHTML = `<form novalidate><aside class="rv-ap"><div data-ap-logo></div><h2 data-ap-nom></h2><p class="rv-but" data-ap-but></p><div class="rv-date" data-ap-date></div><p class="rv-gris" data-ap-lieu></p></aside>
        <div class="rv-corps"><header><h2>${e ? 'Modifier le rendez-vous' : 'Nouveau rendez-vous'}</h2><button type="button" class="rv-x" data-annuler aria-label="Fermer">×</button></header>
        <section><h3>Avec qui ?</h3><label class="rv-rech">${ic('loupe')}<input name="tiers_nom" maxlength="200" autocomplete="off" aria-label="Entreprise" value="${esc(v.tiers_nom)}" placeholder="${tiers.length ? 'Chercher une entreprise' : 'Nom de l’entreprise'}"></label><div class="rv-choix" data-choix-tiers></div>
          <div class="rv-champ">Lieu du rendez-vous<div class="rv-puces" role="group" aria-label="Lieu du rendez-vous">${[['client', 'Adresse du client'], ['magasin', 'Magasin FMD'], ['libre', 'Adresse libre']].map(([k, n]) => `<button type="button" data-lieu="${k}">${n}</button>`).join('')}</div></div>
          <label class="rv-champ">Adresse<input name="lieu" maxlength="300" autocomplete="off" value="${esc(v.lieu)}" placeholder="Remplie avec l’adresse de la fiche client"></label></section>
        <section><h3>Pour quoi faire ?</h3><div class="rv-puces" data-buts>${BUTS.map((b) => `<button type="button" data-but="${b}">${b}</button>`).join('')}</div><input name="but" maxlength="300" autocomplete="off" aria-label="But du rendez-vous" value="${esc(v.but)}" placeholder="Ou écrivez le but du rendez-vous">
          ${e ? '' : '<label class="rv-champ" data-devis-l hidden>Devis à présenter<select name="devis"></select></label>'}</section>
        <section><h3>Quand ?</h3><div class="rv-jours" data-jours></div>
          <div class="rv-heure"><label class="rv-champ">Date<input type="date" name="d1" value="${jourISO(deb)}"></label><label class="rv-champ" data-h>À<input type="time" name="h1" value="${heure(deb)}"></label><div class="rv-champ" data-h>Durée<div class="rv-seg" role="group" aria-label="Durée">${DUREES.map(([m, t]) => `<button type="button" data-duree="${m}">${t}</button>`).join('')}</div></div></div></section>
        ${e ? '' : `<section><h3>À préparer</h3><textarea name="description" maxlength="5000" rows="3" aria-label="Notes avant le rendez-vous" placeholder="Points à voir, questions à poser, documents à apporter…">${esc(v.description)}</textarea>
          <ul class="rv-joints" data-joints></ul><label class="rv-b">${ic('plus')}Joindre des fichiers<input type="file" multiple data-joindre></label></section>`}
        <details class="rv-plus"><summary>Autres réglages</summary><label class="rv-champ">Titre dans l’agenda<input name="titre" maxlength="200" autocomplete="off" value="${esc(v.titre)}" placeholder="Facultatif : le nom de l’entreprise est repris"></label>
          <label class="rv-case"><input type="checkbox" name="journee" ${v.journee ? 'checked' : ''}>Toute la journée</label><div class="rv-dates"><label class="rv-champ">Fin<input type="date" name="d2" value="${jourISO(fin)}"></label><label class="rv-champ" data-h>Heure<input type="time" name="h2" value="${heure(fin)}"></label></div>
          ${ctx.admin ? `<label class="rv-champ">Agenda de<select name="proprietaire">${[{ id: ctx.moi.id, nom: 'Moi' }, ...ctx.collegues()].map((c) => `<option value="${esc(c.id)}" ${c.id === (v.proprietaire || ctx.moi.id) ? 'selected' : ''}>${esc(c.nom)}</option>`).join('')}</select></label>` : ''}
          <fieldset class="rv-couleurs"><legend>Couleur</legend>${COULEURS.map(([id, nom, c]) => `<label title="${nom}"><input type="radio" name="couleur" value="${id}" aria-label="${nom}" ${v.couleur === id ? 'checked' : ''}><i style="--c:${c}"></i></label>`).join('')}</fieldset>
          <label class="rv-case"><input type="checkbox" name="prive" ${v.prive ? 'checked' : ''}>Privé : les collègues voient seulement « Occupé »</label></details>
        <footer><p class="rv-erreur" role="alert" hidden></p><div class="rv-actions"><button class="rv-b plein" type="submit">${e ? 'Enregistrer' : 'Ajouter à l’agenda'}</button>${e ? '<button class="rv-b danger" type="button" data-supprimer>Supprimer</button>' : ''}</div></footer></div></form>`;
      document.body.append(dlg);
      const f = dlg.firstElementChild, c = f.elements, $ = (x) => f.querySelector(x); let r = null, joints = [];
      const dire = (t) => { const p = $('.rv-erreur'); p.textContent = t; p.hidden = !t; };
      let choisi = (v.tiers && db && (window.FMDERP.tiers(db, v.tiers) || {}).id) || v.tiers || null; // fiche choisie : deux clients peuvent porter le même nom
      if (choisi !== (v.tiers || null)) c.tiers_nom.value = tiers.find((t) => t.id === choisi)?.nom || v.tiers_nom; // compte fusionné depuis : le compte gardé
      const trouver = () => { const n = plat(c.tiers_nom.value); const l = n ? tiers.filter((t) => plat(t.nom) === n) : []; return l.find((t) => t.id === choisi) || l[0] || null; };
      const lireDate = (j, h) => new Date(`${j}T${h || '00:00'}`); let duree = fin - deb;
      function apercu() {
        const t = trouver(), nom = c.tiers_nom.value.trim() || c.titre.value.trim(), a = lireDate(c.d1.value, c.h1.value);
        $('[data-ap-logo]').innerHTML = nom ? rond(t, nom, 'geant') : `<span class="rv-rond geant vide">${ic('plus')}</span>`; $('[data-ap-nom]').textContent = nom || 'Choisissez une entreprise'; $('[data-ap-but]').textContent = c.but.value.trim() || 'But à préciser'; $('[data-ap-lieu]').textContent = c.lieu.value.trim();
        f.querySelectorAll('[data-lieu]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lieu === lieuChoisi()));
        $('[data-ap-date]').innerHTML = Number.isNaN(+a) ? '' : tuileDate(a, c.journee.checked ? null : new Date(+a + duree));
        f.querySelectorAll('[data-but]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.but === c.but.value.trim())); f.querySelectorAll('[data-duree]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.duree * 6e4 === duree));
        const auj = new Date(); auj.setHours(12, 0, 0, 0); const dans = Number.isNaN(+a) ? 0 : Math.round((new Date(a).setHours(12, 0, 0, 0) - auj) / 864e5); const dep = dans >= 0 && dans < 14 ? auj : new Date(+a - 3 * 864e5);
        $('[data-jours]').innerHTML = Array.from({ length: 14 }, (_, k) => { const x = new Date(dep.getFullYear(), dep.getMonth(), dep.getDate() + k); return `<button type="button" data-jour="${jourISO(x)}" aria-pressed="${jourISO(x) === c.d1.value}"><span>${fmt(x, { weekday: 'short' }).replace('.', '')}</span><b>${x.getDate()}</b><small>${fmt(x, { month: 'short' }).replace('.', '')}</small></button>`; }).join('');
      }
      // Résultats en ronds avec logo ; rien à montrer quand la fiche est choisie.
      function proposer() {
        const q = plat(c.tiers_nom.value), z = $('[data-choix-tiers]'); const l = trouver() || !tiers.length ? [] : q ? recents.filter((t) => plat(`${t.nom} ${t.alt || ''} ${t.ville || ''} ${t.cp || ''}`).includes(q)).slice(0, 8) : recents.slice(0, 8);
        z.innerHTML = l.map((t) => `<button type="button" data-tiers="${esc(t.id)}">${rond(t, t.nom)}<span><b>${esc(t.nom)}</b><small>${esc([t.cp, t.ville].filter(Boolean).join(' '))}</small></span></button>`).join(''); z.hidden = !l.length;
      }
      let lieuAuto = v.tiers && v.lieu === adresseTiers(tiers.find((t) => t.id === v.tiers)) ? v.lieu : '';
      let libre = false; // « Adresse libre » touchée : le champ vide n'est plus rempli avec l'adresse du client
      const adresseClient = () => adresseTiers(trouver()).slice(0, 300);
      const lieuChoisi = () => { const l = c.lieu.value.trim(); return libre ? 'libre' : l && plat(l) === plat(LIEU_FMD) ? 'magasin' : !l || l === adresseClient() ? 'client' : 'libre'; };
      function choisirLieu(k) {
        const a = adresseClient(); if (k === 'client' && !a) return dire(trouver() ? 'Cette fiche n’a pas d’adresse : écrivez-la dans « Adresse libre ».' : 'Choisissez d’abord une entreprise.');
        if (k === 'libre' && lieuChoisi() !== 'libre') c.lieu.value = '';
        dire(''); libre = k === 'libre'; if (k === 'client') { lieuAuto = a; c.lieu.value = a; } else if (k === 'magasin') c.lieu.value = LIEU_FMD;
        apercu(); if (libre) c.lieu.focus();
      }
      function client() {
        const t = trouver(); const auto = t ? adresseTiers(t).slice(0, 300) : ''; if (!libre && (!c.lieu.value || c.lieu.value === lieuAuto)) { lieuAuto = auto; c.lieu.value = auto; }
        if (c.devis) { const l = t && db ? (db.propositions || []).filter((x) => x.tiers === t.id && ['ouvert', 'signee'].includes(x.etat)).sort((a, b) => String(b.date).localeCompare(String(a.date))) : []; const garde = c.devis.value || v.devis;
          c.devis.innerHTML = `<option value="">Aucun</option>${l.map((x) => `<option value="${esc(x.id)}" ${x.id === garde ? 'selected' : ''}>${esc(x.ref)}, ${euros(ht(x))} HT${x.etat === 'signee' ? ', accepté' : ''}</option>`).join('')}`; $('[data-devis-l]').hidden = !l.length; }
        proposer(); apercu();
      }
      const heures = () => { f.querySelectorAll('[data-h]').forEach((x) => { x.hidden = c.journee.checked; }); };
      const suivre = () => { const a = lireDate(c.d1.value, c.h1.value); if (Number.isNaN(+a)) return; const b = new Date(+a + duree); c.d2.value = jourISO(b); c.h2.value = heure(b); }; // la durée reste la même
      f.addEventListener('input', (ev) => { if (ev.target === c.tiers_nom) client(); else apercu(); });
      c.journee.addEventListener('change', () => { heures(); apercu(); });
      [c.d1, c.h1].forEach((x) => x.addEventListener('change', () => { suivre(); apercu(); }));
      [c.d2, c.h2].forEach((x) => x.addEventListener('change', () => { const n = lireDate(c.d2.value, c.h2.value) - lireDate(c.d1.value, c.h1.value); if (n > 0) duree = n; apercu(); }));
      f.addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (!b) return; const k = b.dataset;
        if (k.tiers) { const t = tiers.find((x) => x.id === k.tiers); choisi = t.id; c.tiers_nom.value = t.nom; client(); }
        else if (k.lieu) choisirLieu(k.lieu);
        else if (k.but) { c.but.value = c.but.value.trim() === k.but ? '' : k.but; apercu(); }
        else if (k.jour) { c.d1.value = k.jour; suivre(); const z = $('[data-jours]'), y = z.scrollLeft; apercu(); z.scrollLeft = y; const n = $(`[data-jour="${k.jour}"]`); if (n) n.focus({ preventScroll: true }); }
        else if (k.duree) { duree = +k.duree * 6e4; suivre(); apercu(); }
        else if (k.oter) { joints.splice(+k.oter, 1); listerJoints(); }
        else if ('annuler' in k) dlg.close(); });
      const listerJoints = () => { $('[data-joints]').innerHTML = joints.map((x, k) => `<li>${esc(x.name)}<small>${taille(x.size)}</small><button type="button" class="rv-x" data-oter="${k}" aria-label="Retirer ${esc(x.name)}">×</button></li>`).join(''); };
      const jo = $('[data-joindre]'); if (jo) jo.addEventListener('change', () => { joints.push(...jo.files); jo.value = ''; listerJoints(); });
      client(); heures();
      dlg.addEventListener('close', () => { dlg.remove(); fini(r); });
      f.addEventListener('submit', async (ev) => {
        ev.preventDefault(); const t = trouver(); const nom = c.tiers_nom.value.trim(); const saisi = c.titre.value.trim(); const titre = (e && saisi === e.tiers_nom ? '' : saisi) || nom.slice(0, 200);
        if (!titre) return dire('Indiquez une entreprise, ou un titre dans « Autres réglages ».');
        const j = c.journee.checked, a = lireDate(c.d1.value, j ? '00:00' : c.h1.value), b = j ? new Date(+lireDate(c.d2.value, '23:59') + 59999) : lireDate(c.d2.value, c.h2.value);
        if (Number.isNaN(+a) || Number.isNaN(+b)) return dire('Indiquez la date et l’heure.');
        if (b < a) return dire('La fin doit être après le début.');
        if (libre && !c.lieu.value.trim() && t) { dire('Écrivez l’adresse du rendez-vous, ou choisissez un autre lieu.'); c.lieu.focus(); return; }
        const l = { titre, journee: j, debut: a.toISOString(), fin: b.toISOString(), lieu: c.lieu.value.trim() || null, couleur: c.couleur.value || 'rg', prive: c.prive.checked, proprietaire: c.proprietaire ? c.proprietaire.value : (e ? e.proprietaire : ctx.moi.id), tiers: t ? t.id : null, tiers_nom: nom || null, but: c.but.value.trim() || null };
        if (c.description) l.description = c.description.value.trim() || null;
        if (c.devis && c.devis.value) l.devis = c.devis.value;
        if (e && e.devis && l.tiers !== e.tiers && l.tiers !== ((db && e.tiers && window.FMDERP.tiers(db, e.tiers)) || {}).id) Object.assign(l, { devis: null, devis_message: null }); // autre client : l'ancien devis n'a plus de sens
        dire(''); const bt = f.querySelector('[type=submit]'); bt.disabled = true;
        const x = e ? await ctx.sb.from('agenda').update(l).eq('id', e.id).select().maybeSingle() : await ctx.sb.from('agenda').insert(l).select().maybeSingle();
        if (x.error || !x.data) { bt.disabled = false; return dire(x.error ? x.error.message : 'Enregistrement refusé : cet agenda ne vous est pas ouvert.'); }
        r = x.data; const rates = joints.length ? await deposer(ctx, r.id, joints, (m) => { bt.textContent = m; }) : [];
        ctx.notifier(rates.length ? `Rendez-vous ajouté. ${rates.join(' ')}` : e ? 'Rendez-vous modifié.' : 'Rendez-vous ajouté.'); dlg.close();
      });
      const sup = $('[data-supprimer]');
      if (sup) sup.addEventListener('click', async () => {
        const { data: fich } = await ctx.sb.from('agenda_fichiers').select('*').eq('rdv', e.id); const n = (fich || []).length;
        if (!window.confirm(`Supprimer « ${nomRdv(e)} »${n ? `, ses notes et ${n > 1 ? `ses ${n} fichiers` : 'son fichier'}` : ' et ses notes'} ?`)) return;
        if (n) { const { error } = await ctx.sb.storage.from(ESPACE).remove(fich.map((x) => x.chemin)); if (error) return dire('Fichiers non supprimés : ' + error.message); }
        const { error } = await ctx.sb.from('agenda').delete().eq('id', e.id); if (error) return dire(error.message);
        r = 'supprime'; ctx.notifier('Rendez-vous supprimé.'); dlg.close();
      });
      dlg.showModal(); if (!e && !v.tiers_nom && !ctx.mobile) c.tiers_nom.focus();
    });
  }
  // Tuile de date façon calendrier : jour, numéro, mois, heures.
  const tuileDate = (a, b) => `<span class="rv-cal"><small>${fmt(a, { weekday: 'short' }).replace('.', '')}</small><b>${a.getDate()}</b></span><span><b>${b ? `${heure(a)} – ${heure(b)}` : 'Toute la journée'}</b><small>${maj(fmt(a, { month: 'long', year: 'numeric' }))}</small></span>`;

  // ---------- Messages : 4 000 caractères au plus, des notes plus longues partent en plusieurs messages ----------
  function messagesNotes(e, avant, apres) {
    const texte = [`📅 ${nomRdv(e)}\n${maj(e.journee ? fmt(new Date(e.debut), { weekday: 'long', day: 'numeric', month: 'long' }) : `${fmt(new Date(e.debut), { weekday: 'long', day: 'numeric', month: 'long' })}, ${heure(new Date(e.debut))} – ${heure(new Date(e.fin))}`)}${e.but ? `\n${e.but}` : ''}${e.lieu ? `\n${e.lieu}` : ''}`,
      avant && `AVANT LE RENDEZ-VOUS\n${avant}`, apres && `APRÈS LE RENDEZ-VOUS\n${apres}`].filter(Boolean).join('\n\n');
    const l = []; for (let i = 0; i < texte.length; i += 3900) l.push(texte.slice(i, i + 3900)); return l;
  }

  // ================= Écrans =================
  // ctx : { sb, moi, admin, mobile, notifier, crm(), collegues(), envoyer(id, texte, lien), signerDevis(id), qui(), ouvrirDossier(id), allerVue(nom), ouvrirCrm(route)?, planifier(defauts), change() }
  function monter(hote, ctx) {
    let ecran = null, rdvs = [], carte = null, detruit = false, D1 = null; // D1 = dossier ouvert
    let centre = MAGASIN, rayon = +lire('fmd-rdv-rayon') || 10, periode = 'semaine', nbProches = 6;
    hote.classList.add('rv');
    const tiersDe = (e) => { const db = ctx.crm(); return e && e.tiers && db ? window.FMDERP.tiers(db, e.tiers) || null : null; }; // suit un compte fusionné
    const idTiers = (e) => (tiersDe(e) || {}).id || e.tiers;
    const lieuDe = (e) => { const t = tiersDe(e); return e.lieu || adresseTiers(t); };
    const posDe = (e) => { const t = tiersDe(e); return e.lieu && e.lieu !== adresseTiers(t).slice(0, 300) ? position(e.lieu) : (t && position(t)) || (e.lieu && position(e.lieu)) || null; }; // autre lieu que la fiche : jamais la position du client à la place
    // Adresse située : le trajet s'ouvre sur la carte, avec les entreprises à voir en route. Sinon Google Maps cherche l'adresse.
    const versGoogle = (l) => `target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(l)}"`;
    const itineraire = (e) => { const l = lieuDe(e); return !l ? '' : posDe(e) ? `<button type="button" class="rv-b" data-aller="${esc(e.id)}">Itinéraire</button>` : `<a class="rv-b" ${versGoogle(l)}>Itinéraire</a>`; };
    let trajet = null, vise = null; // carte en grand : trajet affiché, ou fiche / rendez-vous choisi
    const allerChez = (e) => { trajet = { nom: nomRdv(e), t: tiersDe(e), texte: lieuDe(e), p: posDe(e), rdv: e, ajouts: [] }; ctx.allerVue('carte'); };
    const attente = (t) => `<p class="rv-gris rv-vide">${esc(t)}</p>`;

    async function chargerRdvs() {
      const a = new Date(); a.setHours(0, 0, 0, 0); a.setDate(a.getDate() - 45); const b = new Date(+a + 135 * 864e5);
      let q = ctx.sb.from('agenda').select('*').gte('fin', a.toISOString()).lt('debut', b.toISOString()).order('debut'); if (ctx.qui() !== 'tous') q = q.eq('proprietaire', ctx.qui());
      const { data, error } = await q; if (error) throw new Error(error.message);
      rdvs = [...(data || [])].sort((x, y) => String(x.debut).localeCompare(String(y.debut)));
    }
    const duJour = () => { const j = jourISO(new Date()); return rdvs.filter((e) => jourISO(new Date(e.debut)) <= j && jourISO(new Date(e.fin)) >= j); };
    const avenir = () => { const n = new Date(); return rdvs.filter((e) => new Date(e.fin) >= n); };
    const suggestions = () => proches(ctx.crm(), centre, rayon, new Set(avenir().map(idTiers).filter(Boolean)));
    // Adresses des rendez-vous et des clients situées en arrière-plan : l'écran s'affiche sans attendre.
    let etatGeo = '';
    const dessiner = () => { if (!detruit && ecran === 'accueil') dessinerAccueil(); else if (!detruit && ecran === 'carte') dessinerCarte(); };
    const saisieEnCours = () => hote.contains(document.activeElement) && document.activeElement.matches('input'); // adresse de départ
    function situerTout() {
      const db = ctx.crm(); const l = [...rdvs.map((e) => e.lieu).filter(Boolean), ...(db ? (db.tiers || []).filter((t) => (t.client || t.prospect) && t.etat !== 'ferme' && (t.cp || t.ville)) : [])].filter((a) => cleAdresse(a) && !(cleAdresse(a) in POS));
      if (!l.length) { etatGeo = ''; return; }
      etatGeo = 'Recherche des adresses…';
      situer(l).then(() => { etatGeo = ''; }).catch((e) => { etatGeo = `Carte incomplète : ${e.message}`; }).then(() => { if (!saisieEnCours()) dessiner(); });
    }

    // ---------- carte ----------
    function fermerCarte() { if (carte) { carte.stop(); if (carte.fmdVider) carte.fmdVider(); // points retirés avant leur dessin, sinon Leaflet redessine une carte fermée
      carte.remove(); carte = null; } }
    // Fiches du CRM à montrer : { t, p }. Adresse connue à la commune seulement : point creux, écarté du centre pour ne pas se superposer.
    const TYPES = [['client', 'Clients', '#86c39f'], ['prospect', 'Prospects', '#7fa7d9']]; const typeDe = (t) => (t.client ? TYPES[0] : TYPES[1]);
    const masques = new Set((lire('fmd-rdv-masques') || '').split(',').filter(Boolean));
    const fichesCrm = () => { const db = ctx.crm(); return db ? (db.tiers || []).filter((t) => (t.client || t.prospect) && t.etat !== 'ferme' && !t.generique) : []; };
    function fichesSituees(sauf) {
      const tas = new Map(); return fichesCrm().filter((t) => !sauf.has(t.id)).map((t) => { const p = position(t); if (!p) return null; const k = `${p.lat},${p.lon}`, n = tas.get(k) || 0; tas.set(k, n + 1);
        const r = n ? (p.approche ? 0.0022 : 0.00025) * Math.sqrt(n) : 0, a = n * 2.4; return { t, approche: p.approche, p: { lat: p.lat + r * Math.sin(a), lon: p.lon + 1.45 * r * Math.cos(a) } }; }).filter(Boolean);
    }
    const legende = () => { const l = fichesCrm(); if (!l.length) return ''; const perdues = l.filter((t) => !position(t)).length;
      return `<div class="rv-legende"><div role="group" aria-label="Fiches affichées sur la carte">${TYPES.map(([k, t, c]) => `<button type="button" data-type="${k}" aria-pressed="${!masques.has(k)}" style="--c:${c}"><i></i>${t} <b>${l.filter((x) => typeDe(x)[0] === k).length.toLocaleString('fr-FR')}</b></button>`).join('')}<span style="--c:#EAC2A9"><i></i>Rendez-vous</span></div>${!etatGeo && perdues ? `<p class="rv-gris">${perdues.toLocaleString('fr-FR')} fiche${perdues > 1 ? 's' : ''} sans adresse reconnue, hors de la carte.</p>` : ''}</div>`; };
    const brancherLegende = () => hote.querySelectorAll('[data-type]').forEach((b) => b.addEventListener('click', () => { const k = b.dataset.type; if (!masques.delete(k)) masques.add(k); ecrire('fmd-rdv-masques', [...masques].join()); b.setAttribute('aria-pressed', !masques.has(k)); if (carte && carte.fmdFiches) carte.fmdFiches(); }));
    const marquer = (p, html, cls, nom, clic, z, ou = carte) => { const m = window.L.marker([p.lat, p.lon], { icon: window.L.divIcon({ className: `rv-marque ${cls}`, html, iconSize: null }), title: nom, alt: nom, zIndexOffset: z }).addTo(ou); if (clic) m.on('click', clic); return m; };
    function poserCarte(el, rds, fiches, choisir, cadre = []) {
      fermerCarte(); if (!window.L || !el) return;
      el.focus = () => HTMLElement.prototype.focus.call(el, { preventScroll: true }); // Leaflet prend le clavier au clic : sans cela, l'écran défilait et le clic était perdu
      carte = window.L.map(el, { zoomControl: false, attributionControl: true, scrollWheelZoom: ecran === 'carte' }).setView([centre.lat, centre.lon], 12); const c = carte;
      window.L.control.zoom({ position: 'bottomright', zoomInTitle: 'Zoomer', zoomOutTitle: 'Dézoomer' }).addTo(carte); carte.attributionControl.setPrefix('');
      window.L.tileLayer(TUILES, { maxZoom: 18, minZoom: 5, className: 'rv-tuiles', attribution: '© IGN' }).addTo(carte);
      const pts = [...cadre]; marquer(centre, '<i></i>', 'moi', centre.nom, null, -100);
      const groupes = new Map(); rds.forEach((e) => { const p = posDe(e); if (!p) return; const k = e.tiers || nomRdv(e) + p.lat; if (!groupes.has(k)) groupes.set(k, { p, l: [] }); groupes.get(k).l.push(e); });
      groupes.forEach((g) => { const e = g.l[0]; marquer(g.p, rond(tiersDe(e), nomRdv(e)) + (g.l.length > 1 ? `<em>${g.l.length}</em>` : ''), g.p.approche ? 'rdv approche' : 'rdv', nomRdv(e), () => choisir({ rdv: g.l }), 500); pts.push([g.p.lat, g.p.lon]); });
      if (pts.length) carte.fitBounds([...pts, [centre.lat, centre.lon]], { padding: [48, 48], maxZoom: 14, animate: false });
      // Des milliers de fiches : des points dessinés d'un bloc (canvas), et les logos dès que peu de fiches sont à l'écran.
      if (fiches.length) {
        const dessin = window.L.canvas({ padding: 0.3, tolerance: 6 }), points = window.L.layerGroup().addTo(c), logos = window.L.layerGroup().addTo(c); let visibles = [];
        const autour = () => { logos.clearLayers(); const b = c.getBounds(), l = visibles.filter((x) => b.contains([x.p.lat, x.p.lon])); if (l.length > 60 || c.getZoom() < 10) return; l.forEach((x) => marquer(x.p, rond(x.t, x.t.nom), `petit ${typeDe(x.t)[0]}${x.approche ? ' approche' : ''}`, `${x.t.nom}, ${x.t.client ? 'client' : 'prospect'}`, () => choisir({ fiche: x.t }), 0, logos)); };
        c.fmdFiches = () => { points.clearLayers(); visibles = fiches.filter((x) => !masques.has(typeDe(x.t)[0]));
          visibles.forEach((x) => { const color = typeDe(x.t)[2]; window.L.circleMarker([x.p.lat, x.p.lon], { renderer: dessin, radius: 6, color: x.approche ? color : '#080808', weight: x.approche ? 2 : 1.2, fillColor: color, fillOpacity: x.approche ? 0.2 : 0.95 }).on('click', () => choisir({ fiche: x.t })).addTo(points); }); autour(); };
        c.fmdVider = () => { c.off('moveend', autour); points.clearLayers(); }; c.fmdFiches(); c.on('moveend', autour);
      }
      requestAnimationFrame(() => { if (carte) carte.invalidateSize(); });
    }
    // enRoute = entreprises proposées (un clic sur leur logo les ajoute) ; but = destination sans rendez-vous.
    function tracer(ligne, reel, arrets, { marge = 0, enRoute = [], ajouter, but } = {}) {
      if (!carte) return; if (carte.fmdTrajet) carte.fmdTrajet.remove(); const g = carte.fmdTrajet = window.L.layerGroup().addTo(carte);
      [['#080808', 9, .75], ['#F7DAC5', 4.5, 1]].forEach(([color, weight, opacity]) => window.L.polyline(ligne, { color, weight, opacity, interactive: false, dashArray: reel ? null : '4 9' }).addTo(g));
      enRoute.forEach((x) => marquer(position(x.t), rond(x.t, x.t.nom), `petit ${typeDe(x.t)[0]}`, `Ajouter ${x.t.nom} au trajet`, () => ajouter(x.t), 300, g)); if (but) marquer(but.p, rond(but.t, but.nom), 'rdv', but.nom, null, 500, g);
      arrets.forEach((p, i) => window.L.marker([p.lat, p.lon], { interactive: false, keyboard: false, zIndexOffset: 900, icon: window.L.divIcon({ className: 'rv-marque rv-num', html: `<i>${i + 1}</i>`, iconSize: null }) }).addTo(g));
      carte.invalidateSize(); carte.fitBounds(window.L.latLngBounds(ligne), { paddingTopLeft: [46 + marge, 46], paddingBottomRight: [46, 46], maxZoom: 15, animate: false });
    }
    // Arrivée : le nom de l'entreprise suffit, l'adresse vient de sa fiche. Le trajet s'affiche aussitôt sur la carte en grand.
    const barreArrivee = () => (ctx.crm() ? `<div class="rv-vers"><label class="rv-rech">${ic('loupe')}<input type="search" data-chercher placeholder="Arrivée : nom de l’entreprise" aria-label="Arrivée, nom de l’entreprise" autocomplete="off"></label><div class="rv-choix" data-trouves hidden></div></div>` : '');
    function versTiers(t) { vise = { tiers: t.id }; trajet = position(t) ? { nom: t.nom, t, texte: adresseTiers(t), p: position(t), rdv: null, ajouts: [] } : null; nbRoute = 5; if (ecran !== 'carte') ctx.allerVue('carte'); else if (trajet) dessinerTrajet(); else dessinerChoix(); }
    function brancherArrivee() {
      const q = hote.querySelector('[data-chercher]'), z = hote.querySelector('[data-trouves]'); if (!q) return;
      q.addEventListener('input', () => { const mots = plat(q.value).split(' ').filter(Boolean); const note = (t) => (plat(t.nom).startsWith(mots.join(' ')) ? 0 : 1);
        const l = mots.length ? fichesCrm().filter((t) => { const x = plat(`${t.nom} ${t.alt || ''} ${t.ville || ''} ${t.cp || ''}`); return mots.every((m) => x.includes(m)); }).sort((a, b) => note(a) - note(b)).slice(0, 6) : [];
        z.hidden = !mots.length; z.innerHTML = l.length ? l.map((t) => `<button type="button" data-viser="${esc(t.id)}">${rond(t, t.nom, typeDe(t)[0])}<span class="rv-l"><b>${esc(t.nom)}</b><span>${esc(adresseTiers(t) || 'Pas d’adresse dans la fiche')}</span></span></button>`).join('') : '<p class="rv-gris">Aucune fiche à ce nom.</p>';
        z.querySelectorAll('[data-viser]').forEach((b) => b.addEventListener('click', () => { const t = l.find((x) => x.id === b.dataset.viser); z.hidden = true; q.value = ''; q.blur(); versTiers(t); })); });
      q.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); const b = z.querySelector('[data-viser]'); if (b) b.click(); } });
    }
    // Entreprises à voir sur le trajet : même liste dans la tournée et dans « Y aller ».
    let ecartRoute = +lire('fmd-rdv-ecart') || 3, nbRoute = 5;
    const listeRoute = (l) => `<div class="rv-route"><h3>À voir sur le trajet</h3><div class="rv-seg" role="group" aria-label="Distance à la route">${[1, 3, 5].map((k) => `<button type="button" data-ecart="${k}" aria-pressed="${k === ecartRoute}">${k} km</button>`).join('')}</div>
      ${l.length ? `<ul>${l.slice(0, nbRoute).map((x) => `<li>${rond(x.t, x.t.nom, typeDe(x.t)[0])}<span class="rv-l"><b>${esc(x.t.nom)}</b><span><em class="rv-type" style="--c:${typeDe(x.t)[2]}">${x.t.client ? 'Client' : 'Prospect'}</em> à ${km(x.d)} de la route</span><span>${esc(x.but)}</span></span><button type="button" class="rv-b" data-ajouter="${esc(x.t.id)}" aria-label="Ajouter ${esc(x.t.nom)} au trajet">Ajouter</button></li>`).join('')}</ul>${l.length > nbRoute ? `<button type="button" class="rv-b" data-plus-route>Voir les ${l.length - nbRoute} autres</button>` : ''}`
        : `<p class="rv-gris">${etatGeo ? 'Recherche des adresses…' : `Personne à voir à moins de ${ecartRoute} km de la route.`}</p>`}</div>`;
    function brancherRoute(z, ajouts, refaire) {
      z.querySelectorAll('[data-ecart]').forEach((b) => b.addEventListener('click', () => { ecartRoute = +b.dataset.ecart; nbRoute = 5; ecrire('fmd-rdv-ecart', ecartRoute); refaire(); }));
      z.querySelectorAll('[data-ajouter]').forEach((b) => b.addEventListener('click', () => { const t = fichesCrm().find((x) => x.id === b.dataset.ajouter); if (t) ajouts.push(t); refaire(); }));
      z.querySelectorAll('[data-enlever]').forEach((b) => b.addEventListener('click', () => { const i = ajouts.findIndex((t) => t.id === b.dataset.enlever); if (i >= 0) ajouts.splice(i, 1); refaire(); }));
      z.querySelectorAll('[data-planifier-tiers]').forEach((b) => b.addEventListener('click', () => { const t = ajouts.find((x) => x.id === b.dataset.planifierTiers); if (t) planifier({ t }); }));
      const p = z.querySelector('[data-plus-route]'); if (p) p.addEventListener('click', () => { nbRoute += 15; refaire(); });
    }
    const ligneAjout = (t, i, m) => `<li><div><i>${i + 1}</i>${rond(t, t.nom, typeDe(t)[0])}<span class="rv-l"><b>${esc(t.nom)}</b><span>${m ? `${km(m.km)}, ${duree(m.min)} de route` : 'Ajouté au trajet'}</span><button type="button" class="rv-lien" data-planifier-tiers="${esc(t.id)}">Planifier le rendez-vous</button></span><button type="button" class="rv-x" data-enlever="${esc(t.id)}" aria-label="Enlever ${esc(t.nom)} du trajet">×</button></div></li>`;

    // ---------- position de départ ----------
    const chercherPosition = () => new Promise((ok, ko) => { if (!navigator.geolocation) return ko(new Error('absente')); navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lon: p.coords.longitude, nom: 'Votre position', ici: true }), ko, { enableHighAccuracy: true, timeout: 12000, maximumAge: 120000 }); });
    async function maPosition(silencieux) {
      try { centre = await chercherPosition(); ecrire('fmd-rdv-gps', '1'); return true; }
      catch (e) { if (!silencieux) ctx.notifier(e && e.code === 1 ? 'Position refusée. Autorisez-la dans les réglages de l’appareil, ou tapez une adresse.' : 'Position introuvable sur cet appareil. Tapez une adresse de départ.'); return false; }
    }
    const barreDepart = () => `<form class="rv-depart" data-depart><span>Point de départ : <b>${esc(centre.nom)}</b></span>${ctx.mobile ? '<button type="button" class="rv-b" data-gps>Ma position</button>' : ''}
      <span class="rv-adr"><input name="adresse" type="search" placeholder="Ou une adresse" aria-label="Adresse de départ"><button class="rv-b" type="submit">Aller</button></span></form>`;
    function brancherDepart(z, refaire) {
      const f = z.querySelector('[data-depart]'); if (!f) return;
      const gps = f.querySelector('[data-gps]'); // téléphone et tablette : un PC sous Electron n'a pas de service de position
      if (gps) gps.addEventListener('click', async (ev) => { ev.target.disabled = true; ev.target.textContent = 'Recherche…'; await maPosition(); refaire(); });
      f.addEventListener('submit', async (ev) => { ev.preventDefault(); const a = f.adresse.value.trim(); if (!a) return;
        try { const r = await fetch(`${GEO}?q=${encodeURIComponent(a.slice(0, 200))}&limit=1&lat=${MAGASIN.lat}&lon=${MAGASIN.lon}`); const p = r.ok && ((await r.json()).features || [])[0]; if (!p || p.properties.score < 0.4) { ctx.notifier('Adresse introuvable.'); return; }
          centre = { lat: p.geometry.coordinates[1], lon: p.geometry.coordinates[0], nom: p.properties.label }; refaire(); } catch { ctx.notifier('Pas de connexion au service des adresses.'); } });
    }

    // ---------- accueil ----------
    const ligneRdv = (e, avecJour) => { const t = tiersDe(e), d = new Date(e.debut), p = posDe(e); const passe = new Date(e.fin) < new Date();
      return `<li class="${passe ? 'passe' : ''}"><button type="button" data-dossier="${esc(e.id)}"><time>${avecJour ? `${fmt(d, { weekday: 'short', day: 'numeric' })}<small>${e.journee ? 'Journée' : heure(d)}</small>` : e.journee ? 'Journée' : `${heure(d)}<small>${heure(new Date(e.fin))}</small>`}</time>${rond(t, nomRdv(e))}
        <span class="rv-l"><b>${esc(nomRdv(e))}</b><span>${esc(butDe(e))}</span></span>${p && !passe ? `<span class="rv-km">${km(distance(centre, p))}</span>` : ''}</button></li>`; };
    // Même composition que l'accueil de WEB'Studio (24/12/2026, demande de Yacine) : grande bannière et objet 3D, cartes cuivre pour la
    // journée, carte des entreprises, tuiles des clients à voir, raccourcis.
    const OBJETS = ctx.mobile ? 'rayons/' : 'assets/rayons/';
    const butDe = (e) => e.but || (e.tiers_nom && e.titre !== e.tiers_nom ? e.titre : '') || 'But à préciser';
    function carteRdv(e) {
      const p = posDe(e), passe = new Date(e.fin) < new Date(), d = new Date(e.debut);
      return `<li class="${passe ? 'passe' : ''}"><div class="rv-cj-h">${rond(tiersDe(e), nomRdv(e))}<time>${e.journee ? 'Journée' : heure(d)}<small>${e.journee ? '' : passe ? 'terminé' : `jusqu’à ${heure(new Date(e.fin))}`}</small></time></div>
        <h3>${esc(nomRdv(e))}</h3><p>${esc(butDe(e))}</p>${lieuDe(e) ? `<p class="rv-cj-l">${esc(lieuDe(e))}${p && !passe ? `, à ${km(distance(centre, p))}` : ''}</p>` : ''}<button type="button" class="rv-b" data-dossier="${esc(e.id)}">Ouvrir le dossier</button></li>`;
    }
    function dessinerAccueil() {
      const jour = duJour(), suite = avenir(), sug = suggestions(), reste = jour.filter((e) => new Date(e.fin) >= new Date()); const pro = reste.find((e) => !e.journee) || reste[0] || suite.find((e) => !e.journee) || suite[0];
      const ailleurs = suite.filter((e) => !jour.includes(e)).slice(0, 5), recents = rdvs.filter((e) => new Date(e.fin) < new Date() && !jour.includes(e)).reverse().slice(0, 5); const db = ctx.crm(); const n = reste.length;
      const titre = n ? `${n} <span>rendez-vous</span> ${jour.length > n ? 'encore ' : ''}aujourd’hui.` : jour.length ? 'Journée terminée.' : 'Rien de prévu aujourd’hui.';
      const listes = [['Ensuite', ailleurs], ['Derniers dossiers', recents]].filter(([, l]) => l.length);
      hote.innerHTML = `<section class="rv-une"><div><h1>${titre}</h1><p>${pro ? `${n ? 'Le prochain' : 'Prochain rendez-vous'} : <b>${esc(nomRdv(pro))}</b>, ${esc(n ? quand(pro).replace('aujourd’hui, ', '') : quand(pro))}. ${esc(butDe(pro))}.` : sug.length ? `${sug.length} client${sug.length > 1 ? 's' : ''} à voir à moins de ${rayon} km.` : 'Ajoutez un rendez-vous, il apparaîtra ici et sur la carte.'}</p>
          <div class="rv-actions">${pro ? `<button type="button" class="rv-b plein" data-dossier="${esc(pro.id)}">Ouvrir le dossier</button>${itineraire(pro)}<button type="button" class="rv-b" data-nouveau>Nouveau rendez-vous</button>` : '<button type="button" class="rv-b plein" data-nouveau>Nouveau rendez-vous</button>'}</div></div><img src="${OBJETS}agenda.webp" alt=""></section>
        ${jour.length ? `<section><div class="rv-titre"><h2>Ma journée</h2></div><ol class="rv-journee">${jour.map(carteRdv).join('')}</ol></section>` : ''}
        <section><div class="rv-titre"><h2>Mes entreprises sur la carte</h2><button type="button" class="rv-b" data-voir-carte>Agrandir</button></div>${barreArrivee()}${legende()}<div class="rv-trajet"><div class="rv-tournee" data-tournee hidden></div><div class="rv-carte rv-carte-accueil" data-carte role="region" aria-label="Carte des rendez-vous"></div></div></section>
        <section><div class="rv-titre"><h2>À voir près d’ici</h2><div class="rv-seg" role="group" aria-label="Distance">${[5, 10, 25, 50].map((r) => `<button type="button" data-rayon="${r}" aria-pressed="${r === rayon}">${r} km</button>`).join('')}</div></div>${barreDepart()}
          ${etatGeo ? `<p class="rv-gris" role="status">${esc(etatGeo)}</p>` : ''}
          ${!db ? attente('Les fiches clients ne sont pas encore chargées, ou votre compte n’a pas accès au CRM.') : sug.length ? `<ul class="rv-proches">${sug.slice(0, nbProches).map((x, i) => `<li>${rond(x.t, x.t.nom, 'grand')}<span class="rv-km">${km(x.d)}</span><h3>${esc(x.t.nom)}</h3><p>${esc(x.but)}</p><small>${esc(x.detail)}</small><button type="button" class="rv-b" data-planifier="${i}">Planifier</button></li>`).join('')}</ul>${sug.length > nbProches ? `<button type="button" class="rv-b" data-plus>Voir les ${sug.length - nbProches} autres</button>` : ''}`
            : etatGeo ? '' : attente(`Aucun client à relancer à moins de ${rayon} km. Agrandissez la distance.`)}</section>
        ${listes.length ? `<section class="rv-cols">${listes.map(([t, l]) => `<div><h2>${t}</h2><ol class="rv-liste">${l.map((e) => ligneRdv(e, true)).join('')}</ol></div>`).join('')}</section>` : ''}
        <section><h2>Organiser</h2><div class="rv-raccourcis">${[['nouveau', 'Nouveau rendez-vous', 'Entreprise, but, adresse', 'toolbox'], ['semaine', 'Ma semaine', 'Heure par heure', 'metre'], ['mois', 'Mon mois', 'Rendez-vous et tâches', 'box'], ['carte', 'Carte des clients', 'Toutes les fiches du CRM', 'loupe']].map(([k, t, x, i]) => `<button type="button" ${k === 'nouveau' ? 'data-nouveau' : `data-vers-vue="${k}"`}><img src="${OBJETS}${i}.webp" alt=""><b>${t}</b><span>${x}</span></button>`).join('')}</div></section>`;
      poserCarte(hote.querySelector('[data-carte]'), [...jour, ...suite.filter((e) => !jour.includes(e))].slice(0, 40), fichesSituees(new Set(suite.map(idTiers))), (x) => { if (x.rdv) ctx.ouvrirDossier(x.rdv[0].id); else { trajet = null; vise = { tiers: x.fiche.id }; ctx.allerVue('carte'); } }, sug.slice(0, 12).map((x) => position(x.t)).map((p) => [p.lat, p.lon])); brancherLegende(); brancherArrivee();
      hote.querySelectorAll('[data-aller]').forEach((b) => b.addEventListener('click', () => allerChez(rdvs.find((e) => e.id === b.dataset.aller))));
      hote.querySelectorAll('[data-dossier]').forEach((b) => b.addEventListener('click', () => ctx.ouvrirDossier(b.dataset.dossier)));
      hote.querySelectorAll('[data-nouveau]').forEach((b) => b.addEventListener('click', () => ctx.planifier({ quand: creneauLibre() })));
      hote.querySelector('[data-voir-carte]').addEventListener('click', () => { trajet = vise = null; ctx.allerVue('carte'); });
      hote.querySelectorAll('[data-vers-vue]').forEach((b) => b.addEventListener('click', () => { if (b.dataset.versVue === 'carte') { periode = 'tous'; trajet = vise = null; } ctx.allerVue(b.dataset.versVue); }));
      hote.querySelectorAll('[data-planifier]').forEach((b) => b.addEventListener('click', () => planifier(sug[+b.dataset.planifier])));
      hote.querySelectorAll('[data-rayon]').forEach((b) => b.addEventListener('click', () => { rayon = +b.dataset.rayon; nbProches = 6; ecrire('fmd-rdv-rayon', rayon); dessinerAccueil(); }));
      const plus = hote.querySelector('[data-plus]'); if (plus) plus.addEventListener('click', () => { nbProches += 20; dessinerAccueil(); });
      brancherDepart(hote, dessinerAccueil); dessinerTournee();
    }
    // Tournée : les rendez-vous qui restent aujourd'hui, sinon ceux du prochain jour prévu. L'agenda n'est jamais modifié.
    let modeTournee = 'horaires', retour = lire('fmd-rdv-retour') !== '0', numTournee = 0; const ajoutsTournee = [];
    function rdvsTournee() {
      const n = new Date(), auj = duJour().filter((e) => new Date(e.fin) >= n && lieuDe(e)); if (auj.length) return { l: auj, titre: 'Ma tournée du jour', auj: true };
      const suite = avenir().filter((e) => jourISO(new Date(e.debut)) > jourISO(n) && lieuDe(e)); if (!suite.length) return null; const j = jourISO(new Date(suite[0].debut)), d = new Date(suite[0].debut);
      return { l: suite.filter((e) => jourISO(new Date(e.debut)) === j), titre: j === jourISO(new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1)) ? 'Ma tournée de demain' : `Ma tournée du ${fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}`, auj: false };
    }
    async function dessinerTournee() {
      const num = ++numTournee, z = hote.querySelector('[data-tournee]'), T = rdvsTournee(); if (!z || !T) return;
      const arrets = T.l.map((e) => ({ e, p: posDe(e), debut: +new Date(e.debut), fin: +new Date(e.fin), fixe: !e.journee })).filter((x) => x.p); const sans = T.l.filter((e) => !posDe(e));
      z.hidden = false; if (carte) carte.invalidateSize();
      if (!arrets.length) { z.innerHTML = `<h3>${esc(T.titre)}</h3><p class="rv-gris">${etatGeo ? 'Recherche des adresses…' : 'L’adresse de ces rendez-vous n’est pas reconnue. Corrigez-la dans le dossier pour préparer le trajet.'}</p>`; return; }
      ajoutsTournee.forEach((t) => { if (position(t) && !T.l.some((e) => idTiers(e) === t.id)) arrets.push({ e: { tiers: t.id, tiers_nom: t.nom }, t, p: position(t), debut: 0, fin: 0, fixe: false }); });
      const depart = centre, pts = (l) => [depart, ...l.map((x) => x.p), ...(retour ? [depart] : [])];
      z.innerHTML = `<h3>${esc(T.titre)}</h3><p class="rv-gris" role="status">Calcul du meilleur trajet…</p>`;
      const ordreH = ordreHoraires(depart, arrets, retour); let H = null, C = null; const cout = (m) => m.km + m.min; // autant de poids aux kilomètres (carburant) qu'aux minutes
      try { H = { l: ordreH, m: await mesurer(pts(ordreH)) }; C = H;
        if (arrets.length > 1) for (const l of ordresCourts(depart, arrets, retour)) { const m = await mesurer(pts(l)); if (cout(m) < cout(C.m) - 0.5) C = { l, m }; }
      } catch { if (!H) H = C = { l: ordreH, m: null }; }
      if (detruit || num !== numTournee || !z.isConnected) return;
      const memes = C === H || (H.m.km - C.m.km < 1 && H.m.min - C.m.min < 2), choisi = memes || modeTournee === 'horaires' ? H : C, { l, m } = choisi;
      const gain = memes ? '' : [H.m.km - C.m.km >= 1 ? km(H.m.km - C.m.km) : '', H.m.min - C.m.min >= 1 ? duree(H.m.min - C.m.min) : ''].filter(Boolean).join(' et ');
      // Heure de départ et trajets trop justes : seulement dans l'ordre des horaires.
      const alertes = new Map(); let partir = '';
      if (m && choisi === H) { let route = 0, avant = null;
        l.forEach((x, i) => { route += m.etapes[i].min; if (!x.fixe) return;
          if (avant) { const libre = Math.max(0, (x.debut - avant.fin) / 6e4); if (route > libre + 1) alertes.set(x, `Trop juste : ${duree(route)} de route, ${libre ? duree(libre) : 'aucun temps'} avant ce rendez-vous`); }
          else { const h = new Date(x.debut - route * 6e4); partir = T.auj && +h < Date.now() ? `En partant maintenant, arrivée vers <b>${heure(new Date(Date.now() + route * 6e4))}</b> chez ${esc(nomRdv(x.e))}.` : `Partez à <b>${heure(h)}</b> pour être à l’heure chez ${esc(nomRdv(x.e))}.`;
            if (i) partir += ` Ajoutez le temps passé ${i > 1 ? `aux ${i} visites` : 'à la visite'} d’avant.`; }
          route = 0; avant = x; }); }
      const depot = { texte: depart.adresse || depart.nom, p: depart, ici: depart.ici };
      const enRoute = m && ctx.crm() ? surLaRoute(ctx.crm(), m.trace, ecartRoute, new Set([...avenir().map(idTiers), ...ajoutsTournee.map((t) => t.id)].filter(Boolean))) : null;
      const liens = liensGoogle([depot, ...l.map((x) => ({ texte: lieuDe(x.e), p: x.p })), ...(retour ? [depot] : [])], ctx.mobile ? 3 : 9);
      z.innerHTML = `<h3>${esc(T.titre)}</h3>${m ? `<p class="rv-t-total"><b>${km(m.km)}</b><span>${duree(m.min)} de route</span></p>` : '<p class="rv-gris">Distances indisponibles pour le moment. Le trajet s’ouvre quand même dans Google Maps.</p>'}
        ${memes ? (m && l.length > 1 ? '<p class="rv-gris">Vos horaires suivent déjà le trajet le plus économique.</p>' : '') : `<div class="rv-seg" role="group" aria-label="Ordre des visites"><button type="button" data-mode="horaires" aria-pressed="${choisi === H}">Mes horaires</button><button type="button" data-mode="court" aria-pressed="${choisi === C}">Le plus économique</button></div>
          <p class="rv-gris">${choisi === C ? `<b>${gain} en moins.</b> Cet ordre ne suit pas vos horaires : pensez à déplacer les rendez-vous concernés.` : `L’ordre le plus économique ferait gagner <b>${gain}</b>, en changeant vos horaires.`}</p>`}
        ${partir ? `<p class="rv-t-partir">${partir}</p>` : ''}
        <div class="rv-actions">${liens.map((u, i) => `<a class="rv-b plein" target="_blank" rel="noopener" data-google href="${esc(u)}">${liens.length > 1 ? `Google Maps, partie ${i + 1}` : 'Ouvrir dans Google Maps'}</a>`).join('')}</div>
        <ol>${l.map((x, i) => x.t ? ligneAjout(x.t, i, m && m.etapes[i]) : `<li><button type="button" data-dossier="${esc(x.e.id)}"><i>${i + 1}</i>${rond(tiersDe(x.e), nomRdv(x.e))}<span class="rv-l"><b>${esc(nomRdv(x.e))}</b><span>${x.fixe ? heure(new Date(x.debut)) : 'Dans la journée'}${m ? `, ${km(m.etapes[i].km)}, ${duree(m.etapes[i].min)} de route` : ''}</span>${x.p.approche ? '<span>Adresse approchée</span>' : ''}${alertes.has(x) ? `<em>${alertes.get(x)}</em>` : ''}</span></button></li>`).join('')}</ol>
        ${sans.length ? `<p class="rv-gris">Adresse non reconnue, donc hors du trajet : ${sans.map((e) => esc(nomRdv(e))).join(', ')}.</p>` : ''}
        <p class="rv-t-depart">Départ : <b>${esc(depart.nom)}</b> <button type="button" data-changer>Changer</button></p><label class="rv-case"><input type="checkbox" data-retour ${retour ? 'checked' : ''}> Revenir au point de départ</label>
        ${enRoute ? listeRoute(enRoute) : ''}`;
      brancherRoute(z, ajoutsTournee, dessinerTournee);
      z.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => { modeTournee = b.dataset.mode; dessinerTournee(); }));
      z.querySelectorAll('[data-dossier]').forEach((b) => b.addEventListener('click', () => ctx.ouvrirDossier(b.dataset.dossier)));
      z.querySelector('[data-retour]').addEventListener('change', (ev) => { retour = ev.target.checked; ecrire('fmd-rdv-retour', retour ? '1' : '0'); dessinerTournee(); });
      z.querySelector('[data-changer]').addEventListener('click', () => { const f = hote.querySelector('[data-depart]'); f.scrollIntoView({ block: 'center' }); f.adresse.focus({ preventScroll: true }); });
      tracer(m ? m.trace : pts(l).map((p) => [p.lat, p.lon]), !!m, l.map((x) => x.p), { enRoute: (enRoute || []).slice(0, nbRoute), ajouter: (t) => { ajoutsTournee.push(t); dessinerTournee(); } });
    }
    // Prochain créneau libre d'une heure, entre 8 h et 18 h, du lundi au vendredi.
    function creneauLibre() {
      const d = new Date(); d.setMinutes(d.getMinutes() > 30 ? 60 : 30, 0, 0);
      for (let i = 0; i < 700; i++, d.setMinutes(d.getMinutes() + 30)) { const f = new Date(+d + 36e5), h = d.getHours();
        if (d.getDay() % 6 && h >= 8 && h < 18 && !rdvs.some((e) => !e.journee && new Date(e.debut) < f && new Date(e.fin) > d)) break; }
      return new Date(d);
    }
    const planifier = (x) => ctx.planifier({ tiers: x.t.id, tiers_nom: x.t.nom, but: x.but || '', devis: x.devis || null, lieu: adresseTiers(x.t).slice(0, 300), quand: creneauLibre() });

    // ---------- carte en grand ----------
    function dessinerCarte() {
      const n = new Date(), lim = { jour: 1, semaine: 7, tous: 90 }[periode]; const fin = new Date(n.getFullYear(), n.getMonth(), n.getDate() + lim);
      const l = (periode === 'jour' ? duJour() : avenir()).filter((e) => new Date(e.debut) < fin); const db = ctx.crm(); const sans = l.filter((e) => !posDe(e));
      hote.innerHTML = `<div class="rv-titre"><h1>Carte</h1><div class="rv-seg" role="group" aria-label="Rendez-vous affichés">${[['jour', 'Aujourd’hui'], ['semaine', '7 jours'], ['tous', '3 mois']].map(([k, t]) => `<button type="button" data-periode="${k}" aria-pressed="${k === periode}">${t}</button>`).join('')}</div></div>${barreDepart()}
        ${barreArrivee()}${legende()}
        ${etatGeo ? `<p class="rv-gris" role="status">${esc(etatGeo)}</p>` : ''}<div class="rv-grande"><div class="rv-carte" data-carte role="region" aria-label="Carte des entreprises"></div><aside data-choix hidden></aside></div>
        <p class="rv-gris">${l.length ? `${l.length} rendez-vous` : 'Aucun rendez-vous sur cette période'}.${!etatGeo && sans.length ? ` Sans adresse reconnue, donc absent de la carte : ${sans.map((e) => esc(nomRdv(e))).join(', ')}.` : ''}</p>`;
      poserCarte(hote.querySelector('[data-carte]'), l, fichesSituees(new Set(l.map(idTiers))), (x) => { trajet = null; vise = x.rdv ? { rdv: x.rdv.map((e) => e.id) } : { tiers: x.fiche.id }; dessinerChoix(); }); brancherLegende();
      brancherArrivee();
      hote.querySelectorAll('[data-periode]').forEach((b) => b.addEventListener('click', () => { periode = b.dataset.periode; dessinerCarte(); }));
      brancherDepart(hote, dessinerCarte); if (trajet) dessinerTrajet(); else if (vise) dessinerChoix(true);
    }
    const fermerChoix = (z) => { z.querySelector('[data-fermer]').addEventListener('click', () => { z.hidden = true; trajet = vise = null; numTrajet++; if (carte && carte.fmdTrajet) { carte.fmdTrajet.remove(); carte.fmdTrajet = null; } }); };
    // Entreprise choisie sur la carte ou par son nom.
    function dessinerChoix(centrer) {
      const z = hote.querySelector('[data-choix]'); if (!z || !vise) return; const l = vise.rdv ? rdvs.filter((e) => vise.rdv.includes(e.id)) : []; const t = vise.rdv ? tiersDe(l[0]) : fichesCrm().find((x) => x.id === vise.tiers); if (vise.rdv ? !l.length : !t) { z.hidden = true; return; }
      if (carte && carte.fmdTrajet) { carte.fmdTrajet.remove(); carte.fmdTrajet = null; }
      const nom = l.length ? nomRdv(l[0]) : t.nom, p = l.length ? posDe(l[0]) : position(t), lieu = l.length ? lieuDe(l[0]) : adresseTiers(t); const r = t && !l.length ? proches({ ...ctx.crm(), tiers: [t] }, () => 0, 1, new Set())[0] : null; z.hidden = false; z.scrollTop = 0; z.fmdTrajet = null;
      z.innerHTML = `<button type="button" class="rv-x" data-fermer aria-label="Fermer">×</button>${rond(t, nom, `grand ${t ? typeDe(t)[0] : ''}`)}<h2>${esc(nom)}</h2>${t ? `<p><em class="rv-type" style="--c:${typeDe(t)[2]}">${t.client ? 'Client' : 'Prospect'}</em></p>` : ''}${l.length ? `<ol class="rv-liste">${l.map((e) => ligneRdv(e, true)).join('')}</ol>` : `<p class="rv-gris">${esc(lieu || 'Pas d’adresse dans la fiche')}</p>${r ? `<p>${esc(r.but)}. <span class="rv-gris">${esc(r.detail)}.</span></p>` : ''}`}
        <div class="rv-actions">${p ? '<button type="button" class="rv-b plein" data-yaller>Y aller</button>' : lieu ? `<a class="rv-b plein" ${versGoogle(lieu)}>Y aller</a>` : ''}${l.length ? '' : '<button type="button" class="rv-b" data-plan>Planifier</button>'}${t && ctx.ouvrirCrm ? '<button type="button" class="rv-b" data-fiche-crm>Fiche</button>' : ''}</div>`;
      fermerChoix(z); z.querySelectorAll('[data-dossier]').forEach((b) => b.addEventListener('click', () => ctx.ouvrirDossier(b.dataset.dossier)));
      const on = (s2, f) => { const b = z.querySelector(s2); if (b) b.addEventListener('click', f); };
      on('[data-plan]', () => planifier({ t, but: r && r.but, devis: r && r.devis })); on('[data-fiche-crm]', () => ctx.ouvrirCrm(`tiers/fiche/${t.id}`));
      on('[data-yaller]', () => { trajet = { nom, t, texte: lieu, p, rdv: l[0] || null, ajouts: [] }; nbRoute = 5; dessinerTrajet(); });
      if (centrer && p && carte) carte.setView([p.lat, p.lon], Math.max(carte.getZoom(), 13), { animate: false });
    }
    // Trajet vers une entreprise : arrêts ajoutés rangés dans l'ordre de la route, destination en dernier.
    let numTrajet = 0;
    async function dessinerTrajet() {
      const num = ++numTrajet, z = hote.querySelector('[data-choix]'), J = trajet; if (!z || !J) return; const tete = `<button type="button" class="rv-x" data-fermer aria-label="Fermer">×</button><h2>Aller chez ${esc(J.nom)}</h2><p class="rv-gris">${esc(J.texte)}</p>`;
      z.hidden = false; if (z.fmdTrajet !== J) { z.fmdTrajet = J; z.innerHTML = `${tete}<p class="rv-gris" role="status">Calcul du trajet…</p>`; fermerChoix(z); }
      let direct = null, m = null, l = J.ajouts.filter((t) => position(t));
      try { direct = await mesurer([centre, J.p]); const ecart = leLongDe(direct.trace); l = l.map((t) => ({ t, av: ecart(position(t)).av })).sort((a, b) => a.av - b.av).map((x) => x.t); m = l.length ? await mesurer([centre, ...l.map(position), J.p]) : direct; } catch { /* sans mesure : lien Google Maps seul */ }
      if (detruit || num !== numTrajet || !z.isConnected) return;
      const depot = { texte: centre.adresse || centre.nom, p: centre, ici: centre.ici }, liens = liensGoogle([depot, ...l.map((t) => ({ texte: adresseTiers(t), p: position(t) })), { texte: J.texte, p: J.p }], ctx.mobile ? 3 : 9);
      const exclus = new Set([...avenir().map(idTiers), ...J.ajouts.map((t) => t.id), J.t && J.t.id].filter(Boolean)); const haut = z.scrollTop, enRoute = direct && ctx.crm() ? surLaRoute(ctx.crm(), direct.trace, ecartRoute, exclus) : null;
      z.innerHTML = `${tete}${m ? `<p class="rv-t-total"><b>${km(m.km)}</b><span>${duree(m.min)} de route</span></p>${m !== direct ? `<p class="rv-gris">Détour : ${km(Math.max(0, m.km - direct.km))} et ${duree(Math.max(0, m.min - direct.min))} de plus que le trajet direct.</p>` : ''}` : '<p class="rv-gris">Distance indisponible pour le moment. Le trajet s’ouvre quand même dans Google Maps.</p>'}
        <div class="rv-actions">${liens.map((u, i) => `<a class="rv-b plein" target="_blank" rel="noopener" data-google href="${esc(u)}">${liens.length > 1 ? `Google Maps, partie ${i + 1}` : 'Ouvrir dans Google Maps'}</a>`).join('')}</div>
        ${l.length ? `<ol class="rv-etapes">${l.map((t, i) => ligneAjout(t, i, m && m.etapes[i])).join('')}<li><div><i>${l.length + 1}</i>${rond(J.t, J.nom)}<span class="rv-l"><b>${esc(J.nom)}</b><span>${m ? `${km(m.etapes[l.length].km)}, ${duree(m.etapes[l.length].min)} de route` : 'Arrivée'}</span></span></div></li></ol>` : ''}
        ${enRoute ? listeRoute(enRoute) : ''}`;
      z.scrollTop = haut; fermerChoix(z); brancherRoute(z, J.ajouts, dessinerTrajet);
      const cote = z.getBoundingClientRect(), fond = hote.querySelector('.rv-grande .rv-carte').getBoundingClientRect(); // panneau posé sur la carte (PC) : la route se cale à sa droite
      tracer(m ? m.trace : [centre, ...l.map(position), J.p].map((p) => [p.lat, p.lon]), !!m, l.length ? [...l.map(position), J.p] : [], { marge: cote.top < fond.bottom - 20 ? cote.right - fond.left : 0, enRoute: (enRoute || []).slice(0, nbRoute), ajouter: (t) => { J.ajouts.push(t); dessinerTrajet(); }, but: J.rdv ? null : J });
    }

    // ---------- dossier d'un rendez-vous ----------
    async function ouvrirDossier(id) {
      const { data: e, error } = await ctx.sb.from('agenda').select('*').eq('id', id).maybeSingle(); if (detruit || ecran !== 'dossier') return;
      if (error || !e) { hote.innerHTML = attente(error ? `Dossier indisponible : ${error.message}` : 'Ce rendez-vous n’existe plus, ou il ne vous est pas ouvert.'); return; }
      const t = tiersDe(e), complet = 'tiers' in e, apres = 'compte_rendu' in e; const tel = t && (t.tel || t.mobile || t.portable); const autres = ctx.collegues();
      D1 = { e, sale: new Set(), minuteur: 0, envoi: Promise.resolve(true), fichiers: [] };
      const pos = posDe(e), enCours = new Date(e.debut) <= new Date(); const rond2 = (n, t2, attr, lien) => (lien ? `<a class="rv-act" ${attr}><i>${ic(n)}</i>${t2}</a>` : `<button type="button" class="rv-act" ${attr}><i>${ic(n)}</i>${t2}</button>`);
      hote.innerHTML = `<article class="rv-tab ouvre"><aside class="rv-tab-g"><div class="rv-id">${rond(t, nomRdv(e), 'geant')}<h1>${esc(nomRdv(e))}</h1><p class="rv-but">${esc(butDe(e))}</p>${e.prive ? '<p class="rv-gris">Rendez-vous privé</p>' : ''}</div>
          <div class="rv-acts">${!lieuDe(e) ? '' : posDe(e) ? rond2('route', 'Itinéraire', 'data-aller') : rond2('route', 'Itinéraire', versGoogle(lieuDe(e)), 1)}${tel ? rond2('tel', 'Appeler', `href="tel:${esc(String(tel).replace(/[^\d+]/g, ''))}" title="${esc(tel)}"`, 1) : ''}${t && ctx.ouvrirCrm ? rond2('fiche', 'Fiche', 'data-fiche') : ''}${rond2('crayon', 'Modifier', 'data-modifier')}</div>
          <div class="rv-date">${tuileDate(new Date(e.debut), e.journee ? null : new Date(e.fin))}</div>${pos ? '<div class="rv-carte rv-mini" data-carte role="region" aria-label="Lieu du rendez-vous"></div>' : ''}${lieuDe(e) ? `<p class="rv-gris rv-lieu">${esc(lieuDe(e))}${pos ? `, à ${km(distance(centre, pos))}` : ''}</p>` : ''}</aside>
        <div class="rv-tab-d"><section class="rv-wid"><div class="rv-titre"><h2>Notes</h2>${apres ? `<div class="rv-seg" role="group" aria-label="Notes affichées"><button type="button" data-note="description" aria-pressed="${!enCours}">Avant</button><button type="button" data-note="compte_rendu" aria-pressed="${enCours}">Pendant et après</button></div>` : ''}</div>
            <textarea class="rv-note" name="description" maxlength="5000" rows="9" aria-label="Notes avant le rendez-vous" placeholder="Points à préparer, questions à poser, documents à apporter…" ${apres && enCours ? 'hidden' : ''}>${esc(e.description)}</textarea>
            ${apres ? `<textarea class="rv-note" name="compte_rendu" maxlength="5000" rows="9" aria-label="Notes pendant et après le rendez-vous" placeholder="Ce qui a été vu, décisions, suites à donner…" ${enCours ? '' : 'hidden'}>${esc(e.compte_rendu)}</textarea>` : ''}
            <div class="rv-pied"><span class="rv-gris" data-etat role="status"></span></div>
            ${autres.length ? `<details class="rv-envoi"><summary class="rv-b">${ic('envoyer')}Envoyer à un collègue</summary><div><fieldset><legend>À qui</legend><div class="rv-gens">${autres.map((c) => `<label><input type="checkbox" data-vers="${esc(c.id)}"><span class="rv-rond"><b>${esc(initiales(c.nom))}</b></span><em>${esc(c.nom)}</em></label>`).join('')}</div></fieldset><fieldset><legend>Notes à envoyer</legend><label class="rv-case"><input type="checkbox" data-quoi="description">Avant le rendez-vous</label>${apres ? '<label class="rv-case"><input type="checkbox" data-quoi="compte_rendu">Pendant et après</label>' : ''}</fieldset>
              ${e.prive ? '<p class="rv-gris">Rendez-vous privé : l’entreprise, le but et l’adresse seront visibles dans le message.</p>' : ''}<button type="button" class="rv-b plein" data-envoyer>Envoyer</button><p class="rv-gris" data-envoi-etat role="status"></p></div></details>` : ''}</section>
          ${complet ? `<section class="rv-wid"><div class="rv-titre"><h2>Fichiers et photos</h2><div class="rv-actions">${ctx.mobile ? `<label class="rv-b">${ic('photo')}Photo<input type="file" accept="image/*" capture="environment" data-ajout></label>` : ''}<label class="rv-b plein">${ic('plus')}Ajouter<input type="file" multiple data-ajout></label></div></div><div data-fichiers></div><p class="rv-gris" data-ajout-etat role="status"></p></section>
            <section class="rv-wid"><div class="rv-titre"><h2>Devis</h2></div><div data-devis></div></section>` : ''}</div></article>`;
      if (pos) poserCarte(hote.querySelector('[data-carte]'), [e], [], () => {});
      hote.querySelector('.rv-tab').addEventListener('animationend', (ev) => ev.currentTarget.classList.remove('ouvre')); // FMD Mobile replace l'écran à chaque nouveauté : l'ouverture ne se rejoue pas
      const $ = (s) => hote.querySelector(s);
      hote.querySelectorAll('[data-note]').forEach((b) => b.addEventListener('click', () => { hote.querySelectorAll('[data-note]').forEach((x) => x.setAttribute('aria-pressed', x === b)); hote.querySelectorAll('.rv-note').forEach((x) => { x.hidden = x.name !== b.dataset.note; }); }));
      hote.querySelectorAll('textarea').forEach((x) => { x.addEventListener('input', () => { D1.sale.add(x.name); $('[data-etat]').textContent = 'Modification…'; clearTimeout(D1.minuteur); D1.minuteur = setTimeout(enregistrer, 900); }); x.addEventListener('blur', enregistrer); });
      $('[data-modifier]').addEventListener('click', async () => { await enregistrer(); const r = await formulaire(ctx, D1.e); if (r) { ctx.change(); if (r === 'supprime') ctx.retour(); else { D1 = null; ouvrirDossier(id); } } });
      const al = $('[data-aller]'); if (al) al.addEventListener('click', () => allerChez(D1.e));
      const fi = $('[data-fiche]'); if (fi) fi.addEventListener('click', () => ctx.ouvrirCrm(`tiers/fiche/${t.id}`));
      brancherEnvoi();
      if (!pos && lieuDe(e) && !(cleAdresse(lieuDe(e)) in POS)) situer([lieuDe(e)]).then(() => { if (D1 && D1.e.id === id && !D1.sale.size && posDe(e) && !hote.contains(document.activeElement)) ouvrirDossier(id); }).catch(() => {});
      if (complet) {
        hote.querySelectorAll('[data-ajout]').forEach((x) => x.addEventListener('change', () => { ajouter([...x.files]); x.value = ''; }));
        const z = $('[data-fichiers]').parentNode; z.addEventListener('dragover', (ev) => { if (ev.dataTransfer.types.includes('Files')) { ev.preventDefault(); z.classList.add('depot'); } }); z.addEventListener('dragleave', () => z.classList.remove('depot'));
        z.addEventListener('drop', (ev) => { z.classList.remove('depot'); if (ev.dataTransfer.files.length) { ev.preventDefault(); ajouter([...ev.dataTransfer.files]); } });
        dessinerDevis(); chargerFichiers();
      }
    }
    // Notes : seuls les champs changés sont écrits ; un envoi à la fois ; en cas d'échec la saisie reste à enregistrer.
    function enregistrer() {
      const x = D1; if (!x) return Promise.resolve(true); clearTimeout(x.minuteur);
      const valeurs = {}; hote.querySelectorAll('.rv-tab textarea[name]').forEach((c) => { if (x.sale.has(c.name)) valeurs[c.name] = c.value.trim() || null; });
      if (!Object.keys(valeurs).length) return x.envoi;
      x.sale.clear();
      x.envoi = x.envoi.then(async () => {
        let data = null, error = null; try { ({ data, error } = await ctx.sb.from('agenda').update(valeurs).eq('id', x.e.id).select().maybeSingle()); } catch (e) { error = e; }
        const z = D1 === x && hote.querySelector('[data-etat]');
        if (error || !data) { Object.keys(valeurs).forEach((k) => x.sale.add(k)); if (z) z.textContent = 'Non enregistré, nouvel essai…'; else ctx.notifier('Notes du rendez-vous non enregistrées : vérifiez la connexion.'); if (D1 === x) { clearTimeout(x.minuteur); x.minuteur = setTimeout(enregistrer, 5000); } return false; }
        x.e = data; if (z && !x.sale.size) z.textContent = 'Enregistré'; return true;
      });
      return x.envoi;
    }
    function brancherEnvoi() {
      const z = hote.querySelector('.rv-envoi'); if (!z) return; const etat = (t) => { z.querySelector('[data-envoi-etat]').textContent = t; }; const champ = (k) => hote.querySelector(`textarea[name="${k}"]`);
      z.addEventListener('toggle', () => { if (z.open) z.querySelectorAll('[data-quoi]').forEach((c) => { c.checked = !!champ(c.dataset.quoi).value.trim(); }); });
      z.querySelector('[data-envoyer]').addEventListener('click', async (ev) => {
        const pris = (k) => { const c = z.querySelector(`[data-quoi="${k}"]`); return c && c.checked ? champ(k).value.trim() : ''; }; const avant = pris('description'), apres = pris('compte_rendu'), vers = [...z.querySelectorAll('[data-vers]:checked')];
        if (!avant && !apres) return etat('Écrivez et cochez au moins une note à envoyer.'); if (!vers.length) return etat('Choisissez au moins une personne.');
        const b = ev.currentTarget; b.disabled = true; etat('Envoi…');
        if (!(await enregistrer())) { b.disabled = false; return etat('Rien n’est envoyé : les notes ne sont pas enregistrées.'); }
        const l = messagesNotes(D1.e, avant, apres), oui = [], non = [];
        for (const c of vers) { let ok = true; for (const m of l) { ok = await ctx.envoyer(c.dataset.vers, m); if (!ok) break; } (ok ? oui : non).push(c.parentNode.querySelector('em').textContent); if (ok) c.checked = false; }
        b.disabled = false; etat([oui.length && `Envoyé à ${oui.join(', ')}.`, non.length && `Non envoyé à ${non.join(', ')}.`].filter(Boolean).join(' '));
      });
    }
    async function chargerFichiers() {
      const x = D1, z = hote.querySelector('[data-fichiers]'); if (!x || !z) return;
      const { data, error } = await ctx.sb.from('agenda_fichiers').select('*').eq('rdv', x.e.id).order('created_at'); if (D1 !== x) return;
      if (error) { z.innerHTML = attente(`Fichiers indisponibles : ${error.message}`); return; }
      x.fichiers = data || []; if (!x.fichiers.length) { z.innerHTML = attente(`${ctx.mobile ? 'Rangez' : 'Glissez'} ici les photos de chantier, les plans et les documents du client.`); return; }
      const liens = {}; await Promise.all(x.fichiers.map(async (f) => { const r = await ctx.sb.storage.from(ESPACE).createSignedUrl(f.chemin, 3600); if (r.data) liens[f.id] = r.data.signedUrl; })); if (D1 !== x) return;
      const image = (f) => /^image\/(png|jpe?g|gif|webp|bmp|avif)$/i.test(f.type || '');
      z.innerHTML = `<ul class="rv-fichiers">${x.fichiers.map((f) => `<li>${image(f) && liens[f.id] ? `<button type="button" class="rv-img" data-voir="${esc(f.id)}" aria-label="Agrandir ${esc(f.nom)}"><img src="${esc(liens[f.id])}" alt="${esc(f.nom)}" loading="lazy"></button>` : `<a class="rv-img" ${liens[f.id] ? `href="${esc(liens[f.id])}" target="_blank" rel="noopener"` : ''}><b>${esc((/\.([a-z0-9]{1,5})$/i.exec(f.nom) || [, 'fichier'])[1].toUpperCase())}</b></a>`}
        <span><b title="${esc(f.nom)}">${esc(f.nom)}</b><small>${taille(+f.taille || 0)}</small></span><button type="button" class="rv-x" data-retirer="${esc(f.id)}" aria-label="Supprimer ${esc(f.nom)}">×</button></li>`).join('')}</ul>`;
      z.querySelectorAll('[data-voir]').forEach((b) => b.addEventListener('click', () => { const f = x.fichiers.find((y) => y.id === b.dataset.voir); const d = document.createElement('dialog'); d.className = 'rv-dlg rv rv-photo'; d.innerHTML = `<img src="${esc(liens[f.id])}" alt="${esc(f.nom)}"><button type="button" class="rv-b">Fermer</button>`; d.addEventListener('click', () => d.close()); d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal(); }));
      z.querySelectorAll('[data-retirer]').forEach((b) => b.addEventListener('click', async () => { const f = x.fichiers.find((y) => y.id === b.dataset.retirer); if (!window.confirm(`Supprimer « ${f.nom} » ?`)) return;
        const r = await ctx.sb.storage.from(ESPACE).remove([f.chemin]); const r2 = r.error ? r : await ctx.sb.from('agenda_fichiers').delete().eq('id', f.id); if (r2.error) ctx.notifier('Non supprimé : ' + r2.error.message); chargerFichiers(); }));
    }
    async function ajouter(l) {
      const x = D1; const etat = (t) => { const z = D1 === x && hote.querySelector('[data-ajout-etat]'); if (z) z.textContent = t; else if (t) ctx.notifier(t); };
      const rates = await deposer(ctx, x.e.id, l, etat);
      etat(rates.join(' ')); if (D1 === x) chargerFichiers();
    }
    function dessinerDevis() {
      const z = hote.querySelector('[data-devis]'), db = ctx.crm(), e = D1 && D1.e; if (!z || !e) return;
      if (!db) { z.innerHTML = attente('Les devis ne sont pas encore chargés, ou votre compte n’a pas accès au CRM.'); return; }
      if (!e.tiers) { z.innerHTML = attente('Choisissez d’abord l’entreprise avec « Modifier » pour lier un de ses devis.'); return; }
      const NOMS = { brouillon: 'Brouillon', ouvert: 'En attente du client', signee: 'Accepté', facturee: 'Facturé', non_signee: 'Refusé' };
      const l = (db.propositions || []).filter((d) => d.tiers === idTiers(e)).sort((a, b) => String(b.date).localeCompare(String(a.date))); const d = l.find((y) => y.id === e.devis);
      const accepte = d && ['signee', 'facturee'].includes(d.etat); const g = gestionnaire(); const nomG = g ? g.nom.split(' ')[0] : 'Tylio';
      z.innerHTML = l.length ? `<label class="rv-champ">Devis lié à ce rendez-vous<select data-choix-devis><option value="">Aucun</option>${l.map((y) => `<option value="${esc(y.id)}" ${y.id === e.devis ? 'selected' : ''}>${esc(y.ref)}, ${euros(ht(y))} HT, ${NOMS[y.etat] || esc(y.etat)}</option>`).join('')}</select></label>
        ${!d ? '' : `<div class="rv-actions">${d.etat === 'ouvert' ? `<button type="button" class="rv-b plein" data-accepter>Le client accepte le devis</button>` : accepte && !e.devis_message ? `<button type="button" class="rv-b plein" data-accepter>Prévenir ${esc(nomG)}</button>` : ''}${ctx.ouvrirCrm ? '<button type="button" class="rv-b" data-voir-devis>Voir le devis</button>' : ''}</div>
          <p class="rv-gris" role="status">${e.devis_message ? `${esc(nomG)} prévenu le ${fmt(new Date(e.devis_message), { day: 'numeric', month: 'long' })} à ${heure(new Date(e.devis_message))}.` : d.etat === 'ouvert' ? `Le devis passe en « Signée » dans le CRM et ${esc(nomG)} reçoit un message pour créer la commande.` : d.etat === 'brouillon' ? 'Ce devis est un brouillon : validez-le dans le CRM avant de le faire accepter.' : ''}</p>`}` : attente('Ce client n’a pas encore de devis dans le CRM.');
      const s = z.querySelector('[data-choix-devis]'); if (s) s.addEventListener('change', async () => { const { data, error } = await ctx.sb.from('agenda').update({ devis: s.value || null, devis_message: null }).eq('id', e.id).select().maybeSingle(); if (error || !data) ctx.notifier('Devis non lié : ' + (error ? error.message : 'accès refusé.')); else D1.e = data; dessinerDevis(); });
      const v = z.querySelector('[data-voir-devis]'); if (v) v.addEventListener('click', () => ctx.ouvrirCrm(`prop/fiche/${d.id}`));
      const a = z.querySelector('[data-accepter]'); if (a) a.addEventListener('click', async () => {
        if (d.etat === 'ouvert' && !window.confirm(`${nomRdv(e)} accepte le devis ${d.ref} ? ${nomG} sera prévenu tout de suite.`)) return;
        a.disabled = true; const x = D1;
        try { const s2 = d.etat === 'ouvert' ? await ctx.signerDevis(d.id) : d; ctx.notifier(direEnvoi(await devisAccepte(s2, nomRdv(e))) || 'Devis accepté.'); } catch (er) { ctx.notifier('Devis non modifié : ' + er.message); }
        const { data } = await ctx.sb.from('agenda').select('*').eq('id', e.id).maybeSingle(); if (D1 !== x) return; if (data) D1.e = data; dessinerDevis();
      });
    }

    // Affiche 'accueil', 'carte' ou 'dossier' (id). Rappelé sans changement d'écran = données relues.
    let demande = 0;
    async function afficher(quoi, id) {
      const n = ++demande;
      if (quoi === 'dossier') { if (ecran === 'dossier' && D1 && D1.e.id === id) return relire(); quitter(); ecran = 'dossier'; hote.innerHTML = attente('Chargement du dossier…'); return ouvrirDossier(id); }
      const nouveau = ecran !== quoi; if (nouveau) { quitter(); ecran = quoi; hote.innerHTML = attente('Chargement…'); }
      try { await chargerRdvs(); } catch (e) { if (n === demande) hote.innerHTML = attente(`Agenda indisponible : ${e.message}`); return; }
      if (detruit || n !== demande) return;
      if (ctx.mobile && nouveau && centre === MAGASIN && lire('fmd-rdv-gps')) maPosition(true).then((ok) => { if (ok && !saisieEnCours()) dessiner(); });
      situerTout(); if (nouveau || !saisieEnCours()) dessiner();
    }
    // Changement venu d'un autre appareil : une note en cours de saisie n'est jamais remplacée.
    async function relire() {
      const x = D1; if (!x) return; const { data } = await ctx.sb.from('agenda').select('*').eq('id', x.e.id).maybeSingle(); if (D1 !== x || !data) return;
      hote.querySelectorAll('.rv-tab textarea[name]').forEach((c) => { if (!x.sale.has(c.name) && document.activeElement !== c && c.value.trim() !== (data[c.name] || '')) c.value = data[c.name] || ''; });
      x.e = data; if (!hote.querySelector('[data-devis]')?.contains(document.activeElement)) dessinerDevis(); chargerFichiers();
    }
    function quitter() { enregistrer(); fermerCarte(); if (D1) clearTimeout(D1.minuteur); D1 = null; ecran = null; }
    const planifierClient = (id) => { const db = ctx.crm(), t = db && (db.tiers || []).find((x) => x.id === id); if (t) planifier({ t }); };
    return { afficher, planifierClient, relire: () => (ecran === 'dossier' ? relire() : ecran ? afficher(ecran) : null), quitter, detruire() { quitter(); detruit = true; } };
  }

  window.FMDRdv = { monter, formulaire, demarrer(o) { G = o; }, devisAccepte, direEnvoi, _: { leLongDe, surLaRoute, ordreHoraires, ordresCourts, liensGoogle, proches, situer, position, lignesCsv, messagesNotes } };
})();
