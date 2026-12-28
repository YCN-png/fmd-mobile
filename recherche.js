// FMD — RECHERCHE UNIQUE (18 déc. 2026). Demande de l'utilisateur : « dans la recherche produit, que ce soit sur mobile ou PC,
// je veux qu'on puisse chercher les articles par fournisseur : j'ai une "vis 12x40", je mets le nom du fournisseur à côté et ça
// me met uniquement les produits de ce fournisseur, que ce soit sur l'inventaire, le catalogue et les stocks ; toutes les
// recherches de produits doivent être un seul module recherche partout : un répertoire de produits, de commandes clients,
// propositions commerciales, commandes fournisseurs, clients, tiers… tout doit être relié ».
//
// UN SEUL fichier, chargé par le logiciel PC (app/index.html) et copié dans FMD Mobile / tablette (mobile/construire.js),
// comme erp-inventaire.js. API : window.FMDERP.recherche (= R) :
//   R.mots(q)                       mots de la recherche (minuscules, sans accents ni ponctuation : « Vis 12x40 » → vis, 12x40)
//   R.analyser(db, q)               { mots (sans le fournisseur), fournisseurs: [tiers], tous } : un nom de fournisseur tapé
//                                   dans la recherche (« vis 12x40 ruko », « celesa vis ») est reconnu et devient un filtre
//   R.produits(db, q, opt)          produits triés (référence / code-barres exacts, puis référence qui commence par la saisie,
//                                   puis le reste) ; opt = { liste (sinon db.produits), max, tri: false }
//   R.filtrer(db, liste, q)         même chose sans tri ni limite (listes paginées du CRM)
//   R.tiers / R.contacts / R.documents(db, q)   tiers (nom, code, ville, SIRET…), contacts, devis / commandes / factures /
//                                   commandes fournisseurs (n°, client, réf. client, ET les articles des lignes)
//   R.tout(db, q)                   tout à la fois (CRM › Rechercher, accueil de FMD Mobile)
//   R.duFournisseur(p, tiersListe)  le produit vient-il d'un de ces fournisseurs ? (prix d'achat chez lui, sinon marque = son nom)
// Produits : la base en mémoire (PC : db.produits, 84 000 fiches ; textes préparés une fois par fiche, ~10 ms par frappe).
// FMD Mobile n'a pas le catalogue en mémoire : il cherche sur le serveur (mobile/app.js › rechercheServeur) mais reconnaît le
// fournisseur ici (R.analyser) pour filtrer de la même façon.
(function () {
  'use strict';
  const D = (window.FMDERP = window.FMDERP || {});
  const R = (D.recherche = D.recherche || {});

  const plat = (s) => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  R.plat = plat;
  R.mots = (q) => plat(q).split(' ').filter(Boolean);
  const contientTout = (texte, mots) => mots.every((m) => texte.includes(m));

  // ---------- fournisseurs ----------
  // Noms des fournisseurs préparés une fois par liste de tiers (refaits si la liste change).
  let cacheF = { liste: null, n: -1, l: [] };
  const fournisseursDe = (db) => {
    const t = (db && Array.isArray(db.tiers)) ? db.tiers : [];
    if (cacheF.liste !== t || cacheF.n !== t.length) {
      cacheF = { liste: t, n: t.length, l: t.filter((x) => x && x.fournisseur && x.nom).map((x) => ({ t: x, noms: [plat(x.nom), plat(x.alt), plat(x.code_fourn)].filter((s) => s.length >= 3) })) };
    }
    return cacheF.l;
  };
  // Un groupe de mots désigne-t-il ce fournisseur ? Nom complet, ou début du nom (« ruko » → « RUKO GmbH »), 3 lettres au moins.
  const designe = (s, f) => s.length >= 3 && f.noms.some((n) => n === s || n.startsWith(s + ' '));
  R.analyser = (db, q) => {
    const tous = R.mots(q); const F = fournisseursDe(db);
    if (!F.length || tous.length < 1) return { mots: tous, fournisseurs: [], tous };
    // le plus long groupe de mots consécutifs (4 au plus) qui désigne au moins un fournisseur
    let best = null;
    for (let i = 0; i < tous.length; i++) {
      for (let j = Math.min(tous.length, i + 4); j > i; j--) {
        const s = tous.slice(i, j).join(' '); const l = F.filter((f) => designe(s, f));
        if (l.length && (!best || j - i > best.j - best.i)) { best = { i, j, l }; break; }
      }
    }
    if (!best) return { mots: tous, fournisseurs: [], tous };
    // un nom exact l'emporte sur les noms qui commencent pareil (« ruko » : RUKO plutôt que RUKO FRANCE s'il existe)
    // Filtre strict : uniquement ce fournisseur (demande : « que ça me mette uniquement les produits de ce fournisseur »).
    // a.strict = false (non utilisé pour l'instant) : ses produits OU ceux qui contiennent tous les mots.
    const s = tous.slice(best.i, best.j).join(' '); const exacts = best.l.filter((f) => f.noms.includes(s));
    return { mots: [...tous.slice(0, best.i), ...tous.slice(best.j)], fournisseurs: (exacts.length ? exacts : best.l).map((f) => f.t), strict: true, tous };
  };
  R.duFournisseur = (p, liste) => {
    if (!p || !liste || !liste.length) return false;
    if (Array.isArray(p.vs)) return p.vs.some((v) => R.duFournisseur(v, liste)); // produit à variantes (liste du catalogue)
    const ids = new Set(liste.map((t) => t.id));
    const fs = (p.fournisseurs || []).filter((f) => f && f.tiers);
    if (fs.length) return fs.some((f) => ids.has(f.tiers));
    // fiche sans fournisseur renseigné : marque = nom du fournisseur
    const m = plat(p.marque); return !!m && liste.some((t) => { const n = plat(t.nom); return n === m || n.startsWith(m + ' ') || m.startsWith(n + ' '); });
  };
  // Texte « fournisseur » d'une analyse, pour l'afficher (« Fournisseur : RUKO »).
  R.texteFournisseurs = (a) => (a && a.fournisseurs && a.fournisseurs.length ? a.fournisseurs.map((t) => t.nom).join(' ou ') : '');

  // ---------- produits ----------
  // Texte cherché d'une fiche : référence, libellé, code-barres, marque, modèle, couleur, taille, attributs, références
  // fournisseur. Gardé par fiche (refait quand la fiche est modifiée : p.modifie).
  const textes = new WeakMap();
  const texteProduit = (p) => {
    const c = textes.get(p); const m = p.modifie || '';
    if (c && c.m === m) return c;
    const x = { m, ref: plat(p.ref), cb: String(p.code_barres || '').replace(/\s/g, ''),
      t: plat([p.ref, p.libelle, p.code_barres, p.marque, p.modele, p.couleur, p.taille, Object.values(p.attributs || {}).join(' '),
        (p.fournisseurs || []).map((f) => f && f.ref).join(' '), Array.isArray(p.vs) ? p.vs.map((v) => `${v.ref} ${v.code_barres || ''}`).join(' ') : ''].join(' ')) };
    textes.set(p, x); return x;
  };
  R.texteProduit = (p) => texteProduit(p).t;
  // Le produit correspond-il à cette analyse ?
  const correspond = (p, a) => {
    const t = texteProduit(p).t;
    if (!a.fournisseurs.length) return contientTout(t, a.mots);
    if (contientTout(t, a.mots) && R.duFournisseur(p, a.fournisseurs)) return true;
    return !a.strict && contientTout(t, a.tous);
  };
  R.correspond = (db, p, q) => correspond(p, R.analyser(db, q));
  R.filtrer = (db, liste, q, a0) => {
    const a = a0 || R.analyser(db, q); const l = liste || (db && db.produits) || [];
    if (!a.tous.length) return l.slice();
    const r = l.filter((p) => p && correspond(p, a)); r.analyse = a; return r;
  };
  R.produits = (db, q, opt = {}) => {
    const liste = opt.liste || (db && db.produits) || []; const max = opt.max == null ? 50 : opt.max;
    const brut = String(q || '').trim(); if (!brut) return [];
    const a = R.analyser(db, brut);
    // code-barres ou référence tapés en entier (douchette) : ces fiches d'abord
    const cbq = brut.replace(/\s/g, ''); const refq = plat(brut);
    const exact = []; const debut = []; const autres = [];
    for (const p of liste) {
      if (!p) continue; const x = texteProduit(p);
      if ((x.cb && x.cb === cbq) || (x.ref && x.ref === refq)) { exact.push(p); continue; }
      if (!correspond(p, a)) continue;
      if (opt.tri !== false && (x.ref.startsWith(refq) || (x.cb && x.cb.startsWith(cbq)))) debut.push(p); else autres.push(p);
      if (opt.tri === false && autres.length >= max) break;
    }
    debut.sort((p1, p2) => String(p1.ref).length - String(p2.ref).length || String(p1.ref).localeCompare(String(p2.ref)));
    const res = [...exact, ...debut, ...autres];
    const r = Number.isFinite(max) ? res.slice(0, max) : res;
    r.analyse = a; r.total = res.length; return r;
  };

  // ---------- tiers, contacts, documents ----------
  const textesT = new WeakMap();
  const texteTiers = (t) => { const c = textesT.get(t); if (c && c.m === (t.modifie || '')) return c.t;
    const x = plat([t.nom, t.alt, t.code_client, t.code_fourn, t.ville, t.cp, t.siret, t.siren, t.email, t.tel, t.type, (t.tags || []).join(' ')].join(' '));
    textesT.set(t, { m: t.modifie || '', t: x }); return x; };
  R.tiers = (db, q, filtre) => { const m = R.mots(q); if (!m.length) return [];
    return ((db && db.tiers) || []).filter((t) => t && (!filtre || filtre(t)) && contientTout(texteTiers(t), m)); };
  R.contacts = (db, q) => { const m = R.mots(q); if (!m.length) return [];
    return ((db && db.contacts) || []).filter((k) => k && contientTout(plat([k.prenom, k.nom, k.email, k.tel, k.poste, ((db.tiers || []).find((t) => t.id === k.tiers) || {}).nom].join(' ')), m)); };
  // Numéros de série des garanties compris (28/12/2026).
  // Document : n°, réf. client, objet, nom / code du tiers, et les articles des lignes (réf. + description) : chercher
  // « vis 12x40 » trouve aussi les devis et commandes qui en contiennent ; « ruko » trouve les commandes fournisseurs chez RUKO.
  const textesD = new WeakMap();
  const texteDoc = (db, d) => { const c = textesD.get(d); const cle = `${d.modifie || ''}|${(d.lignes || []).length}|${(d.garanties || []).length}`; if (c && c.m === cle) return c.t;
    const t = (db.tiers || []).find((x) => x.id === d.tiers) || {};
    const prods = (d.lignes || []).map((l) => { const p = l.produit && D.produit && Array.isArray(db.produits) ? D.produit(db, l.produit) : null; return `${l.ref || (p && p.ref) || ''} ${l.desc || ''}`; }).join(' ');
    const x = plat([d.ref, d.ref_client, d.conducteur, d.commande_par, d.objet, d.titre, t.nom, t.alt, t.code_client, t.code_fourn, prods, (d.garanties || []).map((g) => g.sn).join(' ')].join(' '));
    textesD.set(d, { m: cle, t: x }); return x; };
  R.texteDocument = (db, d) => (db && d ? texteDoc(db, d) : '');
  R.TYPES_DOCS = [['prop', 'Propositions commerciales', 'propositions'], ['cmd', 'Commandes clients', 'commandes'], ['fact', 'Factures', 'factures'], ['achat', 'Commandes fournisseurs', 'achats']];
  R.documents = (db, q, types) => { const m = R.mots(q); if (!m.length || !db) return [];
    return R.TYPES_DOCS.filter(([ty]) => !types || types.includes(ty)).map(([ty, lib, cle]) => [ty, lib, ((db[cle] || [])).filter((d) => d && !d.supprime && contientTout(texteDoc(db, d), m))]); };
  R.tout = (db, q) => {
    const a = R.analyser(db, q);
    const docs = R.documents(db, q);
    // fournisseur reconnu : ses commandes fournisseurs aussi, même si les autres mots ne sont pas dans le document
    if (a.fournisseurs.length) { const ids = new Set(a.fournisseurs.map((t) => t.id)); const ach = docs.find((d) => d[0] === 'achat');
      if (ach && !a.mots.length) { (db.achats || []).forEach((d) => { if (ids.has(d.tiers) && !ach[2].includes(d)) ach[2].push(d); }); } }
    return { analyse: a, tiers: R.tiers(db, q), contacts: R.contacts(db, q), produits: Array.isArray(db && db.produits) ? R.produits(db, q, { max: Infinity }) : [], docs };
  };
})();
