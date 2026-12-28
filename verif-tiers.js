// FMD — « Vérifier tiers » : règles communes au CRM du PC (catégories, doublons de la fusion) et à FMD Mobile (mobile/app.js).
// 28/12/2026 : page « Vérifier les tiers » du PC retirée (demande de Yacine) ; FMD Mobile garde son bouton « Vérifier ».
// 22/12/2026, demande : « creer un truc "verifier tiers" choisir si c bien un tiers ou un client verifier les doublons, les
// encours, les rangers dans la bonne categories avec le code APE/NAF ».
// Rien n'est modifié tant que la personne n'a pas validé ; aucune fiche n'est supprimée ni fusionnée.
// Champs ajoutés à la fiche tiers (crm.json) : categorie (id ci-dessous), verif { d, par }, pas_doublon { <id tiers>: true }
// (un objet et non une liste : la fusion entre postes se fait champ par champ, js/erp-nuage.js).
(function () {
  'use strict';
  const D = (window.FMDERP = window.FMDERP || {});

  // ---------- catégories d'activité (métiers d'une quincaillerie professionnelle) ----------
  // Deux nomenclatures INSEE à la fois : NAF rév. 2 (lettres A–F, Z) et NAF 2025 (lettres G–L, Y), officielle le 01/01/2027.
  // Le même numéro peut changer de sens (43.91B = couverture, 43.91Y = maçonnerie) : la lettre décide.
  // [id, nom, débuts de code NAF rév. 2, débuts de code NAF 2025] ; la première ligne qui correspond gagne.
  const REGLES = [
    ['electricite', 'Électricité', '43.21 42.22 35.1', '43.21 42.22 35.1'],
    ['plomberie', 'Plomberie, chauffage, climatisation', '43.22 35.3', '43.22 35.3'],
    ['menuiserie', 'Menuiserie, agencement', '43.32A 43.32C 16 31', '43.32G 16 31'],
    ['metallerie', 'Serrurerie, métallerie', '43.32B 25', '43.32H 25'],
    ['platrerie', 'Plâtrerie, isolation', '43.31 43.29A', '43.31 43.23'],
    ['finitions', 'Peinture, vitrerie, sols, finitions', '43.33 43.34 43.39', '43.33 43.34 43.35'],
    ['couverture', 'Charpente, couverture, étanchéité', '43.91 43.99A', '43.41'],
    ['tp', 'Terrassement, travaux publics', '42 43.1 43.99E', '42 43.1 43.50 43.99G'],
    ['maconnerie', 'Maçonnerie, gros œuvre, construction', '41.2 43.99', '41 43.42 43.91 43.99'],
    ['batiment', 'Autres métiers du bâtiment', '43', '43'],
    ['paysage', 'Paysage, agriculture', '01 02 03 81.3', '01 02 03 81.3'],
    ['garage', 'Garage, véhicules', '45', '95.31 95.32 46.71 46.72 46.73 47.81 47.82 47.83'],
    ['entretien', 'Nettoyage, entretien des bâtiments', '81', '81'],
    ['immobilier', 'Immobilier, syndics, bailleurs', '68 41.1', '68'],
    ['etudes', 'Architectes, bureaux d’études', '71', '71'],
    ['negoce', 'Commerce, négoce', '46 47', '46 47'],
    ['transport', 'Transport, logistique', '49 50 51 52 53', '49 50 51 52 53'],
    ['hotellerie', 'Hôtellerie, restauration', '55 56', '55 56'],
    ['collectivite', 'Collectivités, administrations', '84', '84'],
    ['associations', 'Enseignement, associations, culture, sport', '85 90 91 92 93 94', '85 90 91 92 93 94'],
    ['sante', 'Santé, action sociale', '75 86 87 88', '75 86 87 88'],
    ['industrie', 'Industrie', '05 06 07 08 09 1 2 30 32 33 35 36 37 38 39', '05 06 07 08 09 1 2 30 32 33 35 36 37 38 39'],
    ['services', 'Bureaux, autres services', '58 59 6 7 8 9', '58 59 6 7 8 9'],
    ['particulier', 'Particuliers', '', ''],
  ].map(([id, nom, a, b]) => ({ id, nom, r2: a.split(' ').filter(Boolean), n25: b.split(' ').filter(Boolean) }));
  const CATEGORIES = REGLES.map((r) => [r.id, r.nom]);
  const nomCategorie = (id) => (CATEGORIES.find((c) => c[0] === id) || ['', ''])[1];
  // « 4674A », « 46.74 a » → « 46.74A » ; illisible → ''
  const normNaf = (s) => { const m = /^(\d{2})\.?(\d{2})([A-Z])?$/.exec(String(s || '').replace(/\s+/g, '').toUpperCase()); return m ? `${m[1]}.${m[2]}${m[3] || ''}` : ''; };
  const categorieNaf = (naf) => { const c = normNaf(naf); if (!c) return ''; const k = /[G-Y]$/.test(c) ? 'n25' : 'r2';
    const r = REGLES.find((x) => x[k].some((p) => c.startsWith(p))); return r ? r.id : ''; };
  // Catégorie proposée : particulier d'après le type, sinon le code APE, sinon le type « Administration ».
  const proposer = (t) => (t.type === 'Particulier' ? 'particulier' : categorieNaf(t.naf) || (t.type === 'Administration' ? 'collectivite' : ''));

  // ---------- doublons ----------
  const chiffres = (s) => String(s || '').replace(/\D/g, '');
  const plat = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\./g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const FORMES = new Set('sarl sas sasu eurl sa sci snc ei eirl scop selarl ets etablissement etablissements ste societe entreprise groupe monsieur madame mr mme m et de des du la le les l d'.split(' '));
  // Nom sans forme juridique, mots dans l'ordre alphabétique : « SARL Dupont Père » = « DUPONT PERE ».
  const cleNom = (s) => { const mots = plat(s).split(' '); const utiles = mots.filter((m) => m && !FORMES.has(m)); return (utiles.length ? utiles : mots).sort().join(' '); };
  const siretDe = (t) => { const s = chiffres(t.siret); return s.length === 14 ? s : ''; };
  const sirenDe = (t) => siretDe(t).slice(0, 9) || (chiffres(t.siren).length === 9 ? chiffres(t.siren) : '');
  const telsDe = (t) => [...new Set([t.tel, t.portable].map((x) => chiffres(x).slice(-9)).filter((x) => x.length === 9 && !/^(\d)\1+$/.test(x)))];
  const CLES = [['siret', (t) => [siretDe(t)]], ['siren', (t) => [sirenDe(t)]], ['nom', (t) => [cleNom(t.nom)]], ['email', (t) => [String(t.email || '').trim().toLowerCase()]], ['tel', telsDe]];
  // Un seul passage sur toutes les fiches ; doublonsDe(index, t) lit ensuite l'index.
  const indexer = (db) => { const ix = {}; CLES.forEach(([k, f]) => { const m = (ix[k] = new Map()); (db.tiers || []).forEach((t) => f(t).forEach((v) => { if (v) { if (m.has(v)) m.get(v).push(t); else m.set(v, [t]); } })); }); return ix; };
  const PARTAGE_MAX = 5; // e-mail ou téléphone présent sur plus de fiches : numéro « bouche-trou », pas un indice
  // → [{ t, niveau: 3 certain | 2 probable | 1 à regarder, raisons: [texte] }], sans les couples déjà déclarés différents
  function doublonsDe(ix, t) {
    const res = new Map();
    const noter = (x, niveau, raison) => { const r = res.get(x.id) || { t: x, niveau: 0, raisons: [] }; r.niveau = Math.max(r.niveau, niveau); r.raisons.push(raison); res.set(x.id, r); };
    CLES.forEach(([k, f]) => f(t).forEach((v) => { if (!v) return; const l = ix[k].get(v) || []; if ((k === 'email' || k === 'tel') && l.length > PARTAGE_MAX) return;
      l.forEach((x) => { if (x.id === t.id || (t.pas_doublon || {})[x.id] || (x.pas_doublon || {})[t.id]) return;
        if (k === 'siret') noter(x, 3, 'même SIRET');
        else if (k === 'siren') { if (!siretDe(t) || siretDe(t) !== siretDe(x)) noter(x, 2, siretDe(t) && siretDe(x) ? 'même entreprise (SIREN), autre établissement' : 'même SIREN'); }
        else if (k === 'nom') { const loin = t.cp && x.cp && String(t.cp).trim() !== String(x.cp).trim(); noter(x, loin ? 1 : 2, loin ? 'même nom, autre code postal' : 'même nom'); }
        else if (k === 'email') noter(x, 2, 'même e-mail');
        else if (!(res.get(x.id) || { raisons: [] }).raisons.includes('même téléphone')) noter(x, 1, 'même téléphone'); }); }));
    return [...res.values()].sort((a, b) => b.niveau - a.niveau || String(a.t.nom).localeCompare(String(b.t.nom), 'fr'));
  }
  const NIVEAUX = { 3: ['ko', 'Doublon certain'], 2: ['att', 'Doublon probable'], 1: ['neutre', 'À regarder'] };

  // ---------- nature ----------
  // Client et prospect sont deux lignes distinctes (26/12/2026, demande de Yacine), toujours selon la règle du 17/12/2026 :
  // client = a une commande. La ligne qui contredit la règle est bloquée et l'explique (refusNature).
  // « Simple tiers » = ni client, ni prospect, ni fournisseur (D.recalerNatures n'y touche pas).
  const NATURES = [['client', 'Client', 'Il a déjà commandé'], ['prospect', 'Prospect', 'Il pourrait nous acheter, pas encore de commande'], ['fourn', 'Fournisseur', 'Nous lui achetons'], ['deux', 'Client ou prospect, et fournisseur', 'Il nous achète, ou pourrait nous acheter, et nous lui achetons'], ['tiers', 'Simple tiers', 'Ni client ni fournisseur : banque, assurance, administration…']];
  const natureDe = (t) => ((t.client || t.prospect) ? (t.fournisseur ? 'deux' : t.client ? 'client' : 'prospect') : t.fournisseur ? 'fourn' : 'tiers');
  const aCommande = (db, id) => (db.commandes || []).some((c) => c.tiers === id && c.etat !== 'brouillon' && c.etat !== 'annulee');
  // Changement impossible sans casser des documents existants → phrase d'explication, sinon ''.
  function refusNature(db, t, choix) {
    const n = (k) => (db[k] || []).filter((d) => d.tiers === t.id).length; const s = (x, m) => `${x} ${m}${x > 1 ? 's' : ''}`;
    if (D.estParticulier(t)) return choix === 'client' ? '' : 'Compte générique des ventes au comptoir : toujours client.';
    if (choix === 'client' && !aCommande(db, t.id)) return 'Pas encore de commande : il passera client tout seul à la première.';
    if (choix === 'prospect' && aCommande(db, t.id)) return 'Il a déjà une commande : il est client.';
    if (choix === 'fourn' || choix === 'tiers') { const l = [[n('propositions'), 'proposition'], [n('commandes'), 'commande'], [n('factures'), 'facture']].filter((x) => x[0]).map((x) => s(...x)); if (l.length) return `Ce tiers a déjà ${l.join(', ')} : il doit rester ${aCommande(db, t.id) ? 'client' : 'prospect'}.`; }
    if ((choix === 'client' || choix === 'prospect' || choix === 'tiers') && t.fournisseur) {
      const l = [[n('achats'), 'commande fournisseur'], [(db.produits || []).filter((p) => (p.fournisseurs || []).some((f) => f.tiers === t.id)).length, 'produit']].filter((x) => x[0]);
      if (l.length) return `Ce tiers est le fournisseur de ${l.map((x) => (x[1] === 'produit' ? s(...x) : `${x[0]} commande${x[0] > 1 ? 's' : ''}`)).join(', ')} : il doit rester fournisseur.`; }
    return '';
  }

  // ---------- état d'une fiche ----------
  function etat(db, ix, t) {
    const doublons = doublonsDe(ix, t); const e = D.encoursDetail(db, t.id);
    return { t, doublons, encours: e, alerteEncours: ['depasse', 'proche', 'retard'].includes(e.statut), propose: proposer(t), verifie: !!(t.verif && t.verif.d) };
  }

  // ---------- validation ----------
  // ch = SEULEMENT ce que la personne a changé (nature, categorie, siret, siren, naf, tva_num, encours_max, pas_doublon: [ids]) :
  // une modification faite au même moment sur un autre poste n'est donc pas écrasée. Lève une erreur si c'est refusé.
  function valider(db, id, ch, par) {
    const t = D.tiers(db, id); if (!t) throw new Error('fiche introuvable (supprimée sur un autre poste ?)');
    const fait = [];
    if (ch.nature && ch.nature !== natureDe(t)) {
      const refus = refusNature(db, t, ch.nature); if (refus) throw new Error(refus);
      const cli = ['client', 'prospect', 'deux'].includes(ch.nature); const avec = cli && aCommande(db, id);
      t.client = avec; t.prospect = cli && !avec; t.fournisseur = ch.nature === 'fourn' || ch.nature === 'deux';
      const compta = String(t.nom || '').normalize('NFD').replace(/[^A-Za-z]/g, '').slice(0, 5).toUpperCase();
      if (cli && !t.code_client) { t.code_client = D.prochaineRef(db, 'cu'); t.compta_client = t.compta_client || '411' + compta; }
      if (t.fournisseur && !t.code_fourn) { t.code_fourn = D.prochaineRef(db, 'su'); t.compta_fourn = t.compta_fourn || '401' + compta; }
      fait.push('nature : ' + NATURES.find((n) => n[0] === ch.nature)[1].toLowerCase());
    }
    if (ch.categorie !== undefined && ch.categorie !== (t.categorie || '')) { t.categorie = ch.categorie; fait.push('catégorie : ' + (nomCategorie(ch.categorie) || 'aucune')); }
    [['siret', 'SIRET'], ['siren', 'SIREN'], ['naf', 'code APE'], ['tva_num', 'n° de TVA']].forEach(([k, l]) => { if (ch[k] !== undefined && ch[k] !== (t[k] || '')) { t[k] = ch[k]; fait.push(l); } });
    if (ch.encours_max !== undefined && +ch.encours_max !== (+t.encours_max || 0)) { t.encours_max = +ch.encours_max || 0; fait.push('encours autorisé'); }
    if ((ch.pas_doublon || []).length) { t.pas_doublon = { ...(t.pas_doublon || {}) }; ch.pas_doublon.forEach((x) => { t.pas_doublon[x] = true; }); fait.push(`${ch.pas_doublon.length} faux doublon${ch.pas_doublon.length > 1 ? 's' : ''} écarté${ch.pas_doublon.length > 1 ? 's' : ''}`); }
    t.verif = { d: D.maintenant(), par: par || D.MOI || '' };
    D.toucher(t); D.evt(db, `Tiers ${t.nom} vérifié`, { par, tiers: t.id, objet: { type: 'tiers', id: t.id }, texte: fait.join(' · ') });
    return t;
  }
  // Fiches sans catégorie dont le code APE (ou le type) donne la catégorie. Une catégorie déjà choisie n'est jamais changée.
  const aRanger = (db) => (db.tiers || []).filter((t) => !t.categorie && proposer(t));
  function ranger(db) { const l = aRanger(db); l.forEach((t) => { t.categorie = proposer(t); D.toucher(t); }); if (l.length) D.evt(db, `${l.length} tiers rangés par catégorie d’après leur code APE`); return l.length; }

  D.verif = { CATEGORIES, NATURES, NIVEAUX, nomCategorie, normNaf, categorieNaf, proposer, indexer, doublonsDe, natureDe, refusNature, aCommande, etat, valider, aRanger, ranger };
})();
