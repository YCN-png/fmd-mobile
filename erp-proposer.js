// FMD — articles proposés au moment de valider une commande client (28/12/2026, demande de Yacine : « lorsque je veux valider une commande,
// propose-moi une liste de références susceptibles de l'intéresser, pouvoir les ajouter à la commande et/ou finaliser »).
// Deux listes : ce qui va avec les articles de la commande (mêmes règles que le panier de la boutique : site-v4/complements.mjs, lu par
// /api/complements) et ce que ce client commande souvent (ses commandes). Seulement des articles en vente et en stock, au prix automatique du client.
// Partagé avec FMD Mobile (mobile/app.js) : calcul commun, fenêtre propre à chaque écran.
(function () {
  'use strict';
  const D = (window.FMDERP = window.FMDERP || {}); const U = D.ui; const esc = U ? U.esc : String;
  const JOURS = 730, FOIS = 2, MAX = 5, ATTENTE = 2500; const FRAIS = /^(frais|transport|livraison|eco[- ]?(part|contrib))/i;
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

  // Articles commandés au moins 2 fois par ce client depuis 2 ans, les plus fréquents d'abord : [{ id ou ref, fois, date }].
  // Une ligne importée sans produit relié n'a que sa référence ; parRef (facultatif) la relie au catalogue.
  function habitudes(db, tiersId, parRef) {
    const debut = D.ajout(D.auj(), -JOURS); const rendu = D.quantitesRendues(db); const par = new Map();
    (db.commandes || []).forEach((c) => { if (c.tiers !== tiersId || ['brouillon', 'annulee'].includes(c.etat) || String(c.date || '').slice(0, 10) < debut) return; const vus = new Set();
      (c.lignes || []).forEach((l) => { const ref = cleRef(l.ref_import); const id = l.produit || (ref && parRef && parRef(ref)) || ''; if ((!id && !ref) || FRAIS.test(String(l.desc || '').trim()) || !(D.qteVendue(rendu, l) > 0)) return;
        const k = id ? `id:${id}` : `ref:${ref}`; if (vus.has(k)) return; vus.add(k);
        const x = par.get(k) || { id, ref: id ? '' : ref, fois: 0, date: '' }; x.fois += 1; if (String(c.date) > x.date) x.date = String(c.date); par.set(k, x); }); });
    return [...par.values()].filter((x) => x.fois >= FOIS).sort((a, b) => b.fois - a.fois || b.date.localeCompare(a.date));
  }

  // Les deux listes finales : [{ p, dit }]. trouver(x) rend la fiche d'une proposition ; prix(p) le prix unitaire du client.
  function choisir(db, d, comp, hab, trouver, prix) {
    const pris = new Set(idsDe(d));
    const garder = (l, dit) => { const r = []; for (const x of l) { const p = trouver(x); if (!p || pris.has(p.id) || !p.en_vente || FRAIS.test(String(p.libelle || '').trim()) || !(prix(p) > 0) || D.manqueStock(p, D.pasVente(p), D.misDeCote(db, p.id))) continue;
      pris.add(p.id); r.push({ p, dit: dit(x) }); if (r.length === MAX) break; } return r; };
    return { avec: garder(comp, (x) => x.dit || ''), souvent: garder(hab, (x) => `Commandé ${x.fois} fois, la dernière le ${D.jour(x.date)}`) };
  }
  D.proposer = { complements, habitudes, choisir, idsDe };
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
      v.fenetre(titre, `<p class="erp-gris">Ces articles peuvent intéresser ${esc(nom)}. Ajoutez ceux que vous voulez, puis finalisez.</p>${groupe('Va avec cette commande', etat.l.avec)}${groupe('Ce client en commande souvent', etat.l.souvent)}`, pied(), (b) => {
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
      etat.l = choisir(db, d, comp, habitudes(db, d.tiers, parRef), (x) => D.produit(db, x.id), (p) => +D.prixPour(db, d.tiers, p.id).pu || 0);
      return etat.l.avec.length + etat.l.souvent.length > 0; };
    const ids = idsDe(d0); if (!ids.length) return false;
    const pret = memo.get(ids.slice(0, 100).join());
    if (pret) { if (!preparer(pret)) return false; montrer(); return true; }
    let boite = null; v.fenetre(titre, '<p class="erp-gris" role="status">Recherche des articles qui peuvent l’intéresser…</p>', pied(true), (b) => { boite = b; brancher(b); });
    complements(ids).then((c) => { if (!boite || !boite.isConnected) return; if (preparer(c)) montrer(); else finaliser(); });
    return true;
  };
})();
