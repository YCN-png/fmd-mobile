// FMD — CRM / ERP : documents commerciaux en PDF (devis, commandes, factures, commandes fournisseurs) et envoi par
// e-mail (10 nov. 2026). Demande : « générer un fichier PDF, dans le même style que les mails générés sur FM'RADAR,
// mais en mode devis / facture personnalisé ».
// - PDF : HTML à la charte FMD (en-tête noir, lettrage rose gold, Montserrat), mot personnalisé pour le client
//   (contact, conditions appliquées, économie par rapport au tarif public). Fabriqué par le launcher (window.lanceur.docPdf)
//   et rangé dans Documents\FMD\Documents commerciaux\<type>\<réf> - <client>.pdf, puis affiché (aperçu + Imprimer).
// - E-mail : fenêtre comme le Radar (À, Objet, Message pré-rédigé, signature FMD) ; « Ouvrir dans ma messagerie » ouvre un
//   brouillon avec le PDF joint (fichier .eml) ; sinon messagerie + dossier du PDF pour le joindre à la main.
(function () {
  'use strict';
  const D = (window.FMDERP = window.FMDERP || {});
  const U = D.ui;
  const esc = U.esc;
  const NL = '\n';
  // 10/12/2026 (demande : « mets l'adresse 23 rue Misengrain, 49520 Segré-en-Anjou Bleu sur tous les documents ») : adresse de
  // l'entreprise sur tous les devis, commandes, factures, avoirs (en-tête, « À …, le », pied de page). La boutique (livraisons
  // des fournisseurs, « notre boutique vous accueille ») reste au 3 quai Félix Faure à Angers : D.BOUTIQUE.
  D.ADRESSE_PAREBRISE = { adresse: '23 rue du Misengrain', ville: '49520 Segré-en-Anjou Bleu', lieu: 'Segré-en-Anjou Bleu' };
  D.BOUTIQUE = { adresse: '3 quai Félix Faure', ville: '49100 Angers' };
  D.SOCIETE = { nom: 'FMD', activite: 'Quincaillerie · Outillage · Climatisation', adresse: D.ADRESSE_PAREBRISE.adresse, ville: D.ADRESSE_PAREBRISE.ville, lieu: D.ADRESSE_PAREBRISE.lieu, tel: '07 44 22 82 54',
    email: 'farid.medegueb@fmdistrib.fr', web: 'www.fmdistrib.fr', horaires: 'du lundi au jeudi de 7 h 30 à 17 h 30 et le vendredi de 7 h 30 à 16 h 30',
    // Mentions légales du pied de page : à compléter avec les vraies informations de FMD (affichées seulement si remplies).
    forme: '', capital: '', siret: '', naf: '', tva_intra: '', rib: '' };
  const SIGNATURES = { 'Farid MEDEGUEB': ['Farid Medegueb', 'FMD · Quincaillerie · Outillage · Climatisation', '07 44 22 82 54 · farid.medegueb@fmdistrib.fr', 'www.fmdistrib.fr'] };
  const signature = (auteur) => SIGNATURES[auteur] || [String(auteur || 'L’équipe FMD').replace(/\b([A-ZÉÈ])([A-ZÉÈ]+)\b/g, (m, a, b) => a + b.toLowerCase()), 'FMD · Quincaillerie · Outillage · Climatisation', 'www.fmdistrib.fr'];
  const TITRES = { prop: 'Devis', cmd: 'Confirmation de commande', fact: 'Facture', achat: 'Bon de commande', litige: 'Réclamation · litige de livraison', bl: 'Bon de livraison' };
  const DOSSIERS = { prop: 'Devis', cmd: 'Commandes clients', fact: 'Factures', achat: 'Commandes fournisseurs', litige: 'Litiges fournisseurs', bl: 'Bons de livraison' };
  const contactDe = (db, tiersId) => D.contactPrincipal(db, tiersId);
  const nomContact = (k) => (k ? [k.civilite, k.prenom, k.nom].filter(Boolean).join(' ') : '');
  // Économie du client par rapport au tarif public (niveau 1), sur les lignes de produits.
  const economie = (db, d) => D.arrondi(d.lignes.reduce((s, l) => { const p = l.produit && D.produit(db, l.produit); return s + (p ? p.prix[0] * l.qte - D.htLigne(l) : 0); }, 0));

  // ---------- ressources incluses dans le PDF (logo, police) ----------
  let ressources = null;
  const enDataUrl = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(url); const b = await r.blob(); return new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); }); };
  D.ressourcesDocs = async () => {
    if (ressources) return ressources;
    const r = { logo: '', police: '', titre: '', bandeau: '' };
    // Logo des PDF FMD (21 nov. 2026, fourni par l'utilisateur : symbole + « FMD » rose gold 3D) ; pas pour FM'RENOV.
    try { r.logo = await enDataUrl('assets/logos/apercus/FMD-logo-rose-gold-3d.png'); } catch {
      try { r.logo = await enDataUrl('assets/logos/apercus/FMD-lettrage-rose-gold-transparent.png'); } catch { /* sans logo : lettrage texte */ } }
    try { r.police = await enDataUrl('assets/polices/Montserrat-latin-1.woff2'); } catch { /* police du système */ }
    // 29/12/2026 : bandeau noir et police des titres de la fiche technique (outils/catalogue/bandeau-documents.js).
    try { r.titre = await enDataUrl('assets/polices/MontserratAlternates-latin-7.woff2'); } catch { /* titres en Montserrat */ }
    try { r.bandeau = await enDataUrl('assets/logos/documents-bandeau.jpg'); } catch { /* bandeau uni, lettrage FMD */ }
    ressources = r; return r;
  };

  // ---------- e-mail pré-rédigé (même ton que FM'RADAR) ----------
  D.mailDoc = (db, type, d) => {
    const t = D.tiers(db, d.tiers) || {}; const k = contactDe(db, d.tiers);
    const bonjour = 'Bonjour ' + (nomContact(k) || 'Madame, Monsieur') + ',';
    const ht = D.euros(D.ht(d)), ttc = D.euros(D.ttc(d));
    const niv = D.NIVEAUX[(t.niveau || 1) - 1];
    // 18/12/2026 (demande : « le texte "conditions tarifaires sont appliquées…" tu l'enlèves ») : plus de phrase sur les remises.
    const cond = '';
    const chantier = d.ref_client ? ` (votre référence : ${d.ref_client})` : '';
    let sujet, corps;
    if (type === 'prop') {
      sujet = `Votre devis FMD ${d.ref} · ${t.nom || ''}`;
      corps = [bonjour, '', `Merci pour votre confiance. Comme convenu, vous trouverez ci-joint notre devis ${d.ref}${chantier} d’un montant de ${ht} HT, soit ${ttc} TTC.`, ...(cond ? ['', cond] : []), '',
        `Ce devis est valable jusqu’au ${D.jour(d.fin)}. Pour le valider, il vous suffit de nous le retourner signé avec la mention « Bon pour accord », ou de répondre simplement à ce message.`];
    } else if (type === 'cmd') {
      sujet = `Confirmation de votre commande FMD ${d.ref} · ${t.nom || ''}`;
      corps = [bonjour, '', `Nous vous confirmons la bonne réception de votre commande ${d.ref}${chantier} d’un montant de ${ht} HT, soit ${ttc} TTC. Vous trouverez le récapitulatif en pièce jointe.`, ...(cond ? ['', cond] : []), '',
        d.livraison ? `La livraison est prévue le ${D.jour(d.livraison)}${d.expedition ? ` (${d.expedition.toLowerCase()})` : ''}.` : 'Nous revenons vers vous dès que votre commande est prête.'];
    } else if (type === 'fact') {
      sujet = `Votre ${d.avoir ? 'avoir' : 'facture'} FMD ${d.ref} · ${t.nom || ''}`;
      corps = [bonjour, '', `Vous trouverez ci-joint notre ${d.avoir ? "avoir" : "facture"} ${d.ref}${d.avoir ? ` (sur la facture ${d.origine_ref || ""})` : ""} d’un montant de ${ttc} TTC (${ht} HT).`, '',
        d.avoir ? 'Ce montant vient en déduction de vos prochains règlements ou vous sera remboursé.' : d.payee ? `Elle est déjà réglée (paiement reçu le ${D.jour(d.paiement)}) : merci !` : `Elle est payable ${d.cond ? d.cond.toLowerCase() : ''} au plus tard le ${D.jour(d.echeance)}${d.mode ? `, par ${d.mode.toLowerCase()}` : ''}. Si le règlement a déjà été effectué, merci de ne pas tenir compte de ce rappel.`];
    } else {
      sujet = `Commande FMD ${d.ref}${d.ref_fourn ? ` · votre réf. ${d.ref_fourn}` : ''}`;
      corps = [bonjour, '', `Veuillez trouver ci-joint notre bon de commande ${d.ref} d’un montant de ${ht} HT.`, '',
        d.livraison ? `Livraison souhaitée le ${D.jour(d.livraison)} au 3 quai Félix Faure, 49100 Angers.` : 'Merci de nous confirmer la date de livraison au 3 quai Félix Faure, 49100 Angers.', '', 'Merci de nous retourner un accusé de réception de commande.'];
    }
    if (type !== 'achat' && !d.parebrise) corps.push('', `Notre boutique vous accueille au ${D.BOUTIQUE.adresse}, ${D.BOUTIQUE.ville}, ${D.SOCIETE.horaires}.`);
    corps.push('', 'Je reste à votre disposition pour toute question.', '', 'Bien cordialement,', '', ...(D.signatureMail ? D.signatureMail() : signature(d.auteur)));
    const a = (k && k.email) || t.email || '';
    return { a, sujet, corps: corps.join(NL), contact: k, fiche: [t.nom, k ? `Contact : ${nomContact(k)}${k.poste ? ` (${k.poste})` : ''}` : 'Contact : à renseigner', `${TITRES[type]} ${d.ref} · ${ht} HT · ${ttc} TTC`, a ? `E-mail : ${a}` : 'E-mail : à renseigner'] };
  };

  // ---------- photo de chaque article (29/12/2026, demande : « rajoute l'image du produit quand même ») ----------
  // Avant de fabriquer le document : { id du produit: petite image carrée, incluse dans le PDF }. Photo de la fiche seulement (jamais une
  // photo proposée). Lien mort, trop lent ou refusé : la ligne reste sans photo, le document part quand même.
  // lire (facultatif) : autre façon de lire une adresse en ligne (FMD Mobile).
  const photosLues = new Map(); const COTE_PHOTO = 240;
  const photoLisible = (u) => typeof u === 'string' && /^(https:\/\/|data:image\/)/i.test(u) && !/^https:\/\/((www\.)?indexfix\.com|(drive|docs)\.google\.com)\//i.test(u);
  const auPlus = (promesse, ms) => new Promise((ok, ko) => { const m = setTimeout(() => ko(new Error('trop long')), ms); promesse.then((x) => { clearTimeout(m); ok(x); }, (e) => { clearTimeout(m); ko(e); }); });
  const photoReduite = async (src) => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = COTE_PHOTO; const g = c.getContext('2d');
    const l = i.naturalWidth || COTE_PHOTO, h = i.naturalHeight || COTE_PHOTO; const k = COTE_PHOTO / Math.max(l, h);
    g.fillStyle = '#fff'; g.fillRect(0, 0, COTE_PHOTO, COTE_PHOTO); g.imageSmoothingQuality = 'high'; g.drawImage(i, (COTE_PHOTO - l * k) / 2, (COTE_PHOTO - h * k) / 2, l * k, h * k); return c.toDataURL('image/jpeg', 0.86); };
  D.photosDoc = async (db, d, lire) => {
    const enLigne = lire || (async (u) => (window.lanceur && window.lanceur.imageEnDonnees ? window.lanceur.imageEnDonnees(u) : enDataUrl(u))); const photos = {};
    const file = [...new Set((d.lignes || []).map((l) => l.produit).filter(Boolean))]; const fin = Date.now() + 25000;
    const suite = async () => { while (file.length && Date.now() < fin) { const id = file.shift(); const p = D.produit(db, id); if (!p) continue;
      const m = p.modele_id && D.modele ? D.modele(db, p.modele_id) : null; const src = [p.image, m && D.imageVariante(m, p)].find((u) => photoLisible(u) && !(D.photoAutreMarque && D.photoAutreMarque(p, { url: u }))); if (!src) continue; // jamais la photo d'une autre marque
      const vu = photosLues.get(src); if (vu && (vu.image || Date.now() - vu.le < 300000)) { if (vu.image) photos[id] = vu.image; continue; }
      let image = ''; try { const brut = /^data:/i.test(src) ? src : await auPlus(enLigne(src, id), 8000); if (brut) image = await auPlus(photoReduite(brut), 8000); } catch { /* sans photo */ }
      photosLues.set(src, { image, le: Date.now() }); if (image) photos[id] = image; } };
    await Promise.all(Array.from({ length: 8 }, suite)); return photos;
  };

  // ---------- HTML du document (PDF A4) ----------
  // 29/12/2026 (demande : « je veux que les devis et tout ressemblent à ça ») : même allure que la fiche technique de la boutique
  // (infra/vps/boutique/site-v4/public/fiche-technique.css). Bandeau noir et n° dans la pastille blanche, cadre arrondi du client,
  // titre et informations à droite, bloc crème avec nos adresses, tableau aux filets fins, même pied de page.
  // Le même document existe à la main pour la boutique (site-v4/pdf.mjs) : changer les deux ensemble.
  const UNITE = (l) => (/bo[iî]te|lot|coffret|couronne|ensemble/i.test(l.desc) ? 'u.' : /\b(m|mètre)\b/i.test(l.desc) && /× ?1 ?m\b/.test(l.desc) ? 'm' : 'u.');
  D.htmlDoc = (db, type, d, res = {}) => {
    // FM'PAREBRISE (10/12/2026, demande : « sur les factures et devis garde toujours l'adresse de l'entreprise à 23 rue
    // Misengrain, 49520 Segré-en-Anjou Bleu ») : adresse de l'atelier pare-brise sur les devis / factures bris de glace.
    // Facture émise avant la fusion de deux comptes (js/fusion-tiers.js) : nom et adresse d'origine, jamais ceux du compte gardé.
    const emis = type === 'fact' && d.client_emis; const t = { ...(D.tiers(db, d.tiers) || {}), ...(emis ? { ...emis, logo: '' } : {}) }; const k = emis ? (emis.contact ? { nom: emis.contact } : null) : contactDe(db, d.tiers);
    const S = d.parebrise && (type === 'prop' || type === 'fact') ? { ...D.SOCIETE, ...D.ADRESSE_PAREBRISE, horaires: '' } : D.SOCIETE;
    // 18/12/2026 (demande : « mettre en évidence le montant HT, pas le TTC, sur les devis et factures ») : encadré noir = Total HT
    // (FM'PAREBRISE, clients particuliers : Total TTC en évidence comme avant).
    const ht = D.ht(d), tva = D.tva(d), ttc = D.ttc(d);
    // FM'PAREBRISE (25/11/2026) : devis / facture « bris de glace » — même numérotation que FM Distrib, visuel différent
    // qui met en avant l'immatriculation (grande plaque, véhicule, assurance, franchise / part de l'assurance).
    // 10/12/2026 (demande : « mettre sur la facture marque et modèle, immatriculation, VIN, 1re mise en circulation,
    // kilométrage, date du sinistre, date d'intervention, compagnie d'assurance, n° de contrat, n° de sinistre ») :
    // les infos vides du document sont complétées par le dossier (documents émis avant l'ajout de ces champs).
    const pb = d.parebrise && (type === 'prop' || type === 'fact') && !d.avoir ? (() => {
      const dos = ((db.parebrise || {}).dossiers || []).find((x) => x.id === d.parebrise.dossier) || {}; const r = { ...d.parebrise };
      ['marque', 'modele', 'immat', 'dept', 'vin', 'mec', 'km', 'date_sinistre', 'date_intervention', 'assurance', 'num_assure', 'num_sinistre'].forEach((k) => { if (!String(r[k] ?? '').trim() && dos[k]) r[k] = dos[k]; });
      return r; })() : null;
    const titre = type === 'fact' && d.avoir ? 'Avoir' : pb ? (type === 'prop' ? 'Devis bris de glace' : 'Facture bris de glace') : TITRES[type]; const brouillon = d.etat === 'brouillon';
    const plaquePb = pb && window.FMDParebrise && window.FMDParebrise.plaque ? window.FMDParebrise.plaque(pb.immat, pb.dept, 300) : pb ? `<div class="plaque-txt">${esc(pb.immat || '')}</div>` : '';
    const frPb = pb && pb.payeur === 'assurance' ? D.arrondi(Math.min(+pb.franchise || 0, ttc)) : 0;
    const vPb = (v) => (String(v ?? '').trim() ? esc(v) : '—'), jPb = (v) => (v ? D.jour(v) : '—');
    const infoPb = (l, v) => `<div><span>${l}</span><b>${v}</b></div>`;
    const assuPb = pb && (pb.payeur === 'assurance' || pb.assurance || pb.num_assure || pb.num_sinistre);
    const blocPb = pb ? `<div class="pb-bandeau"><div class="pb-plaque-zone">${plaquePb}<div class="pb-veh">${esc([pb.marque, pb.modele].filter(Boolean).join(' ').toUpperCase() || 'VÉHICULE')}</div></div>
      <div class="pb-infos">${infoPb('Marque et modèle', vPb([pb.marque, pb.modele].filter(Boolean).join(' ')))}${infoPb('Immatriculation', vPb(pb.immat && window.FMDParebrise && window.FMDParebrise.formatImmat ? window.FMDParebrise.formatImmat(pb.immat) : pb.immat))}
      ${infoPb('N° de série (VIN)', vPb(pb.vin))}${infoPb('1re mise en circulation', jPb(pb.mec))}${infoPb('Kilométrage', +pb.km ? `${D.nombre(+pb.km)} km` : '—')}${infoPb('Intervention', esc(pb.vitrage || 'Pare-brise'))}</div></div>
      <div class="pb-sinistre">${infoPb('Date du sinistre', jPb(pb.date_sinistre))}${infoPb('Date d’intervention', jPb(pb.date_intervention))}${infoPb('Dossier', vPb(pb.num))}
      ${assuPb ? `${infoPb('Compagnie d’assurance', vPb(pb.assurance))}${infoPb('N° de contrat d’assurance', vPb(pb.num_assure))}${infoPb('N° de sinistre', vPb(pb.num_sinistre))}` : infoPb('Règlement', 'Par le client')}</div>` : '';
    const niv = D.NIVEAUX[(t.niveau || 1) - 1];
    const dateLongue = (x) => new Date(String(x).slice(0, 10) + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    // Rubriques = catégories de produits (comme les « Livraison pour le … » de l'exemple), lignes libres à la fin.
    const groupes = []; const parCle = {};
    // Facture de fin de mois (plusieurs commandes) : une rubrique par commande, séparée visuellement, avec ses sous-totaux
    const parCommande = type === 'fact' && Array.isArray(d.commandes) && d.commandes.length > 0;
    if (parCommande) d.commandes.forEach((c) => { parCle[c.id] = { titre: `Commande N° ${c.ref} du ${D.jour(c.date)}${c.ref_client ? ` · votre réf. ${c.ref_client}` : ''}${D.personnesDoc(c) ? ` · ${D.personnesDoc(c)}` : ''}`, cmd: true, lignes: [] }; groupes.push(parCle[c.id]); });
    // Commande client avec des articles commandés au fournisseur (24/12/2026) : rubriques = provenance, toujours écrites.
    // Le nom du fournisseur n'apparaît jamais sur le document du client.
    const prov = type === 'cmd' ? D.provenances(d) : null;
    if (prov) groupes.push(...prov.map(([titre, lignes]) => ({ titre, lignes })));
    if (!parCommande && !prov) d.lignes.forEach((l) => { const p = l.produit && D.produit(db, l.produit); const cle = p ? p.categorie : 'autres';
      if (!parCle[cle]) { parCle[cle] = { titre: p ? D.categorie(p.categorie) : 'Prestations et divers', lignes: [] }; groupes.push(parCle[cle]); } parCle[cle].lignes.push(l); });
    if (parCommande) d.lignes.forEach((l) => { const g = parCle[l.cmd] || parCle.autres || (parCle.autres = groupes[groupes.push({ titre: 'Autres lignes', cmd: true, lignes: [] }) - 1]); g.lignes.push(l); });
    const plusieurs = groupes.length > 1 || parCommande || !!prov;
    // 18/12/2026 (demande : « sur le PDF des devis et factures n'affiche pas les remises ») : documents clients = prix unitaire
    // APRÈS remise, sans colonne Remise. Les commandes fournisseurs (achat, litige) gardent la colonne Remise.
    const avecRemise = type === 'achat' || type === 'litige'; const NC = avecRemise ? 7 : 6;
    // Garantie par numéro de série (28/12/2026). Bon de livraison : seulement si l'article part en une seule fois, sinon on ne sait pas quels numéros partent.
    const garantiesPdf = (gs) => gs.map((g) => `<div class="gar">N° de série ${esc(g.sn)} · ${esc(D.texteGarantie(d, g))}${g.note ? ` · ${esc(g.note)}` : ''}</div>`).join('');
    const puAff = (l) => (avecRemise ? l.pu : D.arrondi((+l.pu || 0) * (1 - (+l.remise || 0) / 100)));
    const stCmd = (g) => { const h = g.lignes.reduce((s, l) => s + D.htLigne(l), 0); const tv = g.lignes.reduce((s, l) => s + D.htLigne(l) * (l.tva ?? D.TVA) / 100, 0);
      return `<tr class="st stc"><td colspan="${NC - 3}">Sous-total commande (${g.lignes.length} ligne${g.lignes.length > 1 ? 's' : ''})</td><td class="nb" colspan="2">HT ${D.euros(h)} · TVA ${D.euros(tv)}</td><td class="nb">${D.euros(h + tv)} TTC</td></tr><tr class="sep"><td colspan="${NC}"></td></tr>`; };
    // Photo à gauche de la désignation ; sans aucune photo dans le document, pas de place vide.
    const photos = pb ? {} : res.photos || {}; const avecPhotos = d.lignes.some((l) => l.produit && photos[l.produit]);
    const art = (l, texte) => (avecPhotos ? `<div class="art"><div class="ph">${l.produit && photos[l.produit] ? `<img src="${photos[l.produit]}" alt="">` : ''}</div><div class="de">${texte}</div></div>` : texte);
    const corpsTable = groupes.filter((g) => g.lignes.length).map((g) => `${plusieurs ? `<tr class="rub${g.cmd ? ' rubc' : ''}"><td colspan="${NC}">${esc(g.titre)}</td></tr>` : ''}
      ${g.lignes.map((l) => { const p = l.produit && D.produit(db, l.produit);
        return `<tr${avecPhotos ? ' class="pl"' : ''}><td>${art(l, `${p ? `<span class="ref">${esc(p.ref)}</span> ` : ''}${esc(l.desc)}${(type === 'achat' || type === 'litige') && l.ref_fourn ? ` <span class="ref">(${esc(l.ref_fourn)})</span>` : ''}${type === 'cmd' || type === 'fact' ? garantiesPdf(D.garantiesLigne(d, l)) : ''}`)}</td><td class="nb">${D.nombre(l.qte)}</td><td class="c">${l.unite ? esc(l.unite) : UNITE(l)}</td><td class="nb">${D.euros(puAff(l))}</td>${avecRemise ? `<td class="nb">${l.remise ? `${D.nombre(l.remise)} %` : ''}</td>` : ''}<td class="nb">${D.nombre(l.tva)} %</td><td class="nb">${D.euros(D.htLigne(l))}</td></tr>`; }).join('')}
      ${g.cmd ? stCmd(g) : plusieurs ? `<tr class="st"><td colspan="${NC - 1}">Sous-total HT</td><td class="nb">${D.euros(g.lignes.reduce((s, l) => s + D.htLigne(l), 0))}</td></tr>` : ''}`).join('');
    // Détail de la TVA par taux
    const taux = [...new Set(d.lignes.map((l) => l.tva ?? D.TVA))].sort((a, b) => b - a);
    const base = (x) => D.arrondi(d.lignes.filter((l) => (l.tva ?? D.TVA) === x).reduce((s, l) => s + D.htLigne(l), 0));
    const detailTva = `<table class="tva"><tr><th>Détails TVA</th>${taux.map((x) => `<th class="nb">${D.nombre(x)} %</th>`).join('')}<th class="nb">Total</th></tr>
      <tr><td>Base HT</td>${taux.map((x) => `<td class="nb">${D.euros(base(x))}</td>`).join('')}<td class="nb">${D.euros(ht)}</td></tr>
      <tr><td>Montant TVA</td>${taux.map((x) => `<td class="nb">${D.euros(base(x) * x / 100)}</td>`).join('')}<td class="nb">${D.euros(tva)}</td></tr></table>`;
    const infosDoc = (pb ? [`Véhicule immatriculé ${pb.immat || '—'}`, type === 'prop' ? `Valable jusqu’au ${D.jour(d.fin)}` : `Échéance : ${D.jour(d.echeance)}`] : (type === 'prop' ? [d.ref_client && `Chantier / référence : ${d.ref_client}`, D.personnesDoc(d), `Valable jusqu’au ${D.jour(d.fin)}`].filter(Boolean)
      : type === 'cmd' ? [d.ref_client && `Votre référence : ${d.ref_client}`, D.personnesDoc(d), d.livraison && `Livraison prévue le ${D.jour(d.livraison)}`].filter(Boolean)
        : type === 'fact' ? [parCommande && `Facture récapitulative de ${d.commandes.length} commande${d.commandes.length > 1 ? 's' : ''} (du ${D.jour(d.commandes[0].date)} au ${D.jour(d.commandes[d.commandes.length - 1].date)})`, d.avoir && `Sur la facture N° ${d.origine_ref || ''}`, d.ref_client && `Votre référence : ${d.ref_client}`, D.personnesDoc(d), !d.avoir && `Échéance : ${D.jour(d.echeance)}`].filter(Boolean)
          : type === 'bl' ? [`Commande N° ${d.commande_ref} du ${D.jour(d.commande_date)}`, d.ref_client && `Votre référence : ${d.ref_client}`, D.personnesDoc(d)].filter(Boolean)
          : type === 'litige' ? [`Commande N° ${d.commande_ref} du ${D.jour(d.commande_date)}`, d.ref_fourn && `Votre référence : ${d.ref_fourn}`, d.ar_num && `Votre AR : ${d.ar_num}`].filter(Boolean)
          : [d.ref_fourn && `Votre référence : ${d.ref_fourn}`, d.livraison && `Livraison souhaitée le ${D.jour(d.livraison)}`].filter(Boolean))).flatMap((x) => String(x).split(/ · (?=Conducteur de travaux :|Commandé par :)/)).map((x) => /^(Valable jusqu’au|Livraison prévue le|Livraison souhaitée le) (.+)$/.exec(x) || /^(.+?) : (.+)$/.exec(x) || [x, '', x]);
    const persoPb = pb ? (type === 'prop' ? `Devis pour le remplacement ${/^[aeiouyéè]/i.test(pb.vitrage || 'pare') ? 'de l’' : 'du '}${esc((pb.vitrage || 'pare-brise').toLowerCase())} du véhicule ${esc(pb.immat || '')}. ${pb.payeur === 'assurance' ? `Pris en charge par ${esc(pb.assurance || 'votre assurance')} selon votre contrat${frPb ? ` : franchise de ${D.euros(frPb)} à votre charge` : ''}. ` : ''}Pour accepter ce devis, retournez-le signé avec la mention « Bon pour accord ».`
      : d.payee ? `Facture acquittée le ${D.jour(d.paiement)} : merci pour votre confiance.` : pb.payeur === 'assurance' ? `Intervention sur le véhicule ${esc(pb.immat || '')} : ${D.euros(D.arrondi(ttc - frPb))} réglés directement par ${esc(pb.assurance || 'votre assurance')}${frPb ? `, franchise de ${D.euros(frPb)} à régler par vous` : ''}.` : `Intervention sur le véhicule ${esc(pb.immat || '')} : règlement à réception, au plus tard le ${D.jour(d.echeance)}.`) : '';
    // Bon de livraison (24/12/2026, js/erp-livraisons.js) : quantités seulement, aucun prix ni TVA.
    const resteBl = type === 'bl' ? d.lignes.reduce((n, l) => n + l.cmd - l.avant - l.qte, 0) : 0;
    const tableBl = type === 'bl' ? `<table class="lignes${avecPhotos ? ' photos' : ''}"><thead><tr><th style="width:52%">Articles</th><th class="nb">Commandé</th><th class="nb">Déjà livré</th><th class="nb">Livré ce jour</th><th class="nb">Reste à livrer</th></tr></thead><tbody>${d.lignes.map((l) => { const p = l.produit && D.produit(db, l.produit);
      return `<tr${avecPhotos ? ' class="pl"' : ''}><td>${art(l, `${p ? `<span class="ref">${esc(p.ref)}</span> ` : ''}${esc(l.desc)}${l.qte >= l.cmd ? garantiesPdf(D.garantiesLigne(d, l)) : ''}`)}</td><td class="nb">${D.nombre(l.cmd)}</td><td class="nb">${D.nombre(l.avant)}</td><td class="nb"><b>${D.nombre(l.qte)}</b></td><td class="nb">${D.nombre(D.arrondi(l.cmd - l.avant - l.qte))}</td></tr>`; }).join('')}</tbody></table>` : '';
    const perso = pb ? persoPb : type === 'prop' ? `Pour accepter ce devis, retournez-le signé avec la mention « Bon pour accord ».`
      : type === 'cmd' ? `Merci pour votre commande${d.expedition ? ` · ${esc(d.expedition)}` : ''}.`
        : type === 'fact' && d.avoir ? `Avoir sur la facture N° ${esc(d.origine_ref || '')} : ce montant vient en déduction de vos prochains règlements ou vous est remboursé.`
        : type === 'fact' ? (d.payee ? `Facture acquittée le ${D.jour(d.paiement)} : merci pour votre règlement.` : `Règlement ${esc((d.cond || '').toLowerCase())} : à régler au plus tard le ${D.jour(d.echeance)}${d.mode ? ` par ${esc(d.mode.toLowerCase())}` : ''}.`)
          : type === 'bl' ? (resteBl ? 'Livraison partielle : le reste de votre commande vous sera livré dès que possible.' : 'Votre commande est entièrement livrée. Merci pour votre confiance.')
          : type === 'litige' ? `Les articles ci-dessus, facturés ou commandés sur la commande ${esc(d.commande_ref)}, ne nous ont pas été livrés (${esc(d.motif || 'articles manquants')}). Merci de nous les livrer au ${esc(D.BOUTIQUE.adresse)}, ${esc(D.BOUTIQUE.ville)}, ou de nous adresser un avoir du montant correspondant, et de nous confirmer la suite donnée à cette réclamation.`
          : `Merci de nous livrer au ${esc(D.BOUTIQUE.adresse)}, ${esc(D.BOUTIQUE.ville)}${d.livraison ? ` pour le ${D.jour(d.livraison)}` : ''} et de nous retourner un accusé de réception de commande.`;
    const mentions = [S.forme, S.capital && `capital de ${S.capital}`, S.siret && `SIRET ${S.siret}`, S.naf && `NAF ${S.naf}`, S.tva_intra && `TVA intracom. ${S.tva_intra}`].filter(Boolean).join(' · ');
    const coord = pb ? `<div><b>${esc(S.nom)} · FM’PAREBRISE, bris de glace</b>${esc(S.adresse)}, ${esc(S.ville)}</div><div><b>Nous contacter</b>Tél. : ${esc(S.tel)}<br>E-mail : ${esc(S.email)}</div>`
      : `<div><b>${esc(S.nom)}</b>${esc(S.activite)}<br>${esc(S.adresse)}<br>${esc(S.ville)}</div><div class="agence"><b>Notre Agence à Angers</b>${esc(D.BOUTIQUE.adresse.replace(/^3 quai/, '3 Quai'))}, ${esc(D.BOUTIQUE.ville)}<br>Tél. : ${esc(S.tel)}<br>E-mail : ${esc(S.email)}</div>`;
    // En haut et en bas de chaque page imprimée : la place du filet et du pied (thead et tfoot du cadre, répétés par Chromium).
    return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(titre)} ${esc(d.ref)}</title><style>
${res.police ? `@font-face{font-family:'Montserrat';src:url(${res.police}) format('woff2');font-weight:100 900}` : ''}${res.titre ? `@font-face{font-family:'Montserrat Alternates';src:url(${res.titre}) format('woff2');font-weight:700}` : ''}
@page{size:A4;margin:0}*{box-sizing:border-box}html,body{margin:0}body{font:10px/1.42 Montserrat,Arial,sans-serif;color:#080808;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.cadre{width:100%;border-collapse:collapse}.cadre>*>tr>td{padding:0}.esp-h{height:12mm}.esp-b{height:24mm}.lignes thead{display:table-header-group}.lignes tr{page-break-inside:avoid}
.page{padding:0 14mm;position:relative}
.filet{position:fixed;top:0;left:0;right:0;height:2mm;background:linear-gradient(90deg,#F7DAC5,#EAC2A9 24%,#C9987D 48%,#A3735C 78%,#6F4A3C)}
h1,h2,.genre,.lettrage{font-family:'Montserrat Alternates',Montserrat,sans-serif;font-weight:700;letter-spacing:-.03em}
.bandeau{position:relative;height:24.2mm;margin:-12mm -14mm 5.5mm;background:#080808;color:#F4ECE6}.bandeau img{position:absolute;left:0;top:0;width:210mm;height:24.2mm;display:block}
.lettrage{position:absolute;left:14mm;top:5mm;font-size:30px;color:#EAC2A9}.genre{position:absolute;left:58mm;top:8.6mm;font-size:17.3px;line-height:6mm;color:#EAC2A9}
.no{position:absolute;right:14mm;top:5.5mm;height:12mm;min-width:32mm;padding:0 5mm;border-radius:6mm;background:#fff;color:#080808;font-weight:700;font-size:13px;line-height:12mm;text-align:center;white-space:nowrap}
.haut{display:flex;gap:8mm;align-items:stretch}.haut>div{min-width:0}
.client{flex:none;width:82mm;min-height:34mm;border:.3mm solid #E9DDD5;border-radius:7mm;padding:5mm 6mm;display:flex;gap:4mm;align-items:center;font-size:11px;line-height:1.5}
.client img{width:17mm;height:17mm;object-fit:contain;flex:none}.client b{font-size:13.5px;line-height:1.25}
.titre{flex:1}h1{margin:0 0 2.5mm;font-size:24px;line-height:1.06}h1 span{white-space:nowrap}
.info{display:flex;gap:3mm;padding:1mm 0;border-bottom:.2mm solid #E9DDD5;font-size:11px}.info span{flex:none;width:37mm;color:#5E524B}.info b{min-width:0;overflow-wrap:anywhere}
.societe{display:flex;gap:8mm;margin-top:4.5mm;padding:3mm 6mm;border-radius:6mm;background:#FAF3EE;color:#3B332E;font-size:10px}.societe>div{flex:1}.societe b{display:block;color:#080808;font-size:11px}
h2{margin:5mm 0 2mm;font-size:17px;line-height:1.1}
table.lignes{width:100%;border-collapse:separate;border-spacing:0;font-size:10.5px}
.lignes th{background:#F0DCCF;font-weight:700;text-align:left;padding:1.8mm 2mm;font-size:10.5px}.lignes th:first-child{border-radius:2.4mm 0 0 2.4mm}.lignes th:last-child{border-radius:0 2.4mm 2.4mm 0}.lignes th.nb{text-align:right}.lignes th.c{text-align:center}
.lignes td{padding:1.4mm 2mm;border-bottom:.2mm solid #E9DDD5;vertical-align:top}.lignes td:last-child{font-weight:700}
.lignes .rub td{padding-top:2.4mm;font-weight:700;font-size:11px}.lignes .rubc td{background:#080808;color:#F7DAC5;font-size:11px;padding:2.4mm 3mm;border:0;border-radius:2.4mm}.lignes .st td{font-weight:700;color:#5E524B}.lignes .st td:last-child{color:#080808}.lignes .stc td{background:#FAF3EE;color:#080808}.lignes .sep td{height:4mm;padding:0;border:0}
.photos tbody td{vertical-align:middle}.photos tr.pl td{padding-top:.8mm;padding-bottom:.8mm}.art{display:flex;align-items:center}.ph{flex:none;width:13mm;height:13mm;margin-right:3mm}.ph img{display:block;width:13mm;height:13mm}.de{flex:1;min-width:0}
.ref{color:#5E524B;font-size:9.5px}.gar{font-size:9px;color:#5E524B;margin-top:.6mm}.nb{text-align:right;white-space:nowrap}.c{text-align:center}
.bas{display:flex;justify-content:space-between;align-items:flex-start;gap:8mm;margin-top:4.5mm;page-break-inside:avoid}
table.tva{border-collapse:collapse;font-size:9.5px}.tva th,.tva td{padding:1.5mm 2.6mm;border-bottom:.2mm solid #E9DDD5}.tva th{font-weight:700;text-align:left}.tva th.nb{text-align:right}.tva td:first-child{color:#5E524B}
.tot{width:76mm;font-size:11px}.tot div{display:flex;justify-content:space-between;padding:1.4mm 5mm}.tot .ttc{background:#080808;color:#F7DAC5;border-radius:6mm;font-weight:700;font-size:15px;padding:3mm 5mm;margin-bottom:1mm}
.perso{margin:4mm 0 0;font-weight:700;font-size:11px}
.accord{margin-top:3.5mm;border-radius:6mm;background:#FAF3EE;padding:4mm 6mm;height:28mm;display:flex;justify-content:space-between;font-size:10px;page-break-inside:avoid}.accord b{font-size:11px}
.legal{margin-top:3mm;font-size:9px;color:#5E524B}
.fin{page-break-inside:avoid}.paye{display:inline-block;border-radius:6mm;background:#2f7a4d;color:#fff;font-weight:700;font-size:12px;padding:2.4mm 6mm;margin-top:2mm}
.note{margin-top:4mm;font-size:10.5px}
.filigrane{position:fixed;top:118mm;left:0;right:0;text-align:center;font-size:88px;font-weight:800;color:rgba(163,115,92,.12);transform:rotate(-24deg)}
.pied{position:fixed;left:14mm;right:14mm;bottom:8mm;display:flex;justify-content:space-between;align-items:center;gap:8mm;font-size:9px;color:#5E524B;border-top:.3mm solid #DCC6B8;padding-top:3mm;background:#fff}.pied b{display:block;color:#080808}.pied .site{text-align:right;white-space:nowrap}
.pb-bandeau{margin:3mm 0 0;display:flex;gap:6mm;align-items:stretch;background:#080808;border-radius:6mm;padding:3.5mm 6mm;color:#F7DAC5}
.pb-plaque-zone{flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2.5mm;background:linear-gradient(135deg,#F7DAC5,#C9987D 55%,#A3735C);border-radius:4mm;padding:3mm 4mm}
.pb-plaque-zone svg{width:70mm;height:auto;display:block;filter:drop-shadow(0 1mm 1.5mm rgba(0,0,0,.35))}.plaque-txt{font-size:30px;font-weight:800;background:#fff;color:#080808;border:3px solid #080808;border-radius:3mm;padding:2mm 6mm;letter-spacing:.06em}
.pb-veh{font-size:12px;font-weight:800;letter-spacing:.12em;color:#080808}
.pb-infos{flex:1;display:grid;grid-template-columns:1fr 1fr;gap:2.5mm 5mm;align-content:center}.pb-infos span{display:block;font-size:7.5px;letter-spacing:.14em;text-transform:uppercase;color:#C9987D}.pb-infos b{font-size:11px;color:#fff}
.pb-infos b{word-break:break-all}.pb-doc h1{font-size:20px;margin-bottom:1.5mm}.pb-doc .client{min-height:24mm;padding:3mm 6mm}.pb-doc .bandeau{margin-bottom:4mm}.pb-doc .societe{margin-top:3mm;padding:2.5mm 6mm}.pb-doc h2{margin:3mm 0 1.5mm}.pb-doc .bas{margin-top:3mm}.pb-doc .perso{margin-top:2.5mm;font-size:10px}.pb-doc .accord{height:24mm;margin-top:2.5mm;padding:3mm 6mm}.pb-sinistre{margin:2.5mm 0 0;display:grid;grid-template-columns:repeat(3,1fr);gap:2mm 5mm;border:.3mm solid #E9DDD5;border-radius:6mm;padding:2.5mm 6mm}.pb-sinistre span{display:block;font-size:9px;color:#5E524B}.pb-sinistre b{font-size:11px;color:#080808}
.tot .part{color:#2f7a4d;font-weight:700}.tot .fr{font-weight:800;border-top:.2mm solid #C9987D;margin-top:1mm}
</style></head><body><div class="filet"></div>
<div class="pied"><div><b>${pb ? 'FM’PAREBRISE, FMD' : 'FMD, quincaillerie à Angers'}</b>${esc(S.activite)} · ${esc(S.adresse)}, ${esc(S.ville)}<br>Tél. ${esc(S.tel)} · ${esc(S.email)}${mentions ? `<br>${esc(mentions)}` : ''}${S.rib ? ` · RIB ${esc(S.rib)}` : ''}</div><div class="site"><b>${esc(S.web)}</b>${S.horaires ? esc(S.horaires.replace(/^du /, 'Du ').replace(' et le vendredi', ',|le vendredi')).replace('|', '<br>') : ''}</div></div>
<table class="cadre"><thead><tr><td><div class="esp-h"></div></td></tr></thead><tfoot><tr><td><div class="esp-b"></div></td></tr></tfoot><tbody><tr><td><div class="page${pb ? ' pb-doc' : ''}">
<div class="bandeau">${res.bandeau ? `<img src="${res.bandeau}" alt="FMD">` : '<div class="lettrage">FMD</div>'}<div class="genre">${esc(titre)}</div><div class="no">N° ${esc(d.ref)}</div></div>
${brouillon ? '<div class="filigrane">BROUILLON</div>' : type === 'bl' && d.etat === 'annule' ? '<div class="filigrane">ANNULÉ</div>' : ''}
<div class="haut"><div class="client">${D.estParticulier && D.estParticulier(t) ? '<div><b>Client particulier</b></div>' : `${t.logo ? `<img src="${t.logo}" alt="">` : ''}<div><b>${esc(t.nom || '')}</b>${k ? `<br>${esc(nomContact(k))}` : ''}<br>${esc(t.adresse || '')}<br>${esc([t.cp, t.ville].filter(Boolean).join(' '))}${t.code_client && type !== 'achat' ? `<br><span class="ref">Code client ${esc(t.code_client)}</span>` : ''}</div>`}</div>
<div class="titre"><h1>${esc(titre)} <span>N° ${esc(d.ref)}</span></h1><div class="info"><span>Date</span><b>${dateLongue(d.date)}</b></div>${infosDoc.map(([, a, b]) => (a ? `<div class="info"><span>${esc(a)}</span><b>${esc(b)}</b></div>` : `<div class="info"><b>${esc(b)}</b></div>`)).join('')}</div></div>
<div class="societe">${coord}</div>
${blocPb}<h2>${type === 'achat' ? 'Articles commandés' : type === 'bl' || type === 'litige' ? 'Articles' : pb ? 'Fournitures et prestations' : 'Produits et prestations'}</h2>
${type === 'bl' ? tableBl : `<table class="lignes${avecPhotos ? ' photos' : ''}"><thead><tr><th style="width:52%">Désignation</th><th class="nb">Qté</th><th class="c">Unité</th><th class="nb">P.U. HT</th>${avecRemise ? '<th class="nb">Remise</th>' : ''}<th class="nb">TVA</th><th class="nb">Total HT</th></tr></thead><tbody>${corpsTable}</tbody></table>
<div class="bas">${detailTva}<div class="tot">${pb ? `<div><span>Total HT</span><b>${D.euros(ht)}</b></div><div><span>Total TVA</span><span>${D.euros(tva)}</span></div><div class="ttc"><span>Total TTC</span><span>${D.euros(ttc)}</span></div>` : `<div class="ttc"><span>Total HT</span><span>${D.euros(ht)}</span></div><div><span>Total TVA</span><span>${D.euros(tva)}</span></div><div><span>Total TTC</span><b>${D.euros(ttc)}</b></div>`}${pb && pb.payeur === 'assurance' ? `<div class="part"><span>Part ${esc(pb.assurance || 'assurance')}</span><span>${D.euros(D.arrondi(ttc - frPb))}</span></div><div class="fr"><span>Franchise à votre charge</span><span>${D.euros(frPb)}</span></div>` : ''}</div></div>`}
<p class="perso">${perso}</p>
${d.note_pub ? `<p class="note">${esc(d.note_pub).replace(/\n/g, '<br>')}</p>` : ''}
${type === 'bl' ? '<div class="accord"><div><b>Marchandise reçue en bon état</b><br>Date :<br><br>Nom de la personne qui réceptionne :</div><div><b>Signature et cachet du client</b></div></div>' : ''}
${type === 'prop' ? `<div class="accord"><div><b>Bon pour accord</b><br>Date :<br><br>Nom et qualité du signataire :</div><div><b>Signature et cachet de l’entreprise</b></div></div>` : ''}
${type === 'fact' ? `<div class="fin"><p class="legal">Conditions de règlement : ${esc(d.cond || '—')}${d.mode ? ` · ${esc(d.mode)}` : ''}. En cas de retard de paiement : pénalités au taux de trois fois le taux d’intérêt légal et indemnité forfaitaire de 40 € pour frais de recouvrement (art. L441-10 du Code de commerce). Pas d’escompte pour paiement anticipé.</p>${d.payee ? `<div class="paye">Acquittée le ${D.jour(d.paiement)}</div>` : ''}</div>` : ''}
</div></td></tr></tbody></table></body></html>`;
  };

  // ---------- fabrication du PDF ----------
  const nomFichier = (db, d) => { const t = d.client_emis || D.tiers(db, d.tiers) || {}; return `${String(d.ref).replace(/[()]/g, '')} - ${D.estParticulier && D.estParticulier(t) ? 'Particulier' : t.nom || ''}`; };
  D.produirePdf = async (v, type, d) => {
    const [base, photos] = await Promise.all([D.ressourcesDocs(), d.parebrise ? {} : D.photosDoc(v.db, d)]); const html = D.htmlDoc(v.db, type, d, { ...base, photos });
    if (!window.lanceur || !window.lanceur.docPdf) { imprimerSansLanceur(html); return null; }
    const chemin = await window.lanceur.docPdf(html, DOSSIERS[type], nomFichier(v.db, d));
    d.pdf = { chemin, le: D.maintenant() };
    D.evt(v.db, `PDF ${d.ref} généré`, { tiers: d.tiers, objet: { type, id: d.id } });
    v.sauver();
    return chemin;
  };
  // Version web / essais : impression du navigateur.
  function imprimerSansLanceur(html) {
    const fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'; document.body.appendChild(fr);
    fr.contentDocument.open(); fr.contentDocument.write(html); fr.contentDocument.close();
    setTimeout(() => { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch { /* impression indisponible */ } setTimeout(() => fr.remove(), 1500); }, 300);
  }

  D.imprimerHtml = imprimerSansLanceur;

  D.ouvrirPdf = async (v, type, d) => {
    v.notifier('Préparation du PDF…');
    try { const f = await D.produirePdf(v, type, d); if (f) await window.lanceur.docAfficher(f); }
    catch (e) { v.fenetre('PDF impossible', `<p>Le PDF n’a pas pu être fabriqué : ${esc(e.message)}</p>`, '<button type="button" class="btn btn-metal" data-fermer>Compris</button>'); }
  };

  // « Télécharger » (23/12/2026, demande : « un bouton téléchargement séparé de imprimer, la facture se télécharge sans confirmation ») :
  // le PDF va dans le dossier Téléchargements du PC, sans fenêtre.
  D.telechargerPdf = async (v, type, d) => {
    v.notifier('Téléchargement du PDF…');
    try { const f = await D.produirePdf(v, type, d); if (!f) return;
      const c = await window.lanceur.docTelecharger(f); v.notifier(`${String(c).split(/[\\/]/).pop()} est dans votre dossier Téléchargements.`); }
    catch (e) { v.fenetre('Téléchargement impossible', `<p>Le PDF n’a pas pu être téléchargé : ${esc(e.message)}</p>`, '<button type="button" class="btn btn-metal" data-fermer>Compris</button>'); }
  };

  // ---------- boîte e-mail IONOS et signature de CHAQUE utilisateur (21 nov. 2026) ----------
  // Demandes : « connecte-toi à ma boîte mail IONOS pour envoyer les mails directement depuis le CRM » ; « il faut que chaque
  // mail soit enregistré avec le compte utilisateur, donc que chaque personne ait sa propre signature ».
  // • Boîte liée au COMPTE FMD connecté (window.FMDCompte.id) : le launcher garde le mot de passe chiffré par Windows sur ce PC,
  //   un fichier par compte (jamais en ligne, jamais renvoyé ici). Adresse, nom affiché, serveur : dans la fiche en ligne
  //   (preferences.mail_ionos) → pré-remplis sur un autre PC, où il suffit de retaper le mot de passe.
  // • Signature : texte libre de l'utilisateur (preferences.signature_mail, en ligne), sinon signature par défaut faite avec
  //   sa fiche (nom, fonction, téléphone, e-mail). Mise à la fin de tous les e-mails préparés par FMD (D.mailDoc).
  const L = () => window.lanceur;
  const C = () => window.FMDCompte || null;
  D.compte = () => (C() ? C().id : '');
  const majuscules = (s) => String(s || '').replace(/\b([A-ZÉÈ])([A-ZÉÈ]+)\b/g, (m, a, b) => a + b.toLowerCase());
  D.signatureDefaut = () => {
    const c = C(); const p = (c && c.profil()) || {}; const pm = (c && c.preference('mail_ionos')) || {};
    const nom = majuscules(p.nom || `${p.prenom || ''} ${p.nom_famille || ''}`.trim() || (c && c.nom) || D.MOI || 'L’équipe FMD');
    return [nom, p.fonction ? `${p.fonction} · FMD` : 'FMD · Quincaillerie · Outillage · Climatisation', [p.telephone, pm.adresse || p.email || (c && c.email)].filter(Boolean).join(' · '), 'www.fmdistrib.fr'].filter(Boolean).join('\n');
  };
  D.signatureMail = () => { const s = C() && C().preference('signature_mail'); return String(typeof s === 'string' && s.trim() ? s : D.signatureDefaut()).split(/\r?\n/); };
  D.mailDisponible = () => !!(L() && L().mailEtat && L().mailEnvoyer);
  // compte (01/12/2026, FM'RENOV) : une autre boîte que celle du compte FMD, ex. « renov-<id du compte> ».
  D.mailEtat = async (compte) => { const k = compte || D.compte(); return D.mailDisponible() && k ? L().mailEtat(k).catch(() => ({ configure: false })) : { configure: false, indisponible: !D.mailDisponible() }; };
  // o (01/12/2026) : { compte, pref (préférence du compte qui garde l'adresse), sansSignature, exemple } — FM'RENOV a sa propre boîte.
  D.reglageMail = async (el, notifier, apres, o = {}) => {
    if (!el) return;
    const cpt = () => o.compte || D.compte(); const pref = o.pref || 'mail_ionos';
    const c = C(); const pm = (c && c.preference(pref)) || {};
    const e = await D.mailEtat(cpt()); let edition = !e.configure && !e.indisponible;
    const dessiner = () => {
      const boite = e.indisponible ? '<p class="discret">L’envoi direct fonctionne dans le logiciel FMD installé (version à jour).</p>'
        : `${e.configure ? `<p class="mail-etat"><span class="pastille st-ok">✓ Boîte connectée</span> <b>${esc(e.adresse)}</b>${e.nom ? ` · envoyé au nom de « ${esc(e.nom)} »` : ''} <span class="discret">(${esc(e.serveur)}, port ${esc(e.port)})</span></p>` : `<p class="discret">Aucune boîte connectée pour votre compte${pm.adresse ? ` sur ce PC (${esc(pm.adresse)} : retapez le mot de passe)` : ''} : les e-mails s’ouvrent dans la messagerie du PC.</p>`}
        ${edition ? `<form class="mail-form" data-mail-form autocomplete="off">
          <label>Adresse e-mail IONOS<input name="adresse" type="email" required value="${esc(e.adresse || pm.adresse || (c && c.email) || '')}" placeholder="${esc(o.exemple || 'prenom.nom@fmdistrib.fr')}" autocomplete="off"></label>
          <label>Nom affiché aux destinataires<input name="nom" value="${esc(e.nom || pm.nom || (c && c.nom) || D.MOI || '')}" placeholder="Ex. : Yacine — FMD"></label>
          <label>Mot de passe de la boîte mail<input name="motdepasse" type="password" required autocomplete="new-password" placeholder="Tapé par vous, chiffré sur ce PC"></label>
          <div class="mail-form-2"><label>Serveur d’envoi<input name="serveur" value="${esc(e.serveur || pm.serveur || 'smtp.ionos.fr')}"></label><label>Port<select name="port"><option value="465"${String(e.port || pm.port || 465) === '465' ? ' selected' : ''}>465 (SSL)</option><option value="587"${String(e.port || pm.port) === '587' ? ' selected' : ''}>587 (STARTTLS)</option></select></label></div>
          <p class="discret">Boîte liée à votre compte FMD. Le mot de passe est vérifié auprès de IONOS puis chiffré par Windows sur ce PC : jamais en ligne, jamais montré.</p>
          <div class="mail-boutons"><button type="submit" class="btn btn-metal">Tester et enregistrer</button>${e.configure ? '<button type="button" class="btn btn-ligne" data-mail-annuler>Annuler</button>' : ''}</div>
          <p class="mail-msg" data-mail-msg></p></form>`
        : e.configure ? '<div class="mail-boutons"><button type="button" class="btn btn-ligne" data-mail-changer>Changer de boîte / de mot de passe</button><button type="button" class="btn btn-ligne" data-mail-oublier>Déconnecter la boîte</button></div>' : ''}`;
      const sig = C() && C().preference('signature_mail');
      el.innerHTML = `${boite}${o.sansSignature ? '' : `
        <form class="mail-form mail-signature" data-sig-form>
          <label>Ma signature (à la fin de mes e-mails)<textarea name="signature" rows="5" placeholder="${esc(D.signatureDefaut())}">${esc(typeof sig === 'string' ? sig : D.signatureDefaut())}</textarea></label>
          <div class="mail-boutons"><button type="submit" class="btn btn-ligne">Enregistrer ma signature</button><button type="button" class="btn btn-ligne" data-sig-defaut>Signature par défaut</button></div>
          <p class="mail-msg" data-sig-msg></p></form>`}`;
      const f = el.querySelector('[data-mail-form]');
      if (f) f.addEventListener('submit', async (ev) => { ev.preventDefault(); const msg = f.querySelector('[data-mail-msg]'); const b = f.querySelector('[type=submit]');
        if (!D.compte() || !cpt()) { msg.className = 'mail-msg erreur'; msg.textContent = 'Compte FMD inconnu : reconnectez-vous.'; return; }
        b.disabled = true; msg.className = 'mail-msg'; msg.textContent = 'Connexion à IONOS…';
        const m = { compte: cpt(), adresse: f.adresse.value, nom: f.nom.value, motdepasse: f.motdepasse.value, serveur: f.serveur.value, port: f.port.value };
        const r = await L().mailConfigurer(m).catch((x) => ({ ok: false, erreur: x.message }));
        f.motdepasse.value = ''; b.disabled = false;
        if (!r.ok) { msg.className = 'mail-msg erreur'; msg.textContent = r.erreur || 'Connexion refusée.'; return; }
        if (C()) await C().ecrirePreference(pref, { adresse: m.adresse.trim(), nom: m.nom.trim(), serveur: m.serveur.trim(), port: Number(m.port) || 465 }).catch(() => false);
        Object.assign(e, await D.mailEtat(cpt())); edition = false; dessiner(); if (notifier) notifier(`Boîte ${r.adresse} connectée à votre compte : les e-mails partent directement depuis FMD.`); if (apres) apres(e); });
      const an = el.querySelector('[data-mail-annuler]'); if (an) an.addEventListener('click', () => { edition = false; dessiner(); });
      const ch = el.querySelector('[data-mail-changer]'); if (ch) ch.addEventListener('click', () => { edition = true; dessiner(); });
      const ou = el.querySelector('[data-mail-oublier]'); if (ou) ou.addEventListener('click', async () => { await L().mailOublier(cpt()); Object.assign(e, { configure: false, adresse: '', nom: '' }); edition = true; dessiner(); if (notifier) notifier('Boîte e-mail déconnectée de votre compte sur ce PC.'); if (apres) apres(e); });
      const fs2 = el.querySelector('[data-sig-form]'); if (!fs2) return; const smsg = fs2.querySelector('[data-sig-msg]');
      fs2.addEventListener('submit', async (ev) => { ev.preventDefault(); const t = fs2.signature.value.replace(/\s+$/g, '');
        const ok = C() ? await C().ecrirePreference('signature_mail', t.trim() ? t : null).catch(() => false) : false;
        smsg.className = ok ? 'mail-msg' : 'mail-msg erreur'; smsg.textContent = ok ? '✓ Signature enregistrée dans votre compte (suit sur tous les PC).' : 'Signature non enregistrée (hors ligne ?).'; if (ok && apres) apres(e); });
      fs2.querySelector('[data-sig-defaut]').addEventListener('click', () => { fs2.signature.value = D.signatureDefaut(); smsg.textContent = 'Signature par défaut remise : cliquez « Enregistrer ma signature ».'; });
    };
    dessiner();
  };

  // ---------- fenêtre « Envoyer par e-mail » (comme le Radar) ----------
  // o (25/11/2026, relances) : { mail: message déjà préparé, titre, apresEnvoi(via, adresse, texte) } — sinon envoi normal du document
  // Destinataires (21/12/2026, demande : « ajoute la possibilité de mettre plusieurs personnes et de faire du CC et CCI ») :
  // À, Cc, Cci acceptent plusieurs adresses séparées par une virgule ; les adresses du tiers et de ses contacts en pastilles
  // (clic = ajoutée au dernier champ utilisé, À par défaut). Utilisé aussi par la fenêtre des relances (erp-relances.js).
  const listeMails = (x) => String(x || '').split(/[,;]/).map((y) => y.trim()).filter(Boolean);
  const mailValide = (x) => /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(x);
  D.champsDestinataires = (m, emails, cls = 'erp-mail-l') => `
        <label class="${cls}">À<input name="a" value="${esc(m.a || '')}" placeholder="adresse@entreprise.fr, autre@entreprise.fr" autocomplete="off" data-dest></label>
        ${emails.length ? `<div class="erp-mail-contacts" aria-label="Adresses du tiers et de ses contacts">${emails.map((x) => `<button type="button" class="erp-mail-puce" data-ajout-mail="${esc(x)}" title="Ajouter ${esc(x)}">+ ${esc(x)}</button>`).join('')}</div>` : ''}
        <label class="${cls}">Cc<input name="cc" value="${esc(m.cc || '')}" placeholder="Copie (facultatif)" autocomplete="off" data-dest></label>
        <label class="${cls}">Cci<input name="cci" value="${esc(m.cci || '')}" placeholder="Copie cachée (facultatif)" autocomplete="off" data-dest></label>`;
  // Lit et vérifie les destinataires ; renvoie { a, cc, cci, tous, erreur }.
  D.lireDestinataires = (f) => {
    const val = (n) => listeMails(f[n] && f[n].value); const a = val('a'), cc = val('cc'), cci = val('cci');
    const fausse = [...a, ...cc, ...cci].find((x) => !mailValide(x));
    return { a: a.join(', '), cc: cc.join(', '), cci: cci.join(', '), tous: [...a, ...cc, ...cci],
      erreur: !a.length ? 'Indiquez au moins un destinataire dans « À ».' : fausse ? `Adresse invalide : ${fausse}` : '' };
  };
  // Pastilles « + adresse » : ajoutée au dernier champ À / Cc / Cci touché (À par défaut), sans doublon.
  D.brancherDestinataires = (b, f) => {
    let cible = f.a;
    b.querySelectorAll('[data-dest]').forEach((i) => i.addEventListener('focus', () => { cible = i; }));
    b.querySelectorAll('[data-ajout-mail]').forEach((x) => x.addEventListener('click', () => {
      const l = listeMails(cible.value); const m = x.dataset.ajoutMail;
      if (!l.some((y) => y.toLowerCase() === m.toLowerCase())) l.push(m);
      cible.value = l.join(', '); cible.dispatchEvent(new Event('change', { bubbles: true })); cible.focus();
    }));
  };
  D.envoyerDoc = (v, type, d, o = {}) => {
    const db = v.db; const m = o.mail || D.mailDoc(db, type, d); const t = D.tiers(db, d.tiers) || {};
    const emails = [...new Set([t.email, ...db.contacts.filter((k) => k.tiers === d.tiers).map((k) => k.email)].filter(Boolean))];
    let chemin = null;
    v.fenetre(o.titre ? esc(o.titre) : `Envoyer ${esc(d.ref)} par e-mail`, o.gabarit ? o.gabarit({ m, emails }) : `
      <div class="erp-mail-fiche">${m.fiche.map((x) => `<span>${esc(x)}</span>`).join('')}</div>
      <div class="erp-mail-boite" data-boite></div>
      <form id="erp-mail" class="erp-form-fen">
        ${D.champsDestinataires(m, emails)}
        <label class="erp-mail-l">Objet<input name="sujet" value="${esc(m.sujet)}"></label>
        <label class="erp-mail-l">Message<textarea name="corps" rows="12">${esc(m.corps)}</textarea></label>
        <div class="erp-mail-pj"><span>📎</span><span data-pj>Préparation du PDF…</span><button type="button" class="erp-lien" data-voir hidden>Aperçu</button><button type="button" class="erp-lien" data-dossier hidden>Ouvrir le dossier</button></div>
      </form>`,
    o.pied || `<label class="erp-coche erp-mail-envoye"><input type="checkbox" data-envoye> E-mail envoyé</label><span class="erp-gris" data-info></span>
     <button type="button" class="btn btn-ligne" data-copier>Copier le message</button><button type="button" class="btn btn-ligne" data-ouvrir disabled>Ouvrir dans ma messagerie</button>
     <label class="erp-coche" data-copie-l hidden><input type="checkbox" data-copie checked> M’envoyer une copie</label><button type="button" class="btn btn-metal" data-envoyer-fmd hidden disabled>Envoyer depuis FMD</button>`,
    async (b) => {
      const f = b.querySelector('#erp-mail'); const info = b.querySelector('[data-info]'); const pj = b.querySelector('[data-pj]');
      D.brancherDestinataires(b, f);
      try { chemin = await D.produirePdf(v, type, d); pj.textContent = chemin ? chemin.split(/[\\/]/).pop() + ' (joint automatiquement)' : 'PDF disponible uniquement dans le logiciel installé'; if (chemin) { b.querySelector('[data-voir]').hidden = false; b.querySelector('[data-dossier]').hidden = false; } }
      catch (e) { pj.textContent = 'PDF impossible : ' + e.message; }
      b.querySelector('[data-ouvrir]').disabled = false;
      // Envoi direct par la boîte IONOS (21 nov. 2026) : bouton « Envoyer depuis FMD » si la boîte est connectée sur ce PC
      const zoneBoite = b.querySelector('[data-boite]'); const btnEnv = b.querySelector('[data-envoyer-fmd]'); const copieL = b.querySelector('[data-copie-l]');
      const majBoite = async () => { const e = await D.mailEtat(); if (e.indisponible) { zoneBoite.hidden = true; return; }
        btnEnv.hidden = !e.configure; copieL.hidden = !e.configure; btnEnv.disabled = !e.configure;
        if (e.configure) { zoneBoite.innerHTML = `<span>✉ Envoyé depuis <b>${esc(e.adresse)}</b> (IONOS)</span> <button type="button" class="erp-lien" data-changer-boite>changer</button>`;
          zoneBoite.querySelector('[data-changer-boite]').addEventListener('click', () => { zoneBoite.innerHTML = ''; D.reglageMail(zoneBoite, v.notifier, majBoite); }); }
        else { zoneBoite.innerHTML = '<p class="erp-gris">Connectez votre boîte IONOS une fois pour envoyer directement depuis FMD :</p><div data-reglage></div>'; D.reglageMail(zoneBoite.querySelector('[data-reglage]'), v.notifier, majBoite); } };
      majBoite();
      btnEnv.addEventListener('click', async () => { const dest = D.lireDestinataires(f); if (dest.erreur) { info.textContent = dest.erreur; f.a.focus(); return; }
        const a = dest.a;
        btnEnv.disabled = true; info.textContent = 'Envoi en cours…';
        const r = await window.lanceur.mailEnvoyer({ compte: D.compte(), a, cc: dest.cc, cci: dest.cci, sujet: f.sujet.value, corps: f.corps.value, chemin, copieMoi: b.querySelector('[data-copie]').checked }).catch((x) => ({ ok: false, erreur: x.message }));
        btnEnv.disabled = false;
        if (!r.ok) { info.textContent = 'Non envoyé : ' + (r.erreur || 'erreur inconnue'); return; }
        noterEnvoi(`depuis ${r.de}`); b.querySelector('[data-envoye]').checked = true;
        info.textContent = `✓ E-mail envoyé à ${a}${dest.cc ? ` (Cc : ${dest.cc})` : ''}${dest.cci ? ` (Cci : ${dest.cci})` : ''}${chemin ? ' avec le PDF' : ''}.`; v.notifier(`${d.ref} envoyé par e-mail à ${a}.`); });
      b.querySelector('[data-voir]').addEventListener('click', () => chemin && window.lanceur.docAfficher(chemin));
      b.querySelector('[data-dossier]').addEventListener('click', () => chemin && window.lanceur.docDossier(chemin));
      f.a.addEventListener('change', () => { const x = listeMails(f.a.value)[0] || ''; if (x && mailValide(x) && !t.email) { t.email = x; D.toucher(t); v.sauver(); info.textContent = 'Adresse enregistrée dans la fiche du tiers.'; } });
      b.querySelector('[data-copier]').addEventListener('click', () => { const txt = 'Objet : ' + f.sujet.value + NL + NL + f.corps.value;
        (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => { info.textContent = 'Message copié : collez-le dans votre messagerie (Ctrl+V).'; }).catch(() => { f.corps.select(); info.textContent = 'Copie impossible : le texte est sélectionné, faites Ctrl+C.'; }); });
      b.querySelector('[data-ouvrir]').addEventListener('click', async () => {
        const dest = D.lireDestinataires(f);
        const o = { a: dest.a, cc: dest.cc, cci: dest.cci, sujet: f.sujet.value, corps: f.corps.value, chemin };
        if (chemin && window.lanceur && window.lanceur.docEmail) {
          const r = await window.lanceur.docEmail(o).catch((e) => ({ ok: false, erreur: e.message }));
          if (r.ok) { info.textContent = 'Votre messagerie s’ouvre avec le message et le PDF joint. Cochez « E-mail envoyé » une fois envoyé.'; return; }
        }
        const url = 'mailto:' + encodeURIComponent(o.a).replace(/%2C/gi, ',') + '?subject=' + encodeURIComponent(o.sujet) + (o.cc ? '&cc=' + encodeURIComponent(o.cc) : '') + (o.cci ? '&bcc=' + encodeURIComponent(o.cci) : '') + '&body=' + encodeURIComponent(o.corps);
        if (window.lanceur && window.lanceur.docMailto) await window.lanceur.docMailto(url); else window.open(url);
        if (chemin) await window.lanceur.docDossier(chemin);
        info.textContent = chemin ? 'Votre messagerie s’ouvre : joignez le PDF depuis le dossier qui vient de s’ouvrir.' : 'Votre messagerie s’ouvre avec le message prêt.';
      });
      let note = false;
      const noterEnvoi = (via) => { if (note) return; note = true;
        const dest = D.lireDestinataires(f); const qui = [dest.a, dest.cc && `Cc ${dest.cc}`, dest.cci && `Cci ${dest.cci}`].filter(Boolean).join(' · ');
        if (o.apresEnvoi) { o.apresEnvoi(via, dest.a, 'Objet : ' + f.sujet.value + NL + NL + f.corps.value); return; }
        D.evt(db, `E-mail envoyé à ${qui || t.nom} : ${TITRES[type].toLowerCase()} ${d.ref}${chemin ? ' (PDF joint)' : ''}${via ? ' ' + via : ''}`, { tiers: d.tiers, objet: { type, id: d.id }, type: 'mail', texte: 'Objet : ' + f.sujet.value + NL + NL + f.corps.value });
        d.envoye = D.maintenant(); D.toucher(d); v.sauver(); };
      b.querySelector('[data-envoye]').addEventListener('change', (e) => { if (!e.target.checked) return; noterEnvoi(''); info.textContent = 'Envoi noté dans les événements.'; });
    });
  };
})();
