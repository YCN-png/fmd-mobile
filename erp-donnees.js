// FMD — CRM / ERP (refonte du 10 nov. 2026, sur le modèle du logiciel Dolibarr de FMD, captures dans
// « ECO SYSTEME FMD\CRM »). Ce fichier : structure des données + règles métier.
// 18 nov. 2026 : plus AUCUNE donnée fictive (demande de l'utilisateur). Le CRM démarre vide ; les fiches de l'ancienne
// démo (identifiants p1, t1, k1, pr0, co0, fa0, po0… : lettres + chiffres seulement) sont retirées à chaque chargement
// (D.retirerDemo). Les vraies fiches ont des identifiants D.id() (lettres + horodatage en base 36), jamais touchées.
// Enregistrement en ligne : js/erp-nuage.js (cache de ce PC : localStorage « fmd-crm-demo-v3 », nom gardé).
// Utilisé par js/erp-ui.js, erp-tiers.js, erp-catalogue.js, erp-commerce.js et js/crm.js (window.FMDERP).
(function () {
  'use strict';

  const D = (window.FMDERP = window.FMDERP || {});
  const CLE = 'fmd-crm-demo-v3';
  D.TVA = 20;
  D.MOI = 'Farid MEDEGUEB';
  D.COMMERCIAUX = ['Farid MEDEGUEB'];
  // Niveaux de prix (comme Dolibarr : chaque client a un niveau, chaque produit a un prix par niveau).
  // Niveaux de prix supprimés (23 nov. 2026, choix de l'utilisateur) : un seul prix, le prix net (p.prix[0]). Voir js/erp-prix.js.
  D.NIVEAUX = ['Prix net'];
  D.CATEGORIES = [['visserie', 'Visserie & fixation'], ['outillage', 'Outillage'], ['quincaillerie', 'Quincaillerie & serrurerie'],
    ['collage', 'Collage & étanchéité'], ['electricite', 'Électricité & climatisation'], ['masquage', 'Peinture & masquage'], ['vetements', 'Vêtements de travail']];
  D.TYPES_TIERS = ['TPE', 'PME/PMI', 'Grand compte', 'Particulier', 'Administration'];
  D.STATUTS_PROSPECT = [['jamais', 'Jamais contacté'], ['a_contacter', 'À contacter'], ['en_cours', 'Contact en cours'], ['fait', 'Contact réalisé'], ['ne_pas', 'Ne pas contacter']];
  D.POTENTIELS = ['', 'Faible', 'Moyen', 'Fort'];
  D.CONDITIONS = ['À réception', '30 jours', '30 jours fin de mois', '45 jours fin de mois', '60 jours'];
  // Fournisseurs (27/12/2026, demande de Yacine) : 45 jours net tant que rien d'autre n'est choisi sur sa fiche.
  D.COND_FOURN = '45 jours net';
  D.CONDITIONS_FOURN = [...D.CONDITIONS.slice(0, 3), D.COND_FOURN, ...D.CONDITIONS.slice(3)];
  D.condFourn = (t) => (t && t.cond_fourn) || D.COND_FOURN;
  D.MODES = ['Virement', 'Chèque', 'Carte bancaire', 'Prélèvement', 'Espèces'];
  D.EXPEDITIONS = ['Retrait au comptoir', 'Livraison FMD', 'Transporteur', 'Coursier', 'Livraison sur chantier en 2 h'];
  D.LIVRAISON_2H = D.EXPEDITIONS[4]; // proposée sur la boutique (site-v4/chantiers.mjs) : garder le même texte
  D.LIVRAISON_CHANTIER = D.EXPEDITIONS[1]; // livraison au tarif pro choisie sur la boutique (31/12/2026) : même texte dans chantiers.mjs
  D.ORIGINES = ['Comptoir', 'Téléphone', 'E-mail', 'Site internet', 'Visite commerciale', 'Salon'];
  // Un seul endroit de stock (21 nov. 2026, demande : « supprime les différents entrepôts, tout le stock va au même endroit »).
  D.ENTREPOTS = ['Magasin'];
  // États des documents : [id, libellé long, couleur, libellé court]. Couleurs : neutre, att, info, ok, ko.
  D.ETATS = {
    prop: [['brouillon', 'Brouillon', 'neutre', 'Brouillon'], ['ouvert', 'Ouvert', 'att', 'Ouvert'], ['signee', 'Signée (à facturer)', 'ok', 'Signée'],
      ['non_signee', 'Non signée (fermée)', 'ko', 'Non signée'], ['facturee', 'Facturée', 'info', 'Facturée']],
    cmd: [['brouillon', 'Brouillon', 'neutre', 'Brouillon'], ['attente_tarif', 'En attente de tarif', 'att', 'En attente de tarif'], ['validee', 'Validée', 'att', 'Validée'], ['en_cours', 'En cours', 'info', 'En cours'],
      ['livree', 'Livrée', 'ok', 'Livrée'], ['facturee', 'Facturée', 'info', 'Facturée'], ['annulee', 'Annulée', 'ko', 'Annulée']],
    // Commandes fournisseurs (19 nov. 2026, demande : même visuel que les chantiers de FM'RENOV) : Commande envoyée → AR reçu →
    // Commande reçue → Attente de facture → Classée facturée. Anciens « Validé » / « Approuvé » : repassés en brouillon (D.migrerAchats).
    achat: [['brouillon', 'Brouillon', 'neutre', 'Brouillon'], ['commande', 'Commande envoyée', 'info', 'Envoyée'], ['ar_recu', 'AR reçu (confirmation)', 'info', 'AR reçu'],
      ['recue_partiel', 'Reçue partiellement', 'att', 'Reçue en partie'], ['recue', 'Commande reçue', 'att', 'Reçue'], ['attente_facture', 'Attente de facture', 'att', 'Attente facture'],
      ['facturee', 'Classée facturée', 'ok', 'Facturée'], ['annule', 'Annulé', 'ko', 'Annulé'], ['refuse', 'Refusé', 'ko', 'Refusé']],
    fact: [['impayee', 'Impayée', 'att', 'Impayée'], ['retard', 'En retard', 'ko', 'En retard'], ['payee', 'Payée', 'ok', 'Payée']],
    // Retours fournisseur (20 nov. 2026) : brouillon → validé (stock déduit) ; annulé après validation = stock remis.
    retour: [['brouillon', 'Brouillon', 'neutre', 'Brouillon'], ['valide', 'Validé (stock déduit)', 'ok', 'Validé'], ['annule', 'Annulé', 'ko', 'Annulé']],
  };
  D.ETAPES_ACHAT = ['Commande envoyée', 'AR reçu', 'Commande reçue', 'Attente de facture', 'Classée facturée'];
  // AR facultatif (24/12/2026) : commande déjà reçue sans AR → l'étape s'appelle « Sans AR », jamais « AR reçu ».
  D.etapesAchat = (d) => (D.etapeAchat(d) >= 2 && d.etat !== 'ar_recu' && !d.ar_piece && !d.ar_num && !d.ar_date ? D.ETAPES_ACHAT.map((x) => (x === 'AR reçu' ? 'Sans AR' : x)) : D.ETAPES_ACHAT);
  // nombre d'étapes faites (0 = brouillon … 5 = classée facturée)
  D.etapeAchat = (d) => ({ commande: 1, ar_recu: 2, recue_partiel: 2, recue: 3, attente_facture: 4, facturee: 5 })[d.etat] || 0;
  // Encours fournisseur (19 nov. 2026) : factures fournisseur non payées = commandes « Classée facturée » pas encore payées.
  D.encoursFourn = (db, tiersId) => D.arrondi(db.achats.filter((a) => a.tiers === tiersId && a.etat === 'facturee' && !a.payee).reduce((s, a) => s + (+a.facture_ttc || D.ttc(a)), 0));
  D.migrerAchats = (db) => { let ch = false; (db.achats || []).forEach((a) => { if (a.etat === 'valide' || a.etat === 'approuve') { a.etat = 'brouillon'; D.toucher(a); ch = true; } }); return ch; };
  D.etat = (type, id) => D.ETATS[type].find((e) => e[0] === id) || D.ETATS[type][0];

  // ---------- outils ----------
  const fmtE = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
  const fmtR = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  const fmtN = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
  D.euros = (n) => fmtE.format(n || 0);
  D.eurosRond = (n) => fmtR.format(n || 0);
  D.nombre = (n) => fmtN.format(n || 0);
  // Coefficient de marge (23 nov. 2026) = prix de vente HT ÷ prix de revient HT (ex. coef. 1,60 : vendu 1,60 € pour 1 € de revient).
  // Sans prix de revient : pas de coefficient (null / texte vide).
  D.coefMarge = (vente, revient) => (+revient > 0 ? (+vente || 0) / +revient : null);
  D.coefTxt = (vente, revient) => { const c = D.coefMarge(vente, revient); return c == null ? '' : `coef. ${c.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`; };
  // « 120,00 € · 37 % · coef. 1,60 » : marge en €, taux de marge (sur le prix de vente) et coefficient
  D.margeTxt = (vente, revient) => { const m = (+vente || 0) - (+revient || 0); const c = D.coefTxt(vente, revient);
    return `${D.euros(m)}${+vente ? ` · ${Math.round((m / +vente) * 100)} %` : ''}${c ? ` · ${c}` : ''}`; };
  D.iso = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  D.auj = () => D.iso(new Date());
  D.ajout = (d, n) => { const x = new Date(String(d).length === 10 ? d + 'T12:00:00' : d); x.setDate(x.getDate() + n); return D.iso(x); };
  D.jour = (d) => (d ? new Date(String(d).length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('fr-FR') : '—');
  D.heure = (d) => (d && String(d).length > 10 ? new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '');
  D.maintenant = () => new Date().toISOString();
  D.id = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  D.arrondi = (n) => Math.round(n * 100) / 100;

  // ---------- montants ----------
  D.htLigne = (l) => (l.ht_net != null ? l.ht_net : D.arrondi(l.qte * l.pu * (1 - (l.remise || 0) / 100))); // ht_net : vente après avoir (D.ventes)
  D.ht = (doc) => D.arrondi(doc.lignes.reduce((s, l) => s + D.htLigne(l), 0));
  // Ventes comptées dans le CA, la marge, le top et les statistiques produits (24 nov. 2026) : commandes clients
  // + factures importées sans commande (import de l'historique, erp-historique.js) + avoirs (en négatif : un avoir baisse
  // le CA et la marge). Les factures « normales » viennent d'une commande : déjà comptées par elle.
  // 17/12/2026 : COMMANDES SEULEMENT partout (demande : « prends en compte que les commandes et non les factures, faut pas
  // qu'il y ait un doublon » puis « la même partout ») : une vente facturée et aussi importée comme commande (ou facture
  // importée sans « N° commande liée ») était comptée deux fois. Factures jamais comptées dans le CA / la marge ; avoirs déduits de la commande d'origine depuis le 29/12/2026.
  // Client de test (26/12/2026, demande de Yacine : « sur le vrai mais je veux pas toucher au stock ») : UNE fiche fictive, identifiant
  // fixe. Ses documents se voient partout (listes, fiche, PDF, relances, boutique) mais ne comptent nulle part : ni stock (sorties,
  // réservé, mis de côté), ni CA, marge, meilleures ventes, commissions ou Compta ; ses numéros sont à part (CO-TEST-001, FA-TEST-001…).
  // Même identifiant dans infra/vps/boutique/annexe.py.
  D.ID_TEST = 'tiers-test';
  D.estTest = (d) => !!d && d.tiers === D.ID_TEST;
  D.docsReels = (l) => (l || []).filter((d) => !D.estTest(d));
  // Avoirs déduits des ventes : quantités (24/12/2026), puis CA et marge (29/12/2026, choix de Yacine : « Oui, partout »).
  // Renvoie une Map « ligne de commande → { q, ht, cout } » : quantité rendue, montant HT rendu, quantité dont le coût d'achat est retiré.
  // L'avoir est retiré de la vente d'origine : les commandes de sa facture si elles sont connues, sinon (avoirs importés) les
  // dernières commandes du même client avant l'avoir. Jamais plus que la commande : une facture refaite puis annulée deux fois,
  // ou une facture sans commande, n'enlève rien de trop. Montant = celui de l'avoir. Avoir importé moins cher que la vente (geste
  // sur le prix) : le coût baisse dans la même proportion. « Avoir prix » (le client garde l'article) : le montant seulement.
  // Quantités, même règle pour la boutique et la liste des prix : infra/vps/boutique/annexe.py, infra/vps/prix/lister.py.
  const cleVente = (l) => l.produit || String(l.ref_import || l.desc || '').trim().toLowerCase(); // ligne importée sans fiche : sa référence
  D.avoirsParLigne = (db) => {
    const rendu = new Map(); const jour = (d) => String(d.date || '').slice(0, 10);
    const avoirs = (db.factures || []).filter((f) => f.avoir).sort((a, b) => jour(a).localeCompare(jour(b)));
    if (!avoirs.length) return rendu;
    const parCle = new Map(); const factures = new Map(db.factures.map((f) => [f.id, f]));
    D.docsReels(db.commandes).forEach((c) => { if (c.etat === 'brouillon' || c.etat === 'annulee') return;
      (c.lignes || []).forEach((l) => { const r = cleVente(l); if (!r || !(+l.qte > 0)) return; const k = `${c.tiers}|${r}`; if (!parCle.has(k)) parCle.set(k, []); parCle.get(k).push({ c, l }); }); });
    parCle.forEach((v) => v.sort((a, b) => jour(b.c).localeCompare(jour(a.c)))); // la plus récente d'abord
    const de = (l) => rendu.get(l) || { q: 0, ht: 0, cout: 0 };
    avoirs.forEach((a) => {
      const f = a.origine && factures.get(a.origine);
      const cmds = new Set(f ? [f.cmd_importee, ...(f.commandes || []).map((c) => c.id), ...(f.liens || []).filter((x) => x.type === 'cmd').map((x) => x.id)].filter(Boolean) : []);
      if (f && !cmds.size && !f.importe) return; // facture faite sans commande : jamais comptée dans les ventes
      const prix = a.avoir_nature === 'prix';
      (a.lignes || []).forEach((x) => { let reste = -(+x.qte || 0); if (!(reste > 0)) return;
        const source = prix ? f && (f.lignes || [])[x.avoir_ligne] : x; const r = source && cleVente(source); if (!r) return;
        let montant = -D.htLigne(x); const unite = montant / reste;
        for (const { c, l } of parCle.get(`${a.tiers}|${r}`) || []) {
          if (cmds.size ? !cmds.has(c.id) : jour(c) > jour(a)) continue;
          const d = de(l); const libre = Math.max(0, D.arrondi(D.htLigne(l) - d.ht));
          if (prix) { const m = Math.min(montant, libre); if (!(m > 0)) continue; rendu.set(l, { ...d, ht: D.arrondi(d.ht + m) }); montant = D.arrondi(montant - m); if (!(montant > 0)) break; continue; }
          const n = Math.min(reste, +l.qte - d.q); if (!(n > 0)) continue;
          const vente = D.htLigne(l) / +l.qte; const part = a.avoir_nature === 'retour' || !(vente > 0) ? 1 : Math.min(1, Math.max(0, unite / vente));
          rendu.set(l, { q: D.arrondi(d.q + n), ht: D.arrondi(d.ht + Math.min(libre, Math.max(0, n * unite))), cout: d.cout + n * part });
          reste = D.arrondi(reste - n); if (!(reste > 0)) break;
        } });
    });
    return rendu;
  };
  // Quantité rendue par ligne de commande d'origine (db.commandes), pour les articles qui ont une fiche.
  D.quantitesRendues = (db) => { const r = new Map(); D.avoirsParLigne(db).forEach((x, l) => { if (l.produit && x.q > 0) r.set(l, x.q); }); return r; };
  // Commandes comptées dans le CA, la marge et les statistiques, avoirs déduits. Une commande touchée par un avoir est une COPIE
  // (lecture seule, à comparer par son id) : qte = quantité gardée, ht_net = HT gardé (D.htLigne), qte_cout = quantité comptée dans
  // le coût (D.coutLigne), rendu = quantité reprise. Les documents du client, eux, ne changent jamais.
  D.ventes = (db) => { const cmds = D.docsReels(db.commandes); const av = D.avoirsParLigne(db); if (!av.size) return cmds;
    return cmds.map((c) => ((c.lignes || []).some((l) => av.has(l)) ? { ...c, lignes: c.lignes.map((l) => { const x = av.get(l); if (!x) return l;
      return { ...l, qte: D.arrondi(+l.qte - x.q), rendu: x.q, ht_net: D.arrondi(D.htLigne(l) - x.ht), qte_cout: Math.max(0, +l.qte - x.cout) }; }) } : c)); };
  D.qteVendue = (rendu, l) => D.arrondi((+l.qte || 0) - (rendu.get(l) || 0));
  D.tva = (doc) => D.arrondi(doc.lignes.reduce((s, l) => s + D.htLigne(l) * (l.tva ?? D.TVA) / 100, 0));
  D.ttc = (doc) => D.arrondi(D.ht(doc) + D.tva(doc));
  // Prix de revient (19 nov. 2026, signalé : « j'ai rajouté un prix d'achat et la marge ne s'est pas recalculée ») :
  // PMP s'il est connu (> 0), sinon le meilleur prix d'achat net des fournisseurs (onglet « Prix d'achat » du produit).
  D.prixRevient = (p) => { if (!p) return 0; if (+p.pmp > 0) return +p.pmp;
    const f = (p.fournisseurs || []).map((x) => (+x.pu || 0) * (1 - (+x.remise || 0) / 100)).filter((x) => x > 0);
    return f.length ? D.arrondi(Math.min(...f)) : 0; };
  // Prix de Farid (27/12/2026, demande de Yacine : « Farid peut mettre tous les prix qu'il veut tant qu'il ne descend pas en dessous de
  // 1,3 de coef. ; sur le PC, tant que le coef. est positif, juste une confirmation en dessous de 1,3 »). Coefficient = vente / achat.
  // Téléphone : jamais sous 1,3. PC (js/erp-prix.js) : confirmation sous 1,3, refus sous 1 (vente à perte). Prix d'achat inconnu : 0.
  // Objectif de marge (28/12/2026, demande de Yacine : « un mois à 25k de CA doit générer 15K de marge », coefficient 2,5) :
  // calculé sur l'OBJECTIF de CA HT, jamais sur le CA réalisé. Marge = CA − CA / 2,5 (achats) : 25 000 − 10 000 = 15 000.
  D.COEF_OBJECTIF = 2.5;
  D.objectifMarge = (objectifCa) => { const o = Math.max(0, +objectifCa || 0); return D.arrondi(o - o / D.COEF_OBJECTIF); };
  D.COEF_MIN_FARID = 1.3;
  D.prixMinCoef = (revient, coef) => (+revient > 0 ? Math.ceil(+revient * coef * 100 - 1e-6) / 100 : 0);
  // Prix moyen d'achat (23/12/2026, demande de Yacine : « avoir un prix moyen du produit à l'achat, pour que l'inventaire se base
  // sur ces prix moyens ; rajouter le prix d'achat en même temps que le stock, sinon ça veut dire qu'on l'achète 0 »).
  // Toute ENTRÉE de stock payée passe par D.majPmp, AVANT D.mouvement : (stock × prix moyen + entrée × prix payé) / total.
  // 4 décimales : une vis à 0,0149 € ne devient pas 0,01 €. Un stock négatif compte pour 0.
  D.sansPrixAchat = (p) => !!p && !(+p.pmp > 0) && !(p.fournisseurs || []).some((f) => +f.pu > 0);
  const poserPmp = (p, pu) => { p.pmp = Math.round(pu * 10000) / 10000;
    const fs = p.fournisseurs || []; if (fs.length === 1 && !(+fs[0].pu > 0)) { fs[0].pu = p.pmp; fs[0].depuis = D.auj(); } // fiche créée sans prix
    D.toucher(p); };
  D.majPmp = (p, qte, pu) => { pu = +pu; qte = +qte; if (!p || !(qte > 0) || !(pu > 0)) return;
    const st = Math.max(0, +p.stock || 0); const ancien = D.prixRevient(p) || pu; poserPmp(p, (st * ancien + qte * pu) / (st + qte)); };
  D.fixerPmp = (p, pu) => { pu = +pu; if (!p || !(pu > 0)) return; poserPmp(p, pu); }; // corrigé à la main
  D.pmpTxt = (p) => (+p.pmp > 0 ? `${D.euros(p.pmp)} HT` : D.sansPrixAchat(p) ? '<span class="erp-moins">À renseigner</span>' : `${D.euros(D.prixRevient(p))} HT <span class="erp-gris">(prix fournisseur)</span>`);
  // Prix d'achat d'une ligne de document : celui écrit sur la ligne (colonne « P. achat »), sinon celui du produit (à jour).
  D.paLigne = (db, l) => (l.pa != null && l.pa !== '' ? +l.pa : D.prixRevient(l.produit && D.produit(db, l.produit)));
  D.qteCout = (l) => (l.qte_cout != null ? l.qte_cout : +l.qte || 0); // quantité comptée dans le coût d'achat (avoirs : D.ventes)
  D.cout = (db, doc) => D.arrondi(doc.lignes.reduce((s, l) => s + D.paLigne(db, l) * D.qteCout(l), 0));
  // Commande client : « Facturée » dès qu'une facture a été créée depuis elle (20 nov. 2026) ; d.etat garde la livraison
  // (validée / en cours / livrée) pour le stock et le bouton « Classer livrée ».
  // Commande client : Commandée → En préparation → Colis prêt → Retirée / Livrée (23/12/2026, demande : même suivi que sur la boutique).
  // « Colis prêt » = date d.colis_pret, l'état reste « en_cours » : ni le stock ni la facturation ne changent.
  D.colisPret = (c) => !!c.colis_pret && c.etat === 'en_cours';
  D.etapesCommande = (c) => ['Commandée', 'En préparation', 'Colis prêt', /retrait/i.test(c.expedition || '') ? 'Retirée' : 'Livrée'];
  D.etapeCommande = (c) => ({ validee: 1, en_cours: D.colisPret(c) ? 3 : 2, livree: 4, facturee: 4 }[c.etat] || 0);
  // Livraison partielle (24/12/2026, js/erp-livraisons.js) : l.livre = quantité déjà partie de la ligne d'une commande client.
  D.livreLigne = (l) => Math.max(0, Math.min(+l.qte || 0, +l.livre || 0));
  D.resteLigne = (l) => D.arrondi((+l.qte || 0) - D.livreLigne(l));
  D.resteCommande = (c) => D.arrondi((c.lignes || []).reduce((s, l) => s + Math.max(0, D.resteLigne(l)), 0));
  D.livraisonEntamee = (c) => (c.lignes || []).some((l) => D.livreLigne(l) > 0);
  D.livreeEnPartie = (c) => ['validee', 'en_cours'].includes(c.etat) && D.livraisonEntamee(c);
  // Garantie par numéro de série (28/12/2026, js/erp-garanties.js) : d.garanties sur la commande, copiées sur sa facture.
  D.cleSerie = (sn) => String(sn || '').replace(/\s+/g, '').toLowerCase();
  D.memeArticle = (a, b) => (a.produit || b.produit ? a.produit === b.produit : (a.desc || '') === (b.desc || ''));
  // Garanties d'une ligne : sur la première ligne de l'article seulement s'il est écrit deux fois (g.cmd : facture de fin de mois).
  // Sur un bon de livraison, l.cmd est une quantité : seul un identifiant (texte) compte.
  D.garantiesLigne = (d, l) => { const cmd = (x) => (typeof x.cmd === 'string' ? x.cmd : ''); const meme = (x) => D.memeArticle(x, l) && cmd(x) === cmd(l);
    return (d.lignes || []).find(meme) === l ? (d.garanties || []).filter(meme) : []; };
  D.debutGarantie = (d, g) => g.debut || (d.etat === 'livree' ? String(d.livraison || d.date || '').slice(0, 10) : '');
  // Dernier jour couvert : 24 mois depuis le 15/03/2026 = 14/03/2028. Fin de mois ramenée au dernier jour (31/01 + 1 mois = fin février).
  D.finGarantie = (d, g) => { const x = D.debutGarantie(d, g); if (!x || !(+g.mois > 0)) return ''; const [a, m, j] = x.split('-').map(Number);
    const dernier = new Date(a, m - 1 + +g.mois + 1, 0, 12).getDate(); return D.iso(new Date(a, m - 1 + +g.mois, j > dernier ? dernier : j - 1, 12)); };
  D.texteGarantie = (d, g) => { const fin = D.finGarantie(d, g); return fin ? `garantie ${+g.mois} mois, jusqu’au ${D.jour(fin)}` : `garantie ${+g.mois} mois à partir de la livraison`; };
  // Copie pour la facture : le début connu ce jour-là est figé, un document émis ne change plus.
  D.garantiesFacture = (c, groupee) => { const l = (c.garanties || []).map((g) => ({ ...g, debut: D.debutGarantie(c, g), ...(groupee ? { cmd: c.id } : {}) })); return l.length ? { garanties: l } : {}; };
  D.etatCommande = (c) => (D.tarifEnAttente(c) ? 'attente_tarif' : c.facturee && c.etat !== 'brouillon' && c.etat !== 'annulee' ? 'facturee' : c.etat);
  // ---------- demande de tarif à Farid (27/12/2026, demande de Yacine) ----------
  // Commande pas saisie par Farid : on coche des articles (l.tarif = 'choisi'). À la validation elle part à Farid (l.tarif = 'demande',
  // d.demande_tarif.statut = 'demande') et s'affiche « En attente de tarif ». Farid met le prix de ces articles seulement, puis la
  // commande est validée (l.tarif = 'fait'). En attente, d.etat RESTE « brouillon » : le stock reste réservé, rien n'est facturable,
  // et un FMD pas encore à jour la voit comme un brouillon. Règles communes au PC (erp-commerce.js) et à FMD Mobile (mobile/app.js).
  D.estNomFarid = (nom) => { const n = String(nom || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().split(/\s+/).sort().join(' '); return n === 'farid medegueb'; };
  D.tarifEnAttente = (d) => !!(d && d.etat === 'brouillon' && d.demande_tarif && d.demande_tarif.statut === 'demande');
  D.tarifPossible = (d) => !!d && d.etat === 'brouillon' && !d.importe && !D.tarifEnAttente(d) && !D.estNomFarid(d.auteur);
  D.lignesTarif = (d, etat) => (d.lignes || []).filter((l) => l.tarif === etat);
  // refDe(l) = référence de l'article d'une ligne ('' si inconnue)
  D.texteTarifs = (lignes, refDe, prix) => lignes.map((l) => `${refDe(l) || l.desc || 'Article'} × ${D.nombre(l.qte)}${prix ? ` : ${D.euros(D.arrondi((+l.pu || 0) * (1 - (+l.remise || 0) / 100)))} HT` : ''}`).join(' ; ');
  const evtTarif = (db, d, titre) => D.evt(db, titre, { tiers: d.tiers, objet: { type: 'cmd', id: d.id } });
  D.demanderTarif = (db, d, parId, refDe) => {
    const l = D.lignesTarif(d, 'choisi');
    l.forEach((x) => { x.tarif = 'demande'; x.tarif_avant = { pu: +x.pu || 0, remise: +x.remise || 0 }; ['prix_net', 'type_prix', 'remise_eff', 'remise_autorisee'].forEach((k) => delete x[k]); });
    d.demande_tarif = { statut: 'demande', demande_par: D.MOI, demande_par_id: parId || '', demande_le: D.maintenant() };
    ['accord_remise', 'accord_encours'].forEach((k) => { if (d[k] && d[k].statut === 'demande') delete d[k]; }); // Farid voit tout en validant : une seule demande
    D.toucher(d); evtTarif(db, d, `Tarif demandé à Farid pour ${d.ref} : ${D.texteTarifs(l, refDe)}`);
  };
  D.donnerTarif = (db, d, refDe) => {
    const l = D.lignesTarif(d, 'demande'); l.forEach((x) => { x.tarif = 'fait'; delete x.tarif_avant; });
    d.demande_tarif = { ...d.demande_tarif, statut: 'fait', decide_par: D.MOI, decide_le: D.maintenant() };
    D.toucher(d); evtTarif(db, d, `Tarif mis par ${D.MOI} pour ${d.ref} : ${D.texteTarifs(l, refDe, true)}`);
  };
  // Retour en brouillon : les articles restent cochés, les prix d'avant la demande sont remis.
  D.annulerTarif = (db, d) => {
    D.lignesTarif(d, 'demande').forEach((x) => { if (x.tarif_avant && ((+x.pu || 0) !== x.tarif_avant.pu || (+x.remise || 0) !== x.tarif_avant.remise)) Object.assign(x, x.tarif_avant, { auto: 'prix modifié' }); x.tarif = 'choisi'; delete x.tarif_avant; });
    const q = d.demande_tarif || {}; delete d.demande_tarif; D.toucher(d); evtTarif(db, d, `Demande de tarif annulée pour ${d.ref} : retour en brouillon`); return q;
  };
  D.sansTarif = (d) => { delete d.demande_tarif; (d.lignes || []).forEach((l) => { delete l.tarif; delete l.tarif_avant; }); };
  // Commandes à facturer (facturation de fin de mois) : validées, en cours ou livrées, sans facture
  D.commandeNonFacturee = (c) => ['validee', 'en_cours', 'livree'].includes(c.etat) && !c.facturee && !(c.liens || []).some((l) => l.type === 'fact');
  // Facture déjà faite sur une commande client (24/12/2026) : { ref } ('' si le n° est inconnu), sinon null.
  // index (facultatif) = D.indexFactures(db), pour contrôler beaucoup de commandes d'un coup.
  D.indexFactures = (db) => { const m = new Map(); (db.factures || []).forEach((f) => [f.id, f.cmd, ...(f.liens || []).map((x) => x.id)].forEach((id) => { if (id && !m.has(id)) m.set(id, f); })); return m; };
  D.factureDeCommande = (db, c, index = D.indexFactures(db)) => { const ids = (c.liens || []).filter((x) => x.type === 'fact').map((x) => x.id);
    const f = [c.id, ...ids].map((id) => index.get(id)).find(Boolean);
    return f ? { ref: f.ref || '' } : ids.length || c.facturee || c.etat === 'facturee' ? { ref: '' } : null; };
  // Commande importée encore provisoire (n° PROV…, 28/12/2026, demande de Yacine : « permets-moi de modifier la commande PROV620 ») :
  // modifiable tant qu'aucune facture ne lui est liée. « facturee » n'est pas regardé : l'import le met sur toutes ses commandes.
  D.importModifiable = (db, c) => !!c && !!c.importe && c.etat !== 'annulee' && /^\(?PROV/i.test(String(c.ref || '').trim())
    && !(c.liens || []).some((x) => x.type === 'fact') && !D.indexFactures(db).has(c.id);
  // Commande importée de l'ancien logiciel (24/12/2026) : payée ou non, choisi à la main sur la fiche (c.reglement : { paye, date, mode, par, le }).
  // Sans choix : état des factures importées liées ; sans facture liée : null (non renseigné). Indicatif : ni facture, ni montant, ni encours touchés.
  D.paiementImporte = (db, c, index) => {
    if (!c.importe) return null;
    if (c.reglement) return c.reglement;
    const ids = (c.liens || []).filter((x) => x.type === 'fact').map((x) => x.id);
    const fs = (index ? ids.map((id) => index.get(id)).filter(Boolean) : (db.factures || []).filter((f) => ids.includes(f.id))).filter((f) => !f.avoir);
    return fs.length ? { paye: fs.every((f) => f.payee), date: fs[0].paiement || '', auto: true } : null;
  };
  D.etatFacture = (f) => (f.payee ? 'payee' : (f.echeance < D.auj() ? 'retard' : 'impayee'));

  // ---------- accès ----------
  // Compte fusionné dans un autre (24/12/2026, js/fusion-tiers.js) : son ancien id mène au compte gardé (lien d'un message,
  // rendez-vous de l'agenda, commande de la boutique). Id inconnu : rendu tel quel.
  D.idTiers = (db, id) => { const fait = new Set(); let i = id;
    while (!db.tiers.some((t) => t.id === i)) { const x = i; const f = (db.fusions || []).find((y) => y.source_id === x && !y.annulee); if (!f || fait.has(f.dans)) return id; i = f.dans; fait.add(i); }
    return i; };
  D.tiers = (db, id) => { const t = db.tiers.find((x) => x.id === id); if (t || !id || !(db.fusions || []).length) return t; const i = D.idTiers(db, id); return i === id ? undefined : db.tiers.find((x) => x.id === i); };
  // 23/12/2026 (5 000 factures affichées à la fois) : place de chaque produit gardée par tableau, vérifiée à chaque lecture ; tableau
  // modifié → recherche complète. Avant : 84 000 fiches parcourues pour chaque ligne de chaque document.
  const PLACES = new WeakMap();
  D.produit = (db, id) => { const l = db.produits; let x = PLACES.get(l);
    if (!x || x.n !== l.length) { x = { n: l.length, m: new Map() }; for (let i = l.length - 1; i >= 0; i--) if (l[i]) x.m.set(l[i].id, i); PLACES.set(l, x); }
    const p = l[x.m.get(id)]; return p && p.id === id ? p : l.find((y) => y.id === id); };
  D.nature = (t) => (t.client ? 'C' : t.prospect ? 'P' : '') + (t.fournisseur ? 'F' : '');
  // ---------- Boutique en ligne (à part depuis le 22/12/2026 : infra/vps/boutique) : rayon du site et variantes (10 nov. 2026) ----------
  // Chaque produit du CRM peut être publié sur le site (p.web_publie, oui par défaut) dans un rayon choisi (p.web_rayon ;
  // vide = automatique selon la catégorie). Les références qui ont le même « modèle » (p.modele) forment UNE page sur le
  // site, avec le choix de la couleur (p.couleur) et de la taille (p.taille) : chaque variante garde sa propre référence,
  // son prix et son stock.
  D.RAYONS_SITE = [['outillage', 'Outillage & atelier'], ['visserie', 'Visserie'], ['quincaillerie', 'Quincaillerie & fixations'], ['electricite', 'Électricité'],
    ['sanitaire', 'Sanitaire, chauffage & climatisation'], ['peinture', 'Peinture, collage & étanchéité'], ['vetements', 'Vêtements de travail'], ['automobile', 'Automobile'], ['metiers', 'Métiers']];
  D.TAILLES = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', '5XL', 'Unique'];
  const estClim = (p) => /climatisation|soufflage|aldes/i.test(`${p.libelle} ${p.marque}`);
  D.rayonSite = (p) => {
    if (p.web_rayon && D.RAYONS_SITE.some((r) => r[0] === p.web_rayon)) return p.web_rayon;
    return { outillage: 'outillage', visserie: 'visserie', quincaillerie: 'quincaillerie', collage: 'peinture', masquage: 'peinture', vetements: 'vetements' }[p.categorie]
      || (p.categorie === 'electricite' ? (estClim(p) ? 'sanitaire' : 'electricite') : 'outillage');
  };
  D.nomRayon = (id) => (D.RAYONS_SITE.find((r) => r[0] === id) || [id, id])[1];
  D.surLeSite = (p) => p.en_vente !== false && p.web_publie !== false;
  D.cleModele = (p) => (p.modele_id ? 'id:' + p.modele_id : p.modele && p.modele.trim() ? 'm:' + p.modele.trim().toLowerCase() : 'p:' + p.id);
  D.variantes = (db, p) => (p.modele_id || (p.modele && p.modele.trim()) ? db.produits.filter((x) => D.cleModele(x) === D.cleModele(p)) : [p]);

  // ---------- Produits à variantes (11 nov. 2026) ----------
  // Un « modèle » (db.modeles) = l'article commun (ex. « T-shirt Print Payper ») : fournisseur, catégorie, description, TVA,
  // prix par défaut, site web, image par défaut et image par couleur. Chaque variante (couleur × taille) est un VRAI produit
  // de db.produits (p.modele_id) avec sa référence, son code EAN, son prix d'achat, son prix de vente et son stock : devis,
  // commandes, stock et réappro fonctionnent sans rien changer. Écran : js/erp-modeles.js.
  D.modele = (db, id) => (db.modeles || []).find((m) => m.id === id);
  // Référence affichée d'un produit à variantes : « Début des références », sinon le début commun des réf. de ses variantes.
  D.refModele = (db, m) => { if (m.ref_base) return m.ref_base; const refs = db.produits.filter((p) => p.modele_id === m.id).map((p) => p.ref); if (!refs.length) return '';
    let c = refs[0]; refs.forEach((x) => { while (c && !x.startsWith(c)) c = c.slice(0, -1); }); return c.replace(/[-_. ]+$/, ''); };
  // TVA : p.tva = taux à la VENTE, p.tva_achat = taux à l'ACHAT (11 nov. 2026 ; absent = même taux qu'à la vente).
  D.tvaAchat = (p) => (p && p.tva_achat != null && p.tva_achat !== '' ? +p.tva_achat : p ? p.tva : D.TVA);
  // Règle de TVA de FMD (20 nov. 2026, demande : « à la vente la TVA est forcément de 20 % ; on est en autoliquidation :
  // fournisseur français → 20 % à l'achat, fournisseur hors France → 0 % ») : le taux ne se choisit plus, il est appliqué.
  // Hors France = pays renseigné autre que la France, ou numéro de TVA intracommunautaire d'un autre pays (BE…, DE…).
  D.PAYS = ['France', 'Belgique', 'Luxembourg', 'Allemagne', 'Pays-Bas', 'Italie', 'Espagne', 'Portugal', 'Suisse', 'Royaume-Uni', 'Irlande', 'Autriche', 'Pologne', 'République tchèque', 'Danemark', 'Suède', 'Finlande', 'Chine', 'Turquie', 'États-Unis', 'Autre pays'];
  D.horsFrance = (t) => { if (!t) return false;
    const num = String(t.tva_num || '').replace(/[\s.-]/g, '').toUpperCase();
    if (/^[A-Z]{2}\d/.test(num) && !num.startsWith('FR')) return true;
    const p = String(t.pays || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    return !!p && !/^(france|fr|fra|france metropolitaine)$/.test(p); };
  D.TEXTE_TVA = '20 % à la vente · à l’achat : 20 % si le fournisseur est français, 0 % hors France (autoliquidation)';
  D.tvaAchatFourn = (t) => (D.horsFrance(t) ? 0 : D.TVA);
  D.raisonTvaAchat = (t) => (D.horsFrance(t) ? `0 % — fournisseur hors France (${t.pays && !/^fr/i.test(t.pays) ? t.pays : 'n° TVA ' + t.tva_num}) : autoliquidation` : '20 % — fournisseur français');
  // Taux d'un document : achat → selon le fournisseur ; vente (proposition, commande, facture) → 20 %.
  D.tauxDoc = (db, type, d) => (type === 'achat' ? D.tvaAchatFourn(D.tiers(db, d && d.tiers)) : D.TVA);
  // Remet les bons taux partout (chargement, fusion avec le serveur, ouverture d'une fiche). Les factures déjà émises
  // (documents légaux) ne sont pas modifiées. Renvoie true si la base a changé.
  D.appliquerTva = (db) => { let ch = false;
    const fixer = (d, x) => { let m = false; (d.lignes || []).forEach((l) => { if (+l.tva !== x) { l.tva = x; m = true; } }); if (m) { D.toucher(d); ch = true; } };
    (db.propositions || []).forEach((d) => fixer(d, D.TVA));
    (db.commandes || []).forEach((d) => fixer(d, D.TVA));
    (db.achats || []).forEach((d) => fixer(d, D.tauxDoc(db, 'achat', d)));
    (db.produits || []).forEach((p) => { if (p.tva !== D.TVA) { p.tva = D.TVA; ch = true; } });
    (db.modeles || []).forEach((m) => { if (m.tva !== D.TVA) { m.tva = D.TVA; ch = true; } });
    return ch; };
  // Caractéristiques des variantes (11 nov. 2026) : Couleur et Taille + autres au choix du produit à variantes (m.axes, ex.
  // Diamètre, Longueur, Empreinte, Matériau, Quantité par boîte) ; valeurs des autres dans p.attributs { axe: valeur }.
  D.axesModele = (m) => ['Couleur', 'Taille', ...((m && m.axes) || [])];
  D.valeurAxe = (p, axe) => String((axe === 'Couleur' ? p.couleur : axe === 'Taille' ? p.taille : (p.attributs || {})[axe]) || '').trim();
  D.libelleVariante = (m, p) => { const ax = m.axes || [];
    // vis : « Diamètre Longueur » s'écrit « 4 × 16 »
    const dl = ax.includes('Diamètre') && ax.includes('Longueur') && D.valeurAxe(p, 'Diamètre') && D.valeurAxe(p, 'Longueur');
    const vals = ax.filter((a) => !(dl && a === 'Longueur')).map((a) => (dl && a === 'Diamètre' ? `${D.valeurAxe(p, 'Diamètre')} × ${D.valeurAxe(p, 'Longueur')}` : D.valeurAxe(p, a)));
    return [m.nom, p.couleur, p.taille, ...vals].map((t) => String(t || '').trim()).filter(Boolean).join(' '); };
  // Logos de certification / normes (CE, ETA, NF…) : bibliothèque commune db.certifs [{ id, nom, image }], cochés sur les
  // produits (p.certifs = [ids]) et les produits à variantes (recopiés sur leurs variantes).
  D.certifsDe = (db, x) => ((x && x.certifs) || []).map((id) => (db.certifs || []).find((c) => c.id === id)).filter(Boolean);
  // Photos d'un produit pour la galerie du site : sa photo, celle du produit à variantes, puis les photos supplémentaires.
  D.galerieProduit = (db, p) => { const m = p.modele_id && D.modele(db, p.modele_id);
    return [...new Set([p.image, m && D.imageVariante(m, p), m && m.image, ...((p.galerie && p.galerie.length ? p.galerie : (m && m.galerie)) || [])].filter((x) => typeof x === 'string' && x))]; };
  // Recopie sur les variantes ce qui est commun au modèle (appelé à chaque enregistrement du modèle ou des variantes).
  // ids (facultatif) : seulement ces variantes (ex. celles qu'on vient de créer). Une variante avec sa propre photo
  // (p.image_perso) la garde.
  D.imageVariante = (m, p) => ((m.images || {})[String(p.couleur || '').trim()] || m.image || '');
  D.appliquerModele = (db, m, ids) => {
    db.produits.filter((p) => p.modele_id === m.id && (!ids || ids.includes(p.id))).forEach((p) => {
      Object.assign(p, { modele: m.nom, marque: m.marque, categorie: m.categorie, souscat: m.souscat || '', soussouscat: m.soussouscat || '', description: m.description, tva: m.tva, tva_achat: m.tva_achat ?? m.tva, en_vente: m.en_vente !== false, en_achat: m.en_achat !== false,
        web_publie: m.web_publie !== false, web_rayon: m.web_rayon || '', libelle: D.libelleVariante(m, p), image: p.image_perso ? p.image : D.imageVariante(m, p),
        certifs: [...(m.certifs || [])], galerie: [...(m.galerie || [])] });
      D.toucher(p);
    });
  };
  // Anciennes variantes (0.4.36–0.4.37 : même « nom de modèle » saisi sur chaque produit) → un modèle de db.modeles.
  const migrerModeles = (db) => {
    db.modeles = db.modeles || [];
    const groupes = {};
    db.produits.filter((p) => !p.modele_id && p.modele && p.modele.trim()).forEach((p) => { const k = p.modele.trim().toLowerCase(); (groupes[k] = groupes[k] || []).push(p); });
    Object.values(groupes).forEach((l) => { const p0 = l[0];
      const m = { id: D.id('m'), nom: p0.modele.trim(), ref_base: '', marque: p0.marque || '', categorie: p0.categorie, description: p0.description || '', tva: p0.tva ?? 20,
        pv: (p0.prix || [0])[0], pa: p0.pmp || 0, en_vente: p0.en_vente !== false, en_achat: p0.en_achat !== false, web_publie: p0.web_publie !== false, web_rayon: p0.web_rayon || '', image: '', images: {}, cree: p0.cree || D.maintenant() };
      l.forEach((p) => { p.modele_id = m.id; if (p.image && p.couleur && !m.images[p.couleur]) m.images[p.couleur] = p.image; });
      db.modeles.push(m); });
    return db;
  };
  // Ordre des tailles : XS < S < M… puis nombres (38, 40…) puis le reste.
  D.ordreTaille = (t) => { const i = D.TAILLES.indexOf(String(t || '').toUpperCase()); if (i >= 0) return i; const n = parseFloat(t); return Number.isFinite(n) ? 100 + n : 1000; };
  // Couleurs courantes → pastille de couleur sur le site (sinon pastille neutre avec le nom).
  D.COULEURS = { blanc: '#ffffff', noir: '#111111', gris: '#8a8a8a', 'gris chiné': '#9d9d9d', anthracite: '#3b3f44', rouge: '#c62828', bordeaux: '#6d1a2a', rose: '#f2a7c1', orange: '#f57c00',
    jaune: '#fbc02d', 'jaune fluo': '#e4f322', vert: '#2e7d32', kaki: '#6b6b3a', 'vert bouteille': '#1f4d32', bleu: '#1e63c6', marine: '#1b2a4a', 'bleu marine': '#1b2a4a', 'bleu royal': '#2343a8',
    ciel: '#8cc6ee', 'bleu ciel': '#8cc6ee', turquoise: '#1fb5ad', violet: '#6a3d9a', marron: '#6d4c41', chocolat: '#4e342e', beige: '#d9c7a5', sable: '#d8c39a', camel: '#b98a4b', ecru: '#efe6d2', 'écru': '#efe6d2' };
  D.teinte = (nom) => D.COULEURS[String(nom || '').trim().toLowerCase()] || '';
  D.categorie = (id) =>(D.CATEGORIES.find((c) => c[0] === id) || [id, id || '—'])[1];
  D.encours = (db, tiersId) => D.arrondi(db.factures.filter((f) => f.tiers === tiersId && !f.payee).reduce((s, f) => s + D.ttc(f), 0));

  // ---------- prix automatique (devis, commandes) ----------
  // 1) prix client négocié s'il existe ; 2) sinon prix du niveau du client ; + remise client (%) mise en « Réduc. ».
  // Brouillons toujours à jour (19 nov. 2026, demande : « quand je crée / modifie quelque chose, tout doit être synchro,
  // dans la limite de la logique ») : dans un devis / une commande / une facture en BROUILLON, chaque ligne de produit
  // reprend le libellé actuel du produit, et son prix automatique (niveau de prix, prix client, remise du client) s'il
  // n'a pas été changé à la main (« prix modifié »). Commande fournisseur en brouillon : libellé seulement.
  // Documents validés : rien ne bouge (ce qui a été envoyé au client reste tel quel). Renvoie true si quelque chose a changé.
  D.actualiserBrouillon = (db, type, d) => {
    if (!d || d.etat !== 'brouillon') return false; let ch = false;
    (d.lignes || []).forEach((l) => { const p = l.produit && D.produit(db, l.produit); if (!p) return;
      const nom = p.libelle || [p.modele, p.couleur, p.taille].filter(Boolean).join(' ') || p.ref; if (nom && l.desc !== nom) { l.desc = nom; ch = true; }
      if (type !== 'achat' && l.auto && l.auto !== 'prix modifié') { const px = D.prixPour(db, d.tiers, p.id); const t = db.tiers.find((x) => x.id === d.tiers) || {};
        const auto = D.autoPrix(px);
        if (Math.abs((+l.pu || 0) - px.pu) >= 0.005 || (+l.remise || 0) !== (+px.remise || 0) || l.auto !== auto) { l.pu = px.pu; l.remise = px.remise || 0; l.auto = auto; ch = true; } } });
    if (ch) D.toucher(d); return ch; };
  // Condition client qui suit le prix d'achat (18/12/2026, demande : « condition client augmentée selon le prix d'achat : tu calcules
  // le coef de la condition client et, quand le prix d'achat augmente, tu l'appliques »). À l'enregistrement : pa = prix de revient
  // du produit, coef = prix client / pa. Ensuite, si le prix de revient MONTE, prix client = coef × nouveau prix de revient
  // (jamais en dessous du prix négocié). Anciennes conditions (sans coef) : prix fixe, comme avant.
  D.puClient = (spec, p) => { const pu = +spec.pu || 0; if (!(+spec.coef > 0) || !(+spec.pa > 0) || !p) return pu;
    const pa = D.prixRevient(p); return pa > +spec.pa + 0.005 ? Math.max(pu, D.arrondi(+spec.coef * pa)) : pu; };
  D.nouvelleCondition = (db, tiersId, p, pu) => { const pa = D.prixRevient(p); pu = D.arrondi(+pu || 0);
    db.prixClients = (db.prixClients || []).filter((x) => !(x.tiers === tiersId && x.produit === p.id));
    const o = { id: D.id('px'), tiers: tiersId, produit: p.id, pu, depuis: D.auj(), par: D.MOI, ...(pa > 0 && pu > 0 ? { pa, coef: Math.round((pu / pa) * 10000) / 10000 } : {}) };
    db.prixClients.push(o); return o; };
  // Remises ciblées d'un client (27/12/2026, demande de Yacine : « une remise globale à un client, du type remise ou coef, sur une
  // marque, un début de réf. ou par nom, jamais sur tous les produits »). Fiche client : t.remises_ciblees = [{ id, champ, valeur,
  // type, taux, depuis, par }] ; champ 'marque' (marque exacte) | 'ref' (début de référence) | 'nom' (tous les mots dans le nom) ;
  // type 'remise' (% sur le prix net) | 'coef' (prix = coef × prix de revient). Accents, majuscules et ponctuation ne comptent pas.
  // Jamais de cumul : le prix le plus bas entre promo, remise générale et remises ciblées. Un prix négocié sur l'article passe avant.
  // Une cible vide ou trop courte ne touche AUCUN produit. Même règle dans infra/vps/boutique/comptes.py : changer les deux ensemble.
  const motsDe = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
  const colle = (s) => motsDe(s).join('');
  const singulier = (m) => (m.length > 3 ? m.replace(/[sx]$/, '') : m);
  D.regleValable = (r) => !!r && colle(r.valeur).length >= ({ marque: 2, ref: 2, nom: 3 }[r.champ] || Infinity) && (r.type === 'coef' ? +r.taux >= 1 : r.type === 'remise' && +r.taux > 0 && +r.taux < 100);
  // Test prêt à servir sur tout le catalogue (la cible n'est préparée qu'une fois).
  D.testRegle = (r) => { if (!D.regleValable(r)) return () => false; const v = colle(r.valeur);
    if (r.champ === 'marque') return (p) => colle(p.marque) === v;
    if (r.champ === 'ref') return (p) => colle(p.ref).startsWith(v);
    const l = motsDe(r.valeur).map(singulier); return (p) => { const m = new Set(motsDe(p.libelle || p.modele).map(singulier)); return l.every((x) => m.has(x)); }; };
  D.prixRegle = (r, p) => { const base = +(p.prix || [])[0] || 0; if (!(base > 0)) return null;
    if (r.type === 'remise') return { pu: base, remise: +r.taux, net: D.arrondi(base * (1 - r.taux / 100)), regle: r };
    const pa = D.prixRevient(p); if (!(pa > 0)) return null; const pu = D.arrondi(r.taux * pa); return { pu, remise: 0, net: pu, regle: r }; };
  D.prixCible = (t, p) => ((t && t.remises_ciblees) || []).filter((r) => D.testRegle(r)(p)).map((r) => D.prixRegle(r, p)).filter(Boolean).sort((a, b) => a.net - b.net)[0] || null;
  D.texteCible = (r) => (r.champ === 'marque' ? `marque ${r.valeur}` : r.champ === 'ref' ? `réf. commençant par ${r.valeur}` : `nom contenant « ${r.valeur} »`);
  D.texteTaux = (r) => (r.type === 'coef' ? `coef. ${D.nombre(r.taux)}` : `−${D.nombre(r.taux)} %`);
  // Remise ciblée si elle est plus basse que le prix habituel px ({ pu, remise }), sinon null.
  D.mieuxCible = (t, p, px) => { const c = D.prixCible(t, p); return c && c.net < D.arrondi(px.pu * (1 - (+px.remise || 0) / 100)) - 0.005 ? c : null; };
  D.autoPrix = (px) => ({ client: 'prix client', promo: 'prix promo', regle: 'remise ciblée' })[px.source] || 'prix net';
  D.prixPour = (db, tiersId, produitId) => {
    const p = D.produit(db, produitId); const t = D.tiers(db, tiersId);
    if (!p) return { pu: 0, remise: 0, detail: '' };
    const remise = (t && t.remise) || 0;
    const spec = db.prixClients.find((x) => x.tiers === tiersId && x.produit === produitId);
    // 23 nov. 2026 : prix net (plus de niveaux) ; prix promo en cours → proposé tel quel (sans remise client) ; prix négocié pour ce client sinon.
    if (spec) { const pu = D.puClient(spec, p); return { pu, remise, source: 'client', detail: `Prix négocié pour ce client${+spec.coef > 0 ? ` (suit le prix d’achat : coef ${D.nombre(spec.coef)}${pu > +spec.pu + 0.005 ? `, ajusté de ${D.euros(spec.pu)} à ${D.euros(pu)}` : ''})` : ''} (prix net : ${D.euros(p.prix[0])})${remise ? ` · remise client ${remise} %` : ''}` }; }
    const px = D.promoActive && D.promoActive(p) ? { pu: +p.prix_promo, remise: 0, source: 'promo', detail: `Prix promo (prix net : ${D.euros(p.prix[0])})` }
      : { pu: p.prix[0], remise, source: 'net', detail: `Prix net${remise ? ` · remise client ${remise} %` : ''}` };
    const c = D.mieuxCible(t, p, px);
    return c ? { pu: c.pu, remise: c.remise, source: 'regle', regle: c.regle, detail: `Remise ciblée de ce client : ${D.texteCible(c.regle)}, ${D.texteTaux(c.regle)} (prix net : ${D.euros(p.prix[0])})` } : px;
  };
  // Condition client d'un produit (19 nov. 2026, demande : « sur chaque produit je veux savoir si on a mis une condition au
  // client, avec le prix qu'on lui a donné et le prix de base juste à côté »). Prix de base = prix de vente public (niveau 1).
  // type : 'client' (prix négocié pour ce client), 'niveau' (niveau de prix 2 à 4), 'remise' (remise client seule), null.
  D.conditionClient = (db, tiersId, produitId) => {
    const p = D.produit(db, produitId); const t = D.tiers(db, tiersId); if (!p || !t) return null;
    const base = +(p.prix || [])[0] || 0; const px = D.prixPour(db, tiersId, produitId); const remise = +px.remise || 0;
    const net = D.arrondi(px.pu * (1 - remise / 100)); const n = 1;
    const type = px.source === 'client' ? 'client' : px.source === 'promo' ? 'promo' : px.source === 'regle' ? 'regle' : remise ? 'remise' : null;
    const spec = db.prixClients.find((x) => x.tiers === tiersId && x.produit === produitId);
    return { type, base, pu: px.pu, remise, net, ecart: base ? Math.round(((net - base) / base) * 100) : 0, niveau: n, depuis: spec && spec.depuis, regle: px.regle };
  };
  D.dernierPrix = (db, tiersId, produitId) => {
    const docs = [...db.factures, ...db.commandes].filter((d) => d.tiers === tiersId).sort((a, b) => (b.date > a.date ? 1 : -1));
    for (const d of docs) { const l = d.lignes.find((x) => x.produit === produitId); if (l) return { pu: l.pu, remise: l.remise || 0, date: d.date, ref: d.ref }; }
    return null;
  };
  // Prix d'achat d'un produit chez un fournisseur (ou PMP).
  D.prixAchat = (db, fournId, produitId) => {
    const p = D.produit(db, produitId); if (!p) return { pu: 0, ref: '' };
    const f = (p.fournisseurs || []).find((x) => x.tiers === fournId);
    return f ? { pu: f.pu, ref: f.ref, remise: f.remise || 0 } : { pu: p.pmp, ref: '', remise: 0 };
  };

  // ---------- références ----------
  const aamm = (d) => { const x = new Date(String(d || D.auj()).slice(0, 10) + 'T12:00:00'); return String(x.getFullYear()).slice(2) + String(x.getMonth() + 1).padStart(2, '0'); };
  // Numérotation qui suit l'ancien logiciel (18 déc. 2026, demande : « dans les commandes et propositions commerciales on a
  // importé ceux de l'ancien logiciel ; sur ce logiciel on suit les numéros de l'ancien : ceux créés ici passent après les
  // derniers de l'ancien »). Modèle = le plus fréquent des n° importés (Dolibarr : PR2512-0045 → lettres + aamm + n° sur
  // 4 chiffres ; sinon partie fixe + n°). N° suivant = plus grand n° de ce modèle (importés ET déjà créés ici) + 1, jamais
  // moins que le compteur « pr_suite » / « co_suite » (n° des documents supprimés pas réutilisés). Sans import : PR-… / CO-….
  // Factures ajoutées le 18/12 (demande : « la FA-00000001 aurait dû être la suite… garde cet ordre ») : FA-00000001… importées
  // de l'ancien logiciel (334) → les factures créées ici passent après (FA-00000335…). Avoirs (AV-…) : autre modèle, pas touchés.
  const SUITE = { pr: { k: 'propositions', imp: (d) => !!d.import_lot }, co: { k: 'commandes', imp: (d) => !!d.importe }, fa: { k: 'factures', imp: (d) => !!d.importe },
    av: { k: 'factures', imp: (d) => !!d.importe && /^AV/i.test(String(d.ref || '')) } }; // avoirs : AV-00000019… après les importés
  const NOM_SUITE = { pr: ['Proposition commerciale', 'prop'], co: ['Commande client', 'cmd'], fa: ['Facture', 'fact'], av: ['Avoir', 'fact'] };
  const decouper = (ref) => { ref = String(ref || '').trim();
    const m = /^([A-Za-z]+)(\d{4})-(\d+)$/.exec(ref); if (m) return { cle: 'L' + m[1].toUpperCase(), lettres: m[1].toUpperCase(), n: +m[3], l: m[3].length };
    const g = /^(.*?\D)(\d+)$/.exec(ref); return g && !/^\(PROV/.test(ref) ? { cle: 'F' + g[1], fixe: g[1], n: +g[2], l: g[2].length } : null; };
  D.modeleSuite = (db, type) => { const t = SUITE[type]; if (!t) return null;
    const parCle = {}; (db[t.k] || []).filter(t.imp).forEach((d) => { const x = decouper(d.ref); if (!x) return;
      const g = parCle[x.cle] = parCle[x.cle] || { ...x, nb: 0, l: 0 }; g.nb++; g.l = Math.max(g.l, x.l); });
    const g = Object.values(parCle).sort((a, b) => b.nb - a.nb)[0]; if (!g) return null;
    const { nb, n, ...modele } = g; return modele; };
  const dansModele = (m, ref) => { const x = decouper(ref); return x && x.cle === m.cle ? x.n : 0; };
  const refModele = (m, n, date) => m.lettres ? `${m.lettres}${aamm(date)}-${String(n).padStart(m.l, '0')}` : `${m.fixe}${String(n).padStart(m.l, '0')}`;
  const maxModele = (db, type, m) => (db[SUITE[type].k] || []).reduce((x, d) => Math.max(x, dansModele(m, d.ref)), 0);
  // Documents déjà créés dans FMD (PR-00000012, CO-00000003…) renumérotés après les derniers de l'ancien logiciel, dans
  // l'ordre de leur n° FMD (même date = même mois dans le n°). Ancien n° gardé dans ref_fmd + événement. Rien à faire →
  // false. Idempotent (ref_fmd, n° après le dernier importé), même résultat sur chaque poste.
  D.suivreAncienneNumerotation = (db) => { if (!db) return false; let ch = D.resserrerSuite(db);
    Object.entries(SUITE).forEach(([type, t]) => { const m = D.modeleSuite(db, type); if (!m) return;
      const re = new RegExp(`^${type.toUpperCase()}-(\\d{8})$`);
      // Ancien logiciel au même format que FMD (cas réel au 18/12 : PR-00000112, CO-00000516) : seuls les n° FMD qui ne
      // passent pas après le dernier importé sont repris ; un n° déjà renuméroté (ref_fmd) n'est plus jamais touché.
      const maxImp = (db[t.k] || []).filter(t.imp).reduce((x, d) => Math.max(x, dansModele(m, d.ref)), 0);
      const fmd = (db[t.k] || []).filter((d) => !t.imp(d) && !d.ref_perso && !d.ref_fmd && re.test(String(d.ref || '')) && !(dansModele(m, d.ref) > maxImp))
        .sort((a, b) => +re.exec(a.ref)[1] - +re.exec(b.ref)[1]);
      if (!fmd.length) return;
      const pris = new Set(fmd); db.compteurs = db.compteurs || {};
      let n = Math.max(maxImp, (db[t.k] || []).filter((d) => !pris.has(d)).reduce((x, d) => Math.max(x, dansModele(m, d.ref)), 0), +db.compteurs[type + '_suite'] || 0);
      fmd.forEach((d) => { const ancien = d.ref; n++; d.ref = refModele(m, n, d.date); d.ref_fmd = ancien; D.toucher(d);
        D.evt(db, `${NOM_SUITE[type][0]} ${ancien} renumérotée ${d.ref} (suite des n° de l'ancien logiciel)`, { tiers: d.tiers, objet: { type: NOM_SUITE[type][1], id: d.id } }); });
      db.compteurs[type + '_suite'] = n; ch = true; });
    return D.resserrerSuite(db) | D.suivreBrouillonsAnciens(db) || ch; };
  // N° sautés (18 déc. 2026, demande : « la CO-00001037 aurait dû s'appeler CO-00000519, garde les prochaines dans cet ordre
  // impérativement ») : un document créé ici dont le n° saute plus de SAUT_MAX n° après le précédent (importé ou créé ici)
  // reprend le n° qui suit ; les suivants restent dans l'ordre. Ancien n° gardé dans ref_fmd + événement ; compteur ramené
  // au vrai dernier n°. Les trous de quelques n° (documents supprimés) ne sont pas touchés. Idempotent.
  const SAUT_MAX = 50;
  D.resserrerSuite = (db) => { let ch = false; if (!db) return false;
    Object.entries(SUITE).forEach(([type, t]) => { const m = D.modeleSuite(db, type); if (!m) return;
      const docs = db[t.k] || []; const maxImp = docs.filter(t.imp).reduce((x, d) => Math.max(x, dansModele(m, d.ref)), 0);
      const fmd = docs.filter((d) => !t.imp(d) && !d.ref_perso && dansModele(m, d.ref) > maxImp).sort((a, b) => dansModele(m, a.ref) - dansModele(m, b.ref));
      const refs = new Set(docs.map((d) => d.ref)); let prec = maxImp, bouge = false;
      fmd.forEach((d) => { const n = dansModele(m, d.ref);
        if (n > prec + SAUT_MAX) { const r = refModele(m, prec + 1, d.date); if (!refs.has(r)) { const ancien = d.ref; refs.delete(ancien); refs.add(r);
          d.ref = r; d.ref_fmd = d.ref_fmd || ancien; D.toucher(d); bouge = true; prec++;
          D.evt(db, `${NOM_SUITE[type][0]} ${ancien} renumérotée ${r} (n° sauté, remis à la suite)`, { tiers: d.tiers, objet: { type: NOM_SUITE[type][1], id: d.id } }); return; } }
        prec = n; });
      db.compteurs = db.compteurs || {}; const c = +db.compteurs[type + '_suite'] || 0, vrai = maxModele(db, type, m);
      if (bouge || c > vrai + SAUT_MAX) { db.compteurs[type + '_suite'] = vrai; ch = true; } });
    return ch; };
  // Compteur de suite : jamais plus de SAUT_MAX au-dessus du vrai dernier n° (sinon un compteur abîmé ferait sauter des n°).
  const suiteN = (db, type, ms) => { const vrai = maxModele(db, type, ms), c = +(db.compteurs || {})[type + '_suite'] || 0; return c > vrai + SAUT_MAX ? vrai : Math.max(vrai, c); };
  // Tri des documents, du plus récent au plus ancien (18 déc. 2026, demande : « range-les par date, y a rien dans l'ordre ») :
  // date (aussi lue en JJ/MM/AAAA), puis n° le plus grand d'abord (plusieurs documents le même jour : avant, ordre de
  // l'import = au hasard), puis heure de création.
  const cleDate = (v) => { const s = String(v || '').trim(); const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/.exec(s);
    return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : s.slice(0, 10); };
  const numTri = (ref) => { const s = String(ref || ''); if (/PROV/i.test(s)) return -1; const m = /(\d+)\)?$/.exec(s); return m ? +m[1] : 0; };
  // 23/12/2026 (demande de Yacine : « tous les documents encore en brouillon ou PROV doivent être placés en premier ») : ils passent
  // avant tous les autres, triés entre eux de la même façon.
  D.enBrouillon = (d) => d.etat === 'brouillon' || /^\(?PROV/i.test(String(d.ref || '').trim());
  D.triDocs = (l) => [...(l || [])].sort((a, b) => (D.enBrouillon(b) - D.enBrouillon(a)) || cleDate(b.date).localeCompare(cleDate(a.date)) || (numTri(b.ref) - numTri(a.ref))
    || String(b.cree || '').localeCompare(String(a.cree || '')) || String(b.ref || '').localeCompare(String(a.ref || '')));
  // Aperçu du prochain n° (sans le prendre) quand il suit l'ancien logiciel, sinon null.
  D.apercuSuite = (db, type, date) => { const ms = D.modeleSuite(db, type); return ms ? refModele(ms, suiteN(db, type, ms) + 1, date || D.auj()) : null; };
  // Client de test : ses propres numéros, sans toucher aux compteurs ni à la suite des vraies factures.
  const refTest = (db, type) => { const pre = type.toUpperCase() + '-TEST-'; const n = (db[SUITE[type].k] || []).reduce((x, d) => (String(d.ref || '').startsWith(pre) ? Math.max(x, +String(d.ref).slice(pre.length) || 0) : x), 0); return pre + String(n + 1).padStart(3, '0'); };
  D.prochaineRef = (db, type, date, tiersId) => {
    if (tiersId && tiersId === D.ID_TEST && SUITE[type]) return refTest(db, type);
    db.compteurs = db.compteurs || {};
    const ms = D.modeleSuite(db, type); if (ms) { const c = db.compteurs; const n = suiteN(db, type, ms) + 1; c[type + '_suite'] = n; return refModele(ms, n, date); }
    const c = db.compteurs;
    // Commandes fournisseurs / retours (18/12/2026 : « pareil pour les commandes fournisseurs ») : compteur jamais plus de
    // SAUT_MAX au-dessus du plus grand n° réel → pas de saut de numérotation.
    const PLAT = { po: ['achats', /^PO\d{4}-(\d+)$/], rf: ['retours', /^RF\d{4}-(\d+)$/] }[type];
    if (PLAT) { const vrai = (db[PLAT[0]] || []).reduce((x, d) => { const m = PLAT[1].exec(String(d.ref || '')); return m ? Math.max(x, +m[1]) : x; }, 0); if ((c[type] || 0) > vrai + SAUT_MAX) c[type] = vrai; }
    c[type] = (c[type] || 0) + 1; const n = c[type];
    if (type === 'cu') return `CU${aamm(date)}-${String(n).padStart(5, '0')}`;
    if (type === 'su') return `SU${aamm(date)}-${String(n).padStart(5, '0')}`;
    if (type === 'pr') return `PR-${String(n).padStart(8, '0')}`;
    if (type === 'co') return `CO-${String(n).padStart(8, '0')}`;
    if (type === 'fa') return `FA-${String(n).padStart(8, '0')}`;
    if (type === 'av') return `AV-${String(n).padStart(8, '0')}`; // avoir client (23 nov. 2026)
    if (type === 'po') return `PO${aamm(date)}-${String(n).padStart(4, '0')}`;
    if (type === 'rf') return `RF${aamm(date)}-${String(n).padStart(4, '0')}`;
    return `(PROV${n})`; // brouillon
  };
  // Validation : un n° provisoire devient définitif, aussi « PROV73 » des devis importés (28/12/2026 : sans parenthèse, ils le gardaient).
  // Le devis quitte la numérotation importée (import_lot rangé, ancien n° dans ref_fmd) : sinon D.suivreAncienneNumerotation prendrait
  // ce n° pour le dernier de l'ancien logiciel et renuméroterait les devis faits dans FMD.
  D.numeroDefinitif = (db, type, d, date) => { const ancien = String(d.ref || ''); if (!/^\(?PROV/.test(ancien)) return;
    if (d.import_lot && !d.importe) { d.import_lot_origine = d.import_lot; delete d.import_lot; d.ref_fmd = ancien; }
    d.ref = D.prochaineRef(db, type, date || d.date, d.tiers); };
  // Brouillon : la référence dit de quel document il s'agit (19 nov. 2026, demande : « distinguer proposition commerciale
  // et commande ») → (PROV-PR3) proposition, (PROV-CO3) commande client, (PROV-PO3) commande fournisseur. Même compteur
  // « prov » qu'avant (aucun numéro réutilisé) ; remplacée par PR-… / CO-… / PO… à la validation.
  const PREFIXE_BROUILLON = { prop: 'PR', propositions: 'PR', cmd: 'CO', commandes: 'CO', achat: 'PO', achats: 'PO', retour: 'RF', retours: 'RF' };
  // Brouillons de devis / commandes à la suite des brouillons de l'ancien logiciel (18 déc. 2026, demande : « bah si les
  // brouillons devis et tout ») : importés PROV130, PROV620… → prochain brouillon (PROV-CO621) (n° par type de document).
  const BR_SUITE = { prop: 'propositions', propositions: 'propositions', cmd: 'commandes', commandes: 'commandes' };
  const numBrouillon = (ref) => { const m = /^\(?PROV-?(?:[A-Z]{2})?(\d+)\)?$/.exec(String(ref || '').trim()); return m ? +m[1] : 0; };
  const impK = (k) => (k === 'commandes' ? (d) => !!d.importe : (d) => !!d.import_lot);
  const maxBrImp = (db, k) => (db[k] || []).filter(impK(k)).reduce((x, d) => Math.max(x, numBrouillon(d.ref)), 0);
  D.refBrouillon = (db, type) => { const p = PREFIXE_BROUILLON[type]; const k = BR_SUITE[type];
    if (k && maxBrImp(db, k)) { db.compteurs = db.compteurs || {}; const cle = 'prov_' + k;
      const vrai = (db[k] || []).reduce((x, d) => Math.max(x, numBrouillon(d.ref)), 0), cpt = +db.compteurs[cle] || 0;
      const n = (cpt > vrai + SAUT_MAX ? vrai : Math.max(vrai, cpt)) + 1; // compteur abîmé ignoré (pas de saut)
      db.compteurs[cle] = n; return `(PROV-${p}${n})`; }
    const r = D.prochaineRef(db, 'prov'); return p ? r.replace('(PROV', `(PROV-${p}`) : r; };
  // Brouillons déjà créés dans FMD avec un n° qui ne passe pas après le dernier brouillon importé : renumérotés une fois.
  D.suivreBrouillonsAnciens = (db) => { let ch = false; if (!db) return false;
    [['propositions', 'PR'], ['commandes', 'CO']].forEach(([k, p]) => { const maxImp = maxBrImp(db, k); if (!maxImp) return;
      const re = new RegExp(`^\\(PROV-${p}(\\d+)\\)$`);
      const fmd = (db[k] || []).filter((d) => !impK(k)(d) && !d.ref_fmd && re.test(String(d.ref || '')) && +re.exec(d.ref)[1] <= maxImp).sort((a, b) => +re.exec(a.ref)[1] - +re.exec(b.ref)[1]);
      if (!fmd.length) return; const pris = new Set(fmd); db.compteurs = db.compteurs || {};
      let n = Math.max(maxImp, (db[k] || []).filter((d) => !pris.has(d)).reduce((x, d) => Math.max(x, numBrouillon(d.ref)), 0), +db.compteurs['prov_' + k] || 0);
      fmd.forEach((d) => { const ancien = d.ref; n++; d.ref = `(PROV-${p}${n})`; d.ref_fmd = ancien; D.toucher(d);
        D.evt(db, `Brouillon ${ancien} renuméroté ${d.ref} (suite des n° de l'ancien logiciel)`, { tiers: d.tiers, objet: { type: k === 'commandes' ? 'cmd' : 'prop', id: d.id } }); });
      db.compteurs['prov_' + k] = n; ch = true; });
    // Brouillons au n° sauté (plus de SAUT_MAX après le précédent) : remis à la suite, comme les documents validés.
    [['propositions', 'PR'], ['commandes', 'CO']].forEach(([k, p]) => { const maxImp = maxBrImp(db, k); if (!maxImp) return;
      const re = new RegExp(`^\\(PROV-${p}(\\d+)\\)$`); const refs = new Set((db[k] || []).map((d) => d.ref)); let prec = maxImp, bouge = false;
      (db[k] || []).filter((d) => !impK(k)(d) && re.test(String(d.ref || '')) && +re.exec(d.ref)[1] > maxImp).sort((a, b) => +re.exec(a.ref)[1] - +re.exec(b.ref)[1])
        .forEach((d) => { const n = +re.exec(d.ref)[1]; const r = `(PROV-${p}${prec + 1})`;
          if (n > prec + SAUT_MAX && !refs.has(r)) { const ancien = d.ref; refs.delete(ancien); refs.add(r); d.ref = r; d.ref_fmd = d.ref_fmd || ancien; D.toucher(d); prec++; bouge = true;
            D.evt(db, `Brouillon ${ancien} renuméroté ${r} (n° sauté, remis à la suite)`, { tiers: d.tiers, objet: { type: k === 'commandes' ? 'cmd' : 'prop', id: d.id } }); return; }
          prec = n; });
      db.compteurs = db.compteurs || {}; const cle = 'prov_' + k, vrai = (db[k] || []).reduce((x, d) => Math.max(x, numBrouillon(d.ref)), 0);
      if (bouge || (+db.compteurs[cle] || 0) > vrai + SAUT_MAX) { db.compteurs[cle] = vrai; ch = true; } });
    return ch; };
  // Anciens brouillons « (PROV12) » : renommés une fois selon leur type (même numéro). Renvoie true si la base a changé.
  // Prospect → client (19 nov. 2026, demande : « quand un prospect fait sa première commande il devient client et sort des
  // prospects ; enlever des prospects ceux qui sont déjà clients »). Un tiers n'est JAMAIS prospect et client à la fois.
  D.devenirClient = (db, tiersId) => { const t = D.tiers(db, tiersId); if (!t || t.client) return false;
    t.client = true; t.prospect = false; t.statut_prospect = 'fait';
    if (!t.code_client) { t.code_client = D.prochaineRef(db, 'cu'); t.compta_client = t.compta_client || '411' + String(t.nom || '').normalize('NFD').replace(/[^A-Za-z]/g, '').slice(0, 5).toUpperCase(); }
    D.toucher(t); D.evt(db, `${t.nom} est maintenant client (première commande)`, { tiers: t.id }); return true; };
  // Remise en ordre (à chaque chargement et synchronisation) : client + prospect → client seulement ; prospect qui a déjà
  // une commande (validée, en cours, livrée), une facture ou une proposition signée → client. Renvoie true si la base a changé.
  // 21/12/2026 (« le serveur bug ») : cette règle contredisait D.recalerNatures (0.4.283 : client = a une commande, sinon
  // prospect). Un prospect avec une proposition signée ou une facture mais sans commande passait client ici (à chaque
  // synchronisation), puis prospect à l'affichage du CRM → crm.json réécrit chaque seconde par les PC. Une seule règle
  // désormais : celle de D.recalerNatures.
  D.natureClients = (db) => { if (!db || !Array.isArray(db.tiers)) return false; if (D.recalerNatures) return D.recalerNatures(db) > 0;
    let ch = false;
    const achete = new Set([...(db.commandes || []).filter((c) => ['validee', 'en_cours', 'livree'].includes(c.etat)), ...(db.factures || []), ...(db.propositions || []).filter((p) => ['signee', 'facturee'].includes(p.etat))].map((d) => d.tiers));
    db.tiers.forEach((t) => { if (t.client && t.prospect) { t.prospect = false; D.toucher(t); ch = true; } else if (t.prospect && achete.has(t.id)) ch = D.devenirClient(db, t.id) || ch; });
    return ch; };
  D.typerBrouillons = (db) => { let ch = false;
    ['propositions', 'commandes', 'achats'].forEach((k) => (db[k] || []).forEach((d) => { const m = /^\(PROV(\d+)\)$/.exec(d.ref || ''); if (m) { d.ref = `(PROV-${PREFIXE_BROUILLON[k]}${m[1]})`; ch = true; } }));
    return ch; };

  // ---------- journal (événements) ----------
  D.evt = (db, titre, o = {}) => {
    db.evenements.unshift({ id: D.id('ev'), d: o.d || D.maintenant(), par: o.par || D.MOI, tiers: o.tiers || null, objet: o.objet || null, titre, texte: o.texte || '', type: o.type || 'auto' });
    if (db.evenements.length > 600) db.evenements.length = 600;
  };
  // ---------- délais réels des fournisseurs (demande de Yacine, 30/12/2026) ----------
  // Envoi de la commande : d.commande_le. Chaque réception : d.receptions = [{ le, delai }]. Tout reçu : d.recu_le et d.delai_reel, en jours ouvrés
  // de l'agence (ni samedi, ni dimanche, ni jour férié) : commandé vendredi, reçu lundi = 1. Commande incomplète : jamais comptée.
  // Délai d'un fournisseur : médiane de ses 10 dernières commandes complètes, à partir de 3. Même règle pour la boutique : infra/vps/boutique/annexe.py.
  D.DELAIS_MIN = 3; D.DELAIS_MAX = 10;
  const midi = (d) => new Date(String(d).slice(0, 10) + 'T12:00:00Z');
  const estFerie = (d) => { const a = d.getUTCFullYear(), n = a % 19, c = Math.floor(a / 100), e = a % 100, h = (19 * n + c - (c >> 2) - Math.floor((c - Math.floor((c + 8) / 25) + 1) / 3) + 15) % 30, l = (32 + 2 * (c % 4) + 2 * (e >> 2) - h - (e % 4)) % 7, q = h + l - 7 * Math.floor((n + 11 * h + 22 * l) / 451) + 114;
    const ecart = Math.round((d - Date.UTC(a, Math.floor(q / 31) - 1, (q % 31) + 1, 12)) / 864e5); return [1, 39, 50].includes(ecart) || ['1/1', '1/5', '8/5', '14/7', '15/8', '1/11', '11/11', '25/12'].includes(`${d.getUTCDate()}/${d.getUTCMonth() + 1}`); };
  D.joursOuvres = (de, a) => { const fin = midi(a); let d = midi(de), n = 0; if (isNaN(d) || isNaN(fin)) return null;
    while (d < fin) { d = new Date(+d + 864e5); if (d.getUTCDay() % 6 && !estFerie(d)) n++; } return n; };
  D.oublierDelai = (d) => { delete d.commande_le; delete d.receptions; delete d.recu_le; delete d.delai_reel; };
  D.noterEnvoi = (d) => { D.oublierDelai(d); d.commande_le = D.auj(); };
  // Commande envoyée avant cette version : la date d'envoi est relue dans le journal ; introuvable, le délai n'est pas mesuré.
  D.dateEnvoi = (db, d) => { if (d.commande_le) return d.commande_le;
    const e = (db.evenements || []).find((x) => x.objet && x.objet.type === 'achat' && x.objet.id === d.id && /envoyée au fournisseur/.test(x.titre || '')); return e ? D.iso(new Date(e.d)) : ''; };
  D.noterReception = (db, d, le) => { const envoi = D.dateEnvoi(db, d); if (!envoi) return; d.commande_le = envoi; const auj = D.auj(); le = le > auj ? auj : le < envoi ? envoi : le;
    const delai = D.joursOuvres(envoi, le); (d.receptions = d.receptions || []).push({ le, delai });
    if (d.etat === 'recue') { d.recu_le = d.receptions.map((r) => r.le).sort().pop(); d.delai_reel = D.joursOuvres(envoi, d.recu_le); } };
  D.delaiMesure = (db, tiers) => { const l = (db.achats || []).filter((a) => a.tiers === tiers && Number.isInteger(a.delai_reel) && a.recu_le && !['brouillon', 'annule', 'refuse'].includes(a.etat))
    .sort((a, b) => (a.recu_le < b.recu_le ? 1 : a.recu_le > b.recu_le ? -1 : a.id < b.id ? 1 : -1)).slice(0, D.DELAIS_MAX).map((a) => a.delai_reel).sort((a, b) => a - b);
    return { nb: l.length, jours: l.length >= D.DELAIS_MIN ? Math.min(60, Math.max(1, l[l.length >> 1])) : null }; };
  D.joursOuvresTxt = (n) => `${n} jour${n > 1 ? 's' : ''} ouvré${n > 1 ? 's' : ''}`;
  D.delaiMesureTxt = (db, tiers) => { const { nb, jours } = D.delaiMesure(db, tiers);
    return jours ? `${D.joursOuvresTxt(jours)} (${nb} dernières commandes reçues)` : `Pas encore : ${nb} commande${nb > 1 ? 's' : ''} mesurée${nb > 1 ? 's' : ''} sur ${D.DELAIS_MIN} nécessaires`; };
  // Encours détaillé d'un client (23/11/2026, règles expliquées dans js/erp-encours.js).
  const SEUIL_PROCHE = 0.8;
  const jours = (a, b) => Math.floor((new Date(String(b).slice(0, 10) + 'T12:00:00') - new Date(String(a).slice(0, 10) + 'T12:00:00')) / 864e5);
  D.encoursDetail = (db, tiersId, o = {}) => {
    const t = D.tiers(db, tiersId) || {}; const auj = D.auj();
    const impayees = (db.factures || []).filter((f) => f.tiers === tiersId && !f.payee);
    const echues = impayees.filter((f) => f.echeance && f.echeance < auj);
    const cmds = (db.commandes || []).filter((c) => c.tiers === tiersId && D.commandeNonFacturee(c) && c.id !== o.sauf && !(c.site && c.site.paiement)); // payée en ligne : le client ne la doit plus (même règle : comptes.py)
    const echu = D.arrondi(echues.reduce((s, f) => s + D.ttc(f), 0));
    const factures = D.arrondi(impayees.reduce((s, f) => s + D.ttc(f), 0));
    const commandes = D.arrondi(cmds.reduce((s, c) => s + D.ttc(c), 0));
    const total = D.arrondi(factures + commandes); const max = +t.encours_max || 0;
    const retard = echues.length ? Math.max(...echues.map((f) => jours(f.echeance, auj))) : 0;
    const pct = max ? total / max : 0;
    return { total, factures, echu, nonEchu: D.arrondi(factures - echu), commandes, max, dispo: max ? D.arrondi(max - total) : null, pct,
      retard, nbRetard: echues.length, nbFactures: impayees.length, nbCommandes: cmds.length,
      statut: !max ? (echues.length ? 'retard' : 'sans') : total > max ? 'depasse' : pct >= SEUIL_PROCHE ? 'proche' : echues.length ? 'retard' : 'ok' };
  };
  D.toucher = (o) => { o.modifie = D.maintenant(); };

  // ---------- fournisseurs et marques : un seul nom (29/12/2026, demande de Yacine : « DL Chemicals ou Fischer sont 2 fois ») ----------
  // La liste « Fournisseur » d'une fiche réunit les comptes fournisseurs et les marques des articles : « FISCHER » et « Fischer »,
  // « EDMA S.A.S » et « EDMA » s'y suivaient. Même nom = mêmes mots sans majuscules, accents, ponctuation ni forme juridique.
  const FORMES_FOURN = new Set('sarl sas sasu sa eurl nv bv srl spa ltd gmbh kg co ag'.split(' '));
  D.cleFourn = (nom) => { const l = String(nom || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\./g, '').split(/[^a-z0-9]+/).filter(Boolean);
    const u = l.filter((m) => !FORMES_FOURN.has(m)); return (u.length ? u : l).join(' '); };
  // Compte fournisseur portant déjà ce nom (nom, nom alternatif, ou ancien nom d'un compte fusionné), sinon null.
  D.fournisseurConnu = (db, nom, sauf) => { const k = D.cleFourn(nom); if (!k) return null; const l = (db.tiers || []).filter((t) => t && t.fournisseur && t.id !== sauf);
    const t = l.find((x) => D.cleFourn(x.nom) === k) || l.find((x) => D.cleFourn(x.alt) === k); if (t) return t;
    const f = (db.fusions || []).find((x) => x && !x.annulee && x.source && x.source.fournisseur && D.cleFourn(x.source.nom) === k);
    const g = f && D.tiers(db, f.dans); return g && g.fournisseur && g.id !== sauf ? g : null; };
  // { liste : un nom par fournisseur, trouver(saisie) : le nom déjà utilisé, ou la saisie si elle est nouvelle }
  D.marquesConnues = (db) => { const n = new Map(); (db.produits || []).forEach((p) => { const m = p && String(p.marque || '').trim(); if (m) n.set(m, (n.get(m) || 0) + 1); });
    const par = new Map(); [...n].sort((a, b) => b[1] - a[1]).forEach(([m]) => { const k = D.cleFourn(m); if (k && !par.has(k)) par.set(k, m); }); // l'écriture la plus fréquente gagne
    const marques = [...par]; const noms = new Map(par);
    const proche = (k) => { const x = k.length >= 3 && marques.find(([b]) => b.length >= 3 && (b.startsWith(k + ' ') || k.startsWith(b + ' '))); return x ? x[1] : ''; }; // « HECO » et « HECO-Schrauben »
    (db.tiers || []).forEach((t) => { if (!t || !t.fournisseur || !t.nom) return; const ks = [t.nom, t.alt].map(D.cleFourn).filter(Boolean);
      const nom = ks.map((k) => par.get(k)).find(Boolean) || proche(D.cleFourn(t.nom)) || t.nom; ks.forEach((k) => { if (!noms.has(k)) noms.set(k, nom); }); });
    (db.fusions || []).forEach((f) => { if (!f || f.annulee || !f.source || !f.source.fournisseur) return; const g = D.tiers(db, f.dans); const k = D.cleFourn(f.source.nom); const nom = g && noms.get(D.cleFourn(g.nom)); if (k && nom && !noms.has(k)) noms.set(k, nom); });
    return { liste: [...new Set(noms.values())].sort((a, b) => a.localeCompare(b, 'fr')), trouver: (s) => { const x = String(s || '').trim(); return noms.get(D.cleFourn(x)) || x; } }; };
  // Le client accepte une proposition (fiche du CRM, dossier de rendez-vous, FMD Mobile) : un prospect devient client.
  D.signerProposition = (db, d) => {
    d.etat = 'signee'; D.evt(db, `Proposition ${d.ref} signée`, { tiers: d.tiers, objet: { type: 'prop', id: d.id } });
    const x = D.tiers(db, d.tiers); if (x && x.prospect) { x.prospect = false; x.client = true; x.statut_prospect = 'fait'; D.evt(db, `${x.nom} est maintenant client`, { tiers: x.id }); }
    D.toucher(d);
  };
  // Client = au moins une commande (17/12/2026, demande : « tous les clients qui n'ont pas de commande considère cela comme un
  // prospect, il passe en client uniquement ceux avec une commande »). Commande brouillon ou annulée = pas une commande.
  // Appliqué à l'ouverture de chaque page du CRM (crm.js) ; les fournisseurs seuls ne sont pas touchés. Renvoie le nombre de tiers changés.
  D.aCommande = (db) => new Set((db.commandes || []).filter((c) => c.tiers && c.etat !== 'brouillon' && c.etat !== 'annulee').map((c) => c.tiers));
  // Compte générique « Particulier » (22/12/2026, demande : « dans les clients ajoute un compte générique sans nom ni prénom
  // pour vendre à des particuliers ; cela génère tout de même une facture à la suite des autres de manière normale mais sans
  // nom ») : un seul tiers, id fixe (deux PC qui le créent en même temps → la même fiche), toujours client, jamais prospect.
  // Devis, commande, facture : numéros normaux ; sur le PDF, le cadre client affiche « Client particulier » sans nom ni adresse.
  D.ID_PARTICULIER = 'tiers-particulier';
  // ---------------------------------------------------------------- personnes d'une commande (26/12/2026, demande de Yacine)
  // La référence d'une commande a trois parties : nom du chantier (ref_client), conducteur de travaux, personne qui commande.
  // Les deux personnes sont ajoutées aux contacts du client si elles n'y sont pas, puis proposées à sa commande suivante.
  // Sur le contact : roles = { conducteur, commande_par } ; auto = document qui l'a créé (retiré dès que la fiche est modifiée à la main).
  D.ROLES_CMD = [['conducteur', 'Conducteur de travaux'], ['commande_par', 'Personne qui commande']];
  const nomDe = (k) => [k.prenom, k.nom].filter(Boolean).join(' ').trim();
  const motsNom = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^\s*(m|mr|mme|mlle|monsieur|madame)\b\.?\s+/, '').split(/[^a-z0-9]+/).filter(Boolean).sort();
  const cleNom = (x) => motsNom(x).join(' ');
  D.contactVide = (k) => !!k.auto && !k.defaut && !k.email && !k.tel_pro && !k.tel_perso && !k.portable;
  // Contact à qui l'on écrit : jamais une personne ajoutée par une commande et sans coordonnées.
  D.contactPrincipal = (db, tiersId) => { const l = (db.contacts || []).filter((k) => k.tiers === tiersId && !D.contactVide(k)); return l.find((k) => k.defaut) || l[0] || null; };
  D.posteContact = (k) => { const p = String(k.poste || ''); return [p, ...D.ROLES_CMD.filter(([r, t]) => k.roles && k.roles[r] && !p.toLowerCase().includes(t.toLowerCase())).map((x) => x[1])].filter(Boolean).join(', '); };
  // Choix fait sur la boutique (26/12/2026, demande de Yacine) : destination = 'stock' ou 'chantier'. Vide : commande saisie au logiciel.
  D.destinationDoc = (d) => ({ stock: 'Commande pour le stock', chantier: 'Commande pour un chantier' })[d.destination] || '';
  D.personnesDoc = (d) => [D.destinationDoc(d), ...D.ROLES_CMD.filter(([r]) => d[r]).map(([r, t]) => `${r === 'commande_par' ? 'Commandé par' : t} : ${d[r]}`)].filter(Boolean).join(' · ');
  // Même personne : accents, majuscules, « M. » et ordre prénom / nom ignorés ; « Dupont » seul = « Jean Dupont » s'il est le seul Dupont.
  D.trouverContact = (db, tiersId, nom) => {
    const m = motsNom(nom); if (!m.length) return null; const l = (db.contacts || []).filter((k) => k.tiers === tiersId);
    const exact = l.find((k) => cleNom(nomDe(k)) === m.join(' ')); if (exact) return exact;
    const proches = l.filter((k) => { const n = motsNom(nomDe(k)); return m.every((x) => n.includes(x)); }); return proches.length === 1 ? proches[0] : null;
  };
  const decouperNom = (x) => {
    const c = /^\s*(m|mr|monsieur|mme|mlle|madame)\b\.?\s+/i.exec(x); const l = x.slice(c ? c[0].length : 0).trim().split(/\s+/); const o = { civilite: c ? (/^(m|mr|monsieur)$/i.test(c[1]) ? 'M.' : 'Mme') : '', prenom: '', nom: l.join(' ') };
    if (l.length < 2 || c && l.length === 1) return o; const maj = (y) => y.length > 1 && y === y.toUpperCase() && y !== y.toLowerCase();
    if (maj(l[0]) && !maj(l[l.length - 1])) { const i = l.findIndex((y) => !maj(y)); return { ...o, nom: l.slice(0, i).join(' '), prenom: l.slice(i).join(' ') }; } // « DUPONT Jean »
    return { ...o, prenom: l[0], nom: l.slice(1).join(' ') };
  };
  // Appelé quand les personnes d'un document sont saisies. avant = { tiers, conducteur, commande_par } : valeurs remplacées ; une faute
  // de frappe corrigée renomme le contact que ce même document venait de créer, au lieu d'en laisser deux.
  D.noterContacts = (db, d, avant) => {
    const ajoutes = []; const t = D.tiers(db, d.tiers); if (!db.contacts) db.contacts = [];
    const cite = (k, tiersId) => ['propositions', 'commandes', 'factures'].some((c) => (db[c] || []).some((x) => x.tiers === tiersId && D.ROLES_CMD.some(([r]) => x[r] && D.trouverContact(db, tiersId, x[r]) === k)));
    D.ROLES_CMD.forEach(([r, poste]) => {
      const nom = String(d[r] || '').trim().replace(/\s+/g, ' '); const vieux = avant && avant[r] && (avant[r] !== nom || avant.tiers !== d.tiers) ? avant : null;
      const suivi = t && (t.client || t.prospect) && !D.estParticulier(t) && motsNom(nom).length > 0;
      let k = suivi ? D.trouverContact(db, t.id, nom) : null;
      const k0 = vieux ? (db.contacts || []).find((x) => x.tiers === vieux.tiers && x.auto === d.id && D.contactVide(x) && cleNom(nomDe(x)) === cleNom(vieux[r])) : null;
      if (k0 && k0 !== k && !cite(k0, vieux.tiers)) {
        if (suivi && !k && k0.tiers === t.id) { Object.assign(k0, decouperNom(nom)); D.toucher(k0); k = k0; } else db.contacts = db.contacts.filter((x) => x !== k0);
      }
      if (!suivi) return;
      if (!k) { k = { id: D.id('k'), cree: D.maintenant(), tiers: t.id, ...decouperNom(nom), poste, adresse: '', cp: '', ville: '', tel_pro: '', tel_perso: '', portable: '', email: '', naissance: '', defaut: false, roles: { [r]: true }, auto: d.id };
        D.toucher(k); db.contacts.push(k); ajoutes.push(nom); D.evt(db, `Contact ${nom} créé (${poste.toLowerCase()}, ${d.ref})`, { tiers: t.id }); return; }
      if (!(k.roles && k.roles[r])) { k.roles = { ...(k.roles || {}), [r]: true }; if (!k.poste) k.poste = poste; D.toucher(k); }
    });
    return ajoutes;
  };
  // Noms à proposer pour ce rôle, pour CE client seulement : ceux qui l'ont déjà, le plus récemment utilisé d'abord, puis ses autres contacts.
  D.personnesClient = (db, tiersId, role) => {
    if (!tiersId) return []; const vus = new Map();
    ['propositions', 'commandes'].forEach((c) => (db[c] || []).forEach((x) => { if (x.tiers === tiersId && x[role]) { const n = cleNom(x[role]); if (String(x.date || '') > (vus.get(n) || '')) vus.set(n, String(x.date)); } }));
    return (db.contacts || []).filter((k) => k.tiers === tiersId && nomDe(k)).map((k) => ({ texte: nomDe(k), info: D.posteContact(k), a: !!(k.roles && k.roles[role]), date: vus.get(cleNom(nomDe(k))) || '' }))
      .sort((x, y) => y.a - x.a || y.date.localeCompare(x.date) || x.texte.localeCompare(y.texte));
  };
  D.estParticulier = (t) => !!t && (t.generique === true || t.id === D.ID_PARTICULIER);
  D.assurerParticulier = (db) => {
    if (!db || !Array.isArray(db.tiers) || db.tiers.some((t) => t.id === D.ID_PARTICULIER)) return 0;
    const t = { id: D.ID_PARTICULIER, nom: 'Particulier (sans nom)', generique: true, client: true, prospect: false, fournisseur: false, type: 'Particulier',
      etat: 'ouvert', statut_prospect: 'fait', contacts: [], comptes: [], note_priv: 'Compte générique pour vendre à un particulier sans le nommer (vente comptoir).' };
    if (D.prochaineRef) t.code_client = D.prochaineRef(db, 'cu');
    if (D.toucher) D.toucher(t); db.tiers.push(t); return 1;
  };
  D.recalerNatures = (db) => {
    const avec = D.aCommande(db); let n = D.assurerParticulier(db);
    (db.tiers || []).forEach((t) => {
      if (!t.client && !t.prospect) return;
      if (D.estParticulier(t)) { if (!t.client || t.prospect) { t.client = true; t.prospect = false; D.toucher(t); n++; } return; }
      // Particulier inscrit sur la boutique : client dès l'inscription (Yacine, 29/12/2026). Un FMD pas encore à jour le remet en prospect : corrigé une fois par jour au plus, pour ne pas s'écrire sans fin.
      if (t.compte_site && !avec.has(t.id)) { if (!t.client && !(Date.now() - Date.parse(t.modifie || 0) < 86400000)) { t.client = true; t.prospect = false; D.toucher(t); n++; } return; }
      const cli = avec.has(t.id);
      if (!!t.client === cli && !!t.prospect === !cli) return;
      t.client = cli; t.prospect = !cli; if (cli && t.statut_prospect !== 'fait') t.statut_prospect = 'fait';
      if (cli && !t.code_client) t.code_client = D.prochaineRef ? D.prochaineRef(db, 'cu') : t.code_client;
      D.toucher(t); n++;
    });
    return n;
  };
  // Toute nouvelle référence doit avoir un fournisseur (des Tiers) avec un prix d'achat (21 nov. 2026) : formulaire, variantes,
  // copie, import Excel, magasin 3D. Sert aussi au filtre des commandes fournisseurs.
  D.aFournisseur = (p) => (p && p.fournisseurs || []).some((f) => f && f.tiers && +f.pu > 0);

  // Photo proposée qui vient du site d'un AUTRE fabricant que la marque de la fiche (24/12/2026, demande de Yacine : « si tu trouves
  // une photo qui ne correspond pas à la marque du produit, ne la mets pas ») : jamais montrée ni validable. x = { url ou u, page }.
  // Site de vendeur ou fiche sans marque : rien à comparer ici, la marque est contrôlée avant le dépôt (robot « proposer-fiches »).
  const SITES_MARQUE = [[/(^|\.)kapriol\.com$/, /kapriol/], [/(^|\.)ruko\.de$/, /ruko/], [/(^|\.)diager\.com$/, /diager/], [/(^|\.)first-plast\.fr$/, /first/], [/(^|\.)medid\.es$/, /medid/],
    [/(^|\.)rhodius-abrasives\.com$/, /rhodius/], [/(^|\.)dl-chem\.com$/, /^dl/], [/(^|\.)aexalt\.net$/, /aexalt/], [/(^|\.)kstools\.fr$/, /^ks/], [/(^|\.)rothenberger\.com$/, /rothenberger/],
    [/(^|\.)(fischer\.(fr|group)|upat\.com)$/, /fischer|upat/], [/(^|\.)aspenpumps\.com$/, /aspen|xtra|advanced|javac|bigfoot|2emme|veto|vecamco|unilite|cdvalve|spectroline|pipelounge|beckett/], [/(^|\.)xenum\.com$/, /xenum/], [/(^|\.)salola\.fr$/, /salola/],
    [/(^|\.)heco-schrauben\./, /heco/], [/(^|\.)indexfix\.com$/, /index/], [/(^|\.)uniortools\.com$/, /unior/], [/(^|\.)firstcorporation\.it$/, /first/], [/(^|\.)adee\.fr$/, /adee/], [/(^|\.)bluemaster\.es$/, /bluemaster/], [/(^|\.)lima\.fr$/, /lima/], [/(^|\.)condtrol\.com$/, /condtrol/]];
  D.photoAutreMarque = (p, x) => {
    const m = String((p && p.marque) || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, ''); if (!m || !x) return false;
    return [x.page, x.url || x.u].some((u) => { let h = ''; try { h = new URL(u).hostname; } catch { return false; } const s = SITES_MARQUE.find(([site]) => site.test(h)); return !!s && !s[1].test(m); });
  };

  // ---------- stock ----------
  // Réservé / attendu / virtuel (19 nov. 2026 ; déplacés ici depuis erp-catalogue.js le 30/11/2026 pour servir aussi à FMD Mobile).
  // Réservé : tout ce qui est promis à un client et pas encore livré = commandes en brouillon, validées ou en préparation.
  // Les propositions (devis) ne comptent plus (26/12/2026, demande de Yacine). Attendu : commandes
  // fournisseurs passées pas encore reçues. Virtuel = physique − réservé + attendu.
  const qteDe = (doc, id) => (doc.lignes || []).filter((l) => l.produit === id).reduce((a, l) => a + (+l.qte || 0), 0);
  const livreDe = (doc, id) => (doc.lignes || []).filter((l) => l.produit === id && l.livre).reduce((a, l) => a + D.livreLigne(l), 0); // déjà parti : plus réservé
  D.stockReserve = (db, id) => (db.commandes || []).filter((c) => !D.estTest(c) && ['brouillon', 'validee', 'en_cours'].includes(c.etat)).reduce((s, c) => s + qteDe(c, id) - livreDe(c, id), 0);
  D.stockAttendu = (db, id) => (db.achats || []).filter((a) => ['commande', 'ar_recu', 'recue_partiel'].includes(a.etat)).reduce((s, a) => s + (a.lignes || []).filter((l) => l.produit === id).reduce((x, l) => x + l.qte - (l.recu || 0), 0), 0);
  // Rayons du magasin où l'article est rangé (29/12/2026, demande de Yacine : « sur les fiches produits ajoute le rayon ») : ceux de
  // l'inventaire (p.emplacements3d, écrit à la fin de l'inventaire). Les noms du plan 3D d'origine (A1, C2… un seul chiffre) sont
  // ignorés : ils avaient été attribués automatiquement, l'article n'y est pas vraiment.
  D.rayonsMagasin = (p) => {
    const m = new Map();
    ((p && p.emplacements3d) || []).forEach((e) => { const r = String((e && e.rayon) || '').trim(); if (!r || /^[A-Z]\d$/i.test(r)) return;
      if (!m.has(r)) m.set(r, new Set()); m.get(r).add(+e.niveau || 1); });
    return [...m].sort((a, b) => a[0].localeCompare(b[0], 'fr', { numeric: true })).map(([rayon, s]) => { const etages = [...s].sort((a, b) => a - b);
      return { rayon, etages, texte: `${rayon} · étage${etages.length > 1 ? 's' : ''} ${etages.join(', ')}` }; });
  };
  D.stockVirtuel = (db, p) => (+p.stock || 0) - D.stockReserve(db, p.id) + D.stockAttendu(db, p.id);
  // Commande au fournisseur depuis une commande client (24/12/2026, js/erp-commande-fournisseur.js) : l.cf = { id, tiers, recu }.
  // Mis de côté = reçu pour une commande client et pas encore livré ; « sauf » = commande à ne pas compter. Partagé avec FMD Mobile.
  D.misDeCote = (db, id, sauf) => D.arrondi((db.commandes || []).filter((c) => c.id !== sauf && !D.estTest(c) && ['brouillon', 'validee', 'en_cours'].includes(c.etat)).reduce((s, c) => s + (c.lignes || []).reduce((x, l) => x + (l.cf && l.produit === id ? Math.max(0, Math.min(+l.qte || 0, +l.cf.recu || 0) - D.livreLigne(l)) : 0), 0), 0));
  D.dispoMagasin = (db, p, sauf) => D.arrondi((+p.stock || 0) - D.misDeCote(db, p.id, sauf));
  // '' = rien au fournisseur ; 'attente' = rien reçu, 'partiel', 'recu' = tout est arrivé (ou déjà livré)
  D.etatFourn = (c) => { const l = (c.lignes || []).filter((x) => x.cf); if (!l.length) return ''; const n = (x) => Math.max(+x.cf.recu || 0, D.livreLigne(x));
    return l.every((x) => n(x) >= (+x.qte || 0)) ? 'recu' : l.some((x) => n(x) > 0) ? 'partiel' : 'attente'; };
  // Provenance des lignes d'une commande client, pour l'écran et le PDF : [[titre, lignes]]. null si rien n'est commandé au fournisseur.
  D.provenances = (d) => { const l = d.lignes || []; if (!l.some((x) => x.cf)) return null;
    return [['Articles pris en stock magasin', l.filter((x) => x.produit && !x.cf)], ['Articles commandés au fournisseur', l.filter((x) => x.cf)], ['Prestations et divers', l.filter((x) => !x.produit && !x.cf)]].filter((g) => g[1].length); };
  // Devis (propositions commerciales) : règle levée le 31/12/2026, à la demande de Yacine. Elle ne vaut plus que pour les commandes.
  // Pas de proposition commerciale ni de commande sur un produit qui n'est pas en stock (18/12/2026, demande de Yacine :
  // « on ne peut pas faire une commande ou un devis sur un produit qui n'est pas en stock »). Stock physique de la fiche :
  // 0 ou moins = refusé ; quantité totale de l'article sur le document plus grande que le stock = refusé. Lignes libres
  // (sans produit) non concernées. Sert au PC (erp-commerce.js) et à FMD Mobile (mobile/app.js). '' = autorisé.
  // cote (facultatif, 24/12/2026) = quantité mise de côté pour des commandes clients (D.misDeCote), donc pas à vendre.
  D.manqueStock = (p, qte, cote = 0) => { if (!p) return ''; const s = D.arrondi((+p.stock || 0) - cote); const nom = p.ref || p.libelle || 'Cet article';
    if (s <= 0 && cote > 0 && +p.stock > 0) return `${nom} : les ${D.nombre(p.stock)} en stock sont mis de côté pour des commandes clients.`;
    if (s <= 0) return `${nom} n’est pas en stock : impossible de l’ajouter à une commande.`;
    if ((+qte || 0) > s + 1e-9) return `${nom} : seulement ${D.nombre(s)} en stock, impossible d’en mettre ${D.nombre(+qte || 0)}${D.boitageVente(p) ? ` (vendu par ${D.nombre(D.boitageVente(p))})` : ''}.`;
    return ''; };
  // ---------- boîtage de vente (22/12/2026) ----------
  // Demande de Yacine : « pouvoir ajouter un boîtage de vente, c'est-à-dire que le stock est à l'unité mais que la vente se fait
  // par multiple ». p.boitage_vente = nombre d'unités (0 ou absent = vendu à l'unité). Stock, prix, inventaire et achats restent
  // à l'unité ; seules les quantités des documents clients (PC et mobile) avancent par multiple. Jamais déduit des colonnes
  // d'import « Boitage » / « Quantité par conditionnement » : c'est coché sur la fiche. Les avoirs ne sont pas concernés.
  D.boitageVente = (p) => { const n = Math.round(+(p && p.boitage_vente) || 0); return n > 1 ? n : 0; };
  D.pasVente = (p) => D.boitageVente(p) || 1;
  // Quantité tapée → multiple juste au-dessus (7 → 10 pour un boîtage de 10)
  D.qteVente = (p, qte) => { const n = D.boitageVente(p); const q = +qte || 0; return n ? Math.max(1, Math.ceil(q / n - 1e-9)) * n : q; };
  // Boutons + et − : multiple suivant ou précédent (une ancienne quantité hors multiple retombe sur un multiple)
  D.qteSuivante = (p, qte, sens) => { const n = D.pasVente(p); const q = +qte || 0; return sens > 0 ? (Math.floor(q / n + 1e-9) + 1) * n : (Math.ceil(q / n - 1e-9) - 1) * n; };
  // Texte d'une ligne : « Vendu par 10 · 3 boîtages » ; quantité hors multiple signalée
  D.texteBoitage = (p, qte) => { const n = D.boitageVente(p); if (!n) return ''; const q = +qte || 0; if (!(q > 0)) return `Vendu par ${D.nombre(n)}`;
    const b = q / n; return Math.abs(b - Math.round(b)) < 1e-9 ? `Vendu par ${D.nombre(n)} · ${D.nombre(Math.round(b))} boîtage${b > 1.5 ? 's' : ''}` : `Vendu par ${D.nombre(n)} · ${D.nombre(q)} n’est pas un multiple`; };
  // ---------- créer un produit depuis la recherche (22/12/2026) ----------
  // Ce qui a été tapé dans la recherche : code-barres (8, 12, 13 ou 14 chiffres avec une clé de contrôle juste ; une référence
  // tout en chiffres comme 10216504 n'en est pas un), référence (un seul mot avec un chiffre), sinon nom.
  const cleEan = (c) => { const n = [...c].map(Number); const k = n.pop(); return (10 - (n.reverse().reduce((a, x, i) => a + x * (i % 2 ? 1 : 3), 0) % 10)) % 10 === k; };
  D.devinerSaisie = (saisie) => { const texte = String(saisie || '').trim().replace(/\s+/g, ' '); const c = texte.replace(/\s/g, '');
    if (/^(\d{8}|\d{12,14})$/.test(c) && cleEan(c)) return { champ: 'code_barres', nom: 'Code-barres', texte: c };
    return /\d/.test(texte) && !texte.includes(' ') ? { champ: 'ref', nom: 'Référence', texte } : { champ: 'libelle', nom: 'Nom', texte }; };
  const nombreSaisi = (x) => { const n = parseFloat(String(x == null ? '' : x).replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
  // FMD Mobile (mobile/app.js) : fiche complète à partir du petit formulaire, mêmes règles et mêmes champs que D.creerProduitRapide
  // (PC, erp-catalogue.js). Erreur = message pour l'utilisateur. Stock à part (D.mouvement).
  D.produitRapide = (c) => {
    const ref = String(c.ref || '').trim(); const libelle = String(c.libelle || '').trim(); const cb = String(c.code_barres || '').replace(/\s/g, '');
    const pa = D.arrondi(nombreSaisi(c.pa)); const pv = D.arrondi(nombreSaisi(c.pv));
    if (!libelle) throw new Error('Indiquez le nom du produit.');
    if (!ref) throw new Error('Indiquez la référence.');
    if (!c.fournisseur) throw new Error('Choisissez le fournisseur dans la liste.');
    if (!(pa > 0)) throw new Error('Indiquez le prix d’achat HT.');
    if (cb && !/^\d{8,14}$/.test(cb)) throw new Error('Code-barres attendu : 8 à 14 chiffres, ou laissez vide.');
    if (pv < 0) throw new Error('Prix de vente invalide.');
    const q = D.maintenant();
    return { id: D.id('p'), ref, libelle, code_barres: cb, marque: '', categorie: '', souscat: '', soussouscat: '', en_vente: true, en_achat: true,
      description: '', utilisation: '', avantages: '', donnees_techniques: '', url: '', image: '', galerie: [], certifs: [], entrepot: 'Magasin', poids: 0, alerte: 0, optimal: 0,
      prix: [pv, pv, pv, pv], remise_max: null, remises_qte: [], prix_min: 0, pmp: pa, tva: D.TVA, tva_achat: D.TVA, stock: 0,
      fournisseurs: [{ tiers: c.fournisseur, ref: '', qte_min: 1, pu: pa, remise: 0, delai: 0, depuis: D.auj() }], historique: pv > 0 ? [{ d: q, niveau: 1, pu: pv, par: D.MOI }] : [],
      cpt_vente: '707100', cpt_achat: '607100', cree: q, modifie: q, note: '', ...(pv > 0 ? {} : { a_completer: 'document' }) };
  };
  // Nature d'un mouvement (20 nov. 2026, demande : « différencier les mouvements manuels, les entrées dues à une commande,
  // les retours au fournisseur, l'inventaire, et le nom de la personne ») : enregistrée dans m.nature ; pour les anciens
  // mouvements (et ceux du magasin 3D), déduite du motif. [id, libellé, couleur de pastille]
  D.NATURES_MVT = [['manuel', 'Manuel', 'neutre'], ['commande', 'Commande fournisseur', 'ok'], ['livraison', 'Commande client', 'info'],
    ['retour', 'Retour fournisseur', 'ko'], ['inventaire', 'Inventaire', 'att'], ['initial', 'Stock initial', 'neutre'], ['avoir', 'Retour client (avoir)', 'ok']];
  D.natureMouvement = (m) => {
    if (m && m.nature) return m.nature;
    const t = String((m && m.motif) || '');
    if (/retour fournisseur/i.test(t)) return 'retour';
    if (/retour client|avoir AV-/i.test(t)) return 'avoir';
    if (/inventaire/i.test(t)) return 'inventaire';
    if (/commande fournisseur|^réception/i.test(t)) return 'commande';
    if (/livraison (commande|client)/i.test(t)) return 'livraison';
    if (/stock initial|création de la fiche/i.test(t)) return 'initial';
    return 'manuel';
  };
  D.pastilleMouvement = (m) => { const n = D.natureMouvement(m); const x = D.NATURES_MVT.find((y) => y[0] === n) || D.NATURES_MVT[0];
    return `<span class="pastille st-${x[2]}"><i class="erp-point"></i>${x[1]}</span>`; };
  // Entrée en stock : réception, stock initial ou ajout à la main. Un comptage d'inventaire ou un retour client n'en est pas une.
  D.estEntree = (m) => (+(m && m.qte) || 0) > 0 && ['commande', 'initial', 'manuel'].includes(D.natureMouvement(m));
  // Date de la dernière entrée, gardée sur la fiche (p.entree_stock, 29/12/2026, CRM › Déstockage) : la liste des mouvements ne garde que 500 lignes.
  const noterEntree = (p, d) => { const j = String(d || '').slice(0, 10); if (!p || !j || j <= String(p.entree_stock || '')) return false; p.entree_stock = j; return true; };
  // Journal du stock (31/12/2026, js/erp-journal-stock.js) : les 10 derniers mouvements voyagent AVEC la fiche. La base les recopie dans
  // stock_journal (Farid seul) au moment où le stock change, voir infra/vps/journalstock/journal-stock.sql.
  D.noterMvt = (p, m) => { p.mvts = [...(Array.isArray(p.mvts) ? p.mvts : []), m].slice(-10); };
  D.mouvement = (db, produitId, qte, motif, o = {}) => {
    const p = D.produit(db, produitId); if (!p) return;
    const avant = +p.stock || 0;
    p.stock = D.arrondi((p.stock || 0) + qte); D.toucher(p);
    const nature = o.nature || D.natureMouvement({ motif });
    const mvId = D.id('mv');
    // Ruptures (15 déc. 2026, CRM › Statistiques › Ruptures fréquentes, js/erp-statistiques.js) : chaque passage du stock
    // de « plus de 0 » à « 0 ou moins » est noté sur la fiche (p.ruptures, 50 dernières), car db.mouvements ne garde que 500 lignes.
    if (avant > 0 && p.stock <= 0) { if (!Array.isArray(p.ruptures)) p.ruptures = []; p.ruptures.push({ d: o.d || D.maintenant(), mv: mvId, nature }); if (p.ruptures.length > 50) p.ruptures.splice(0, p.ruptures.length - 50); }
    // Compteurs cumulés par nature, sur la fiche produit (30 nov. 2026, module Inventaire, js/erp-inventaire.js) : la liste
    // db.mouvements est limitée à 500 lignes, ces totaux ne le sont pas → achats / ventes exacts entre deux inventaires.
    if (!p.flux || typeof p.flux !== 'object') p.flux = {};
    p.flux[nature] = D.arrondi((+p.flux[nature] || 0) + qte);
    db.mouvements.unshift({ id: mvId, d: o.d || D.maintenant(), produit: produitId, entrepot: 'Magasin', qte, motif, nature, par: o.par || D.MOI, ...(o.doc ? { doc: o.doc } : {}) });
    if (qte) D.noterMvt(p, { id: mvId, q: qte, n: nature, m: motif || '', par: o.par || D.MOI, ...(o.doc ? { doc: o.doc } : {}) });
    if (D.estEntree({ qte, nature })) noterEntree(p, o.d || D.maintenant());
    if (db.mouvements.length > 500) db.mouvements.splice(500).forEach((m) => { if (!D.estEntree(m)) return; const x = D.produit(db, m.produit); if (noterEntree(x, m.d)) D.toucher(x); });
  };

  // ---------- base vide et retrait de l'ancienne démo (18 nov. 2026) ----------
  const EPOQUE = 'reel-2026-11-18'; // numérotation repartie de zéro après le retrait de la démo (voir erp-nuage.js, compteurs)
  const vide = () => ({ version: 3, cree: D.maintenant(), epoque: EPOQUE, compteurs: {}, tiers: [], contacts: [], produits: [], prixClients: [], propositions: [], commandes: [], factures: [], achats: [], retours: [], evenements: [], mouvements: [], modeles: [] });
  const DEMO = { produits: /^p\d+$/, tiers: /^t\d+$/, contacts: /^k\d+$/, propositions: /^pr\d+$/, commandes: /^co\d+$/, factures: /^fa\d+$/, achats: /^po\d+$/ };
  const numFin = (ref) => { const m = /(\d+)\)?$/.exec(String(ref || '')); return m ? +m[1] : 0; };
  // Compteurs de références : repartent du plus grand numéro encore utilisé (jamais deux fois le même numéro).
  D.EPOQUE = EPOQUE;
  D.recalculerCompteurs = (db) => {
    const c = {}; const max = (k, v) => { if (v > (c[k] || 0)) c[k] = v; };
    (db.tiers || []).forEach((t) => { if (t.code_client) max('cu', numFin(t.code_client)); if (t.code_fourn) max('su', numFin(t.code_fourn)); });
    [['propositions', 'pr'], ['commandes', 'co'], ['factures', 'fa'], ['achats', 'po'], ['retours', 'rf']].forEach(([k, t]) => (db[k] || []).forEach((d) => { if (!d.ref_perso) max(/^\(PROV/.test(d.ref || '') ? 'prov' : t, numFin(d.ref)); })); // réf. tapée à la main : hors compteur
    db.compteurs = c; return c;
  };
  // Retire les fiches de la démo et tout ce qui s'y rattache. Renvoie true si la base a changé.
  D.retirerDemo = (db) => {
    if (!db || typeof db !== 'object') return false;
    const ids = new Set(); let retire = false;
    Object.entries(DEMO).forEach(([k, re]) => {
      if (!Array.isArray(db[k])) { db[k] = []; return; }
      const garde = db[k].filter((x) => { const demo = !!x && re.test(String(x.id)); if (demo) ids.add(String(x.id)); return !demo; });
      if (garde.length !== db[k].length) { retire = true; db[k] = garde; }
    });
    const lie = (v) => v != null && ids.has(String(v));
    const filtrer = (k, f) => { if (!Array.isArray(db[k])) { db[k] = []; return; } const n = db[k].length; db[k] = db[k].filter(f); if (db[k].length !== n) retire = true; };
    filtrer('prixClients', (x) => !lie(x.tiers) && !lie(x.produit));
    filtrer('mouvements', (x) => !lie(x.produit));
    filtrer('evenements', (x) => !lie(x.tiers) && !(x.objet && lie(x.objet.id)));
    if (ids.size) {
      db.contacts = db.contacts.filter((x) => !lie(x.tiers));
      db.produits.forEach((p) => { if (Array.isArray(p.fournisseurs)) p.fournisseurs = p.fournisseurs.filter((f) => !lie(f.tiers)); });
      ['propositions', 'commandes', 'factures', 'achats'].forEach((k) => db[k].forEach((d) => { if (Array.isArray(d.liens)) d.liens = d.liens.filter((l) => !lie(l.id)); }));
    }
    // Époque : EPOQUE, ou EPOQUE + « -raz-<date> » après une remise à zéro des documents de test (21 nov. 2026 ; outil retiré le 27/12/2026) :
    // la fusion entre postes ne garde que les compteurs de la même époque → les anciens numéros ne reviennent pas.
    if (retire || !String(db.epoque || '').startsWith(EPOQUE)) {
      D.recalculerCompteurs(db); db.epoque = EPOQUE; retire = true;
    }
    return retire;
  };
  // Heure de création des documents sans heure (vue « Jour » des graphiques) : 8 h – 18 h, toujours la même.
  const ajouterHeures = (db) => { [db.propositions, db.commandes, db.factures, db.achats].forEach((l) => (l || []).forEach((d) => {
    if (String(d.cree || '').length === 10) { const h = [...String(d.ref || d.id)].reduce((x, c) => x + c.charCodeAt(0), 0); d.cree = `${d.cree}T${String(8 + (h % 11)).padStart(2, '0')}:${String((h * 7) % 60).padStart(2, '0')}:00`; } })); return db; };
  D.charger = () => {
    try { const s = localStorage.getItem(CLE); if (s) { const db = JSON.parse(s); if (db && db.version === 3) { const r = D.retirerDemo(db) | D.typerBrouillons(db) | D.natureClients(db) | D.migrerAchats(db) | D.suivreAncienneNumerotation(db); migrerModeles(ajouterHeures(db)); if (D.appliquerTva(db)) D.sauver(db); if (r) D.sauver(db); return db; } } } catch { /* stockage indisponible */ }
    const db = vide(); D.sauver(db); return db;
  };
  D.sauver = (db) => { try { localStorage.setItem(CLE, JSON.stringify(db)); } catch { /* stockage plein : reste en mémoire */ } };
  D.vide = vide;
})();
