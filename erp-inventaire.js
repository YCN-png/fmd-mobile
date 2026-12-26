// FMD — module INVENTAIRE, UN SEUL module pour le logiciel PC (CRM › Inventaire) et FMD Mobile / tablette (onglet Inventaire).
// 30 nov. 2026, demande : « créer un nouvel inventaire, nommé avec le jour, le mois et l'année ; je scanne l'article (sinon je
// tape la référence), ça me dit combien il y en a en stock en rayon et en virtuel (commande fournisseur qui arrive, commande
// client qui part) ; tout est relié et synchronisé ; FINIR L'INVENTAIRE → analyse des pertes et des surplus par rapport à ce
// qu'on a acheté et vendu ; D.A. simple comme la version mobile / tablette ». Puis : « je veux l'inventaire sur la tablette,
// sans dupliquer le module : un seul et même module pour la synchro, dans deux endroits ».
//
// Ce fichier contient TOUT : calculs, écrans, styles (css/inventaire.css). Il est chargé tel quel par app/index.html (PC) et
// copié dans FMD Mobile par mobile/construire.js (avec js/erp-donnees.js pour les règles du stock). Seule différence : la
// « source » des données (D.inventaire.sourcePC ci-dessous ; celle de la tablette est dans mobile/app.js, sourceInventaire).
// Une source fournit : db() (CRM sans les produits suffit), produits(ids), chercher(q), suggestions(q), modifier(fn), finir(id)
// et validerRayons(id, rayons, lignes, quand) (rayon validé = stock de ses articles mis à jour, 23/12/2026).
// modifier(fn) applique fn(db) sur la DERNIÈRE version du CRM puis l'enregistre (PC : fusion de js/erp-nuage.js ; tablette :
// relecture de crm.json juste avant l'envoi). Toutes les modifications passent par les fonctions « appliquer » ci-dessous,
// écrites pour être rejouées sans risque sur la dernière version (une ligne par article, id fixe 'l' + produit).
//
// Données : db.inventaires (dans crm.json : en ligne, partagé par tous les PC et tablettes).
//   { id, nom: 'jj/mm/aaaa', date, cree, par, etat: 'en_cours' | 'fini', fini, fini_par, lignes: [ligne], bilan }
//   ligne = { id: 'l' + produit, produit, ref, libelle, theo (stock du logiciel au moment du comptage), fc (compteurs achats /
//             ventes à ce moment), compte, d, par ; + à la fin : depart, achats, ventes, autres, ecart, valeur, pa, ajuste }
// Fin : pour chaque article compté, mouvement de stock « Inventaire » qui ramène le stock à : compté + ventes livrées, réceptions
//   et retours faits depuis le comptage (0.4.321 : une correction à la main faite après le comptage n'est pas ajoutée). Repère sur la fiche produit : p.inv = { date, compte, flux } → le
//   prochain inventaire calcule les achats / ventes depuis celui-ci (p.flux, compteurs tenus par D.mouvement).
//   Premier inventaire d'un article : achats = réceptions des commandes fournisseurs, ventes = commandes livrées ; « autres » =
//   le reste (stock de départ, corrections, retours, magasin 3D) pour que départ + achats − ventes + autres = stock attendu.
(function () {
  'use strict';
  const D = (window.FMDERP = window.FMDERP || {});
  const P = (D.pages = D.pages || {});
  const escL = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const esc = (s) => escL(s);
  const invs = (db) => (Array.isArray(db.inventaires) ? db.inventaires : (db.inventaires = []));
  const inv = (db, id) => invs(db).find((x) => x.id === id);
  const nb = (n) => D.nombre(D.arrondi(+n || 0));
  const signe = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + nb(Math.abs(n));
  const heure = (d) => (d ? new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '');
  const norm = (s) => String(s || '').trim().toLowerCase();
  const sansAccent = (s) => norm(s).normalize('NFD').replace(/[̀-ͯ]/g, '');
  const avecProduits = (db, produits) => ({ ...db, produits });

  // ---------- recherche dans une liste de produits en mémoire (PC) ----------
  // 18/12/2026 : recherche unique (js/recherche.js) : mêmes résultats que le catalogue, le stock et les documents, et un nom de
  // fournisseur tapé avec la recherche (« vis 12x40 ruko ») ne garde que les articles de ce fournisseur.
  D.trouverArticle = (db, saisie) => {
    const q = String(saisie || '').trim(); if (!q) return [];
    if (D.recherche) { const r = D.recherche.produits(db, q, { max: 8 }); const ex = r.filter((p) => String(p.code_barres || '').replace(/\s/g, '') === q.replace(/\s/g, '') || norm(p.ref) === q.toLowerCase()); return ex.length ? ex : r; }
    const ql = q.toLowerCase(); const chiffres = q.replace(/\s/g, '');
    const exact = db.produits.filter((p) => (p.code_barres && String(p.code_barres).replace(/\s/g, '') === chiffres) || norm(p.ref) === ql);
    if (exact.length) return exact;
    const mots = sansAccent(q).split(/\s+/).filter(Boolean);
    const res = [];
    for (const p of db.produits) {
      const t = sansAccent(`${p.ref} ${p.libelle || ''} ${p.code_barres || ''} ${p.marque || ''}`);
      if (mots.every((m) => t.includes(m))) { res.push(p); if (res.length >= 8) break; }
    }
    return res;
  };
  // Suggestions pendant la frappe (menu déroulant) : index préparé une fois par liste (84 000 réf. : ~10 ms par frappe).
  // Ordre : référence qui commence par la saisie, puis code-barres qui commence par la saisie, puis tous les mots trouvés.
  const index = new WeakMap();
  const indexDe = (produits) => {
    let ix = index.get(produits);
    if (!ix || ix.n !== produits.length) {
      ix = { n: produits.length, l: produits.map((p) => ({ p, ref: norm(p.ref), cb: String(p.code_barres || '').replace(/\s/g, ''), txt: sansAccent(`${p.ref} ${p.libelle || ''} ${p.marque || ''}`) })) };
      index.set(produits, ix);
    }
    return ix.l;
  };
  D.suggestionsArticle = (db, saisie, max = 8) => {
    const q = sansAccent(saisie); if (q.length < 2) return [];
    if (D.recherche) return D.recherche.produits(db, saisie, { max });
    const qc = q.replace(/\s/g, ''); const mots = q.split(/\s+/).filter(Boolean);
    const a = []; const b = []; const c = [];
    for (const x of indexDe(db.produits)) {
      if (x.ref.startsWith(q)) a.push(x);
      else if (x.cb && x.cb.startsWith(qc)) b.push(x);
      else if (c.length < max && mots.every((m) => x.txt.includes(m))) c.push(x);
    }
    a.sort((x, y) => x.ref.length - y.ref.length || x.ref.localeCompare(y.ref));
    return [...a, ...b, ...c].slice(0, max).map((x) => x.p);
  };

  // ---------- calculs ----------
  const emplacements = (p) => (p.emplacements3d || []).filter((e) => e && e.rayon).map((e) => `Rayon ${e.rayon} · niv. ${e.niveau || 1} · case ${e.case || 1}${+e.qte ? ` (${nb(e.qte)})` : ''}`);
  const achatsDocs = (db, id) => (db.achats || []).reduce((s, a) => s + (a.lignes || []).filter((l) => l.produit === id).reduce((x, l) => x + (+l.recu || 0), 0), 0);
  const ventesDocs = (db, id) => D.docsReels(db.commandes).filter((c) => c.etat === 'livree' || D.livreeEnPartie(c)).reduce((s, c) => s + (c.lignes || []).filter((l) => l.produit === id).reduce((x, l) => x + (c.etat === 'livree' ? +l.qte || 0 : D.livreLigne(l)), 0), 0);

  // Analyse d'une ligne (achats, ventes depuis le dernier inventaire, écart, valeur). db.produits doit contenir l'article.
  function analyser(db, l) {
    const p = D.produit(db, l.produit) || {};
    const base = p.inv && p.inv.date ? p.inv : null;
    const flux = l.fc || p.flux || {}; // compteurs au moment du comptage (sinon maintenant)
    const achats = base ? D.arrondi((+flux.commande || 0) - (+(base.flux || {}).commande || 0)) : achatsDocs(db, l.produit);
    const ventes = base ? D.arrondi(-((+flux.livraison || 0) - (+(base.flux || {}).livraison || 0))) : ventesDocs(db, l.produit);
    const depart = base ? +base.compte || 0 : 0;
    const theo = +l.theo || 0;
    const autres = D.arrondi(theo - depart - achats + ventes);
    const ecart = D.arrondi((+l.compte || 0) - theo);
    const pa = D.prixRevient ? D.prixRevient(p) : 0;
    return { depart, depart_date: base ? base.date : null, achats, ventes, autres, ecart, pa, valeur: D.arrondi(ecart * pa) };
  }
  function bilan(db, x) {
    const ls = x.lignes.map((l) => (x.etat === 'fini' ? l : { ...l, ...analyser(db, l) }));
    const pertes = ls.filter((l) => l.ecart < 0); const surplus = ls.filter((l) => l.ecart > 0);
    const s = (a, k) => D.arrondi(a.reduce((t, l) => t + (+l[k] || 0), 0));
    return { lignes: ls, nb: ls.length, justes: ls.length - pertes.length - surplus.length, pertes: pertes.length, surplus: surplus.length,
      qte_pertes: -s(pertes, 'ecart'), qte_surplus: s(surplus, 'ecart'), val_pertes: -s(pertes, 'valeur'), val_surplus: s(surplus, 'valeur'), val_net: s(ls, 'valeur'),
      val_stock: D.arrondi(ls.reduce((t, l) => t + (+l.compte || 0) * (+l.pa || 0), 0)), sans_prix: ls.filter((l) => !(+l.pa > 0) && (+l.compte > 0 || l.ecart)).length };
  }

  // ---------- rayons (15/12/2026) ----------
  // Demande : « dans ce projet on va procéder rayon par rayon : d'abord les rayons muraux (A01 à A24), puis les centraux
  // (B01 à B10), le rayon sol (S01), puis le comptoir (C01 à C04) ». Chaque comptage est rangé dans le rayon choisi :
  // ligne.rayons = { A01: 4, B03: 2 } et ligne.compte = la somme (un article présent dans 2 rayons est compté 2 fois, une
  // seule ligne). x.rayons_finis = rayons marqués « terminé » (partagé entre PC et tablettes). Rayon en cours : par appareil.
  const serie = (l, n) => Array.from({ length: n }, (_, i) => l + String(i + 1).padStart(2, '0'));
  D.RAYONS_INVENTAIRE = [['Muraux', serie('A', 25)], ['Centraux', serie('B', 10)], ['Sol', ['S01']], ['Comptoir', serie('C', 4)]];
  // Liste des rayons modifiable (15/12/2026, « ajoute l'option de pouvoir rajouter et enlever un rayon ») : gardée sur
  // l'inventaire (x.rayons_liste) ; un nouvel inventaire reprend la liste du dernier inventaire, sinon celle par défaut.
  const groupesDe = (x) => (x && Array.isArray(x.rayons_liste) && x.rayons_liste.length ? x.rayons_liste : D.RAYONS_INVENTAIRE);
  const tousDe = (x) => groupesDe(x).flatMap((g) => g[1]);
  const groupeDansX = (x, r) => (groupesDe(x).find((g) => g[1].includes(r)) || ['Autre'])[0];
  // 18/12/2026 (« je veux qu'on puisse mettre quantité 0 pour voir quel article on a et quel on n'a pas ») : une quantité saisie,
  // MÊME 0, est un comptage (article cherché, absent du rayon) : il reste affiché et n'est plus traité comme « pas compté ».
  const vu = (v) => v != null && v !== '' && Number.isFinite(+v);
  const aCles = (o) => !!(o && Object.keys(o).length);
  const somme = (o) => D.arrondi(Object.values(o || {}).reduce((t, n) => t + (+n || 0), 0));
  // ---------- étages (15/12/2026) ----------
  // Demande : « on va faire les rayons dans l'ordre, et les articles pareil : du haut vers le bas et de gauche à droite ;
  // combien d'étages par rayon (A01 : 3 … A25 : 4) ; pouvoir rajouter ou enlever un étage sur chaque rayon, et visualiser les
  // articles par étage avec leur photo ». Étage 1 = le plus haut. x.etages = { A01: 3, … } (repris du dernier inventaire),
  // sinon D.ETAGES_DEFAUT, sinon 1. Comptage par étage : ligne.places = { A01: { 1: 4, 2: 1 } } et ligne.rayons[A01] = somme ;
  // ligne.pos = { 'A01|1': date du 1er comptage } = ordre de gauche à droite (ordre de comptage). Fin : stock 3D
  // { rayon, niveau: étage, case: position dans l'étage, qte }.
  // A13 non donné et A20 donné deux fois (1 puis 6) dans le message : A13 = 1, A20 = 6 (modifiables sur la tablette).
  D.ETAGES_DEFAUT = { A01: 3, A02: 3, A03: 5, A04: 4, A05: 5, A06: 4, A07: 4, A08: 4, A09: 8, A10: 7, A11: 8, A12: 8, A14: 3, A15: 4, A16: 5, A17: 5, A18: 2, A19: 5, A20: 6, A21: 4, A22: 4, A23: 6, A24: 2, A25: 4 };
  const etagesDe = (x, r) => Math.max(1, +((x && x.etages && x.etages[r]) || D.ETAGES_DEFAUT[r] || 1));
  function appliquerEtages(db, invId, rayon, delta) {
    const x = inv(db, invId); if (!x || x.etat !== 'en_cours') throw new Error('Cet inventaire est terminé ou supprimé.');
    const n = etagesDe(x, rayon); const m = n + delta; if (m < 1) throw new Error('Un rayon a au moins un étage.'); if (m > 30) throw new Error('30 étages au maximum.');
    if (delta < 0 && x.lignes.some((l) => l.places && l.places[rayon] && vu(l.places[rayon][n]))) throw new Error(`Des articles sont comptés à l’étage ${n} du rayon ${rayon} : retirez-les d’abord.`);
    x.etages = { ...(x.etages || {}), [rayon]: m }; D.toucher(x); return m;
  }

  // ---------- modifications (rejouables sur la dernière version du CRM) ----------
  function nouveau(db, o = {}) {
    const base = new Date().toLocaleDateString('fr-FR');
    const memeJour = invs(db).filter((x) => x.nom === base || x.nom.startsWith(base + ' (')).length;
    const x = { id: o.id || D.id('inv'), nom: memeJour ? `${base} (${memeJour + 1})` : base, date: D.auj(), cree: D.maintenant(), par: D.MOI, etat: 'en_cours', lignes: [] };
    const dernier = [...invs(db)].sort((a, b) => String(b.cree).localeCompare(String(a.cree))).find((y) => Array.isArray(y.rayons_liste) && y.rayons_liste.length);
    x.rayons_liste = JSON.parse(JSON.stringify(groupesDe(dernier)));
    const dernierE = [...invs(db)].sort((a, b) => String(b.cree).localeCompare(String(a.cree))).find((y) => y.etages && Object.keys(y.etages).length);
    if (dernierE) x.etages = { ...dernierE.etages };
    if (inv(db, x.id)) return inv(db, x.id);
    D.toucher(x); invs(db).unshift(x);
    D.evt(db, `Inventaire du ${x.nom} créé`, { objet: { type: 'inventaire', id: x.id } });
    return x;
  }
  // Comptage d'un article : « Remplacer » note le stock du logiciel et les compteurs d'achats / ventes À CET INSTANT ;
  // « Ajouter » (même article à un 2e endroit) garde ceux du premier comptage.
  function appliquerComptage(db, invId, p, n, ajout, quand, rayon, etage) {
    const x = inv(db, invId); if (!x || x.etat !== 'en_cours') throw new Error('Cet inventaire est terminé ou supprimé.');
    let l = x.lignes.find((y) => y.produit === p.id);
    if (!l) { l = { id: 'l' + p.id, produit: p.id, ref: p.ref, libelle: p.libelle || '' }; x.lignes.push(l); }
    // Avec un rayon : « Remplacer » ne change que ce rayon ; le stock du logiciel est noté au 1er comptage de l'article.
    const autres = (rayon && l.rayons ? Object.keys(l.rayons).some((r) => r !== rayon && vu(l.rayons[r])) : false)
      || !!(etage && l.places && l.places[rayon] && Object.keys(l.places[rayon]).some((k) => k !== String(etage) && vu(l.places[rayon][k])));
    // Stock déjà corrigé par un rayon validé (p.inv_fait) : retiré de la photo, l'écart reste celui de tout l'inventaire.
    if (l.theo == null || (!ajout && !autres)) { l.theo = D.arrondi((+p.stock || 0) - dejaAjuste(p, invId)); l.fc = { commande: +(p.flux || {}).commande || 0, livraison: +(p.flux || {}).livraison || 0, retour: +(p.flux || {}).retour || 0, avoir: +(p.flux || {}).avoir || 0 }; }
    if (rayon) {
      if (!l.rayons) l.rayons = l.compte != null ? { '—': +l.compte || 0 } : {};
      if (etage) { // par étage : le total du rayon = somme de ses étages
        if (!l.places) l.places = {}; if (!l.places[rayon]) l.places[rayon] = l.rayons[rayon] != null && +l.rayons[rayon] > 0 ? { 1: +l.rayons[rayon] } : {};
        const e = String(etage); l.places[rayon][e] = ajout ? D.arrondi((+l.places[rayon][e] || 0) + n) : D.arrondi(n);
        // 18/12/2026 (demande : « mets les articles dans l'ordre de saisie, le dernier fait doit être à la fin ») : rang = DERNIÈRE
        // saisie à cet étage (avant : la première ; un article recompté restait à sa place d'origine).
        if (!l.pos) l.pos = {}; l.pos[rayon + '|' + e] = quand;
        l.rayons[rayon] = somme(l.places[rayon]);
      } else l.rayons[rayon] = ajout ? D.arrondi((+l.rayons[rayon] || 0) + n) : D.arrondi(n);
      l.compte = somme(l.rayons);
    } else l.compte = ajout ? D.arrondi((+l.compte || 0) + n) : D.arrondi(n);
    l.d = quand; l.par = D.MOI; D.toucher(x);
    return l;
  }
  function appliquerRetrait(db, invId, produitId, rayon, etage) { const x = inv(db, invId); if (!x) return;
    const l = x.lignes.find((y) => y.produit === produitId); aRevoir(x, l);
    if (etage && l && l.places && l.places[rayon]) { const e = String(etage); // retrait d'un seul étage
      const reste = Object.keys(l.places[rayon]).some((k) => k !== e && vu(l.places[rayon][k])) || Object.keys(l.rayons || {}).some((r) => r !== rayon && vu(l.rayons[r]));
      if (reste) { delete l.places[rayon][e]; if (l.pos) delete l.pos[rayon + '|' + e]; oublierOrdre(l, rayon, e); l.rayons[rayon] = somme(l.places[rayon]); if (!aCles(l.places[rayon])) { delete l.rayons[rayon]; delete l.places[rayon]; } l.compte = somme(l.rayons); D.toucher(x); return; } }
    if (rayon && l && l.rayons && Object.keys(l.rayons).some((r) => r !== rayon && vu(l.rayons[r]))) { delete l.rayons[rayon]; l.compte = somme(l.rayons); }
    else x.lignes = x.lignes.filter((y) => y.produit !== produitId);
    D.toucher(x); }
  // Ajout / retrait d'un rayon dans un groupe (Muraux, Centraux…). Retrait refusé si des articles y sont comptés.
  function appliquerRayonListe(db, invId, groupe, rayon, ajout) {
    const x = inv(db, invId); if (!x || x.etat !== 'en_cours') throw new Error('Cet inventaire est terminé ou supprimé.');
    const g = JSON.parse(JSON.stringify(groupesDe(x))); const nom = String(rayon || '').trim().toUpperCase();
    if (!nom) throw new Error('Nom du rayon vide.');
    if (ajout) { if (g.some((y) => y[1].includes(nom))) throw new Error(`Le rayon ${nom} existe déjà.`); let gr = g.find((y) => y[0] === groupe); if (!gr) { gr = [groupe || 'Autre', []]; g.push(gr); } gr[1].push(nom); }
    else { if (x.lignes.some((l) => l.rayons && vu(l.rayons[nom]))) throw new Error(`Des articles sont comptés dans le rayon ${nom} : retirez-les d’abord.`);
      g.forEach((y) => { y[1] = y[1].filter((r) => r !== nom); }); x.rayons_finis = (x.rayons_finis || []).filter((r) => r !== nom); }
    x.rayons_liste = g.filter((y) => y[1].length || y[0] === groupe); D.toucher(x);
  }
  function appliquerRayonFini(db, invId, rayon, fini) { const x = inv(db, invId); if (!x) return;
    const l = new Set(x.rayons_finis || []); if (fini) l.add(rayon); else { l.delete(rayon); oublierStock(x, [rayon]); } x.rayons_finis = [...l]; D.toucher(x); }

  // ---------- rayon validé = stock mis à jour (23/12/2026) ----------
  // Demande : « quand on valide un rayon et qu'il passe au vert, affiche un message : voulez-vous vraiment valider le rayon et
  // mettre à jour le stock, car entre-temps on a eu des commandes ; tous les rayons terminés peuvent changer de stock, par
  // contre ceux qui sont ouverts attendent d'être validés ». Même calcul que « Finir » : stock = compté + ce que les documents
  // ont fait bouger depuis le comptage (livraisons, réceptions, retours, avoirs : compteurs p.flux − l.fc), jamais sous 0.
  // Les corrections à la main faites après le comptage ne s'ajoutent PAS (0.4.321) : dans la vraie base, un article à 0 dans le
  // logiciel mais déjà compté en rayon était remis à +1 ou +2 juste avant sa livraison ; l'ajouter le compterait deux fois.
  // Un article compté dans plusieurs rayons attend que TOUS ces rayons soient validés (sinon son stock serait trop bas).
  // Le stock est ramené à cette valeur : valider deux fois, rouvrir puis revalider ou « Finir » ne changent rien de plus.
  // p.inv_fait = { inv, ajuste } : total déjà corrigé par cet inventaire (écrit avec le stock), retiré de la photo si on recompte.
  // x.rayons_stock = { A01: date } : dernière mise à jour du stock par rayon (absent, ou comptage plus récent = à refaire).
  const dejaAjuste = (p, invId) => (p && p.inv_fait && p.inv_fait.inv === invId ? +p.inv_fait.ajuste || 0 : 0);
  const depuisComptage = (l, p) => { const a = l.fc || {}; const f = p.flux || {}; return D.arrondi(['commande', 'livraison', 'retour', 'avoir'].reduce((t, k) => t + (a[k] == null ? 0 : (+f[k] || 0) - (+a[k] || 0)), 0)); };
  const stockCible = (l, p) => Math.max(0, D.arrondi((+l.compte || 0) + depuisComptage(l, p)));
  const rayonsDe = (l) => Object.keys((l && l.rayons) || {}).filter((r) => vu(l.rayons[r]));
  function oublierStock(x, rs) { if (!x.rayons_stock || !rs.some((r) => x.rayons_stock[r])) return; const s = { ...x.rayons_stock }; rs.forEach((r) => delete s[r]); x.rayons_stock = s; }
  const aRevoir = (x, l, r) => { if (l) oublierStock(x, [...rayonsDe(l), ...(r ? [r] : [])]); };
  const rayonsAMettreAJour = (x) => { const st = x.rayons_stock || {}; const f = new Set(x.rayons_finis || []);
    return tousDe(x).filter((r) => f.has(r) && x.lignes.some((l) => l.rayons && vu(l.rayons[r]) && (!st[r] || (l.d || '') > st[r]))); };
  // Ce que la validation des rayons « cibles » change (db.produits = articles de ces rayons). Ne modifie rien.
  function prevoirStock(db, x, cibles) {
    const valides = new Set([...(x.rayons_finis || []), ...cibles]); const r = { nb: 0, justes: 0, attente: 0, bouge: 0, main: 0, change: [] };
    x.lignes.forEach((l) => {
      const rs = rayonsDe(l); if (!rs.some((y) => cibles.includes(y))) return; r.nb++;
      if (!rs.every((y) => valides.has(y))) { r.attente++; return; }
      const p = D.produit(db, l.produit); if (!p) return;
      const fait = dejaAjuste(p, x.id); const mv = depuisComptage(l, p); const avant = D.arrondi(+p.stock || 0); const apres = stockCible(l, p); const delta = D.arrondi(apres - avant);
      if (mv) r.bouge++; // livré ou reçu depuis le comptage
      if (D.arrondi(avant - fait - (+l.theo || 0) - mv)) r.main++; // autre changement (correction à la main…) : le comptage le remplace
      if (delta) r.change.push({ l, p, delta, avant, apres, ajuste: D.arrondi(fait + delta) }); else r.justes++;
    });
    return r;
  }
  function appliquerStock(db, x, cibles) {
    const r = prevoirStock(db, x, cibles);
    r.change.forEach((c) => {
      D.mouvement(db, c.p.id, c.delta, `Inventaire du ${x.nom}, rayon ${rayonsDe(c.l).join(', ')} validé (compté : ${nb(c.l.compte)}, attendu : ${nb(c.l.theo)})`, { nature: 'inventaire', doc: { type: 'inventaire', id: x.id } });
      c.p.inv_fait = { inv: x.id, ajuste: c.ajuste };
    });
    return r;
  }
  // quand = heure prise AVANT la lecture des comptages : un article compté pendant la validation reste « à mettre à jour ».
  function marquerRayons(db, invId, cibles, quand, n) {
    const x = inv(db, invId); if (!x || x.etat !== 'en_cours') throw new Error('Cet inventaire est terminé ou supprimé.');
    x.rayons_finis = [...new Set([...(x.rayons_finis || []), ...cibles])]; x.rayons_stock = { ...(x.rayons_stock || {}), ...Object.fromEntries(cibles.map((c) => [c, quand])) };
    D.toucher(x); D.evt(db, `Inventaire du ${x.nom} : rayon ${cibles.join(', ')} validé, stock de ${nb(n)} article(s) mis à jour`, { objet: { type: 'inventaire', id: x.id } });
  }
  // Validation article par article sur le serveur (téléphone / tablette, qui n'ont pas tout le catalogue en mémoire).
  // o = { crm() : dernière version du CRM, lire(ids) → [{ p, v }], ecrire(p, v) → false si la fiche a changé depuis la
  // lecture (vente au même instant) : elle est relue et recalculée, modifier(fn) }.
  async function validerParFiche(o, invId, cibles, lignes, quand) {
    const x0 = inv(await o.crm(), invId); if (!x0 || x0.etat !== 'en_cours') throw new Error('Cet inventaire est terminé ou supprimé.');
    const x = { ...x0, lignes: lignes || x0.lignes }; const total = { nb: 0, justes: 0, attente: 0, bouge: 0, main: 0, change: [] }; const mvs = []; let err = null;
    const file = x.lignes.filter((l) => rayonsDe(l).some((r) => cibles.includes(r)));
    const fiches = new Map((await o.lire(file.map((l) => l.produit))).map((f) => [f.p.id, f]));
    const traiter = async (l) => {
      for (let essai = 0; essai < 6; essai++) {
        const f = essai ? (await o.lire([l.produit]))[0] : fiches.get(l.produit);
        const db = { produits: f ? [f.p] : [], mouvements: [] }; const r = appliquerStock(db, { ...x, lignes: [l] }, cibles);
        if (r.change.length && !(await o.ecrire(f.p, f.v))) continue;
        ['nb', 'justes', 'attente', 'bouge', 'main'].forEach((k) => { total[k] += r[k]; }); total.change.push(...r.change); mvs.push(...db.mouvements); return;
      }
      throw new Error(`${l.ref} change en ce moment sur un autre poste, réessayez`);
    };
    await Promise.all(Array.from({ length: 6 }, async () => { while (file.length && !err) { try { await traiter(file.shift()); } catch (e) { err = err || e; } } }));
    // Arrêt en route : les articles déjà corrigés gardent leur mouvement ; le rayon n'est pas validé et peut être relancé.
    if (!err || mvs.length) await o.modifier((db) => {
      if (!Array.isArray(db.mouvements)) db.mouvements = []; const la = new Set(db.mouvements.map((m) => m.id));
      db.mouvements.unshift(...mvs.filter((m) => !la.has(m.id))); if (db.mouvements.length > 500) db.mouvements.length = 500;
      if (!err) marquerRayons(db, invId, cibles, quand, total.change.length);
    });
    if (err) throw err;
    return total;
  }
  function appliquerSuppression(db, invId) { const x = inv(db, invId); if (!x) return; db.inventaires = invs(db).filter((y) => y.id !== invId); D.evt(db, `Inventaire du ${x.nom} supprimé`); }
  // Déplacer un article compté vers un autre rayon / étage (18/12/2026, demande : « sur l'inventaire mets-moi une option pour
  // bouger les articles sur un autre rayon, et pareil pour les étages »). Toute la quantité comptée à cet endroit part à la
  // destination (ajoutée à ce qui y est déjà compté) ; le total de l'article ne change pas. e1 = 0 : comptage « sans étage ».
  // quand : rang de l'article à droite des autres à la destination (déplacement d'un étage entier : même ordre qu'avant).
  function appliquerDeplacement(db, invId, produitId, r1, e1, r2, e2, quand) {
    const x = inv(db, invId); if (!x || x.etat !== 'en_cours') throw new Error('Cet inventaire est terminé ou supprimé.');
    const l = x.lignes.find((y) => y.produit === produitId); if (!l || !l.rayons || !vu(l.rayons[r1])) throw new Error('Article pas compté à cet endroit (déjà déplacé ?).');
    r2 = String(r2 || '').trim().toUpperCase(); e2 = Math.max(1, Math.round(+e2 || 1));
    if (!tousDe(x).includes(r2)) throw new Error(`Le rayon ${r2} n’existe pas dans cet inventaire.`);
    if (e2 > etagesDe(x, r2)) throw new Error(`Le rayon ${r2} n’a que ${etagesDe(x, r2)} étage(s).`);
    const s1 = +e1 > 0 ? String(e1) : ''; const s2 = String(e2);
    if (r1 === r2 && s1 === s2) throw new Error('Choisissez un autre rayon ou un autre étage.');
    let q;
    if (s1) { if (!(l.places && l.places[r1] && vu(l.places[r1][s1]))) throw new Error('Article pas compté à cet étage (déjà déplacé ?).');
      q = +l.places[r1][s1]; delete l.places[r1][s1]; if (l.pos) delete l.pos[r1 + '|' + s1]; oublierOrdre(l, r1, s1);
      l.rayons[r1] = somme(l.places[r1]); if (!aCles(l.places[r1])) { delete l.rayons[r1]; delete l.places[r1]; }
    } else { // compté dans le rayon avant les étages
      const dansEt = l.places && l.places[r1] ? somme(l.places[r1]) : 0; q = D.arrondi((+l.rayons[r1] || 0) - dansEt);
      const aEt = !!(l.places && aCles(l.places[r1]));
      if (aEt && !(q > 0)) throw new Error('Rien à déplacer.'); if (q < 0) q = 0;
      if (aEt) l.rayons[r1] = dansEt; else { delete l.rayons[r1]; if (l.places) delete l.places[r1]; }
    }
    if (!l.places) l.places = {};
    if (!l.places[r2]) l.places[r2] = +l.rayons[r2] > 0 ? { 1: +l.rayons[r2] } : {};
    l.places[r2][s2] = D.arrondi((+l.places[r2][s2] || 0) + q);
    if (!l.pos) l.pos = {}; l.pos[r2 + '|' + s2] = quand || D.maintenant(); oublierOrdre(l, r2, s2); // déplacé = posé à droite des autres
    l.rayons[r2] = somme(l.places[r2]); l.compte = somme(l.rayons); aRevoir(x, l, r1);
    D.toucher(x); return { qte: q, ligne: l };
  }
  // Tout un étage (ou les articles « sans étage » : e1 = 0) vers un autre rayon / étage, dans le même ordre.
  function appliquerDeplacementEtage(db, invId, r1, e1, r2, e2) {
    const x = inv(db, invId); if (!x) throw new Error('Inventaire introuvable.');
    const ls = +e1 > 0 ? articlesEtage(x, r1, String(e1)) : x.lignes.filter((l) => l.rayons && vu(l.rayons[r1]) && !(l.places && aCles(l.places[r1])));
    if (!ls.length) throw new Error('Rien à déplacer à cet étage.');
    const t0 = Date.now(); ls.map((l) => l.produit).forEach((pid, i) => appliquerDeplacement(db, invId, pid, r1, e1, r2, e2, new Date(t0 + i).toISOString()));
    return ls.length;
  }
  // Articles d'un étage, de gauche à droite (ordre de saisie à cet étage : la dernière saisie à la fin, 18/12/2026).
  const articlesEtage = (x, r, e) => x.lignes.filter((l) => l.places && l.places[r] && vu(l.places[r][e]))
    .sort((a, b) => rang(a, r, e) - rang(b, r, e) || rangSaisie(a, r, e).localeCompare(rangSaisie(b, r, e)));
  // Article compté à un seul endroit : sa dernière saisie (l.d) — corrige aussi les comptages faits avant le 18/12/2026, rangés
  // à leur 1re saisie. Sinon : dernière saisie à cet étage (l.pos).
  const rangSaisie = (l, r, e) => { const seul = Object.keys(l.rayons || {}).filter((k) => vu(l.rayons[k])).length === 1 && Object.keys((l.places || {})[r] || {}).filter((k) => vu(l.places[r][k])).length === 1;
    const p = (l.pos || {})[r + '|' + e]; return String(seul ? (p && p > (l.d || '') ? p : l.d || p || '') : p || l.d || ''); };
  // Ordre choisi à la main (23/12/2026, demande : « en restant appuyé sur un produit je peux le déplacer où je veux dans l'étage ») :
  // ligne.ordre = { 'A01|1': rang }, même échelle que la date de saisie (ms). Un article rangé à la main garde sa place même s'il
  // est recompté ; un nouvel article (sans ordre) arrive à la fin.
  const rang = (l, r, e) => { const o = (l.ordre || {})[r + '|' + e]; return vu(o) ? +o : Date.parse(rangSaisie(l, r, e)) || 0; };
  const oublierOrdre = (l, r, e) => { if (l.ordre) { delete l.ordre[r + '|' + e]; if (!aCles(l.ordre)) delete l.ordre; } };
  // Pose l'article juste après « apres », sinon juste avant « avant » (articles voisins à l'écran), sinon à la fin de l'étage.
  // Les quantités, le stock et les rayons validés ne changent pas. Seules les lignes dont le rang change sont modifiées.
  function appliquerOrdre(db, invId, r, e, produitId, apres, avant) {
    const x = inv(db, invId); if (!x || x.etat !== 'en_cours') throw new Error('Cet inventaire est terminé ou supprimé.');
    const ls = articlesEtage(x, r, String(e)); const l = ls.find((y) => y.produit === produitId);
    if (!l) throw new Error('Article pas compté à cet étage (déjà déplacé ?).');
    const reste = ls.filter((y) => y !== l); const ia = reste.findIndex((y) => y.produit === apres); const iv = reste.findIndex((y) => y.produit === avant);
    const i = ia >= 0 ? ia + 1 : iv >= 0 ? iv : reste.length; const suite = [...reste.slice(0, i), l, ...reste.slice(i)];
    const rangs = suite.map((y) => rang(y, r, e)); const g = i > 0 ? rangs[i - 1] : null; const d = i < reste.length ? rangs[i + 1] : null;
    if (ls.length > 1) rangs[i] = g == null ? d - 1000 : d == null ? g + 1 : (g + d) / 2;
    // Rangs égaux ou trop serrés : tout l'étage est renuméroté, en finissant au plus grand rang connu.
    if (rangs.some((v, k) => k && v - rangs[k - 1] < 0.01)) { const fin = Math.max(...rangs); rangs.forEach((_, k) => { rangs[k] = fin - (rangs.length - 1 - k) * 1000; }); }
    suite.forEach((y, k) => { const c = r + '|' + e; if (!y.ordre || y.ordre[c] !== rangs[k]) y.ordre = { ...(y.ordre || {}), [c]: rangs[k] }; });
    D.toucher(x); return suite.map((y) => y.produit);
  }
  const casePos = (x, r, e, pid) => Math.max(1, articlesEtage(x, r, String(e)).findIndex((l) => l.produit === pid) + 1);
  // db.produits doit contenir les articles comptés (ils sont modifiés : stock, flux, inv).
  function finir(db, x) {
    if (!Array.isArray(db.mouvements)) db.mouvements = []; if (!Array.isArray(db.evenements)) db.evenements = [];
    const quand = D.maintenant();
    x.lignes.forEach((l) => {
      Object.assign(l, analyser(db, l));
      const p = D.produit(db, l.produit); if (!p) return;
      const reste = D.arrondi(stockCible(l, p) - (+p.stock || 0)); delete p.inv_fait; // rayon déjà validé : plus rien à corriger
      if (reste) D.mouvement(db, p.id, reste, `Inventaire du ${x.nom} (compté : ${nb(l.compte)}, attendu : ${nb(l.theo)})`, { nature: 'inventaire', doc: { type: 'inventaire', id: x.id } });
      l.ajuste = l.ecart;
      // Stock 3D (15/12/2026, « à la fin, toutes les données de l'inventaire iront se synchroniser sur le stock en 3D avec les
      // noms des rayons ») : emplacements de l'article remplacés par les rayons où il a été compté (quantité par rayon).
      if (l.rayons) { const em = Object.entries(l.rayons).filter(([r, n]) => r !== '—' && +n > 0).flatMap(([r, n]) => {
          const pl = l.places && l.places[r]; const et = pl ? Object.entries(pl).filter(([, q]) => +q > 0) : [];
          return et.length ? et.map(([e, q]) => ({ rayon: r, niveau: +e, case: casePos(x, r, e, l.produit), qte: D.arrondi(+q) })) : [{ rayon: r, niveau: 1, case: 1, qte: D.arrondi(+n) }]; });
        if (em.length) p.emplacements3d = em; }
      p.inv = { date: quand, compte: D.arrondi(+p.stock || 0), flux: { ...(p.flux || {}) }, inventaire: x.id }; D.toucher(p);
    });
    x.etat = 'fini'; x.fini = quand; x.fini_par = D.MOI;
    const b = bilan(db, x); delete b.lignes; x.bilan = b; D.toucher(x);
    D.evt(db, `Inventaire du ${x.nom} terminé : pertes ${D.euros(b.val_pertes)}, surplus ${D.euros(b.val_surplus)}`, { objet: { type: 'inventaire', id: x.id } });
  }

  // Article introuvable pendant l'inventaire → ajouté au catalogue (18/12/2026, demande : « dans l'inventaire si on trouve pas un
  // produit, mets une option de rajouter cette référence au catalogue, avec son nom, réf, code-barres »). Fiche minimale, notée
  // « à compléter » (prix, fournisseur, famille) ; même fiche sur PC et tablette (source.creerProduit).
  function produitInventaire(c, invNom) {
    const ref = String(c.ref || '').trim(); const libelle = String(c.libelle || '').trim(); const cb = String(c.code_barres || '').replace(/\s/g, '');
    if (!libelle) throw new Error('Indiquez le nom de l’article.');
    if (!ref) throw new Error('Indiquez la référence.');
    if (cb && !/^\d{8,14}$/.test(cb)) throw new Error('Code-barres attendu : 8 à 14 chiffres (EAN), ou laissez vide.');
    // 18/12/2026 (0.4.269, demande : « faut rajouter le fournisseur avec la même barre de recherche des tiers fournisseurs ») :
    // fournisseur obligatoire, prix d'achat à compléter (pu 0) comme une ligne « Prix d'achat » de la fiche produit.
    if (!c.fournisseur) throw new Error('Choisissez le fournisseur dans la liste.');
    const q = D.maintenant();
    return { id: D.id('p'), ref, libelle, code_barres: cb, marque: '', categorie: '', souscat: '', soussouscat: '', en_vente: true, en_achat: true,
      description: '', utilisation: '', avantages: '', donnees_techniques: '', url: '', image: '', galerie: [], certifs: [], entrepot: 'Magasin', poids: 0, alerte: 0, optimal: 0,
      prix: [0, 0, 0, 0], remise_max: null, remises_qte: [], prix_min: 0, pmp: 0, tva: D.TVA, tva_achat: D.TVA, stock: 0, fournisseurs: [{ tiers: c.fournisseur, ref: String(c.ref_fourn || '').trim(), qte_min: 1, pu: 0, remise: 0, delai: 0, depuis: D.auj() }], historique: [],
      cpt_vente: '707100', cpt_achat: '607100', a_completer: 'inventaire', cree: q, modifie: q,
      note: `Créé pendant l’inventaire du ${invNom || ''} par ${D.MOI || ''} : prix d’achat, prix de vente et famille à compléter.` };
  }


  // ---------- compte rendu (23/12/2026) ----------
  // Demande : « un résumé (compte rendu) des références qui ont été comptées, avec un filtre de ceux qui n'ont pas de nom, de
  // référence, de code-barres et de photo ; un filtre produit à variantes et produit à vente par boîtage ; le projet n'est pas
  // fini, tu remettras à jour le résumé une fois fini ». Calculé sur les fiches du moment (rien d'enregistré) : toujours à jour,
  // pendant le comptage et après la fin. Même règles dans infra/vps/actions/resume-inventaire.sh.
  const MANQUES = [['nom', 'Sans nom', 'nom'], ['ref', 'Sans référence', 'référence'], ['cb', 'Sans code-barres', 'code-barres'], ['photo', 'Sans photo', 'photo']];
  // Un lien Google Drive est une page, pas une image : la fiche compte comme « sans photo » (24/12/2026).
  const estImage = (u) => typeof u === 'string' && /^(data:image|https?:)/.test(u) && !/^https?:\/\/(drive|docs)\.google\.com\//i.test(u);
  const imageDe = (db, p) => { const m = p.modele_id && D.modele(db, p.modele_id); return [p.image, m && D.imageVariante(m, p), ...(Array.isArray(p.galerie) ? p.galerie : []), ...((m && m.galerie) || [])].find(estImage) || ''; };
  const manquesDe = (db, p) => { const ref = String(p.ref || '').trim(); const nom = String(p.libelle || '').trim();
    return [(!nom || norm(nom) === norm(ref)) && 'nom', !ref && 'ref', !String(p.code_barres || '').trim() && 'cb', !imageDe(db, p) && 'photo'].filter(Boolean); };
  // Trouvailles à contrôler (23/12/2026, demande : « trouve les éléments manquants… juste à la fin je vais devoir vérifier / contrôler ») :
  // p.photo_proposee = { url, page, source, note, le } (même champ que « Photos non validées » du catalogue) et
  // p.code_barres_propose = { code, page, source, le }. Rien n'est sur la fiche tant que personne n'a validé.
  const propositionsDe = (db, p) => [
    p.photo_proposee && estImage(p.photo_proposee.url) && !imageDe(db, p) && !D.photoAutreMarque(p, p.photo_proposee) && { k: 'photo', v: p.photo_proposee.url, ...p.photo_proposee },
    p.code_barres_propose && p.code_barres_propose.code && !String(p.code_barres || '').trim() && { k: 'cb', v: String(p.code_barres_propose.code), ...p.code_barres_propose }].filter(Boolean);
  // ---------- prix (24/12/2026) ----------
  // Demande : « dans le compte rendu, tous les produits sans prix d'achat et de vente, sans prix moyen, et avec ».
  // pa = prix qui sert à la valeur du stock (prix moyen, sinon meilleur prix fournisseur : D.prixRevient). pmp = prix moyen seul.
  // Prix provisoires d'un import (achat 1 900 €, vente 2 000 €, posés quand le tarif n'est pas connu) : comptés comme absents.
  // À vérifier : prix provisoire, vente sous l'achat, ou vente à plus de 20 fois l'achat (achats saisis à 0,01 €).
  function prixDe(p) {
    const pv0 = (p.prix && +p.prix[0]) || 0; const provisoire = pv0 === 2000 && (p.fournisseurs || []).some((y) => +y.pu === 1900);
    const pmp = +p.pmp > 0 ? +p.pmp : 0; const pv = provisoire ? 0 : pv0;
    const pa = D.prixRevient(provisoire ? { ...p, fournisseurs: p.fournisseurs.filter((y) => +y.pu !== 1900) } : p);
    return { pa, pmp, pv, douteux: provisoire || (pa > 0 && pv > 0 && (pv < pa || pv > 20 * pa)) };
  }
  const PRIX = [['avec-pa', 'Avec prix d’achat', (r) => r.pa > 0], ['sans-pa', 'Sans prix d’achat', (r) => !(r.pa > 0)], ['avec-pv', 'Avec prix de vente', (r) => r.pv > 0], ['sans-pv', 'Sans prix de vente', (r) => !(r.pv > 0)],
    ['avec-pmp', 'Avec prix moyen', (r) => r.pmp > 0], ['sans-pmp', 'Sans prix moyen', (r) => !(r.pmp > 0)], ['douteux', 'Prix à vérifier', (r) => r.douteux]];
  function resume(db, x, produits) {
    const fiches = new Map((produits || []).map((p) => [p.id, p])); const ordre = new Map(tousDe(x).map((r, i) => [r, i]));
    const lignes = (x.lignes || []).map((l) => { const p = fiches.get(l.produit); const f = p || { ref: l.ref, libelle: l.libelle, code_barres: l.code_barres }; const rayons = rayonsDe(l);
      return { l, p: p || null, id: l.produit, ref: String(f.ref || '').trim(), nom: String(f.libelle || '').trim(), cb: String(f.code_barres || '').trim(), marque: f.marque || '', image: imageDe(db, f), rayons,
        rang: Math.min(...rayons.map((r) => (ordre.has(r) ? ordre.get(r) : 998)), 999), manque: manquesDe(db, f), prop: p ? propositionsDe(db, p) : [], variante: !!(f.modele_id || String(f.modele || '').trim()), boitage: D.boitageVente(f), ...prixDe(f) }; })
      .sort((a, b) => a.rang - b.rang || String(a.l.d).localeCompare(String(b.l.d)));
    return { lignes, nb: lignes.length, complets: lignes.filter((r) => !r.manque.length).length };
  }
  // f.prix = '' ou une clé de PRIX.
  // f = { manque: '' | controler | complet | incomplet | nom | ref | cb | photo, type: '' | variante | boitage, rayon, q } ; sauf = filtre ignoré (compteurs).
  function filtrerResume(lignes, f, sauf) {
    const mots = sansAccent(f.q).split(/\s+/).filter(Boolean); const m = sauf === 'manque' ? '' : f.manque; const t = sauf === 'type' ? '' : f.type; const px = sauf === 'prix' ? null : PRIX.find((y) => y[0] === f.prix); const ry = sauf === 'rayon' ? '' : f.rayon;
    return lignes.filter((r) => (!m || (m === 'controler' ? r.prop.length : m === 'complet' ? !r.manque.length : m === 'incomplet' ? r.manque.length : r.manque.includes(m)))
      && (!t || (t === 'variante' ? r.variante : r.boitage)) && (!px || px[2](r)) && (!ry || r.rayons.includes(ry)) && (!f.cat || ((r.p && r.p.categorie) || '-') === f.cat)
      && (!mots.length || (() => { const txt = sansAccent(`${r.ref} ${r.nom} ${r.marque} ${r.cb}`); return mots.every((k) => txt.includes(k)); })()));
  }
  // Complète une fiche depuis le compte rendu : seulement ce qui manque encore (rien d'écrasé si un collègue l'a rempli avant).
  function completerFiche(db, p, c) {
    const manque = manquesDe(db, p); const mis = [];
    const cb = String(c.code_barres || '').replace(/\s/g, ''); if (cb && !/^\d{8,14}$/.test(cb)) throw new Error('Code-barres attendu : 8 à 14 chiffres (EAN).');
    if (c.image && !estImage(c.image)) throw new Error('Photo attendue : une image ou un lien qui commence par https://');
    const poser = (k, champ, v) => { v = String(v || '').trim(); if (v && manque.includes(k)) { p[champ] = v; mis.push(k); } };
    poser('nom', 'libelle', c.libelle); poser('ref', 'ref', c.ref); poser('cb', 'code_barres', cb); poser('photo', 'image', c.image);
    if (mis.includes('photo') && p.modele_id) p.image_perso = true; // photo propre à cette variante (voir D.imageVariante)
    if (!mis.length) throw new Error('fiche déjà complétée depuis un autre appareil');
    if (mis.includes('photo') && p.photo_proposee) solder(p, 'photo', p.photo_proposee.url === p.image);
    if (mis.includes('cb') && p.code_barres_propose) solder(p, 'cb', p.code_barres_propose.code === p.code_barres);
    D.toucher(p); return mis;
  }
  // La proposition sort de la fiche ; on garde qui a répondu, quand, et d'où elle venait.
  function solder(p, k, ok) {
    const [champ, note] = k === 'photo' ? ['photo_proposee', 'photo_verifiee'] : ['code_barres_propose', 'code_barres_verifie']; const x = p[champ];
    p[note] = { etat: ok ? 'oui' : 'non', le: new Date().toISOString(), par: D.MOI || '', source: x.page || x.url || '' }; delete p[champ];
  }
  // Réponse à une proposition (k = photo | cb). vu = la photo ou le code affiché : on n'enregistre que ce que la personne a regardé.
  function controlerFiche(db, p, k, ok, vu) {
    const x = propositionsDe(db, p).find((y) => y.k === k); if (!x || x.v !== vu) throw new Error('déjà contrôlé depuis un autre appareil');
    if (ok && k === 'photo') { p.image = x.v; if (p.modele_id) p.image_perso = true; } else if (ok) p.code_barres = x.v;
    solder(p, k, ok); D.toucher(p); return p;
  }
  // Photo prise sur place ou choisie : 600 px au plus, JPEG sur fond blanc (comme les fiches du CRM).
  const lirePhoto = (fichier) => new Promise((ok, ko) => {
    if (!fichier || !/^image\//.test(fichier.type)) { ko(new Error('Choisissez une image (JPG ou PNG).')); return; }
    const u = URL.createObjectURL(fichier); const i = new Image(); const fin = () => URL.revokeObjectURL(u);
    i.onerror = () => { fin(); ko(new Error('Image illisible : essayez en JPG ou PNG.')); };
    i.onload = () => { const k = Math.min(1, 600 / Math.max(i.width, i.height)); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(i.width * k)); c.height = Math.max(1, Math.round(i.height * k));
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height); fin(); ok(c.toDataURL('image/jpeg', 0.85)); };
    i.src = u; });

  // ---------- comptages dans la table inventaire_lignes (18/12/2026) ----------
  // Demande : « quand on est 3 sur l'inventaire ça bug, on n'est même pas sur les mêmes rayons » puis « tant qu'on n'enregistre
  // pas la même chose ça passe ; c'est un seul inventaire commun à tous ». Avant : chaque scan relisait et renvoyait TOUT le CRM
  // (crm.json ≈ 1,6 Mo) → à plusieurs, les envois se croisaient. Maintenant (inventaire en cours avec x.table = true) chaque
  // article compté = UNE ligne de public.inventaire_lignes (supabase/inventaire-lignes.sql) : un scan n'envoie que cette ligne.
  // Deux personnes sur des articles différents : rien ne se croise. Sur le même article au même instant : n° de version →
  // le second relit la ligne et refait son comptage par-dessus (rien de perdu). crm.json garde l'inventaire lui-même (nom,
  // rayons, étages…), avec lignes: [] ; à « Finir », les lignes y sont recopiées (x.table = false) et l'analyse reste la même.
  // Un inventaire en cours créé avant est passé dans la table au 1er enregistrement (lignes recopiées, aucune perdue).
  // avecTable(source, sb) enveloppe la source (PC ou téléphone) : mêmes écrans, mêmes fonctions « appliquer ».
  const TL = { cache: new Map(), ecoutes: new Set(), canal: null, sb: null, minuterie: null };
  const enTable = (x) => !!(x && x.etat === 'en_cours' && x.table === true);
  const aMigrer = (x) => !!(x && x.etat === 'en_cours' && x.table == null);
  const cacheDe = (id) => { let c = TL.cache.get(id); if (!c) TL.cache.set(id, (c = { l: new Map(), depuis: null, pret: false })); return c; };
  const prevenir = () => TL.ecoutes.forEach((f) => { try { if (f() === false) TL.ecoutes.delete(f); } catch { TL.ecoutes.delete(f); } });
  // Un article retiré RESTE dans la table (supprime = true) : on garde son n° de version, sinon le recompter essayait de créer
  // une ligne déjà existante et finissait toujours par « un autre poste modifie le même article » (22/12/2026).
  const poser = (id, row) => { const c = cacheDe(id), cur = c.l.get(row.produit); if (cur && cur.version > row.version) return false;
    c.l.set(row.produit, { data: row.data, version: row.version, supprime: !!row.supprime }); return true; };
  // Lignes de la table + lignes encore dans crm.json (écrites par un téléphone pas encore mis à jour) pour un article absent.
  const lignesDe = (x) => { const c = cacheDe(x.id), out = [...c.l.values()].filter((r) => !r.supprime).map((r) => r.data);
    (x.lignes || []).forEach((l) => { const r = l && c.l.get(l.produit); if (l && (!r || r.supprime)) out.push(l); }); return out; };
  async function lireTable(sb, id, tout) {
    const c = cacheDe(id); const depuis = tout ? null : c.depuis; let max = c.depuis, n = 0;
    for (let de = 0; ; de += 1000) {
      let q = sb.from('inventaire_lignes').select('produit,data,version,supprime,modifie').eq('inv_id', id);
      if (depuis) q = q.gte('modifie', depuis);
      const { data, error } = await q.order('modifie').range(de, de + 999); if (error) throw new Error(error.message);
      (data || []).forEach((r) => { if (poser(id, r)) n++; if (!max || r.modifie > max) max = r.modifie; });
      if (!data || data.length < 1000) break;
    }
    if (max) c.depuis = new Date(new Date(max).getTime() - 5000).toISOString(); c.pret = true; return n;
  }
  function ecouterTable(sb) {
    if (TL.canal || !sb || !sb.channel) return;
    try { TL.canal = sb.channel('inventaire-lignes').on('postgres_changes', { event: '*', schema: 'public', table: 'inventaire_lignes' }, (m) => {
      const r = m && m.new; if (r && r.inv_id && r.produit && poser(r.inv_id, r)) prevenir(); }).subscribe(); } catch { TL.canal = null; }
  }
  function avecTable(src, sb) {
    if (!sb || !sb.from) return src;
    TL.sb = sb; ecouterTable(sb);
    const vue = () => { const db = src.db(); if (!db || !Array.isArray(db.inventaires) || !db.inventaires.some(enTable)) return db;
      db.inventaires.filter(enTable).forEach((x) => { const c = cacheDe(x.id); if (!c.pret && !c.charge) { c.charge = lireTable(sb, x.id, true).then(() => prevenir(), () => {}).finally(() => { c.charge = null; }); } });
      return { ...db, inventaires: db.inventaires.map((x) => (enTable(x) ? { ...x, lignes: lignesDe(x) } : x)) }; };
    // Ligne refusée : relue telle qu'elle est sur le serveur, même si ce poste croyait avoir une version plus récente.
    const relireLigne = async (id, pid) => { const { data, error } = await sb.from('inventaire_lignes').select('produit,data,version,supprime,modifie').eq('inv_id', id).eq('produit', pid).range(0, 0);
      if (error) throw new Error(error.message); cacheDe(id).l.delete(pid); if (data && data.length) poser(id, data[0]); };
    // Écrit les lignes changées (n° de version) ; false = une ligne a changé entre-temps sur un autre poste.
    const ecrire = async (id, avant, apres) => { const moi = D.MOI || ''; let ok = true;
      const pids = new Set([...avant.keys(), ...apres.keys()]);
      await Promise.all([...pids].map(async (pid) => {
        const a = avant.get(pid), b = apres.get(pid); if (a && b && a.json === b.json) return;
        const cur = cacheDe(id).l.get(pid); const v = cur ? cur.version : 0;
        if (!b && (!cur || cur.supprime)) return;
        let r;
        if (cur) r = await sb.from('inventaire_lignes').update({ data: b ? b.data : cur.data, supprime: !b, version: v + 1, par: moi }).eq('inv_id', id).eq('produit', pid).eq('version', v).select('produit,data,version,supprime,modifie');
        else r = await sb.from('inventaire_lignes').insert({ inv_id: id, produit: pid, data: b.data, version: 1, par: moi }).select('produit,data,version,supprime,modifie');
        if (r.error) { if (r.error.code === '23505') { await relireLigne(id, pid); ok = false; return; } throw new Error(r.error.message); }
        if (!r.data || !r.data.length) { await relireLigne(id, pid); ok = false; return; }
        poser(id, r.data[0]);
      }));
      return ok; };
    const carte = (ls) => new Map((ls || []).filter((l) => l && l.produit).map((l) => [l.produit, { data: l, json: JSON.stringify(l) }]));
    const sansLignes = (x) => { const { lignes, modifie, ...m } = x || {}; return JSON.stringify(m); };
    // Inventaire en cours d'avant : ses lignes passent dans la table, puis crm.json le marque table = true (lignes: []).
    async function migrer() {
      const db0 = src.db(); const xs = (db0 && db0.inventaires || []).filter(aMigrer); if (!xs.length) return;
      const copier = async (x, ls) => { const rows = (ls || []).filter((l) => l && l.produit).map((l) => ({ inv_id: x.id, produit: l.produit, data: l, version: 1, par: D.MOI || '' }));
        for (let i = 0; i < rows.length; i += 500) { const { error } = await sb.from('inventaire_lignes').upsert(rows.slice(i, i + 500), { onConflict: 'inv_id,produit', ignoreDuplicates: true }); if (error) throw new Error(error.message); } };
      for (const x of xs) await copier(x, x.lignes);
      const vues = {};
      await src.modifier((db) => { (db.inventaires || []).filter(aMigrer).forEach((x) => { vues[x.id] = x.lignes || []; x.table = true; x.lignes = []; D.toucher(x); }); });
      for (const x of xs) { if (vues[x.id]) await copier(x, vues[x.id]); await lireTable(sb, x.id, true); }
    }
    // Lignes laissées dans crm.json par un téléphone pas encore mis à jour : recopiées dans la table (si l'article n'y est pas).
    async function absorber() {
      const db0 = src.db(); const xs = (db0 && db0.inventaires || []).filter((x) => enTable(x) && (x.lignes || []).length); if (!xs.length) return;
      for (const x of xs) { const rows = x.lignes.filter((l) => l && l.produit).map((l) => ({ inv_id: x.id, produit: l.produit, data: l, version: 1, par: l.par || '' }));
        const { error } = await sb.from('inventaire_lignes').upsert(rows, { onConflict: 'inv_id,produit', ignoreDuplicates: true }); if (error) throw new Error(error.message); }
      const pris = {}; await src.modifier((db) => { (db.inventaires || []).filter(enTable).forEach((x) => { if ((x.lignes || []).length) { pris[x.id] = x.lignes; x.lignes = []; D.toucher(x); } }); });
      for (const id of Object.keys(pris)) { const rows = pris[id].filter((l) => l && l.produit).map((l) => ({ inv_id: id, produit: l.produit, data: l, version: 1, par: l.par || '' }));
        if (rows.length) await sb.from('inventaire_lignes').upsert(rows, { onConflict: 'inv_id,produit', ignoreDuplicates: true }); await lireTable(sb, id); }
    }
    const modifier = async (fn) => {
      await migrer(); await absorber();
      for (let essai = 0; essai < 10; essai++) {
        if (essai) await new Promise((ok) => setTimeout(ok, 100 + Math.random() * 300 * essai));
        const db = src.db(); const xs = (db && db.inventaires || []).filter(enTable);
        await Promise.all(xs.map((x) => lireTable(sb, x.id)));
        const copies = new Map(); const avant = new Map();
        const leger = { ...db, evenements: [], mouvements: [], inventaires: db.inventaires.map((x) => { if (!enTable(x)) return x;
          const c = JSON.parse(JSON.stringify({ ...x, lignes: lignesDe(x) })); copies.set(x.id, { c, meta: sansLignes(x) }); avant.set(x.id, carte(c.lignes)); return c; }) };
        const ids0 = db.inventaires.map((x) => x.id).join();
        const r = fn(leger);
        const seulLignes = leger.inventaires.map((x) => x.id).join() === ids0 && !leger.evenements.length && !leger.mouvements.length
          && [...copies.values()].every(({ c, meta }) => sansLignes(c) === meta);
        if (!seulLignes) { // l'inventaire lui-même change (rayons, étages, suppression…) : crm.json comme avant, lignes à part
          const lignesAvant = new Map(); let res;
          res = await src.modifier((d) => { (d.inventaires || []).filter(enTable).forEach((x) => { const ls = JSON.parse(JSON.stringify(lignesDe(x))); lignesAvant.set(x.id, carte(ls)); x.lignes = ls; });
            const avantIds = new Set((d.inventaires || []).map((x) => x.id)); const r2 = fn(d);
            (d.inventaires || []).forEach((x) => { if (!avantIds.has(x.id) && x.etat === 'en_cours' && !(x.lignes || []).length && x.table == null) x.table = true; });
            (d.inventaires || []).filter(enTable).forEach((x) => { const ap = carte(x.lignes); lignesAvant.set(x.id, { av: lignesAvant.get(x.id) || new Map(), ap }); x.lignes = []; });
            return r2; });
          for (const [id, o] of lignesAvant) if (o && o.ap) await ecrire(id, o.av, o.ap);
          prevenir(); return res;
        }
        let ok = true; for (const [id, { c }] of copies) if (!(await ecrire(id, avant.get(id), carte(c.lignes)))) ok = false;
        if (ok) { prevenir(); return r; }
      }
      throw new Error('un autre poste modifie le même article en ce moment, réessayez');
    };
    return { ...src, db: vue, modifier,
      // Fin : les lignes de la table sont recopiées dans crm.json (table = false), puis la fin habituelle.
      finir: async (id) => { const x0 = (src.db().inventaires || []).find((y) => y.id === id);
        if (enTable(x0)) { await lireTable(sb, id, true); await src.modifier((d) => { const x = (d.inventaires || []).find((y) => y.id === id); if (enTable(x)) { x.lignes = JSON.parse(JSON.stringify(lignesDe(x))); x.table = false; D.toucher(x); } }); }
        return src.finir(id); },
      // Rayons validés : comptages relus en entier dans la table, puis stock corrigé par la source.
      validerRayons: async (id, cibles) => { const quand = D.maintenant(); await migrer(); await absorber(); if (enTable((src.db().inventaires || []).find((y) => y.id === id))) await lireTable(sb, id, true);
        const x = inv(vue(), id); if (!x) throw new Error('Inventaire introuvable.'); const r = await src.validerRayons(id, cibles, JSON.parse(JSON.stringify(x.lignes)), quand); prevenir(); return r; },
      ecouter: (f) => { TL.ecoutes.add(f);
        if (!TL.minuterie) TL.minuterie = setInterval(async () => { if (!TL.ecoutes.size) { clearInterval(TL.minuterie); TL.minuterie = null; return; }
          try { const db = src.db(); let n = 0; for (const x of (db && db.inventaires || []).filter(enTable)) n += await lireTable(sb, x.id); if (n) prevenir(); } catch { /* réseau */ } }, 8000); },
    };
  }

  // Source du logiciel PC : la base du CRM en mémoire (v.db, tous les produits), enregistrée par v.sauver() (js/erp-nuage.js).
  function sourcePC(v) {
    return avecTable(sourcePCBrute(v), D.inventaire && D.inventaire.sb);
  }
  function sourcePCBrute(v) {
    return {
      db: () => v.db,
      produits: async (ids) => { const u = new Set(ids); return v.db.produits.filter((p) => u.has(p.id)); }, // un seul parcours du catalogue
      chercher: async (q) => D.trouverArticle(v.db, q),
      suggestions: async (q) => D.suggestionsArticle(v.db, q),
      modifier: async (fn) => { const r = fn(v.db); v.sauver(); return r; },
      finir: async (id) => { const x = inv(v.db, id); finir(v.db, x); v.sauver(); return x; },
      validerRayons: async (id, cibles, lignes, quand = D.maintenant()) => { const x = inv(v.db, id); if (!x || x.etat !== 'en_cours') throw new Error('Cet inventaire est terminé ou supprimé.');
        if (!Array.isArray(v.db.mouvements)) v.db.mouvements = [];
        const r = appliquerStock(v.db, { ...x, lignes: lignes || x.lignes }, cibles); marquerRayons(v.db, id, cibles, quand, r.change.length); v.sauver(); return r; },
      // 18/12/2026 : article ajouté au catalogue depuis l'inventaire ; s'il existe déjà (même réf. ou code-barres) : { existe: p }
      creerProduit: async (c, invNom) => {
        const p = produitInventaire(c, invNom);
        const existe = v.db.produits.find((y) => norm(y.ref) === norm(p.ref) || (p.code_barres && String(y.code_barres || '').replace(/\s/g, '') === p.code_barres));
        if (existe) return { existe };
        D.toucher(p); v.db.produits.push(p);
        D.evt(v.db, `Produit ${p.ref} créé depuis l’inventaire du ${invNom || ''} (à compléter)`, { objet: { type: 'produit', id: p.id } }); v.sauver(); return { produit: p };
      },
      // 23/12/2026 : article sans prix d'achat → prix saisi dans l'analyse (il devient son prix moyen).
      prixAchat: async (id, pu) => { const p = D.produit(v.db, id); if (!p) throw new Error('article introuvable');
        D.fixerPmp(p, pu); D.evt(v.db, `Prix d’achat de ${p.ref} renseigné (${D.euros(pu)} HT, inventaire)`, { objet: { type: 'produit', id: p.id } }); v.sauver(); return p; },
      ouvrirFiche: v.aller ? (id) => v.aller(`produits/fiche/${id}`) : null,
      // 23/12/2026 : fiche complétée depuis le compte rendu (nom, référence, code-barres, photo manquants).
      completer: async (id, c) => { const p = D.produit(v.db, id); if (!p) throw new Error('article introuvable');
        const ref = norm(c.ref); const cb = String(c.code_barres || '').replace(/\s/g, '');
        const autre = (ref || cb) && v.db.produits.find((y) => y.id !== id && ((ref && norm(y.ref) === ref) || (cb && String(y.code_barres || '').replace(/\s/g, '') === cb)));
        if (autre) throw new Error(`${ref && norm(autre.ref) === ref ? 'cette référence' : 'ce code-barres'} est déjà celui de ${autre.ref} (${autre.libelle || ''})`);
        const mis = completerFiche(v.db, p, c); D.evt(v.db, `${p.ref} complété depuis l’inventaire : ${MANQUES.filter((m) => mis.includes(m[0])).map((m) => m[2]).join(', ')}`, { objet: { type: 'produit', id } }); v.sauver(); return p; },
      controler: async (id, k, ok, vu) => { const p = D.produit(v.db, id); if (!p) throw new Error('article introuvable');
        const autre = ok && k === 'cb' && v.db.produits.find((y) => y.id !== id && String(y.code_barres || '').replace(/\s/g, '') === vu); if (autre) throw new Error(`ce code-barres est déjà celui de ${autre.ref} (${autre.libelle || ''})`);
        controlerFiche(v.db, p, k, ok, vu); D.evt(v.db, `${k === 'photo' ? 'Photo' : 'Code-barres'} de ${p.ref} ${ok ? 'validé' : 'refusé'}${k === 'photo' ? 'e' : ''} (compte rendu d’inventaire)`, { objet: { type: 'produit', id } }); v.sauver(); return p; },
      // 15/12/2026 : code-barres scanné pendant l'inventaire, enregistré sur la fiche de l'article (s'il n'en avait pas)
      // 17/12/2026 : opt.remplacer = corriger un mauvais code-barres (toucher le code-barres d'une carte ou de l'article).
      codeBarres: async (p0, code, opt = {}) => {
        const p = D.produit(v.db, p0.id); if (!p) throw new Error('article introuvable');
        const ancien = String(p.code_barres || '').trim();
        if (ancien && !opt.remplacer) throw new Error(`cet article a déjà le code-barres ${p.code_barres}`);
        const autre = v.db.produits.find((y) => y.id !== p.id && String(y.code_barres || '').replace(/\s/g, '') === code);
        if (autre) throw new Error(`ce code-barres est déjà celui de ${autre.ref} (${autre.libelle || ''})`);
        p.code_barres = code; D.toucher(p); D.evt(v.db, ancien ? `Code-barres de ${p.ref} corrigé : ${ancien} → ${code} (inventaire)` : `Code-barres ${code} ajouté à ${p.ref} (inventaire)`, { objet: { type: 'produit', id: p.id } }); v.sauver(); return p;
      },
    };
  }

  // ---------- écrans (identiques PC / tablette) ----------
  // ctx = { source, notifier(texte), marque: 'CRM · Stock' | 'FMD' } ; navigation interne : data-inv-aller="liste|saisie/<id>|analyse/<id>".
  function fenetre(el, titre, texte, libOk, ok) {
    const f = document.createElement('div'); f.className = 'inv-modale';
    f.innerHTML = `<div class="inv-modale-boite" role="dialog" aria-modal="true"><h2>${esc(titre)}</h2><p>${texte}</p><div class="inv-actions"><button type="button" class="inv-btn-verre" data-non>Annuler</button><button type="button" class="inv-btn-metal" data-oui>${esc(libOk)}</button></div></div>`;
    const fermer = () => f.remove();
    f.addEventListener('click', (e) => { if (e.target === f || e.target.closest('[data-non]')) fermer(); else if (e.target.closest('[data-oui]')) { fermer(); ok(); } });
    el.appendChild(f); f.querySelector('[data-oui]').focus();
  }
  // Choix de la destination d'un déplacement : rayon (par groupe) puis étage. ok(rayon, étage) ; renvoie false = rester ouvert.
  function fenetreDeplacer(el, x, titre, texte, r0, e0, ok) {
    const f = document.createElement('div'); f.className = 'inv-modale';
    const opts = groupesDe(x).map(([g, rs]) => `<optgroup label="${esc(g)}">${rs.map((r) => `<option value="${esc(r)}"${r === r0 ? ' selected' : ''}>${esc(r)}</option>`).join('')}</optgroup>`).join('');
    f.innerHTML = `<div class="inv-modale-boite" role="dialog" aria-modal="true"><h2>${esc(titre)}</h2><p>${texte}</p>
      <div class="inv-dep"><label>Rayon<select data-dep-r data-sans-recherche aria-label="Rayon de destination">${opts}</select></label><label>Étage<select data-dep-et data-sans-recherche aria-label="Étage de destination"></select></label></div>
      <div class="inv-actions"><button type="button" class="inv-btn-verre" data-non>Annuler</button><button type="button" class="inv-btn-metal" data-oui>⇄ Déplacer</button></div></div>`;
    const sr = f.querySelector('[data-dep-r]'); const se = f.querySelector('[data-dep-et]');
    const majE = (garde) => { const N = etagesDe(x, sr.value); se.innerHTML = Array.from({ length: N }, (_, k) => k + 1).map((e) => `<option value="${e}"${e === garde ? ' selected' : ''}>Étage ${e}${e === 1 && N > 1 ? ' (haut)' : e === N && N > 1 ? ' (bas)' : ''}</option>`).join(''); };
    majE(+e0 || 1); sr.addEventListener('change', () => majE(1));
    const fermer = () => f.remove();
    f.addEventListener('click', async (e) => { if (e.target === f || e.target.closest('[data-non]')) fermer();
      else if (e.target.closest('[data-oui]')) { const b = e.target.closest('[data-oui]'); b.disabled = true; const r = await ok(sr.value, +se.value); if (r === false) b.disabled = false; else fermer(); } });
    el.appendChild(f); sr.focus();
  }
  const retour = (dest = 'liste') => `<button type="button" class="inv-retour" data-inv-aller="${dest}" aria-label="Retour aux inventaires">‹</button>`;
  const pageVide = (t) => `<div class="inv"><div class="inv-entete">${retour()}<div><h1>Inventaire</h1></div></div><p class="inv-vide">${esc(t)}</p></div>`;

  function ecranListe(ctx) {
    if (ctx.accueil && D.inventaireAccueil) return D.inventaireAccueil(ctx); // logiciel PC : tableau de bord V4 (js/erp-inventaire-accueil.js)
    const db = ctx.source.db(); const tous = [...invs(db)].sort((a, b) => String(b.cree).localeCompare(String(a.cree)));
    const enCours = tous.filter((x) => x.etat === 'en_cours'); const finis = tous.filter((x) => x.etat === 'fini');
    const carte = (x) => { const b = x.etat === 'fini' ? x.bilan || {} : null;
      return `<button type="button" class="inv-carte" data-inv-aller="${x.etat === 'fini' ? 'analyse' : 'saisie'}/${esc(x.id)}">
        <span class="inv-carte-t"><b>Inventaire du ${esc(x.nom)}</b><span class="inv-pastille ${x.etat === 'fini' ? 'ok' : 'cours'}">${x.etat === 'fini' ? 'Terminé' : 'En cours'}</span></span>
        <span class="inv-carte-s">${nb(x.lignes.length)} article${x.lignes.length > 1 ? 's' : ''} compté${x.lignes.length > 1 ? 's' : ''} · créé par ${esc(x.par || '—')}${x.etat === 'fini' ? ` · terminé le ${D.jour(x.fini)}` : ''}</span>
        ${b ? `<span class="inv-carte-c"><span class="moins">Pertes ${D.euros(b.val_pertes)}</span><span class="plus">Surplus ${D.euros(b.val_surplus)}</span></span>` : ''}</button>`; };
    return { html: `<div class="inv">
      <div class="inv-entete"><div><small>${esc(ctx.marque || 'Stock')}</small><h1>Inventaire</h1></div></div>
      <button type="button" class="inv-gros" data-nouvel>＋ CRÉER UN NOUVEL INVENTAIRE</button>
      ${enCours.length ? `<h2 class="inv-h2">En cours</h2><div class="inv-grille">${enCours.map((y) => `<div class="inv-carte-plus">${carte(y)}<button type="button" class="inv-btn-verre inv-vers-resume" data-inv-aller="resume/${esc(y.id)}">Compte rendu des articles comptés ›</button></div>`).join('')}</div>` : ''}
      <h2 class="inv-h2">Terminés</h2>
      ${finis.length ? `<div class="inv-grille">${finis.map(carte).join('')}</div>` : '<p class="inv-vide">Aucun inventaire terminé pour l’instant.</p>'}
    </div>`,
    apres: (el) => el.querySelector('[data-nouvel]').addEventListener('click', (e) => {
      const creer = async () => { e.target.disabled = true; try { const id = D.id('inv'); await ctx.source.modifier((d) => nouveau(d, { id })); ctx.aller(`saisie/${id}`); } catch (err) { e.target.disabled = false; ctx.notifier('Inventaire non créé : ' + err.message); } };
      if (enCours.length) fenetre(el, 'Un inventaire est déjà en cours', `L’inventaire du <b>${esc(enCours[0].nom)}</b> n’est pas terminé. Créer quand même un nouvel inventaire ?`, 'Créer un nouvel inventaire', creer);
      else creer();
    }) };
  }

  function ecranSaisie(ctx, id) {
    const S = ctx.source; let x = inv(S.db(), id);
    if (!x) return { html: pageVide('Inventaire introuvable (supprimé ?).') };
    if (x.etat === 'fini') return ecranAnalyse(ctx, id);
    const camera = 'BarcodeDetector' in window && navigator.mediaDevices;
    return { html: `<div class="inv">
      <div class="inv-entete">${retour()}
        <div><small>Inventaire en cours</small><h1>${esc(x.nom)}</h1></div>
        <div class="inv-compteur"><b data-nb>${nb(x.lignes.length)}</b><span>compté(s)</span></div></div>
      <button type="button" class="inv-btn-verre inv-vers-resume" data-inv-aller="resume/${esc(x.id)}">Compte rendu des articles comptés ›</button>
      <div class="inv-rayon" data-rayon-zone></div>
      <form class="inv-scan" data-scan autocomplete="off">
        <div class="inv-scan-champ"><input name="q" placeholder="Scannez le code-barres ou tapez la référence" aria-label="Code-barres ou référence" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="inv-sugg">
          <div class="inv-sugg" id="inv-sugg" role="listbox" data-sugg hidden></div></div>
        ${camera ? '<button type="button" class="inv-btn-verre" data-camera title="Scanner avec la caméra">▣ Caméra</button>' : ''}
        <button type="submit" class="inv-btn-metal">Chercher</button>
      </form>
      <video class="inv-video" data-video hidden playsinline muted></video>
      <div data-choix></div>
      <div data-article></div>
      <div class="inv-h2 inv-h2-ligne"><span data-titre-comptes>Articles comptés</span><button type="button" class="inv-lien" data-filtre-rayon></button></div>
      <div class="inv-liste" data-comptes></div>
      <div class="inv-pied">
        <button type="button" class="inv-btn-verre danger" data-supprimer>Supprimer cet inventaire</button>
        <button type="button" class="inv-gros fin" data-finir>FINIR L’INVENTAIRE</button>
      </div>
    </div>`,
    apres: (el) => {
      const form = el.querySelector('[data-scan]'); const champ = form.q;
      const zoneArt = el.querySelector('[data-article]'); const zoneChoix = el.querySelector('[data-choix]');
      const focus = () => setTimeout(() => { if (el.isConnected) { champ.focus(); champ.select(); } }, 0);
      const relire = () => { x = inv(S.db(), id) || x; };
      // Comptages des autres (table inventaire_lignes) : l'écran se redessine dès qu'ils arrivent (18/12/2026).
      if (S.ecouter) S.ecouter(() => { if (!el.isConnected) return false; relire(); dessinerComptes(); });
      // Photos (15/12/2026, demande : « que dans l'inventaire ça affiche la photo ») : fiches des articles comptés relues une fois.
      const fiches = new Map(); const demandees = new Set();
      const photo = (p, cl = '') => (p && p.image && /^(data:image|https?:)/.test(p.image) ? `<img class="${cl}" src="${esc(p.image)}" alt="">` : `<span class="inv-article-i ${cl}">▣</span>`);
      // Rayon en cours (gardé sur cet appareil) : par défaut le premier rayon pas encore terminé.
      const cleR = `fmd-inv-rayon-${id}`; let tout = false; let grille = false; let edition = false;
      // Nom proposé pour un nouveau rayon : même lettre, numéro suivant (A24 → A25).
      const proposer = (g, rs) => { const m = String(rs[rs.length - 1] || '').match(/^([A-Z]+)(\d+)$/); return m ? m[1] + String(+m[2] + 1).padStart(m[2].length, '0') : 'Nom du rayon'; };
      const finis = () => new Set(x.rayons_finis || []);
      let rayon = (() => { try { const r = localStorage.getItem(cleR); if (r && tousDe(x).includes(r)) return r; } catch { /* */ } return tousDe(x).find((r) => !finis().has(r)) || tousDe(x)[0]; })();
      // Étage en cours (par rayon, sur cet appareil) : 1 = le plus haut.
      const cleE = (r) => `fmd-inv-etage-${id}-${r}`;
      const lireEtage = (r) => { let e = 1; try { e = +localStorage.getItem(cleE(r)) || 1; } catch { /* */ } return Math.min(Math.max(1, e), etagesDe(x, r)); };
      let etage = lireEtage(rayon);
      const choisirEtage = (e) => { retourA = null; etage = Math.min(Math.max(1, +e || 1), etagesDe(x, rayon)); try { localStorage.setItem(cleE(rayon), String(etage)); } catch { /* */ } zoneArt.innerHTML = ''; dessinerRayons(); dessinerComptes(); focus(); };
      const nbEtage = (r, e) => x.lignes.filter((l) => l.places && l.places[r] && vu(l.places[r][e])).length;
      const choisirRayon = (r) => { retourA = null; rayon = r; etage = lireEtage(r); try { localStorage.setItem(cleR, r); } catch { /* */ } grille = false; zoneArt.innerHTML = ''; dessinerRayons(); dessinerComptes(); focus(); };
      const nbDans = (r) => x.lignes.filter((l) => l.rayons && vu(l.rayons[r])).length;
      const dessinerRayons = () => {
        relire(); const f = finis(); const liste = tousDe(x); const i = liste.indexOf(rayon); const fait = f.has(rayon);
        el.querySelector('[data-rayon-zone]').innerHTML = `
          <div class="inv-rayon-tete">
            <button type="button" class="inv-rayon-fl" data-rayon-pas="-1" ${i <= 0 ? 'disabled' : ''} aria-label="Rayon précédent">‹</button>
            <button type="button" class="inv-rayon-nom" data-rayon-grille aria-expanded="${grille}"><small>${esc(groupeDansX(x, rayon))} · rayon ${i + 1} sur ${liste.length}</small><b>${esc(rayon)}</b><span>${nb(nbDans(rayon))} article(s) compté(s) ici${fait ? ' · terminé' : ''} ▾</span></button>
            <button type="button" class="inv-rayon-fl" data-rayon-pas="1" ${i >= liste.length - 1 ? 'disabled' : ''} aria-label="Rayon suivant">›</button>
            <button type="button" class="${fait ? 'inv-btn-verre' : 'inv-btn-metal'}" data-rayon-fini>${fait ? 'Rouvrir ce rayon' : `Rayon ${esc(rayon)} terminé ✓`}</button>
          </div>
          <div class="inv-rayon-prog"><span style="width:${Math.round((f.size / liste.length) * 100)}%"></span></div>
          <small class="inv-aide">${nb(f.size)} rayon(s) terminé(s) sur ${liste.length}</small>
          ${(() => { const l = rayonsAMettreAJour(x); return l.length ? `<div class="inv-stock-maj"><span>Stock pas encore mis à jour pour ${l.length > 1 ? `${nb(l.length)} rayons terminés` : 'le rayon terminé'} : <b>${esc(l.slice(0, 12).join(', '))}${l.length > 12 ? '…' : ''}</b></span><button type="button" class="inv-btn-metal" data-stock-finis>Mettre à jour le stock</button></div>` : ''; })()}
          ${(() => { const N = etagesDe(x, rayon); return `<div class="inv-etages"><div class="inv-etages-t"><b>Étage ${etage}</b> sur ${N} <small>du haut vers le bas, puis de gauche à droite</small></div>
            <div class="inv-etages-l" role="group" aria-label="Étages du rayon ${esc(rayon)}">${Array.from({ length: N }, (_, k) => k + 1).map((e) => `<button type="button" data-etage="${e}" class="${e === etage ? 'actif' : ''}${nbEtage(rayon, e) ? ' cours' : ''}" aria-label="Étage ${e}${e === 1 ? ' (haut)' : e === N ? ' (bas)' : ''}">${e}${e === 1 && N > 1 ? '<small>haut</small>' : e === N && N > 1 ? '<small>bas</small>' : ''}${nbEtage(rayon, e) ? `<i>${nbEtage(rayon, e)}</i>` : ''}</button>`).join('')}</div>
            <div class="inv-etages-a"><button type="button" class="inv-btn-verre" data-etage-moins title="Enlever le dernier étage">− étage</button><button type="button" class="inv-btn-verre" data-etage-plus title="Ajouter un étage en bas">＋ étage</button>${etage < N ? `<button type="button" class="inv-btn-metal" data-etage-suivant>Étage ${etage} fini ↓</button>` : ''}</div></div>`; })()}
          ${grille ? `<div class="inv-rayon-grille">${groupesDe(x).map(([g, rs]) => `<div><h3>${esc(g)}</h3><div>${rs.map((r) => `<span class="inv-rayon-puce"><button type="button" data-rayon="${esc(r)}" class="${r === rayon ? 'actif' : ''} ${f.has(r) ? 'fini' : nbDans(r) ? 'cours' : ''}">${esc(r)}${f.has(r) ? ' ✓' : nbDans(r) ? `<small>${nbDans(r)}</small>` : ''}</button>${edition ? `<button type="button" class="inv-rayon-x" data-rayon-retirer="${esc(r)}" aria-label="Enlever le rayon ${esc(r)}">×</button>` : ''}</span>`).join('')}
            ${edition ? `<form class="inv-rayon-ajout" data-rayon-ajout="${esc(g)}"><input name="r" placeholder="${esc(proposer(g, rs))}" aria-label="Nouveau rayon (${esc(g)})" maxlength="12"><button type="submit" class="inv-btn-verre">＋ Ajouter</button></form>` : ''}</div></div>`).join('')}
            ${edition ? `<form class="inv-rayon-ajout" data-rayon-ajout=""><input name="g" placeholder="Nouveau groupe (ex. Réserve)" aria-label="Nouveau groupe" maxlength="30"><input name="r" placeholder="Premier rayon (ex. R01)" aria-label="Premier rayon" maxlength="12"><button type="submit" class="inv-btn-verre">＋ Ajouter le groupe</button></form>` : ''}
            <button type="button" class="inv-lien" data-rayon-edition>${edition ? 'Terminer la modification des rayons' : 'Ajouter ou enlever des rayons'}</button></div>` : ''}`;
      };
      // Message avant de valider (23/12/2026) : ce qui va changer dans le stock, calculé sur les fiches du moment.
      const demanderValidation = async (cibles, bouton, suivant) => {
        if (!cibles.length) return; relire(); bouton.disabled = true; const un = cibles.length === 1; const noms = `${un ? 'le rayon' : 'les rayons'} <b>${esc(cibles.join(', '))}</b>`;
        let r; try { const ids = x.lignes.filter((l) => rayonsDe(l).some((y) => cibles.includes(y))).map((l) => l.produit);
          r = prevoirStock(avecProduits(S.db(), ids.length ? await S.produits(ids) : []), x, cibles); } catch (err) { ctx.notifier('Stock illisible : ' + err.message); return; } finally { bouton.disabled = false; }
        if (!el.isConnected || el.querySelector('.inv-modale')) return;
        const s = (n) => (n > 1 ? 's' : ''); const lignes = [...r.change].sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
        fenetre(el, suivant ? `Valider le rayon ${cibles[0]} ?` : 'Mettre à jour le stock ?', `Voulez-vous vraiment ${suivant ? `valider ${noms} et mettre à jour le stock` : `mettre à jour le stock pour ${noms}`} ?<br><br>
          ${r.nb ? `<b>${nb(r.nb)}</b> article${s(r.nb)} compté${s(r.nb)} : <b>${nb(r.change.length)}</b> change${r.change.length > 1 ? 'nt' : ''} de stock, ${nb(r.justes)} déjà juste${s(r.justes)}.` : 'Aucun article compté dans ce rayon : le stock ne change pas.'}
          ${lignes.length ? `<span class="inv-stock-liste">${lignes.slice(0, 5).map((c) => `<span><i>${esc(c.l.ref)}</i><b>${nb(c.avant)} → ${nb(c.apres)}</b><em class="${c.delta < 0 ? 'moins' : 'plus'}">${signe(c.delta)}</em></span>`).join('')}${lignes.length > 5 ? `<small>et ${nb(lignes.length - 5)} autre${s(lignes.length - 5)}</small>` : ''}</span>` : ''}
          ${r.bouge ? `<br>${nb(r.bouge)} article${s(r.bouge)} livré${s(r.bouge)} ou reçu${s(r.bouge)} depuis le comptage : c’est pris en compte.` : ''}
          ${r.main ? `<br>${nb(r.main)} article${s(r.main)} corrigé${s(r.main)} à la main depuis le comptage : la quantité comptée remplace cette correction.` : ''}
          ${r.attente ? `<br>${nb(r.attente)} article${s(r.attente)} aussi compté${s(r.attente)} dans un rayon encore ouvert : ${r.attente > 1 ? 'ils attendent' : 'il attend'} sa validation.` : ''}`,
        suivant ? 'Valider et mettre à jour' : 'Mettre à jour le stock', async () => {
          const b2 = el.querySelector(suivant ? '[data-rayon-fini]' : '[data-stock-finis]'); if (b2) b2.disabled = true; if (r.nb) ctx.notifier('Mise à jour du stock…');
          try { const f = await S.validerRayons(id, cibles); relire(); const n = f.change.length;
            ctx.notifier(`${un ? `Rayon ${cibles[0]} validé` : `${nb(cibles.length)} rayons`} : stock de ${nb(n)} article${s(n)} mis à jour.`); if (!el.isConnected) return;
            if (suivant && rayon === cibles[0]) { const l = tousDe(x); const suite = l.find((y) => !finis().has(y) && l.indexOf(y) > l.indexOf(rayon)) || l.find((y) => !finis().has(y)); if (suite) return choisirRayon(suite); }
            dessinerComptes(); } catch (err) { relire(); if (el.isConnected) dessinerRayons(); ctx.notifier('Rayon pas validé : ' + err.message); } });
        const non = el.querySelector('.inv-modale [data-non]'); if (non) non.focus(); // « Entrée » de la douchette ne valide pas
      };
      el.querySelector('[data-rayon-zone]').addEventListener('click', async (e) => {
        const rx = e.target.closest('[data-rayon-retirer]'); if (rx) { const nom = rx.dataset.rayonRetirer;
          try { await S.modifier((d) => appliquerRayonListe(d, id, '', nom, false)); relire(); ctx.notifier(`Rayon ${nom} enlevé.`); if (rayon === nom) rayon = tousDe(x)[0]; dessinerRayons(); dessinerComptes(); } catch (err) { ctx.notifier(err.message); } return; }
        if (e.target.closest('[data-rayon-edition]')) { edition = !edition; dessinerRayons(); return; }
        const eb = e.target.closest('[data-etage]'); if (eb) return choisirEtage(eb.dataset.etage);
        if (e.target.closest('[data-etage-suivant]')) { ctx.notifier(`Étage ${etage} du rayon ${rayon} fini : étage ${etage + 1}.`); return choisirEtage(etage + 1); }
        const em = e.target.closest('[data-etage-plus], [data-etage-moins]'); if (em) { const d = em.hasAttribute('data-etage-plus') ? 1 : -1; em.disabled = true;
          try { const n = await S.modifier((db2) => appliquerEtages(db2, id, rayon, d)); relire(); ctx.notifier(`Rayon ${rayon} : ${n} étage${n > 1 ? 's' : ''}.`); if (etage > n) etage = n; dessinerRayons(); dessinerComptes(); } catch (err) { em.disabled = false; ctx.notifier(err.message); } return; }
        const r = e.target.closest('[data-rayon]'); if (r) return choisirRayon(r.dataset.rayon);
        if (e.target.closest('[data-rayon-grille]')) { grille = !grille; dessinerRayons(); return; }
        const pas = e.target.closest('[data-rayon-pas]'); if (pas) { const l = tousDe(x); const j = l.indexOf(rayon) + +pas.dataset.rayonPas; if (l[j]) choisirRayon(l[j]); return; }
        const sf = e.target.closest('[data-stock-finis]'); if (sf) return demanderValidation(rayonsAMettreAJour(x), sf, false);
        const fb = e.target.closest('[data-rayon-fini]'); if (fb) { const nom = rayon;
          if (!finis().has(nom)) return demanderValidation([nom], fb, true);
          fb.disabled = true;
          try { await S.modifier((d) => appliquerRayonFini(d, id, nom, false)); relire(); ctx.notifier(`Rayon ${nom} rouvert : ses articles attendent la prochaine validation.`); dessinerRayons(); }
          catch (err) { fb.disabled = false; ctx.notifier(err.message); } }
      });
      el.querySelector('[data-rayon-zone]').addEventListener('submit', async (e) => { const f = e.target.closest('[data-rayon-ajout]'); if (!f) return; e.preventDefault();
        const groupe = f.dataset.rayonAjout || (f.g && f.g.value.trim()); const nom = (f.r.value.trim() || (f.dataset.rayonAjout ? f.r.placeholder : '')).toUpperCase();
        if (!groupe || !nom || nom === 'NOM DU RAYON') { ctx.notifier('Indiquez le nom du rayon' + (f.dataset.rayonAjout ? '.' : ' et du groupe.')); return; }
        try { await S.modifier((d) => appliquerRayonListe(d, id, groupe, nom, true)); relire(); ctx.notifier(`Rayon ${nom} ajouté (${groupe}).`); dessinerRayons(); } catch (err) { ctx.notifier(err.message); } });
      el.querySelector('[data-filtre-rayon]').addEventListener('click', () => { tout = !tout; dessinerComptes(); });

      // Articles comptés en CARTES (17/12/2026, demande : « que ça affiche les produits comme sur les fiches produits, en plus
      // petit : image, nom, référence, code-barres, fournisseur et la quantité, pour que ce soit plus visuel »).
      // q = quantité comptée à cet endroit (étage) ou au total (vue « Voir tout », avec l'écart avec le logiciel).
      // dep (18/12/2026) : bouton « ⇄ Déplacer » (vue par étage ; e = 0 : compté sans étage)
      const carte = (l, q, e, total, dep) => { const p = fiches.get(l.produit) || {};
        const ecart = D.arrondi((+l.compte || 0) - (+l.theo || 0));
        const ou = total && l.rayons ? Object.entries(l.rayons).filter(([, n]) => vu(n)).map(([r, n]) => `${r} : ${nb(n)}`).join(' · ') : '';
        const cb = p.code_barres || l.code_barres || ''; const fourn = p.marque || ((S.db().tiers || []).find((t) => t.id === ((p.fournisseurs || [])[0] || {}).tiers) || {}).nom || '';
        const zero = !(+q > 0); // quantité 0 = article cherché mais absent (18/12/2026)
        return `<button type="button" class="inv-carte${zero ? ' zero' : ''}" data-voir="${esc(l.produit)}"${e ? ` data-voir-etage="${e}"` : ''} title="${esc(l.ref)} ${esc(l.libelle || p.libelle || '')}">
          <span class="inv-carte-img">${photo(p, 'inv-carte-ph')}<span class="inv-carte-q"><b>${nb(q)}</b><small>${zero ? 'absent' : q > 1 ? 'pièces' : 'pièce'}</small></span></span>
          <span class="inv-carte-c"><small class="inv-carte-ref">${esc(l.ref)}</small><b class="inv-carte-nom">${esc(l.libelle || p.libelle || '')}</b>
            <span class="inv-carte-i"><span><i>Fournisseur</i>${fourn ? esc(fourn) : '—'}</span>${S.codeBarres ? `<span class="inv-carte-cb" role="button" tabindex="0" data-cb-modif="${esc(l.produit)}" title="Toucher pour ${cb ? 'corriger' : 'ajouter'} le code-barres"><i>Code-barres ✎</i>${cb ? esc(cb) : 'Ajouter'}</span>` : `<span><i>Code-barres</i>${cb ? esc(cb) : '—'}</span>`}</span>
            ${dep ? `<span class="inv-carte-dep" role="button" tabindex="0" data-dep="${esc(l.produit)}" data-dep-e="${+e || 0}" title="Déplacer vers un autre rayon ou un autre étage">⇄ Déplacer</span>` : ''}
            ${total ? `<span class="inv-carte-p"><span>Logiciel ${nb(l.theo)}</span><span class="inv-ecart ${ecart < 0 ? 'moins' : ecart > 0 ? 'plus' : 'juste'}">${ecart ? signe(ecart) : '='}</span></span><small class="inv-carte-d">${esc(l.par || '')} · ${heure(l.d)}${ou ? ` · ${esc(ou)}` : ''}</small>` : ''}</span></button>`; };

      // Article tenu par un appui long, puis ordres en cours d'envoi : la vue affichée n'est pas redessinée pendant ce temps.
      let glisse = null; let envois = 0; let vueAffichee = '';
      const dessinerComptes = () => {
        const vue = tout ? '*' : rayon; if (glisse || (envois && vue === vueAffichee)) return; vueAffichee = vue;
        relire();
        el.querySelector('[data-nb]').textContent = nb(x.lignes.length);
        dessinerRayons();
        el.querySelector('[data-titre-comptes]').textContent = tout ? 'Tous les articles comptés' : `Articles comptés dans le rayon ${rayon}`;
        el.querySelector('[data-filtre-rayon]').textContent = tout ? `Voir le rayon ${rayon}` : `Voir tout (${nb(x.lignes.length)})`;
        const ls = [...x.lignes].filter((l) => tout || (l.rayons && vu(l.rayons[rayon]))).sort((a, b) => String(a.d).localeCompare(String(b.d))); // ordre de saisie : le dernier à la fin (18/12/2026)
        const manque = ls.map((l) => l.produit).filter((pid) => pid && !fiches.has(pid) && !demandees.has(pid)).slice(0, 150);
        if (manque.length) { manque.forEach((pid) => demandees.add(pid)); Promise.resolve(S.produits(manque)).then((l2) => { (l2 || []).forEach((q) => fiches.set(q.id, q)); if (el.isConnected) dessinerComptes(); }, () => {}); }
        if (!tout) { // vue par étage : chaque étage du haut vers le bas, ses articles de gauche à droite, avec photo
          const N = etagesDe(x, rayon); const sansEtage = ls.filter((l) => !(l.places && aCles(l.places[rayon])));
          const tuile = (l, q, e) => carte(l, q, e, false, true);
          el.querySelector('[data-comptes]').innerHTML = `${Array.from({ length: N }, (_, k) => articlesEtage(x, rayon, String(k + 1)).length).some((n) => n > 1) ? '<p class="inv-aide inv-aide-ordre">Restez appuyé sur un article, puis glissez-le à sa place dans l’étage.</p>' : ''}<div class="inv-etagere">${Array.from({ length: N }, (_, k) => k + 1).map((e) => { const a = articlesEtage(x, rayon, String(e));
            return `<section class="inv-etage${e === etage ? ' actif' : ''}"><h4><button type="button" class="inv-lien" data-etage-vue="${e}">Étage ${e}${e === 1 && N > 1 ? ' · haut' : e === N && N > 1 ? ' · bas' : ''}</button><small>${a.length ? `${a.length} article${a.length > 1 ? 's' : ''}` : 'rien de compté'}</small>${a.length ? `<button type="button" class="inv-lien inv-dep-tout" data-dep-tout="${e}" title="Déplacer tous les articles de cet étage">⇄ Déplacer l’étage</button>` : ''}</h4>
              <div class="inv-etage-l inv-cartes">${a.map((l) => tuile(l, l.places[rayon][e], e)).join('') || '<span class="inv-etage-vide">—</span>'}</div></section>`; }).join('')}
            ${sansEtage.length ? `<section class="inv-etage"><h4>Sans étage<small>comptés avant les étages</small><button type="button" class="inv-lien inv-dep-tout" data-dep-tout="0" title="Ranger ces articles dans un étage">⇄ Déplacer</button></h4><div class="inv-etage-l inv-cartes">${sansEtage.map((l) => tuile(l, l.rayons[rayon], 0)).join('')}</div></section>` : ''}</div>`;
          return;
        }
        el.querySelector('[data-comptes]').innerHTML = ls.length ? `<div class="inv-cartes">${ls.map((l) => carte(l, l.compte, 0, true)).join('')}</div>`
          : `<p class="inv-vide">${tout ? 'Scannez un premier article pour commencer.' : `Rien de compté dans le rayon ${esc(rayon)} pour l’instant : scannez le premier article.`}</p>`;
      };

      // 22/12/2026 (« si je scanne un article déjà dans un rayon, je veux que tu me rediriges sur le rayon pour modifier le
      // comptage ») : l'écran passe au rayon / étage où l'article est compté, puis revient au rayon de départ une fois le comptage
      // enregistré ou l'article suivant scanné (sinon les articles suivants seraient comptés dans le mauvais rayon).
      let retourA = null; // { rayon, etage } de départ pendant une redirection
      const nomLieu = (r, e) => `${r}${e ? `, étage ${e}` : ''}`;
      const revenir = () => { if (!retourA) return ''; ({ rayon, etage } = retourA); const t = nomLieu(rayon, etage); retourA = null; return t; };
      // Endroits où l'article est compté (quantité > 0 : « absent » ne redirige pas). e = 0 : compté sans étage.
      const lieuxDe = (pid) => { const l = x.lignes.find((y) => y.produit === pid); if (!l || !l.rayons) return []; const connus = tousDe(x);
        return Object.keys(l.rayons).filter((k) => connus.includes(k)).flatMap((k) => { const pl = l.places && l.places[k];
          return pl && aCles(pl) ? Object.keys(pl).map((e) => ({ r: k, e: +e, q: +pl[e] })) : [{ r: k, e: 0, q: +l.rayons[k] }]; }).filter((o) => o.q > 0); };
      const allerLieu = (p, o) => { retourA = { rayon, etage }; rayon = o.r; etage = o.e || lireEtage(o.r); tout = false; grille = false; dessinerComptes(); montrer(p);
        ctx.notifier(`${p.ref} est déjà compté dans ${nomLieu(o.r, o.e)} (${nb(o.q)}) : modifiez le comptage.`); };
      const ouvrir = (p) => { revenir(); relire(); const lieux = lieuxDe(p.id);
        if (!lieux.length || lieux.some((o) => o.r === rayon && (!o.e || o.e === etage))) { dessinerComptes(); return montrer(p); }
        if (lieux.length === 1) return allerLieu(p, lieux[0]);
        dessinerComptes(); zoneArt.innerHTML = '';
        zoneChoix.innerHTML = `<div class="inv-choix"><p><b>${esc(p.ref)}</b> est déjà compté à ${lieux.length} endroits : lequel modifier ?</p>${lieux.map((o, i) => `<button type="button" data-lieu="${i}"><b>${esc(nomLieu(o.r, o.e))}</b><small>compté ${nb(o.q)}</small></button>`).join('')}<button type="button" data-lieu="ici">Compter aussi ici (${esc(nomLieu(rayon, etage))})</button></div>`;
        zoneChoix.querySelectorAll('[data-lieu]').forEach((b) => b.addEventListener('click', () => { const o = lieux[+b.dataset.lieu]; if (o) allerLieu(p, o); else montrer(p); })); };

      // opt.cb = ouvrir le champ du code-barres pour le corriger (article qui en a déjà un).
      const montrer = (p, opt = {}) => {
        zoneChoix.innerHTML = ''; relire(); fiches.set(p.id, p);
        const db = S.db(); const lg = x.lignes.find((y) => y.produit === p.id);
        const parEt = !!(lg && lg.places && lg.places[rayon]);
        const ici = lg ? (parEt ? (lg.places[rayon][etage] != null ? lg.places[rayon][etage] : null) : lg.rayons ? lg.rayons[rayon] : null) : null;
        const l = ici != null && +ici >= 0 && lg.rayons && rayon in lg.rayons ? lg : null; const ou = `rayon ${rayon}${parEt || !l ? ` · étage ${etage}` : ''}`;
        const res = D.stockReserve(db, p.id); const att = D.stockAttendu(db, p.id); const vir = D.stockVirtuel(db, p);
        const emp = emplacements(p);
        const depart = retourA;
        zoneArt.innerHTML = `<div class="inv-article">
          <div class="inv-article-t">${photo(p)}
            <div><b>${esc(p.libelle || p.ref)}</b><small>Réf. ${esc(p.ref)}${p.code_barres ? (S.codeBarres ? ` · <button type="button" class="inv-cb-lien" data-cb-ouvrir title="Corriger le code-barres">${esc(p.code_barres)} ✎</button>` : ` · ${esc(p.code_barres)}`) : ''}</small>${emp.length ? `<small>${esc(emp.join(' — '))}</small>` : ''}</div></div>
          <div class="inv-chiffres">
            <div class="inv-chiffre fort"><span>En rayon (physique)</span><b>${nb(p.stock)}</b></div>
            <div class="inv-chiffre"><span>Part chez les clients</span><b class="moins">${res ? '−' + nb(res) : '0'}</b><small>commandes clients pas livrées</small></div>
            <div class="inv-chiffre"><span>Arrive des fournisseurs</span><b class="plus">${att ? '+' + nb(att) : '0'}</b><small>commandes fournisseurs pas reçues</small></div>
            <div class="inv-chiffre"><span>Stock virtuel</span><b>${nb(vir)}</b></div>
          </div>
          ${(!p.code_barres || opt.cb) && S.codeBarres ? `<form class="inv-cb" data-cb autocomplete="off"><label for="inv-cb-${esc(p.id)}">${p.code_barres ? `Corriger le code-barres (actuel : ${esc(p.code_barres)}) : scannez le bon code ou tapez-le, il remplacera l’ancien sur la fiche` : 'Cet article n’a pas de code-barres : scannez-le pour l’enregistrer sur sa fiche'}</label>
            <div class="inv-cb-l"><input id="inv-cb-${esc(p.id)}" name="cb" inputmode="numeric" value="${esc(p.code_barres || '')}" placeholder="Scanner ou taper le code-barres" aria-label="Code-barres de l’article"><button type="submit" class="inv-btn-metal">Enregistrer</button>${p.code_barres ? '<button type="button" class="inv-btn-verre" data-cb-annuler>Annuler</button>' : ''}</div></form>` : ''}
          ${l ? `<p class="inv-deja">Déjà compté (${esc(ou)}) : <b>${nb(ici)}</b> (${esc(l.par || '')}, ${heure(l.d)}).</p>` : ''}
          ${lg && lg.compte != null && (!l || +lg.compte !== +ici) ? `<p class="inv-deja">Total compté dans tout le magasin : <b>${nb(lg.compte)}</b>${lg.rayons ? ` (${esc(Object.entries(lg.rayons).filter(([, n]) => vu(n)).map(([r, n]) => `${r} : ${nb(n)}`).join(' · '))})` : ''}.</p>` : ''}
          ${depart ? `<div class="inv-redirige"><span>Déjà compté dans <b>${esc(nomLieu(rayon, parEt ? etage : 0))}</b>. Après la validation, retour à ${esc(nomLieu(depart.rayon, depart.etage))}.</span><button type="button" class="inv-btn-verre" data-compter-ici>Compter plutôt dans ${esc(nomLieu(depart.rayon, depart.etage))}</button></div>` : ''}
          <form class="inv-compte" data-compte>
            <label>Quantité comptée · ${esc(ou)}</label>
            <div class="inv-qte"><button type="button" data-pm="-1" aria-label="Moins un">−</button><input name="n" type="number" inputmode="decimal" min="0" step="any" value="${l ? esc(ici) : ''}" required aria-label="Quantité comptée"><button type="button" data-pm="1" aria-label="Plus un">+</button></div>
            <div class="inv-actions"><button type="button" class="inv-btn-verre" data-absent title="Article cherché mais pas trouvé ici : compté à 0, il reste dans la liste">Absent (0)</button>${l ? '<button type="button" class="inv-btn-verre" data-ajouter>Ajouter au comptage</button>' : ''}
              <button type="submit" class="inv-btn-metal">${l ? 'Remplacer' : 'Valider le comptage'}</button></div>
            ${l ? `<button type="button" class="inv-lien" data-deplacer>⇄ Déplacer vers un autre rayon / étage</button><button type="button" class="inv-lien danger" data-retirer>Retirer cet article (${esc(ou)})</button>` : ''}
          </form>${S.creerProduit ? '<button type="button" class="inv-lien" data-nouveau-ouvrir>Ce n’est pas le bon article ? ＋ Créer un nouveau produit</button>' : ''}</div>`;
        const f = zoneArt.querySelector('[data-compte]'); const q = f.n;
        f.querySelector('[data-absent]').addEventListener('click', () => { q.value = '0'; f.requestSubmit(); }); // 18/12/2026 : quantité 0 en un geste
        const ci = zoneArt.querySelector('[data-compter-ici]'); if (ci) ci.addEventListener('click', () => { revenir(); dessinerComptes(); montrer(p); });
        const fcb = zoneArt.querySelector('[data-cb]');
        setTimeout(() => { if (fcb) { fcb.cb.focus(); fcb.cb.select(); } else { q.focus(); q.select(); } }, 0); // code sélectionné : le rescan le remplace
        const cbo = zoneArt.querySelector('[data-cb-ouvrir]'); if (cbo) cbo.addEventListener('click', () => montrer(p, { cb: true }));
        const cba = zoneArt.querySelector('[data-cb-annuler]'); if (cba) cba.addEventListener('click', () => montrer(p));
        // Code-barres scanné (douchette : chiffres puis Entrée) → enregistré sur la fiche, puis la quantité reprend la main.
        if (fcb) fcb.addEventListener('submit', async (e) => { e.preventDefault(); e.stopPropagation();
          const code = String(fcb.cb.value || '').replace(/\s/g, '');
          if (!/^\d{8,14}$/.test(code)) { ctx.notifier('Code-barres attendu : 8 à 14 chiffres (EAN).'); fcb.cb.select(); return; }
          const ancien = String(p.code_barres || '').replace(/\s/g, '');
          if (ancien && ancien === code) { ctx.notifier(`Code-barres inchangé (${code}).`); montrer(p); return; }
          const btn = fcb.querySelector('button'); btn.disabled = true;
          try { const neuf = await S.codeBarres(p, code, { remplacer: !!ancien }); const p2 = { ...p, ...(neuf || {}), code_barres: code }; fiches.set(p.id, p2);
            ctx.notifier(ancien ? `Code-barres de ${p.ref} corrigé : ${ancien} → ${code}.` : `Code-barres ${code} enregistré sur ${p.ref}.`); montrer(p2); dessinerComptes(); }
          catch (err) { btn.disabled = false; ctx.notifier('Code-barres non enregistré : ' + err.message); fcb.cb.select(); } });
        f.querySelectorAll('[data-pm]').forEach((b) => b.addEventListener('click', () => { q.value = Math.max(0, (+q.value || 0) + +b.dataset.pm); q.focus(); }));
        const occupe = (oui) => f.querySelectorAll('button').forEach((b) => { b.disabled = oui; });
        const enregistrer = async (ajout) => {
          if (q.value === '' || !(+q.value >= 0)) { q.focus(); return; }
          const n = D.arrondi(+q.value); const quand = D.maintenant(); occupe(true);
          const rC = rayon; const eC = parEt || !l ? etage : null; // endroit du comptage, même si l'article suivant est scanné pendant l'envoi
          try {
            const ligne = await S.modifier((d) => appliquerComptage(d, id, p, n, ajout, quand, rC, eC));
            const suite = f.isConnected && depart && retourA === depart ? revenir() : '';
            const e = D.arrondi(ligne.compte - ligne.theo);
            ctx.notifier(`${p.ref} : ${nb(eC && ligne.places && ligne.places[rC] ? ligne.places[rC][eC] : ligne.rayons ? ligne.rayons[rC] : ligne.compte)} dans ${rC}${eC && ligne.places && ligne.places[rC] ? ` étage ${eC}` : ''}${ligne.rayons && Object.keys(ligne.rayons).length > 1 ? `, ${nb(ligne.compte)} en tout` : ''}${e ? ` (écart ${signe(e)})` : ''}.${suite ? ` Retour à ${suite}.` : ''}`);
            if (f.isConnected) { zoneArt.innerHTML = ''; champ.value = ''; focus(); } dessinerComptes();
          } catch (err) { occupe(false); ctx.notifier('Comptage non enregistré : ' + err.message); }
        };
        f.addEventListener('submit', (e) => { e.preventDefault(); enregistrer(false); });
        const aj = f.querySelector('[data-ajouter]'); if (aj) aj.addEventListener('click', () => enregistrer(true));
        const dp = f.querySelector('[data-deplacer]'); if (dp) dp.addEventListener('click', () => deplacer(p.id, parEt ? etage : 0, `${p.ref} ${p.libelle || ''}`));
        const rt = f.querySelector('[data-retirer]'); if (rt) rt.addEventListener('click', async () => {
          // Stock déjà corrigé avec ce comptage : sans la ligne, la correction ne pourrait plus être reprise.
          const dernier = rayonsDe(lg).length <= 1 && Object.values((lg.places || {})[rayon] || {}).filter(vu).length <= 1;
          if (dernier && dejaAjuste(p, id)) { ctx.notifier(`Le stock de ${p.ref} a déjà été mis à jour avec ce comptage : corrigez la quantité (0 si absent), puis validez le rayon.`); return; }
          occupe(true); try { await S.modifier((d) => appliquerRetrait(d, id, p.id, rayon, parEt ? etage : null)); revenir(); zoneArt.innerHTML = ''; dessinerComptes(); focus(); } catch (err) { occupe(false); ctx.notifier(err.message); } });
      };

      const chercher = async (q) => {
        if (revenir()) dessinerComptes();
        zoneArt.innerHTML = ''; zoneChoix.innerHTML = '<p class="inv-vide">Recherche…</p>';
        let r = []; try { r = await S.chercher(q); } catch (err) { zoneChoix.innerHTML = `<div class="inv-choix vide"><p>${esc(err.message)}</p></div>`; return; }
        dernierQ = q;
        if (r.length === 1) return ouvrir(r[0]);
        cache = r;
        const ajout = S.creerProduit ? `<button type="button" class="inv-btn-metal" data-nouveau-ouvrir>＋ Ajouter cette référence au catalogue</button>` : '';
        zoneChoix.innerHTML = r.length ? `<div class="inv-choix"><p>${r.length} articles trouvés : choisissez.</p>${r.map((p, i) => `<button type="button" data-choisir="${i}"><b>${esc(p.ref)}</b> ${esc(p.libelle || '')}<small>stock ${nb(p.stock)}</small></button>`).join('')}${S.creerProduit ? '<button type="button" class="inv-btn-metal" data-nouveau-ouvrir>＋ Créer un nouveau produit</button>' : ''}</div>`
          : `<div class="inv-choix vide"><p>Aucun article pour « ${esc(q)} ». ${S.creerProduit ? 'Ajoutez-le au catalogue (nom, référence, code-barres) pour le compter :' : 'Vérifiez le code ou créez l’article dans le CRM (Catalogue › Nouveau produit).'}</p>${ajout}</div>`;
        if (!r.length && !S.creerProduit) focus();
      };
      // Ajouter au catalogue un article introuvable (18/12/2026) : nom, référence, code-barres ; puis il s'ouvre pour être compté.
      // 22/12/2026 (« même si on trouve une référence proche, je veux la possibilité de créer un nouveau produit quand même ») :
      // proposé partout : bas des suggestions, liste des articles trouvés, article ouvert. dernierQ = ce qui a été tapé ou scanné.
      let dernierQ = '';
      const formNouveau = () => { const q = String(dernierQ || champ.value || '').trim(); const estCb = /^\d{8,14}$/.test(q.replace(/\s/g, ''));
        if (revenir()) dessinerComptes();
        zoneArt.innerHTML = '';
        zoneChoix.innerHTML = `<form class="inv-nouveau" data-nouveau autocomplete="off"><h3>Ajouter l’article au catalogue</h3>
          <label>Nom de l’article<input name="libelle" required maxlength="140" placeholder="ex. Vis tête fraisée 12x40 inox" aria-label="Nom de l’article"></label>
          <label>Référence<input name="ref" required maxlength="60" value="${esc(estCb ? '' : q)}" placeholder="Référence fournisseur ou interne" aria-label="Référence"></label>
          <label>Fournisseur<span class="inv-fourn"><input name="fourn_q" placeholder="Rechercher un fournisseur (nom, code, ville…)" autocomplete="off" role="combobox" aria-expanded="false" aria-label="Fournisseur"><input type="hidden" name="fournisseur"><span class="inv-sugg" data-fourn-sugg hidden role="listbox"></span></span></label>
          <label>Code-barres<input name="code_barres" inputmode="numeric" maxlength="14" value="${esc(estCb ? q.replace(/\s/g, '') : '')}" placeholder="Scanner ou taper (facultatif)" aria-label="Code-barres"></label>
          <p class="inv-aide">La fiche est créée « à compléter » : prix d’achat, prix de vente et famille à remplir ensuite dans le CRM (Catalogue).</p>
          <div class="inv-actions"><button type="button" class="inv-btn-verre" data-nouveau-annuler>Annuler</button><button type="submit" class="inv-btn-metal">Ajouter et compter</button></div></form>`;
        const fn = zoneChoix.querySelector('[data-nouveau]'); setTimeout(() => fn.libelle.focus(), 0);
        // Barre de recherche des fournisseurs (comme le choix du fournisseur d'une commande) : recherche unique, tiers fournisseurs.
        const fq = fn.fourn_q; const fz = fn.querySelector('[data-fourn-sugg]'); let fl = []; let fa = 0;
        const tiersF = () => (S.db().tiers || []).filter((t) => t && t.fournisseur);
        const fDessiner = () => { fz.innerHTML = fl.length ? fl.slice(0, 30).map((t, i) => `<button type="button" role="option" data-fourn-i="${i}" class="${i === fa ? 'actif' : ''}"><span class="inv-sugg-i">${esc(String(t.nom || '?').slice(0, 2).toUpperCase())}</span><span class="inv-sugg-n"><b>${esc(t.nom)}</b><small>${esc([t.code_fourn, t.ville].filter(Boolean).join(' · '))}</small></span></button>`).join('') : '<p class="inv-aide" style="padding:8px 12px;margin:0">Aucun fournisseur trouvé.</p>'; fz.hidden = false; fq.setAttribute('aria-expanded', 'true'); };
        const fOuvrir = () => { const v = fq.value.trim(); fl = v && D.recherche ? D.recherche.tiers(S.db(), v, (t) => t.fournisseur) : tiersF().filter((t) => !v || String(t.nom).toLowerCase().includes(v.toLowerCase()));
          fl.sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr')); fa = 0; fDessiner(); };
        const fFermer = () => { fz.hidden = true; fq.setAttribute('aria-expanded', 'false'); };
        const fPrendre = (t) => { if (!t) return; fn.fournisseur.value = t.id; fq.value = t.nom; fFermer(); fn.code_barres.focus(); };
        fq.addEventListener('focus', () => { fq.select(); fOuvrir(); });
        fq.addEventListener('input', () => { fn.fournisseur.value = ''; fOuvrir(); });
        fq.addEventListener('keydown', (e) => { if (fz.hidden) return;
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); fa = Math.max(0, Math.min(Math.min(fl.length, 30) - 1, fa + (e.key === 'ArrowDown' ? 1 : -1))); fDessiner(); }
          else if (e.key === 'Enter') { e.preventDefault(); fPrendre(fl[fa]); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fFermer(); } });
        fz.addEventListener('mousedown', (e) => e.preventDefault());
        fz.addEventListener('click', (e) => { const b = e.target.closest('[data-fourn-i]'); if (b) fPrendre(fl[+b.dataset.fournI]); });
        fq.addEventListener('blur', () => setTimeout(() => { fFermer(); const t = tiersF().find((x) => x.id === fn.fournisseur.value); fq.value = t ? t.nom : fq.value; }, 150));
        fn.addEventListener('submit', async (e) => { e.preventDefault(); e.stopPropagation(); const b = fn.querySelector('[type="submit"]'); b.disabled = true;
          try { const r = await S.creerProduit({ libelle: fn.libelle.value, ref: fn.ref.value, code_barres: fn.code_barres.value, fournisseur: fn.fournisseur.value }, x.nom);
            if (r.existe) { ctx.notifier(`Déjà dans le catalogue : ${r.existe.ref} ${r.existe.libelle || ''}.`); ouvrir(r.existe); return; }
            ctx.notifier(`${r.produit.ref} ajouté au catalogue (à compléter dans le CRM). Comptez-le maintenant.`); champ.value = r.produit.ref; montrer(r.produit); }
          catch (err) { b.disabled = false; ctx.notifier('Article non ajouté : ' + err.message); } });
        fn.querySelector('[data-nouveau-annuler]').addEventListener('click', () => { zoneChoix.innerHTML = ''; focus(); }); };
      let cache = [];

      // Menu déroulant des suggestions : flèches haut / bas + Entrée, ou clic. Entrée sans flèche (douchette) = recherche exacte.
      const sugg = el.querySelector('[data-sugg]'); let proposes = []; let choix = -1; let minuterie = null; let demande = 0;
      const fermerSugg = () => { clearTimeout(minuterie); demande++; sugg.hidden = true; sugg.innerHTML = ''; proposes = []; choix = -1; champ.setAttribute('aria-expanded', 'false'); };
      const surligner = () => sugg.querySelectorAll('[data-sugg-i]').forEach((b, i) => { b.classList.toggle('actif', i === choix); b.setAttribute('aria-selected', i === choix ? 'true' : 'false'); if (i === choix) b.scrollIntoView({ block: 'nearest' }); });
      const majSugg = async () => {
        const n = ++demande; const texte = champ.value;
        let l = []; try { l = await S.suggestions(texte); } catch { l = []; }
        if (n !== demande || champ.value !== texte) return; // une frappe plus récente est en cours
        proposes = l; choix = -1; relire();
        if (!proposes.length && !S.creerProduit) { sugg.hidden = true; sugg.innerHTML = ''; champ.setAttribute('aria-expanded', 'false'); return; }
        sugg.innerHTML = proposes.map((p, i) => { const deja = x.lignes.find((y) => y.produit === p.id);
          return `<button type="button" role="option" aria-selected="false" data-sugg-i="${i}" tabindex="-1">${p.image && /^(data:image|https?:)/.test(p.image) ? `<img src="${esc(p.image)}" alt="">` : '<span class="inv-sugg-i">▣</span>'}
            <span class="inv-sugg-n"><b>${esc(p.ref)}</b><small>${esc(p.libelle || '')}${p.code_barres ? ` · ${esc(p.code_barres)}` : ''}</small></span>
            <span class="inv-sugg-s"><b>${nb(p.stock)}</b><small>${deja ? `compté ${nb(deja.compte)}` : 'en stock'}</small></span></button>`; }).join('')
          + (S.creerProduit ? `<button type="button" class="inv-sugg-neuf" data-sugg-nouveau tabindex="-1"><span class="inv-sugg-i">＋</span><span class="inv-sugg-n"><b>Créer un nouveau produit</b><small>« ${esc(texte.trim())} »</small></span></button>` : '');
        sugg.hidden = false; champ.setAttribute('aria-expanded', 'true');
      };
      const prendre = (i) => { const p = proposes[i]; if (!p) return; fermerSugg(); dernierQ = champ.value; champ.value = p.ref; ouvrir(p); };
      champ.addEventListener('input', () => { clearTimeout(minuterie); dernierQ = ''; zoneChoix.innerHTML = ''; if (champ.value.trim().length < 2) { fermerSugg(); return; } minuterie = setTimeout(majSugg, 160); });
      champ.addEventListener('keydown', (e) => {
        if (sugg.hidden) return;
        if (!proposes.length && e.key !== 'Escape') return;
        if (e.key === 'ArrowDown') { e.preventDefault(); choix = (choix + 1) % proposes.length; surligner(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); choix = choix <= 0 ? proposes.length - 1 : choix - 1; surligner(); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fermerSugg(); }
        else if (e.key === 'Enter' && choix >= 0) { e.preventDefault(); prendre(choix); }
      });
      sugg.addEventListener('mousedown', (e) => e.preventDefault()); // garder le champ actif pendant le clic
      sugg.addEventListener('click', (e) => { if (e.target.closest('[data-sugg-nouveau]')) { fermerSugg(); dernierQ = champ.value; formNouveau(); return; } const b = e.target.closest('[data-sugg-i]'); if (b) prendre(+b.dataset.suggI); });
      champ.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== champ) fermerSugg(); }, 150));
      form.addEventListener('submit', (e) => { e.preventDefault(); fermerSugg(); if (champ.value.trim()) chercher(champ.value); });
      zoneChoix.addEventListener('click', (e) => { if (e.target.closest('[data-nouveau-ouvrir]')) { formNouveau(); return; } const b = e.target.closest('[data-choisir]'); if (b && cache[+b.dataset.choisir]) ouvrir(cache[+b.dataset.choisir]); });
      zoneArt.addEventListener('click', (e) => { if (e.target.closest('[data-nouveau-ouvrir]')) formNouveau(); });
      // Code-barres d'une carte touché (17/12/2026, demande : « quand j'appuie sur le code-barres j'aimerais pouvoir le modifier ») :
      // l'article s'ouvre avec le champ du code-barres prêt à être rescanné (douchette) ou tapé.
      const ouvrirCb = async (pid) => { const [p] = await S.produits([pid]); if (p) { dernierQ = ''; champ.value = ''; montrer(p, { cb: true }); zoneArt.scrollIntoView({ block: 'nearest' }); } };
      // Déplacer (18/12/2026) : un article (carte ou fiche ouverte) ou tout un étage, vers un autre rayon / étage.
      const deplacer = (pid, e1, nom) => { relire(); fenetreDeplacer(el, x, 'Déplacer l’article', `<b>${esc(nom)}</b><br>compté dans le rayon ${esc(rayon)}${+e1 ? `, étage ${+e1}` : ' (sans étage)'}. Où le ranger ?`, rayon, +e1 || etage, async (r2, e2) => {
        try { const res = await S.modifier((d) => appliquerDeplacement(d, id, pid, rayon, +e1, r2, e2)); relire();
          ctx.notifier(`${nb(res.qte)} pièce${res.qte > 1 ? 's' : ''} déplacée${res.qte > 1 ? 's' : ''} vers ${r2}, étage ${e2}.`); revenir(); zoneArt.innerHTML = ''; dessinerComptes(); return true; }
        catch (err) { ctx.notifier(err.message); return false; } }); };
      const deplacerEtage = (e1) => { relire(); const n0 = +e1 > 0 ? articlesEtage(x, rayon, String(e1)).length : x.lignes.filter((l) => l.rayons && vu(l.rayons[rayon]) && !(l.places && aCles(l.places[rayon]))).length;
        fenetreDeplacer(el, x, +e1 ? `Déplacer l’étage ${+e1}` : 'Ranger les articles sans étage', `Les <b>${nb(n0)}</b> article(s) ${+e1 ? `de l’étage ${+e1}` : 'sans étage'} du rayon ${esc(rayon)} vont à la destination choisie, dans le même ordre.`, rayon, +e1 ? (+e1 < etagesDe(x, rayon) ? +e1 + 1 : 1) : etage, async (r2, e2) => {
          try { const n = await S.modifier((d) => appliquerDeplacementEtage(d, id, rayon, +e1, r2, e2)); relire(); ctx.notifier(`${nb(n)} article(s) déplacé(s) vers ${r2}, étage ${e2}.`); zoneArt.innerHTML = ''; dessinerComptes(); return true; }
          catch (err) { ctx.notifier(err.message); return false; } }); };
      el.querySelector('[data-comptes]').addEventListener('keydown', (e) => { const dk = e.target.closest && e.target.closest('[data-dep]'); if (dk && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); const l0 = x.lignes.find((y) => y.produit === dk.dataset.dep) || {}; deplacer(dk.dataset.dep, +dk.dataset.depE, `${l0.ref || ''} ${l0.libelle || ''}`); return; }
        const c = e.target.closest && e.target.closest('[data-cb-modif]'); if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); ouvrirCb(c.dataset.cbModif); } });
      el.querySelector('[data-comptes]').addEventListener('click', async (e) => { const ev = e.target.closest('[data-etage-vue]'); if (ev) return choisirEtage(ev.dataset.etageVue);
        const cbm = e.target.closest('[data-cb-modif]'); if (cbm) { e.preventDefault(); return ouvrirCb(cbm.dataset.cbModif); }
        const dk = e.target.closest('[data-dep]'); if (dk) { e.preventDefault(); const l0 = x.lignes.find((y) => y.produit === dk.dataset.dep) || {}; return deplacer(dk.dataset.dep, +dk.dataset.depE, `${l0.ref || ''} ${l0.libelle || ''}`); }
        const dt = e.target.closest('[data-dep-tout]'); if (dt) { e.preventDefault(); return deplacerEtage(+dt.dataset.depTout); }
        const b = e.target.closest('[data-voir]'); if (!b) return; if (b.dataset.voirEtage && +b.dataset.voirEtage !== etage) { etage = +b.dataset.voirEtage; try { localStorage.setItem(cleE(rayon), String(etage)); } catch { /* */ } dessinerRayons(); dessinerComptes(); }
        const [p] = await S.produits([b.dataset.voir]); if (p) { montrer(p); zoneArt.scrollIntoView({ block: 'nearest' }); } });

      // Appui long sur une carte (23/12/2026) : l'article suit le doigt ou la souris et se pose où on veut dans SON étage.
      const comptes = el.querySelector('[data-comptes]'); let appui = null; let clicBloque = 0;
      const lacherAppui = () => { if (appui) { clearTimeout(appui.t); ecouterGeste(false); } appui = null; };
      const defileur = (n) => { for (let p = n.parentElement; p; p = p.parentElement) { if (p.scrollHeight > p.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(p).overflowY)) return p; } return document.scrollingElement; };
      const prendreCarte = () => { const { c, px, py, pid, id: appuiId } = appui; appui = null; if (!c.isConnected) { ecouterGeste(false); return; } const b = c.getBoundingClientRect();
        const f = c.cloneNode(true); f.className += ' inv-fantome'; f.removeAttribute('data-voir'); f.setAttribute('aria-hidden', 'true'); f.style.width = b.width + 'px'; f.style.height = b.height + 'px';
        comptes.appendChild(f); try { comptes.setPointerCapture(appuiId); } catch { /* */ } c.classList.add('inv-place'); document.documentElement.classList.add('inv-glisse');
        glisse = { c, f, pid, rayon, etage: +c.dataset.voirEtage, liste: c.parentElement, dx: px - b.left, dy: py - b.top, px, py, avant: c.nextElementSibling, def: defileur(comptes) };
        if (navigator.vibrate) try { navigator.vibrate(30); } catch { /* */ }
        suivre(); glisse.image = requestAnimationFrame(defiler); };
      const suivre = () => { const g = glisse; g.f.style.transform = 'none'; const o = g.f.getBoundingClientRect(); // origine réelle (un parent peut décaler « fixed »)
        g.f.style.transform = `translate(${g.px - g.dx - o.left}px, ${g.py - g.dy - o.top}px) scale(1.04)`;
        const cartes = [...g.liste.children]; const cible = cartes.find((k) => { const b = k.getBoundingClientRect(); return g.px >= b.left && g.px <= b.right && g.py >= b.top && g.py <= b.bottom; });
        if (cible === g.c) return;
        if (cible) { g.liste.insertBefore(g.c, cartes.indexOf(cible) < cartes.indexOf(g.c) ? cible : cible.nextSibling); return; }
        const z = g.liste.getBoundingClientRect(); const der = cartes[cartes.length - 1].getBoundingClientRect(); // vide après le dernier article
        if (g.px >= z.left && g.px <= z.right && g.py >= der.top && g.py <= z.bottom + 12 && g.px > der.right) g.liste.appendChild(g.c); };
      // Près du haut ou du bas de l'écran : la page défile toute seule.
      const defiler = () => { const g = glisse; if (!g) return; if (!el.isConnected) { poser(false); return; }
        const page = g.def === document.scrollingElement; const b = page ? { top: 0, bottom: innerHeight } : g.def.getBoundingClientRect(); const h = Math.max(b.top, 0) + 70; const s = Math.min(b.bottom, innerHeight) - 70;
        const v = g.py < h ? -Math.min(14, (h - g.py) / 5) : g.py > s ? Math.min(14, (g.py - s) / 5) : 0;
        if (v) { g.def.scrollTop += v; suivre(); } g.image = requestAnimationFrame(defiler); };
      let file = Promise.resolve(); // un ordre à la fois : on peut déjà prendre l'article suivant pendant l'envoi
      const poser = (ok) => { const g = glisse; if (!g) return; glisse = null; cancelAnimationFrame(g.image); ecouterGeste(false); clicBloque = Date.now() + 400;
        g.f.remove(); g.c.classList.remove('inv-place'); document.documentElement.classList.remove('inv-glisse');
        if (!ok) g.liste.insertBefore(g.c, g.avant);
        const voisin = (n) => (n ? n.dataset.voir : '');
        if (g.c.nextElementSibling !== g.avant) { const ap = voisin(g.c.previousElementSibling); const av = voisin(g.c.nextElementSibling); envois++;
          file = file.then(() => S.modifier((d) => appliquerOrdre(d, id, g.rayon, g.etage, g.pid, ap, av))).catch((err) => ctx.notifier(`Ordre pas enregistré : ${err.message}`)).then(() => { envois--; if (el.isConnected) dessinerComptes(); }); }
        else dessinerComptes(); };
      comptes.addEventListener('pointerdown', (e) => { if (glisse || e.button || !e.isPrimary) return; lacherAppui(); const c = e.target.closest('.inv-carte[data-voir-etage]'); if (!c || c.parentElement.children.length < 2) return;
        appui = { c, pid: c.dataset.voir, id: e.pointerId, x0: e.clientX, y0: e.clientY, px: e.clientX, py: e.clientY, t: setTimeout(prendreCarte, 400) }; ecouterGeste(true); });
      const surMouvement = (e) => { if (glisse) { if (e.isPrimary) { glisse.px = e.clientX; glisse.py = e.clientY; suivre(); } return; }
        if (appui && Math.hypot(e.clientX - appui.x0, e.clientY - appui.y0) > 10) lacherAppui(); }; // la page défile ou la souris passe : pas un appui long
      const surFin = (e) => { if (!e.isPrimary) return; if (glisse) poser(e.type === 'pointerup'); else lacherAppui(); };
      const surTouche = (e) => { if (e.key === 'Escape' && glisse) { e.preventDefault(); poser(false); } };
      // Écoutés sur toute la page, seulement pendant le geste (le doigt peut sortir de la liste).
      function ecouterGeste(oui) { const m = oui ? 'addEventListener' : 'removeEventListener'; window[m]('pointermove', surMouvement); window[m]('pointerup', surFin); window[m]('pointercancel', surFin); window[m]('keydown', surTouche); }
      comptes.addEventListener('touchmove', (e) => { if (glisse && e.cancelable) e.preventDefault(); }, { passive: false }); // sinon la page défile sous le doigt
      comptes.addEventListener('contextmenu', (e) => { if ((glisse || appui) && e.target.closest('.inv-carte')) e.preventDefault(); });
      comptes.addEventListener('dragstart', (e) => { if (e.target.closest('.inv-carte')) e.preventDefault(); });
      comptes.addEventListener('click', (e) => { if (glisse || Date.now() < clicBloque) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);

      // Caméra (si l'appareil sait lire les codes-barres ; sinon la douchette tape le code + Entrée dans le champ).
      const cam = el.querySelector('[data-camera]');
      if (cam) {
        let flux = null; let boucle = null; const video = el.querySelector('[data-video]');
        const arreter = () => { if (boucle) clearInterval(boucle); boucle = null; if (flux) flux.getTracks().forEach((t) => t.stop()); flux = null; video.hidden = true; cam.textContent = '▣ Caméra'; };
        cam.addEventListener('click', async () => {
          if (flux) return arreter();
          try {
            const det = new window.BarcodeDetector();
            flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
            video.srcObject = flux; video.hidden = false; await video.play(); cam.textContent = '✕ Arrêter';
            boucle = setInterval(async () => { if (!el.isConnected) return arreter(); try { const c = await det.detect(video); if (c[0] && c[0].rawValue) { champ.value = c[0].rawValue; arreter(); chercher(champ.value); } } catch { /* image suivante */ } }, 300);
          } catch { arreter(); ctx.notifier('Caméra indisponible : scannez avec la douchette ou tapez la référence.'); }
        });
      }

      el.querySelector('[data-supprimer]').addEventListener('click', () => fenetre(el, 'Supprimer cet inventaire ?', `L’inventaire du <b>${esc(x.nom)}</b> et ses ${nb(x.lignes.length)} comptage(s) seront supprimés. Le stock ne change pas${Object.keys(x.rayons_stock || {}).length ? ' : les rayons déjà validés gardent leur stock mis à jour' : ''}.`, 'Supprimer', async () => {
        try { await S.modifier((d) => appliquerSuppression(d, id)); ctx.aller('liste'); } catch (err) { ctx.notifier(err.message); } }));
      el.querySelector('[data-finir]').addEventListener('click', async (e) => {
        relire(); if (!x.lignes.length) { ctx.notifier('Aucun article compté : scannez au moins un article.'); return; }
        e.target.disabled = true;
        let b; try { b = bilan(avecProduits(S.db(), await S.produits(x.lignes.map((l) => l.produit))), x); } catch (err) { e.target.disabled = false; ctx.notifier(err.message); return; }
        e.target.disabled = false;
        fenetre(el, 'Finir l’inventaire ?', `<b>${nb(b.nb)}</b> article(s) compté(s) : ${nb(b.justes)} juste(s), <span class="moins">${nb(b.pertes)} en perte (${D.euros(b.val_pertes)})</span>, <span class="plus">${nb(b.surplus)} en surplus (${D.euros(b.val_surplus)})</span>. Stock compté : <b>${D.euros(b.val_stock)}</b> au prix moyen d’achat.<br><br>
          ${b.sans_prix ? `<span class="moins">${nb(b.sans_prix)} article(s) sans prix d’achat, comptés à 0 € : renseignez-les dans l’analyse avant de finir.</span><br><br>` : ''}
          Le stock des articles comptés sera corrigé (mouvements « Inventaire »)${Object.keys(x.rayons_stock || {}).length ? ', sauf ce qui l’a déjà été à la validation des rayons' : ''}. Les articles non comptés ne changent pas. L’inventaire ne pourra plus être modifié.`, 'Finir l’inventaire', async () => {
          try { await S.finir(id); ctx.aller(`analyse/${id}`); } catch (err) { ctx.notifier('Inventaire non terminé : ' + err.message); } });
      });

      dessinerComptes(); focus();
    } };
  }

  function htmlAnalyse(x, b, prix) {
    const fini = x.etat === 'fini';
    const tri = [...b.lignes].sort((a, c) => (a.valeur - c.valeur) || (a.ecart - c.ecart));
    const top = tri.filter((l) => l.ecart < 0).slice(0, 5);
    const max = Math.max(1, ...top.map((l) => Math.abs(l.valeur) || Math.abs(l.ecart)));
    const sansPrix = prix ? b.lignes.filter((l) => !(+l.pa > 0) && (+l.compte > 0 || l.ecart)) : [];
    return `
      <div class="inv-tuiles">
        <div class="inv-tuile"><span>Stock compté</span><b>${D.euros(b.val_stock)}</b><small>au prix moyen d’achat</small></div>
        <div class="inv-tuile moins"><span>Pertes</span><b>${D.euros(b.val_pertes)}</b><small>${nb(b.qte_pertes)} pièce(s) · ${nb(b.pertes)} article(s)</small></div>
        <div class="inv-tuile plus"><span>Surplus</span><b>${D.euros(b.val_surplus)}</b><small>${nb(b.qte_surplus)} pièce(s) · ${nb(b.surplus)} article(s)</small></div>
        <div class="inv-tuile"><span>Écart net</span><b class="${b.val_net < 0 ? 'moins' : b.val_net > 0 ? 'plus' : ''}">${D.euros(b.val_net)}</b><small>au prix moyen d’achat</small></div>
        <div class="inv-tuile"><span>Articles justes</span><b>${nb(b.justes)} / ${nb(b.nb)}</b><small>${b.nb ? Math.round((b.justes / b.nb) * 100) : 0} % sans écart</small></div>
      </div>
      ${sansPrix.length ? `<div class="inv-bloc"><h2>Sans prix d’achat (${nb(sansPrix.length)})</h2>
        <p class="inv-aide">Ces articles comptent pour 0 €. Écrivez leur prix d’achat HT : il devient leur prix moyen.</p>
        ${sansPrix.slice(0, 50).map((l) => `<form class="inv-prix" data-prix="${esc(l.produit)}" autocomplete="off"><span><b>${esc(l.ref)}</b><small>${esc(l.libelle || '')} · compté ${nb(l.compte)}</small></span><input name="pu" type="number" inputmode="decimal" min="0" step="any" placeholder="Prix HT" aria-label="Prix d’achat HT de ${esc(l.ref)}"><button type="submit" class="inv-btn-metal">Enregistrer</button></form>`).join('')}
        ${sansPrix.length > 50 ? `<p class="inv-aide">Les ${nb(sansPrix.length - 50)} suivants s’afficheront au fur et à mesure.</p>` : ''}</div>` : ''}
      ${top.length ? `<div class="inv-bloc"><h2>Plus grosses pertes</h2>${top.map((l) => `<div class="inv-barre"><span>${esc(l.ref)} <small>${esc(l.libelle || '')}</small></span><i style="--l:${Math.round(((Math.abs(l.valeur) || Math.abs(l.ecart)) / max) * 100)}%"></i><b>${signe(l.ecart)} · ${D.euros(l.valeur)}</b></div>`).join('')}</div>` : ''}
      <div class="inv-bloc"><h2>Détail par article</h2>
        <p class="inv-aide">Attendu = stock au dernier inventaire + achetés − vendus ± autres mouvements (retours, corrections, magasin 3D). Écart = compté − attendu. Valeur = écart × prix moyen d’achat.</p>
        <div class="inv-table-zone"><table class="inv-table"><thead><tr><th>Article</th><th class="nb">Dernier inventaire</th><th class="nb">+ Achetés</th><th class="nb">− Vendus</th><th class="nb">± Autres</th><th class="nb">Attendu</th><th class="nb">Compté</th><th class="nb">Écart</th><th class="nb">Prix moyen</th><th class="nb">Valeur</th></tr></thead><tbody>
        ${tri.map((l) => `<tr><td><b>${esc(l.ref)}</b><small>${esc(l.libelle || '')}</small></td><td class="nb">${l.depart_date ? `${nb(l.depart)}<small>${D.jour(l.depart_date)}</small>` : '<small>premier</small>'}</td><td class="nb">${nb(l.achats)}</td><td class="nb">${nb(l.ventes)}</td><td class="nb">${l.autres ? signe(l.autres) : '0'}</td>
          <td class="nb">${nb(l.theo)}</td><td class="nb"><b>${nb(l.compte)}</b></td><td class="nb"><span class="inv-ecart ${l.ecart < 0 ? 'moins' : l.ecart > 0 ? 'plus' : 'juste'}">${l.ecart ? signe(l.ecart) : '='}</span></td><td class="nb">${+l.pa > 0 ? D.euros(l.pa) : '—'}</td><td class="nb ${l.valeur < 0 ? 'moins' : l.valeur > 0 ? 'plus' : ''}">${D.euros(l.valeur)}</td></tr>`).join('')}
        </tbody></table></div></div>
      ${fini ? '' : `<div class="inv-pied"><button type="button" class="inv-gros" data-inv-aller="saisie/${esc(x.id)}">‹ Reprendre le comptage</button></div>`}`;
  }
  function ecranAnalyse(ctx, id) {
    const S = ctx.source; const x = inv(S.db(), id);
    if (!x) return { html: pageVide('Inventaire introuvable.') };
    const fini = x.etat === 'fini';
    return { html: `<div class="inv">
      <div class="inv-entete">${retour()}
        <div><small>${fini ? `Inventaire terminé le ${D.jour(x.fini)} par ${esc(x.fini_par || '')}` : 'Aperçu (inventaire en cours)'}</small><h1>Analyse · ${esc(x.nom)}</h1></div></div>
      <button type="button" class="inv-btn-verre inv-vers-resume" data-inv-aller="resume/${esc(x.id)}">Compte rendu des articles comptés ›</button>
      <div data-analyse>${fini ? htmlAnalyse(x, bilan(S.db(), x)) : '<p class="inv-vide">Calcul…</p>'}</div></div>`,
    apres: async (el) => { if (fini) return;
      const z = el.querySelector('[data-analyse]');
      const dessiner = async () => { const ps = await S.produits(x.lignes.map((l) => l.produit)); z.innerHTML = htmlAnalyse(x, bilan(avecProduits(S.db(), ps), x), !!S.prixAchat); };
      z.addEventListener('submit', async (e) => { const f = e.target.closest('[data-prix]'); if (!f) return; e.preventDefault(); const pu = +f.pu.value;
        if (!(pu > 0)) { ctx.notifier('Indiquez un prix supérieur à 0.'); return; }
        const garde = Object.fromEntries([...z.querySelectorAll('[data-prix]')].filter((y) => y !== f && y.pu.value).map((y) => [y.dataset.prix, y.pu.value])); // prix tapés, pas encore enregistrés
        const bt = f.querySelector('button'); bt.disabled = true;
        try { await S.prixAchat(f.dataset.prix, pu); await dessiner(); z.querySelectorAll('[data-prix]').forEach((y) => { if (garde[y.dataset.prix]) y.pu.value = garde[y.dataset.prix]; }); const s = z.querySelector('[data-prix] input'); if (s) s.focus(); }
        catch (err) { bt.disabled = false; ctx.notifier('Prix non enregistré : ' + err.message); } });
      try { await dessiner(); }
      catch (err) { el.querySelector('[data-analyse]').innerHTML = `<p class="inv-vide">${esc(err.message)}</p>`; } } };
  }

  // Compte rendu des articles comptés (23/12/2026). Filtres gardés tant que FMD est ouvert (retour depuis une fiche, mise à jour en direct).
  const FILTRES = new Map(); const SANS_FILTRE = { manque: '', type: '', prix: '', rayon: '', cat: '', q: '', max: 60 };
  function ecranResume(ctx, id) {
    const S = ctx.source; let x = inv(S.db(), id);
    if (!x) return { html: pageVide('Inventaire introuvable (supprimé ?).') };
    if (!FILTRES.has(id)) FILTRES.set(id, { ...SANS_FILTRE });
    const f = FILTRES.get(id);
    return { html: `<div class="inv">
      <div class="inv-entete">${retour(`${x.etat === 'fini' ? 'analyse' : 'saisie'}/${esc(id)}`)}
        <div><small>Compte rendu · inventaire ${x.etat === 'fini' ? 'terminé' : 'en cours'}</small><h1>${esc(x.nom)}</h1></div></div>
      <div data-res-tete><p class="inv-vide">Lecture des fiches…</p></div>
      <div class="inv-res-outils"><input type="search" data-res-q value="${esc(f.q)}" placeholder="Chercher un nom, une référence, un code-barres" aria-label="Chercher dans les articles comptés"><select data-res-rayon data-sans-recherche aria-label="Rayon"></select></div>
      <div class="inv-cartes" data-res-liste></div><div data-res-suite></div></div>`,
    apres: async (el) => {
      const tete = el.querySelector('[data-res-tete]'); const liste = el.querySelector('[data-res-liste]'); const suite = el.querySelector('[data-res-suite]'); const sel = el.querySelector('[data-res-rayon]');
      let fiches = new Map(); let r = null;
      const s = (n) => (n > 1 ? 's' : '');
      const puce = (g, v, t, n) => `<button type="button" class="inv-puce${f[g] === v ? ' actif' : ''}" data-res-f="${g}" data-v="${v}" aria-pressed="${f[g] === v}">${t}<b>${nb(n)}</b></button>`;
      const carte = (a) => { const absent = !(+a.l.compte > 0);
        const action = a.p && a.manque.length && S.completer ? 'Compléter la fiche' : a.p && S.ouvrirFiche ? 'Ouvrir la fiche' : '';
        return `<button type="button" class="inv-carte${absent ? ' zero' : ''}" data-res-art="${esc(a.id)}"${action ? '' : ' disabled'}>
          <span class="inv-carte-img">${a.image ? `<img class="inv-carte-ph" src="${esc(a.image)}" alt="" loading="lazy">` : '<span class="inv-article-i inv-carte-ph">▣</span>'}<span class="inv-carte-q"><b>${nb(a.l.compte)}</b><small>${absent ? 'absent' : +a.l.compte > 1 ? 'pièces' : 'pièce'}</small></span></span>
          <span class="inv-carte-c"><small class="inv-carte-ref">${esc(a.ref || 'Sans référence')}</small><b class="inv-carte-nom">${esc(a.nom || 'Sans nom')}</b>
            <span class="inv-carte-i"><span><i>Rayon</i>${esc(a.rayons.join(', ') || '—')}</span><span><i>Code-barres</i>${esc(a.cb || '—')}</span><span><i>Prix d’achat</i>${a.pa > 0 ? D.euros(a.pa) : '—'}</span><span><i>Prix de vente</i>${a.pv > 0 ? D.euros(a.pv) : '—'}</span><span><i>Prix moyen</i>${a.pmp > 0 ? D.euros(a.pmp) : '—'}</span></span>
            <span class="inv-etiqs">${a.p ? '' : '<span class="manque">Plus au catalogue</span>'}${MANQUES.filter((m) => a.manque.includes(m[0])).map((m) => (a.prop.some((y) => y.k === m[0]) ? `<span>${m[0] === 'photo' ? 'Photo' : 'Code-barres'} à contrôler</span>` : `<span class="manque">${m[1]}</span>`)).join('')}${a.variante ? '<span>À variantes</span>' : ''}${a.boitage ? `<span>Vendu par ${nb(a.boitage)}</span>` : ''}${a.douteux ? '<span class="manque">Prix à vérifier</span>' : ''}</span>
            ${action ? `<span class="inv-carte-dep">${action} ›</span>` : ''}</span></button>`; };
      // Fiche « À contrôler » : la trouvaille en grand, d'où elle vient, et deux réponses. L'article en sort dès qu'on a répondu.
      const fiche = (a) => `<article class="inv-ctl" data-res-ctl="${esc(a.id)}">${a.prop.map((y) => `<div class="inv-ctl-p" data-k="${y.k}" data-v="${esc(y.v)}">
          ${y.k === 'photo' ? `<span class="inv-ctl-img"><img src="${esc(y.v)}" alt="Photo proposée pour ${esc(a.nom || a.ref)}" loading="lazy" referrerpolicy="no-referrer"></span>` : `<p class="inv-ctl-code"><small>Code-barres trouvé</small><b>${esc(y.v)}</b></p>`}
          <div class="inv-ctl-t"><small class="inv-carte-ref">${esc(a.ref || 'Sans référence')}${a.marque ? ` · ${esc(a.marque)}` : ''}</small><b>${esc(a.nom || 'Sans nom')}</b>
            ${y.note ? `<p class="inv-ctl-note">${esc(y.note)}</p>` : ''}${/^https?:/.test(y.page || '') ? `<a href="${esc(y.page)}" target="_blank" rel="noopener noreferrer">Voir la page${y.source ? ` sur ${esc(y.source)}` : ''}</a>` : ''}</div>
          <div class="inv-ctl-a"><button type="button" class="inv-btn-verre" data-res-rep="non">Refuser</button><button type="button" class="inv-btn-metal" data-res-rep="oui">Valider</button></div></div>`).join('')}</article>`;
      const dessiner = (sansListe) => {
        r = resume(S.db(), x, [...fiches.values()]); const pc = r.nb ? Math.floor((r.complets / r.nb) * 100) : 0;
        const parM = filtrerResume(r.lignes, f, 'manque'); const parT = filtrerResume(r.lignes, f, 'type'); const parR = filtrerResume(r.lignes, f, 'rayon'); const parP = filtrerResume(r.lignes, f, 'prix'); const vus = filtrerResume(r.lignes, f);
        const aControler = parM.filter((a) => a.prop.length).length; const incomplets = parM.filter((a) => a.manque.length).length;
        tete.innerHTML = `<div class="inv-res-bilan"><b>${nb(r.complets)}</b><span>fiche${s(r.complets)} complète${s(r.complets)} sur ${nb(r.nb)} article${s(r.nb)} compté${s(r.nb)}</span><em>${pc} %</em></div>
          <div class="inv-rayon-prog"><span style="width:${pc}%"></span></div>
          <div class="inv-puces" role="group" aria-label="Ce qui manque sur la fiche">${puce('manque', '', 'Tous', parM.length)}${S.controler && (aControler || f.manque === 'controler') ? puce('manque', 'controler', 'À contrôler', aControler) : ''}${puce('manque', 'incomplet', 'À compléter', incomplets)}${MANQUES.map((m) => puce('manque', m[0], m[1], parM.filter((a) => a.manque.includes(m[0])).length)).join('')}${puce('manque', 'complet', 'Complets', parM.length - incomplets)}</div>
          <div class="inv-puces" role="group" aria-label="Type de produit">${puce('type', '', 'Tous les types', parT.length)}${puce('type', 'variante', 'Produits à variantes', parT.filter((a) => a.variante).length)}${puce('type', 'boitage', 'Vente par boîtage', parT.filter((a) => a.boitage).length)}</div>
          <div class="inv-puces" role="group" aria-label="Prix">${puce('prix', '', 'Tous les prix', parP.length)}${PRIX.map((y) => puce('prix', y[0], y[1], parP.filter(y[2]).length)).join('')}</div>
          ${f.cat ? `<div class="inv-puces"><button type="button" class="inv-puce actif" data-res-f="cat" data-v="">Catégorie : ${esc(f.cat === '-' ? 'À classer' : D.categorie(f.cat))} ✕</button></div>` : ''}`;
        const rs = [...new Set([...tousDe(x), ...r.lignes.flatMap((a) => a.rayons)])]; const parRayon = new Map(); parR.forEach((a) => a.rayons.forEach((k) => parRayon.set(k, (parRayon.get(k) || 0) + 1)));
        if (document.activeElement !== sel || !sel.options.length) sel.innerHTML = `<option value="">Tous les rayons (${nb(parR.length)})</option>${rs.map((k) => `<option value="${esc(k)}"${k === f.rayon ? ' selected' : ''}>${esc(k)} (${nb(parRayon.get(k) || 0)})</option>`).join('')}`;
        const controle = f.manque === 'controler' && !!S.controler; liste.className = controle ? 'inv-ctls' : 'inv-cartes';
        if (!sansListe) liste.innerHTML = vus.slice(0, f.max).map(controle ? fiche : carte).join('');
        suite.innerHTML = !vus.length ? `<p class="inv-vide">${r.nb ? (controle ? 'Tout est contrôlé.' : 'Aucun article avec ces filtres.') : 'Rien de compté pour l’instant.'}</p>` : vus.length > f.max ? `<button type="button" class="inv-btn-verre inv-res-plus" data-res-plus>Afficher la suite (${nb(vus.length - f.max)})</button>` : '';
      };
      const lire = async (tout) => { const ids = x.lignes.map((l) => l.produit).filter((k) => k && (tout || !fiches.has(k))); if (!ids.length) return; const l = await S.produits(ids); if (tout) fiches = new Map(); l.forEach((p) => fiches.set(p.id, p)); };
      const maj = async (tout) => { try { await lire(tout); if (el.isConnected) dessiner(); } catch (err) { if (el.isConnected && !r) tete.innerHTML = `<p class="inv-vide">Fiches illisibles : ${esc(err.message)}</p>`; } };
      if (S.ecouter) S.ecouter(() => { if (!el.isConnected) return false; x = inv(S.db(), id) || x; maj(); });
      const choisir = (k, v) => { f[k] = v; f.max = 60; dessiner(); };
      tete.addEventListener('click', (e) => { const b = e.target.closest('[data-res-f]'); if (!b) return; const g = b.dataset.resF; const v = b.dataset.v; choisir(g, v); const n = tete.querySelector(`[data-res-f="${g}"][data-v="${v}"]`); if (n) n.focus({ preventScroll: true }); });
      sel.addEventListener('change', () => { if (r) choisir('rayon', sel.value); });
      let attente = null; el.querySelector('[data-res-q]').addEventListener('input', (e) => { f.q = e.target.value; clearTimeout(attente); attente = setTimeout(() => { if (el.isConnected && r) choisir('q', f.q); }, 160); });
      suite.addEventListener('click', (e) => { if (e.target.closest('[data-res-plus]')) { f.max += 120; dessiner(); } });
      liste.addEventListener('click', (e) => { const b = e.target.closest('[data-res-art]'); const a = b && r.lignes.find((y) => y.id === b.dataset.resArt); if (!a || !a.p) return;
        if (a.manque.length && S.completer) completer(a); else if (S.ouvrirFiche) S.ouvrirFiche(a.id); });
      // Réponses du contrôle. La fiche traitée part sans redessiner les autres (les photos ne clignotent pas, on garde sa place).
      liste.addEventListener('click', async (e) => { const b = e.target.closest('[data-res-rep]'); if (!b) return;
        const z = b.closest('.inv-ctl-p'); const art = b.closest('[data-res-ctl]'); const id = art.dataset.resCtl; const oui = b.dataset.resRep === 'oui'; const bs = z.querySelectorAll('button'); bs.forEach((y) => { y.disabled = true; });
        try {
          const p = await S.controler(id, z.dataset.k, oui, z.dataset.v); fiches.set(p.id, p); if (!el.isConnected) return;
          const suivant = (z.nextElementSibling || (art.nextElementSibling || art.previousElementSibling || {}).firstElementChild); z.remove(); if (!art.children.length) art.remove();
          dessiner(liste.children.length > 6); const n = suivant && suivant.isConnected ? suivant.querySelector('[data-res-rep="oui"]') : liste.querySelector('[data-res-rep="oui"]'); if (n && e.detail === 0) n.focus({ preventScroll: true });
          ctx.notifier(`${p.ref || 'Article'} : ${z.dataset.k === 'photo' ? `photo ${oui ? 'validée' : 'refusée'}` : `code-barres ${oui ? 'validé' : 'refusé'}`}.`);
        } catch (err) { bs.forEach((y) => { y.disabled = false; }); ctx.notifier('Non enregistré : ' + err.message); if (/autre appareil/.test(err.message)) maj(true); } });
      liste.addEventListener('error', (e) => { const z = e.target.closest && e.target.closest('.inv-ctl-p'); if (!z) return; e.target.parentElement.innerHTML = '<span>Photo illisible</span>'; const b = z.querySelector('[data-res-rep="oui"]'); if (b) b.disabled = true; }, true);
      // Fenêtre « Compléter la fiche » : seulement les champs qui manquent.
      const completer = (a) => {
        const m = document.createElement('div'); m.className = 'inv-modale'; const q = (k) => a.manque.includes(k); let photo = '';
        m.innerHTML = `<form class="inv-modale-boite inv-nouveau inv-completer" role="dialog" aria-modal="true" aria-label="Compléter la fiche" autocomplete="off"><h2>Compléter la fiche</h2><p><b>${esc(a.ref || 'Sans référence')}</b> ${esc(a.nom)}</p>
          ${q('nom') ? '<label>Nom de l’article<input name="libelle" maxlength="140"></label>' : ''}${q('ref') ? '<label>Référence<input name="ref" maxlength="60"></label>' : ''}
          ${q('cb') ? '<label>Code-barres<input name="code_barres" inputmode="numeric" maxlength="18" placeholder="Scanner ou taper"></label>' : ''}
          ${q('photo') ? '<div class="inv-res-photo"><span data-res-apercu class="inv-article-i">▣</span><div><label class="inv-btn-verre">Prendre ou choisir une photo<input type="file" name="fichier" accept="image/*"></label><label>Ou le lien d’une image<input name="lien" inputmode="url" placeholder="https://"></label></div></div>' : ''}
          <div class="inv-actions">${S.ouvrirFiche ? '<button type="button" class="inv-lien" data-res-fiche>Ouvrir la fiche complète</button>' : ''}<button type="button" class="inv-btn-verre" data-non>Annuler</button><button type="submit" class="inv-btn-metal">Enregistrer</button></div></form>`;
        const fo = m.querySelector('form'); const v = (k) => (fo.elements[k] ? fo.elements[k].value.trim() : ''); const fermer = () => { m.remove(); const c = [...liste.children].find((y) => y.dataset.resArt === a.id); if (c) c.focus({ preventScroll: true }); };
        const apercu = (u) => { m.querySelector('[data-res-apercu]').innerHTML = estImage(u) ? `<img src="${esc(u)}" alt="Aperçu de la photo">` : '▣'; };
        m.addEventListener('click', (e) => { if (e.target.closest('[data-non]')) fermer(); else if (e.target.closest('[data-res-fiche]')) { m.remove(); S.ouvrirFiche(a.id); } });
        m.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fermer(); } });
        if (q('photo')) {
          fo.elements.fichier.addEventListener('change', async () => { const fi = fo.elements.fichier.files[0]; if (!fi) return; try { photo = await lirePhoto(fi); fo.elements.lien.value = ''; apercu(photo); } catch (err) { photo = ''; apercu(''); ctx.notifier(err.message); } });
          fo.elements.lien.addEventListener('input', () => { photo = ''; fo.elements.fichier.value = ''; apercu(v('lien')); }); }
        fo.addEventListener('submit', async (e) => { e.preventDefault(); e.stopPropagation(); const c = { libelle: v('libelle'), ref: v('ref'), code_barres: v('code_barres'), image: photo || v('lien') };
          if (!Object.values(c).some(Boolean)) { ctx.notifier('Remplissez au moins un champ.'); return; }
          const b = fo.querySelector('[type="submit"]'); b.disabled = true;
          try { const p = await S.completer(a.id, c); fiches.set(p.id, p); ctx.notifier(`${p.ref || 'Fiche'} : fiche complétée.`); if (el.isConnected) dessiner(); fermer(); }
          catch (err) { b.disabled = false; ctx.notifier('Fiche non enregistrée : ' + err.message); } });
        // Une trouvaille attend le contrôle : elle est déjà dans la case, avec sa provenance ; l'enregistrer vaut validation.
        a.prop.forEach((y) => { const c = fo.elements[y.k === 'photo' ? 'lien' : 'code_barres']; if (!c) return; c.value = y.v; if (y.k === 'photo') apercu(y.v); });
        if (a.prop.length) fo.querySelector('p').insertAdjacentHTML('afterend', `<p class="inv-ctl-note">Trouvé sur ${esc([...new Set(a.prop.map((y) => y.source || 'internet'))].join(', '))} : à vérifier avant d’enregistrer.</p>`);
        el.appendChild(m); const p1 = fo.querySelector('input:not([type="file"])'); if (p1 && p1.name !== 'lien') p1.focus(); else fo.querySelector('[data-non]').focus();
      };
      await maj(true);
    } };
  }

  // Monte le module dans un élément (tablette : onglet Inventaire ; PC : page du CRM). Renvoie { aller(route), route }.
  function monter(el, ctx, route = 'liste') {
    const m = { route };
    const c = { ...ctx, aller: (r) => m.aller(r) };
    m.aller = (r) => {
      m.route = r || 'liste'; if (ctx.surRoute) ctx.surRoute(m.route);
      const [vue, id] = m.route.split('/');
      const res = vue === 'saisie' ? ecranSaisie(c, id) : vue === 'analyse' ? ecranAnalyse(c, id) : vue === 'resume' ? ecranResume(c, id) : ecranListe(c);
      el.innerHTML = res.html;
      if (res.apres) res.apres(el.firstElementChild);
    };
    el.addEventListener('click', (e) => { const a = e.target.closest('[data-inv-aller]'); if (a && el.contains(a)) { e.preventDefault(); e.stopPropagation(); m.aller(a.dataset.invAller); } });
    m.aller(route);
    return m;
  }

  // Page du CRM sur PC : route « inventaire[/saisie|analyse|resume/<id>] » (js/crm.js). Le CRM garde la route (retour, rechargement).
  P.inventaire = (v, a) => {
    const route = ['saisie', 'analyse', 'resume'].includes(a[0]) ? `${a[0]}/${a[1]}` : 'liste';
    return { html: '<div class="inv-hote" data-inv-hote></div>', apres: (el) => {
      monter(el.querySelector('[data-inv-hote]') || el, { source: sourcePC(v), notifier: v.notifier, marque: 'CRM · Stock', accueil: true,
        surRoute: (r) => { if (r !== route) { const cible = r === 'liste' ? 'inventaire' : `inventaire/${r}`; setTimeout(() => v.aller(cible), 0); } } }, route);
    } };
  };

  // Ouvre le compte rendu déjà filtré (accueil : clic sur un rayon, une catégorie, un prix).
  const filtrer = (id, f) => FILTRES.set(id, { ...SANS_FILTRE, ...f });
  D.inventaire = { groupesDe, filtrer, fenetre, analyser, bilan, resume, filtrerResume, completerFiche, controlerFiche, finir, nouveau, appliquerComptage, appliquerRetrait, appliquerSuppression, appliquerDeplacement, appliquerDeplacementEtage, appliquerOrdre, articlesEtage, produitInventaire, prevoirStock, appliquerStock, appliquerRayonFini, validerParFiche, sourcePC, monter, avecTable, sb: (D.inventaire && D.inventaire.sb) || null };
})();
