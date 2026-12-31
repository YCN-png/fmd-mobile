// FMD — articles proposés au moment de valider une commande client (28/12/2026, demande de Yacine : « lorsque je veux valider une commande,
// propose-moi une liste de références susceptibles de l'intéresser, pouvoir les ajouter à la commande et/ou finaliser »).
// Quatre listes, comme la fenêtre du panier de la boutique (31/12/2026, demande de Yacine : « met la même chose quand on valide la commande sur le CRM ») :
// ce que ce client achète souvent, ce qui est souvent acheté avec ses articles, ce que prennent les clients de son métier (code NAF), puis ce qui va avec la commande
// (mêmes règles que la boutique : site-v4/complements.mjs, lu par /api/complements). Seulement des articles en vente et en stock, au prix automatique du client.
// Partagé avec FMD Mobile (mobile/app.js) : calcul commun, fenêtre propre à chaque écran.
(function () {
  'use strict';
  const D = (window.FMDERP = window.FMDERP || {}); const U = D.ui; const esc = U ? U.esc : String;
  const JOURS = 730, FOIS = 2, MAX = 3, CLIENTS = 3, ATTENTE = 2500; const FRAIS = /^(frais|transport|livraison|eco[- ]?(part|contrib))/i;
  const cleRef = (r) => String(r || '').trim().toLowerCase();
  const idsDe = (d) => [...new Set((d.lignes || []).map((l) => l.produit).filter(Boolean))];

  // Articles qui vont avec ceux de la commande : [{ id, dit, pour }], dans l'ordre à proposer. Boutique injoignable : liste vide, la validation continue.
  const memo = new Map();
  async function complements(ids) {
    const l = [...ids].slice(0, 100); const k = l.join(); if (!l.length) return []; if (memo.has(k)) return memo.get(k);
    const stop = new AbortController(); const m = setTimeout(() => stop.abort(), ATTENTE);
    try {
      const r = await fetch(`${window.FMD_BOUTIQUE_ESSAI || 'https://store.fmdistrib.fr'}/api/complements?ids=${l.map(encodeURIComponent).join()}`, { signal: stop.signal });
      const j = r.ok ? await r.json() : null; if (!Array.isArray(j)) return [];
      if (memo.size > 50) memo.clear(); memo.set(k, j); return j;
    } catch { return []; } finally { clearTimeout(m); }
  }

  // Une ligne importée sans produit relié n'a que sa référence ; parRef (facultatif, PC) la relie au catalogue. Clé : « id:… » ou « ref:… ».
  const article = (k) => (k.startsWith('id:') ? { id: k.slice(3), ref: '' } : { id: '', ref: k.slice(4) });
  const cleLigne = (l, parRef) => { const ref = cleRef(l.ref_import); const id = l.produit || (ref && parRef && parRef(ref)) || ''; return FRAIS.test(String(l.desc || '').trim()) ? '' : id ? `id:${id}` : ref ? `ref:${ref}` : ''; };
  const court = (t) => { const x = String(t || '').trim(); return x.length > 48 ? `${x.slice(0, 47).trim()}…` : x; };
  const plusForts = (m) => [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));

  // Tout ce que les commandes des 2 dernières années disent pour ce client : { souvent, avec, metier } = [{ id ou ref, dit }], du plus au moins utile,
  // et achetes : les clés de tout ce qu'il a déjà pris (« avec » et « métier » ne montrent que du nouveau pour lui).
  function suggestions(db, d, parRef) {
    const debut = D.ajout(D.auj(), -JOURS); const rendu = D.quantitesRendues(db); const nom = new Map(); const paniers = []; const seul = new Map(); const moi = new Map();
    for (const c of db.commandes || []) { const date = String(c.date || ''); if (['brouillon', 'annulee'].includes(c.etat) || date.slice(0, 10) < debut) continue; const l = new Set();
      for (const x of c.lignes || []) { const k = cleLigne(x, parRef); if (!k || !(D.qteVendue(rendu, x) > 0)) continue; l.add(k); if (x.desc && !nom.has(k)) nom.set(k, x.desc); }
      if (!l.size) continue; paniers.push({ tiers: c.tiers, l }); l.forEach((k) => { seul.set(k, (seul.get(k) || 0) + 1); if (c.tiers === d.tiers) { const x = moi.get(k) || { fois: 0, date: '' }; x.fois += 1; if (date > x.date) x.date = date; moi.set(k, x); } }); }
    const souvent = [...moi].filter(([, x]) => x.fois >= FOIS).sort((a, b) => b[1].fois - a[1].fois || b[1].date.localeCompare(a[1].date)).map(([k, x]) => ({ ...article(k), dit: `Commandé ${x.fois} fois, la dernière le ${D.jour(x.date)}` }));

    // Souvent acheté avec : au moins 2 commandes en commun, et plus que le hasard (comme ensemble.py). Les articles de la commande comptent d'abord, puis tous ceux du client.
    const ici = new Set(); (d.lignes || []).forEach((x) => { const k = cleLigne(x, parRef); if (k) { ici.add(k); if (x.desc) nom.set(k, x.desc); } });
    const liens = new Map(); [...ici, ...moi.keys()].forEach((k) => liens.set(k, new Map()));
    paniers.forEach(({ l }) => l.forEach((a) => { const m = liens.get(a); if (m) l.forEach((b) => { if (b !== a && !moi.has(b) && !ici.has(b)) m.set(b, (m.get(b) || 0) + 1); }); }));
    const note = new Map(); const source = new Map();
    liens.forEach((m, a) => { const bons = new Map(); m.forEach((n, b) => { if (n >= FOIS && n * paniers.length > seul.get(a) * seul.get(b)) bons.set(b, n / Math.sqrt(seul.get(b))); });
      plusForts(bons).slice(0, 15).forEach(([b], rang) => { const v = ((ici.has(a) ? 1000 : 0) + (moi.get(a) || { fois: 1 }).fois) / (rang + 1); note.set(b, (note.get(b) || 0) + v); if (!source.has(b) || v > source.get(b).v) source.set(b, { v, a }); }); });
    const avec = plusForts(note).map(([k]) => ({ ...article(k), dit: nom.get(source.get(k).a) ? `Souvent pris avec ${court(nom.get(source.get(k).a))}` : '' }));

    // Son métier : clients du même code NAF, puis des mêmes deux premiers chiffres. Un article compte s'il est pris par au moins 3 d'entre eux.
    const code = new Map((db.tiers || []).map((t) => [t.id, String(t.naf || '').toUpperCase().replace(/[^0-9A-Z]/g, '')])); const sien = code.get(D.idTiers(db, d.tiers)) || ''; const metier = []; const vus = new Set();
    if (sien.length >= 4) for (const c of [sien, sien.slice(0, 2)]) { const par = new Map();
      paniers.forEach(({ tiers, l }) => { const t = code.has(tiers) ? tiers : D.idTiers(db, tiers); const n = code.get(t) || ''; if (n.length < 4 || (n !== c && (c.length > 2 || n.slice(0, 2) !== c))) return; l.forEach((k) => { if (moi.has(k) || ici.has(k)) return; if (!par.has(k)) par.set(k, new Set()); par.get(k).add(t); }); });
      plusForts(new Map([...par].map(([k, x]) => [k, x.size]))).forEach(([k, n]) => { if (n >= CLIENTS && !vus.has(k)) { vus.add(k); metier.push({ ...article(k), dit: `Pris par ${n} clients de ce métier` }); } }); }
    return { souvent: souvent.slice(0, 40), avec: avec.slice(0, 40), metier: metier.slice(0, 40), achetes: new Set(moi.keys()) };
  }

  // Les listes finales, dans l'ordre à montrer : [{ titre, l: [{ p, dit }] }], sans liste vide. trouver(x) rend la fiche d'une proposition ; prix(p) le prix unitaire du client.
  function choisir(db, d, comp, s, trouver, prix) {
    const pris = new Set(idsDe(d)); const connu = (p) => s.achetes.has(`id:${p.id}`) || s.achetes.has(`ref:${cleRef(p.ref)}`);
    const garder = (l, nouveau) => { const r = []; for (const x of l) { const p = trouver(x); if (!p || pris.has(p.id) || !p.en_vente || (nouveau && connu(p)) || FRAIS.test(String(p.libelle || '').trim()) || !(prix(p) > 0) || D.manqueStock(p, D.pasVente(p), D.misDeCote(db, p.id))) continue;
      pris.add(p.id); r.push({ p, dit: x.dit || '' }); if (r.length === MAX) break; } return r; };
    const usage = garder(comp); // choisi en premier : l'article indispensable garde sa raison (« Pour appliquer »)
    return [{ titre: 'Ce client achète souvent', l: garder(s.souvent) }, { titre: 'Souvent acheté avec ses articles', l: garder(s.avec, true) }, { titre: 'Les clients de son métier prennent aussi', l: garder(s.metier, true) }, { titre: 'Va avec cette commande', l: usage }].filter((g) => g.l.length);
  }
  D.proposer = { complements, suggestions, choisir, idsDe };
  if (!U) return;

  // ---------- fenêtre du PC ----------
  const vues = new Map(); // commande → articles qu'elle avait quand on a cliqué « Finaliser » : pas de deuxième fenêtre pour les mêmes
  const cle = (d) => idsDe(d).sort().join();
  const net = (db, d, p) => { const px = D.prixPour(db, d.tiers, p.id); return D.arrondi((+px.pu || 0) * (1 - (+px.remise || 0) / 100)); };

  function ajouter(db, d, p, qte) {
    const q = D.qteVente(p, Math.max(1, +qte || 1)); const dejaLa = d.lignes.reduce((a, l) => a + (l.produit === p.id && !l.cf ? +l.qte || 0 : 0), 0);
    const m = D.manqueStock(p, dejaLa + q, D.misDeCote(db, p.id)); if (m) return m;
    const px = D.prixPour(db, d.tiers, p.id);
    d.lignes.push({ produit: p.id, desc: p.libelle || [p.modele, p.couleur, p.taille].filter(Boolean).join(' ') || p.ref, tva: D.tauxDoc(db, 'cmd', d), pu: +px.pu || 0, qte: q, remise: +px.remise || 0, auto: D.autoPrix(px) });
    D.toucher(d); return '';
  }

  // Rend true si la fenêtre s'ouvre (la validation reprend avec « Finaliser la commande »), false s'il n'y a rien à proposer.
  D.proposerArticles = (v, d0) => {
    if (d0.site || d0.etat !== 'brouillon' || (D.accordEnAttente && D.accordEnAttente(d0)) || vues.get(d0.id) === cle(d0)) return false; // commande du site : le client l'a déjà choisie, parfois payée
    const id = d0.id; const doc = () => v.db.commandes.find((c) => c.id === id);
    const etat = { l: null, qte: new Map(), faits: new Map() };
    // La page est redessinée (elle peut reprendre une version plus récente du serveur), puis la validation normale continue sur elle.
    const finaliser = () => { const d = doc(); if (!d) return; vues.set(id, cle(d)); v.rendre(); const b = document.querySelector('#erp-page [data-act="valider"], #erp-page [data-act="accorder_enc"]'); if (b) b.click(); };
    const pied = (attente) => `<span class="pro-total" data-pro-total></span><button type="button" class="btn btn-ligne" data-fermer>Revenir à la commande</button><button type="button" class="btn btn-metal" data-pro-fin>${attente ? 'Finaliser sans attendre' : 'Finaliser la commande'}</button>`;
    const titre = `Avant de valider ${esc(d0.ref)}`;
    const ligne = ({ p, dit }) => { const db = v.db; const d = doc(); const pas = D.pasVente(p); const fait = etat.faits.get(p.id); const nom = p.libelle || p.modele || p.ref;
      return `<li class="pro-l${fait ? ' fait' : ''}" data-pro="${esc(p.id)}">${U.vignetteProduit(p, 52)}<div class="pro-t"><b>${esc(nom)}</b><small>${esc(p.ref)} · en stock : ${D.nombre(D.dispoMagasin(db, p))}${pas > 1 ? ` · ${esc(D.texteBoitage(p))}` : ''}</small>${dit ? `<em>${esc(dit)}</em>` : ''}</div>
        <span class="pro-p"><b>${D.euros(net(db, d, p))}</b><small>HT l’unité</small></span>${fait ? `<span class="pro-ok">✓ Ajouté (${D.nombre(fait)})</span>` : `<input class="erp-inp-nb" type="number" min="${pas}" step="${pas}" value="${etat.qte.get(p.id) || pas}" aria-label="Quantité de ${esc(nom)}"><button type="button" class="btn btn-ligne petit" data-pro-plus aria-label="Ajouter ${esc(nom)}">Ajouter</button>`}</li>`; };
    const groupe = (t, l) => (l.length ? `<section><h3>${esc(t)}</h3><ul class="pro-liste">${l.map(ligne).join('')}</ul></section>` : '');
    const brancher = (b) => { b.classList.add('pro-boite'); b.querySelector('[data-pro-fin]').addEventListener('click', finaliser); };
    const montrer = (y = -1) => { const d = doc(); if (!d || d.etat !== 'brouillon') { v.fermer(); v.rendre(); return; }
      const nom = (D.tiers(v.db, d.tiers) || {}).nom || 'ce client';
      v.fenetre(titre, `<p class="erp-gris">Ces articles peuvent intéresser ${esc(nom)}. Ajoutez ceux que vous voulez, puis finalisez.</p>${etat.l.map((g) => groupe(g.titre, g.l)).join('')}`, pied(), (b) => {
        brancher(b); if (y >= 0) b.classList.add('suite'); b.querySelector('[data-pro-total]').textContent = `Total : ${D.euros(D.ht(d))} HT`; const corps = b.querySelector('.crm-boite-corps'); corps.scrollTop = Math.max(0, y);
        b.addEventListener('input', (e) => { const li = e.target.closest('[data-pro]'); if (li) etat.qte.set(li.dataset.pro, e.target.value); });
        const plus = (li) => { const db = v.db; const p = D.produit(db, li.dataset.pro); const dd = doc(); if (!p || !dd) return; const q = D.qteVente(p, Math.max(1, +li.querySelector('input').value || 1));
          const m = ajouter(db, dd, p, q); if (m) { v.notifier(m); return; }
          etat.faits.set(p.id, q); v.sauver(); const h = corps.scrollTop; v.rendre(); montrer(h); v.notifier(`${p.ref} ajouté à la commande.`);
          const s = document.querySelector('.pro-boite [data-pro-plus]') || document.querySelector('.pro-boite [data-pro-fin]'); if (s) s.focus({ preventScroll: true }); };
        b.addEventListener('click', (e) => { const x = e.target.closest('[data-pro-plus]'); if (x) plus(x.closest('[data-pro]')); });
        b.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('.pro-l input')) { e.preventDefault(); plus(e.target.closest('[data-pro]')); } }); }); };
    const preparer = (comp) => { const db = v.db; const d = doc(); let refs = null;
      const parRef = (r) => { if (!refs) { refs = new Map(); db.produits.forEach((p) => { const k = cleRef(p.ref); if (k && !refs.has(k)) refs.set(k, p.id); }); } return refs.get(r); };
      etat.l = choisir(db, d, comp, suggestions(db, d, parRef), (x) => D.produit(db, x.id), (p) => +D.prixPour(db, d.tiers, p.id).pu || 0);
      return etat.l.length > 0; };
    const ids = idsDe(d0); if (!ids.length) return false;
    const pret = memo.get(ids.slice(0, 100).join());
    if (pret) { if (!preparer(pret)) return false; montrer(); return true; }
    let boite = null; v.fenetre(titre, '<p class="erp-gris" role="status">Recherche des articles qui peuvent l’intéresser…</p>', pied(true), (b) => { boite = b; brancher(b); });
    complements(ids).then((c) => { if (!boite || !boite.isConnected) return; if (preparer(c)) montrer(); else finaliser(); });
    return true;
  };
})();
