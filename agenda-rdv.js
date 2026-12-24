// FMD — Agenda : accueil, carte et dossiers de rendez-vous, D.A. V4 (24/12/2026, demande de Yacine). LE MÊME module sur le PC
// (js/agenda.js) et sur FMD Mobile (mobile/app.js), styles css/rdv.css.
// - Accueil : prochain rendez-vous, journée (entreprise, but, distance), clients à voir près d'ici, dossiers récents.
// - Dossier : notes avant / après enregistrées toutes seules, fichiers et images, devis lié, envoi par messagerie.
// - Devis accepté : la proposition passe en « Signée » dans le CRM et Tylio reçoit un seul message (agenda.devis_message).
// - Carte : fond IGN, un rond avec le logo de chaque entreprise. Adresses situées par le service de l'État (data.geopf.fr).
// - La position de l'appareil n'est demandée qu'au clic, reste sur l'appareil et n'est jamais enregistrée en ligne.
// Données : infra/vps/agenda/*.sql (table agenda, agenda_fichiers, espace privé « rendez-vous »).
(function () {
  'use strict';
  const MAGASIN = { lat: 47.487904, lon: -0.546032, nom: 'le magasin FMD' };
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
  const position = (a) => { const p = POS[cleAdresse(a || '')]; return p ? { lat: p[0], lon: p[1], approche: !!p[2] } : null; };
  const lignesCsv = (texte) => { const l = [], champs = /("(?:[^"]|"")*"|[^,\r\n]*)(,|\r?\n|$)/g; let c = [], m;
    while ((m = champs.exec(texte)) && (m[0] || c.length)) { c.push(m[1].startsWith('"') ? m[1].slice(1, -1).replace(/""/g, '"') : m[1]); if (m[2] !== ',') { l.push(c); c = []; } } return l; };
  let geoEnCours = Promise.resolve();
  // Situe toutes les adresses inconnues en une demande (service groupé). Rend vrai si une position a été ajoutée.
  function situer(adresses) {
    const suite = geoEnCours.then(async () => {
      const m = new Map(); adresses.forEach((a) => { const k = cleAdresse(a); if (k && !(k in POS)) m.set(k, typeof a === 'string' ? { adresse: a } : a); });
      const l = [...m].slice(0, 4000); if (!l.length) return false;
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

  // ---------- Clients à voir près d'ici. Pur calcul. ----------
  // Raison, dans l'ordre : devis ouvert sans réponse, client silencieux depuis SILENCE jours, prospect sans commande.
  function proches(db, centre, rayon, dejaPrevus) {
    if (!db) return [];
    const auj = new Date(); const cmd = new Map(), dev = new Map();
    (db.commandes || []).forEach((c) => { if (c.tiers && c.date && c.etat !== 'brouillon' && c.etat !== 'annulee' && String(c.date) > (cmd.get(c.tiers) || '')) cmd.set(c.tiers, String(c.date)); });
    (db.propositions || []).forEach((d) => { if (d.tiers && d.etat === 'ouvert' && String(d.date) > String((dev.get(d.tiers) || {}).date || '')) dev.set(d.tiers, d); });
    return (db.tiers || []).filter((t) => (t.client || t.prospect) && t.etat !== 'ferme' && !t.generique && !dejaPrevus.has(t.id)).map((t) => {
      const p = position(t); if (!p || p.approche) return null; const d = distance(centre, p); if (d > rayon) return null;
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

  // ---------- Formulaire : nouveau rendez-vous ou modification ----------
  // ctx : { sb, moi, admin, crm(), collegues(), notifier } ; d = valeurs de départ ; rend le rendez-vous enregistré, 'supprime' ou null.
  function formulaire(ctx, e, d = {}) {
    return new Promise((fini) => {
      const v = { couleur: 'rg', ...d, ...(e || {}) }; const base = d.quand || new Date(); const db = ctx.crm(); const dossiers = !e || 'tiers' in e;
      const deb = v.debut ? new Date(v.debut) : base, fin = v.fin ? new Date(v.fin) : new Date(+base + 36e5);
      const tiers = db ? (db.tiers || []).filter((t) => t.nom && t.etat !== 'ferme' && !t.generique) : [];
      const dlg = document.createElement('dialog'); dlg.className = 'rv-dlg rv';
      dlg.innerHTML = `<form novalidate><h2>${e ? 'Modifier le rendez-vous' : 'Nouveau rendez-vous'}</h2>
        ${dossiers ? `<label class="rv-champ">Entreprise<input name="tiers_nom" maxlength="200" list="rv-tiers" autocomplete="off" value="${esc(v.tiers_nom)}" placeholder="${tiers.length ? 'Tapez un nom, choisissez la fiche client' : 'Nom de l’entreprise'}"></label>
        <datalist id="rv-tiers">${tiers.map((t) => `<option value="${esc(t.nom)}">${esc([t.cp, t.ville].filter(Boolean).join(' '))}</option>`).join('')}</datalist>
        <label class="rv-champ">But du rendez-vous<input name="but" maxlength="300" autocomplete="off" value="${esc(v.but)}" placeholder="Présenter le catalogue, prendre des mesures…"></label>` : ''}
        <label class="rv-champ">Titre dans l’agenda<input name="titre" maxlength="200" autocomplete="off" value="${esc(v.titre)}" placeholder="${dossiers ? 'Facultatif : le nom de l’entreprise est repris' : ''}"></label>
        <label class="rv-case"><input type="checkbox" name="journee" ${v.journee ? 'checked' : ''}>Toute la journée</label>
        <div class="rv-dates"><label class="rv-champ">Début<input type="date" name="d1" value="${jourISO(deb)}"></label><label class="rv-champ" data-h>Heure<input type="time" name="h1" value="${heure(deb)}"></label>
          <label class="rv-champ">Fin<input type="date" name="d2" value="${jourISO(fin)}"></label><label class="rv-champ" data-h>Heure<input type="time" name="h2" value="${heure(fin)}"></label></div>
        <label class="rv-champ">Adresse<input name="lieu" maxlength="300" autocomplete="off" value="${esc(v.lieu)}" placeholder="Remplie avec l’adresse de la fiche client"></label>
        ${e ? '' : `<label class="rv-champ">Notes avant le rendez-vous<textarea name="description" maxlength="5000" rows="3">${esc(v.description)}</textarea></label>`}
        ${ctx.admin ? `<label class="rv-champ">Agenda de<select name="proprietaire">${[{ id: ctx.moi.id, nom: 'Moi' }, ...ctx.collegues()].map((c) => `<option value="${esc(c.id)}" ${c.id === (v.proprietaire || ctx.moi.id) ? 'selected' : ''}>${esc(c.nom)}</option>`).join('')}</select></label>` : ''}
        <fieldset class="rv-couleurs"><legend>Couleur</legend>${COULEURS.map(([id, nom, c]) => `<label title="${nom}"><input type="radio" name="couleur" value="${id}" aria-label="${nom}" ${v.couleur === id ? 'checked' : ''}><i style="--c:${c}"></i></label>`).join('')}</fieldset>
        <label class="rv-case"><input type="checkbox" name="prive" ${v.prive ? 'checked' : ''}>Privé : les collègues voient seulement « Occupé »</label>
        <p class="rv-erreur" role="alert" hidden></p>
        <div class="rv-actions"><button class="rv-b plein" type="submit">Enregistrer</button><button class="rv-b" type="button" data-annuler>Annuler</button>${e ? '<button class="rv-b danger" type="button" data-supprimer>Supprimer</button>' : ''}</div></form>`;
      document.body.append(dlg);
      const f = dlg.firstElementChild, c = f.elements; let r = null;
      const dire = (t) => { const p = f.querySelector('.rv-erreur'); p.textContent = t; p.hidden = !t; };
      const trouver = () => { const n = c.tiers_nom ? plat(c.tiers_nom.value) : ''; const l = n ? tiers.filter((t) => plat(t.nom) === n) : []; return l.find((t) => t.id === v.tiers) || l[0] || null; };
      const heures = () => f.querySelectorAll('[data-h]').forEach((x) => { x.hidden = c.journee.checked; });
      let lieuAuto = v.tiers && (!v.lieu || v.lieu === adresseTiers(tiers.find((t) => t.id === v.tiers))) ? v.lieu || '' : '';
      const remplir = () => { const t = trouver(); if (t && (!c.lieu.value || c.lieu.value === lieuAuto)) { lieuAuto = adresseTiers(t).slice(0, 300); c.lieu.value = lieuAuto; } };
      if (c.tiers_nom) { c.tiers_nom.addEventListener('input', remplir); remplir(); }
      c.journee.addEventListener('change', heures); heures();
      // Changer le début déplace la fin : la durée reste la même.
      let duree = fin - deb; const lireDate = (j, h) => new Date(`${j}T${h || '00:00'}`);
      const suivre = () => { const a = lireDate(c.d1.value, c.h1.value); if (Number.isNaN(+a)) return; const b = new Date(+a + duree); c.d2.value = jourISO(b); c.h2.value = heure(b); };
      [c.d1, c.h1].forEach((x) => x.addEventListener('change', suivre));
      [c.d2, c.h2].forEach((x) => x.addEventListener('change', () => { const n = lireDate(c.d2.value, c.h2.value) - lireDate(c.d1.value, c.h1.value); if (n > 0) duree = n; }));
      f.querySelector('[data-annuler]').addEventListener('click', () => dlg.close());
      dlg.addEventListener('close', () => { dlg.remove(); fini(r); });
      f.addEventListener('submit', async (ev) => {
        ev.preventDefault(); const t = trouver(); const nom = c.tiers_nom ? c.tiers_nom.value.trim() : ''; const saisi = c.titre.value.trim(); const titre = (e && saisi === e.tiers_nom ? '' : saisi) || nom.slice(0, 200);
        if (!titre) return dire('Indiquez une entreprise ou un titre.');
        const j = c.journee.checked, a = lireDate(c.d1.value, j ? '00:00' : c.h1.value), b = j ? new Date(+lireDate(c.d2.value, '23:59') + 59999) : lireDate(c.d2.value, c.h2.value);
        if (Number.isNaN(+a) || Number.isNaN(+b)) return dire('Indiquez le début et la fin.');
        if (b < a) return dire('La fin doit être après le début.');
        const l = { titre, journee: j, debut: a.toISOString(), fin: b.toISOString(), lieu: c.lieu.value.trim() || null, couleur: c.couleur.value || 'rg', prive: c.prive.checked, proprietaire: c.proprietaire ? c.proprietaire.value : (e ? e.proprietaire : ctx.moi.id) };
        if (c.description) l.description = c.description.value.trim() || null;
        if (dossiers) { Object.assign(l, { tiers: t ? t.id : null, tiers_nom: nom || null, but: c.but.value.trim() || null });
          if (!e && v.devis && t && t.id === v.tiers) l.devis = v.devis;
          if (e && e.devis && l.tiers !== e.tiers) Object.assign(l, { devis: null, devis_message: null }); } // autre client : l'ancien devis n'a plus de sens
        dire(''); const bt = f.querySelector('[type=submit]'); bt.disabled = true;
        const x = e ? await ctx.sb.from('agenda').update(l).eq('id', e.id).select().maybeSingle() : await ctx.sb.from('agenda').insert(l).select().maybeSingle();
        bt.disabled = false; if (x.error || !x.data) return dire(x.error ? x.error.message : 'Enregistrement refusé : cet agenda ne vous est pas ouvert.');
        r = x.data; ctx.notifier(e ? 'Rendez-vous modifié.' : 'Rendez-vous ajouté.'); dlg.close();
      });
      const sup = f.querySelector('[data-supprimer]');
      if (sup) sup.addEventListener('click', async () => {
        const { data: fich } = await ctx.sb.from('agenda_fichiers').select('*').eq('rdv', e.id); const n = (fich || []).length;
        if (!window.confirm(`Supprimer « ${nomRdv(e)} »${n ? `, ses notes et ${n > 1 ? `ses ${n} fichiers` : 'son fichier'}` : ' et ses notes'} ?`)) return;
        if (n) { const { error } = await ctx.sb.storage.from(ESPACE).remove(fich.map((x) => x.chemin)); if (error) return dire('Fichiers non supprimés : ' + error.message); }
        const { error } = await ctx.sb.from('agenda').delete().eq('id', e.id); if (error) return dire(error.message);
        r = 'supprime'; ctx.notifier('Rendez-vous supprimé.'); dlg.close();
      });
      dlg.showModal(); if (!e && c.tiers_nom && !v.tiers_nom) c.tiers_nom.focus();
    });
  }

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
    const tiersDe = (e) => { const db = ctx.crm(); return e && e.tiers && db ? (db.tiers || []).find((t) => t.id === e.tiers) || null : null; };
    const lieuDe = (e) => { const t = tiersDe(e); return e.lieu || adresseTiers(t); };
    const posDe = (e) => { const t = tiersDe(e); return (e.lieu && position(e.lieu)) || (t && position(t)) || null; };
    const itineraire = (e) => { const l = lieuDe(e); return l ? `<a class="rv-b" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(l)}">Itinéraire</a>` : ''; };
    const attente = (t) => `<p class="rv-gris rv-vide">${esc(t)}</p>`;

    async function chargerRdvs() {
      const a = new Date(); a.setHours(0, 0, 0, 0); a.setDate(a.getDate() - 45); const b = new Date(+a + 135 * 864e5);
      let q = ctx.sb.from('agenda').select('*').gte('fin', a.toISOString()).lt('debut', b.toISOString()).order('debut'); if (ctx.qui() !== 'tous') q = q.eq('proprietaire', ctx.qui());
      const { data, error } = await q; if (error) throw new Error(error.message);
      rdvs = [...(data || [])].sort((x, y) => String(x.debut).localeCompare(String(y.debut)));
    }
    const duJour = () => { const j = jourISO(new Date()); return rdvs.filter((e) => jourISO(new Date(e.debut)) <= j && jourISO(new Date(e.fin)) >= j); };
    const avenir = () => { const n = new Date(); return rdvs.filter((e) => new Date(e.fin) >= n); };
    const suggestions = () => proches(ctx.crm(), centre, rayon, new Set(avenir().map((e) => e.tiers).filter(Boolean)));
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
    function fermerCarte() { if (carte) { carte.stop(); carte.remove(); carte = null; } }
    function poserCarte(el, rds, autres, choisir) {
      fermerCarte(); if (!window.L || !el) return;
      carte = window.L.map(el, { zoomControl: false, attributionControl: true, scrollWheelZoom: ecran === 'carte' }).setView([centre.lat, centre.lon], 12);
      window.L.control.zoom({ position: 'bottomright', zoomInTitle: 'Zoomer', zoomOutTitle: 'Dézoomer' }).addTo(carte); carte.attributionControl.setPrefix('');
      window.L.tileLayer(TUILES, { maxZoom: 18, minZoom: 5, className: 'rv-tuiles', attribution: '© IGN' }).addTo(carte);
      const pts = []; const marque = (p, html, cls, t, nom, clic, z) => { const m = window.L.marker([p.lat, p.lon], { icon: window.L.divIcon({ className: `rv-marque ${cls}`, html, iconSize: null }), title: nom, alt: nom, zIndexOffset: z }).addTo(carte); if (clic) m.on('click', clic); return m; };
      marque(centre, '<i></i>', 'moi', null, centre.nom, null, -100);
      const groupes = new Map(); rds.forEach((e) => { const p = posDe(e); if (!p) return; const k = e.tiers || nomRdv(e) + p.lat; if (!groupes.has(k)) groupes.set(k, { p, l: [] }); groupes.get(k).l.push(e); });
      autres.forEach((x) => { const p = position(x.t); if (p) { marque(p, rond(x.t, x.t.nom), 'petit', x.t, x.t.nom, () => choisir({ proche: x }), 0); if (ecran === 'accueil') pts.push([p.lat, p.lon]); } });
      groupes.forEach((g) => { const e = g.l[0]; marque(g.p, rond(tiersDe(e), nomRdv(e)) + (g.l.length > 1 ? `<em>${g.l.length}</em>` : ''), g.p.approche ? 'rdv approche' : 'rdv', tiersDe(e), nomRdv(e), () => choisir({ rdv: g.l }), 500); pts.push([g.p.lat, g.p.lon]); });
      if (pts.length) carte.fitBounds([...pts, [centre.lat, centre.lon]], { padding: [48, 48], maxZoom: 14, animate: false });
      requestAnimationFrame(() => { if (carte) carte.invalidateSize(); });
    }

    // ---------- position de départ ----------
    const chercherPosition = () => new Promise((ok, ko) => { if (!navigator.geolocation) return ko(new Error('absente')); navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lon: p.coords.longitude, nom: 'Votre position' }), ko, { enableHighAccuracy: true, timeout: 12000, maximumAge: 120000 }); });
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
          <div class="rv-actions">${pro ? `<button type="button" class="rv-b plein" data-dossier="${esc(pro.id)}">Ouvrir le dossier</button>${itineraire(pro)}<button type="button" class="rv-b" data-nouveau>Nouveau rendez-vous</button>` : '<button type="button" class="rv-b plein" data-nouveau>Nouveau rendez-vous</button>'}</div></div><img src="${OBJETS}wheel.webp" alt=""></section>
        ${jour.length ? `<section><div class="rv-titre"><h2>Ma journée</h2></div><ol class="rv-journee">${jour.map(carteRdv).join('')}</ol></section>` : ''}
        <section><div class="rv-titre"><h2>Mes entreprises sur la carte</h2><button type="button" class="rv-b" data-voir-carte>Agrandir</button></div><div class="rv-carte rv-carte-accueil" data-carte role="region" aria-label="Carte des rendez-vous"></div></section>
        <section><div class="rv-titre"><h2>À voir près d’ici</h2><div class="rv-seg" role="group" aria-label="Distance">${[5, 10, 25, 50].map((r) => `<button type="button" data-rayon="${r}" aria-pressed="${r === rayon}">${r} km</button>`).join('')}</div></div>${barreDepart()}
          ${etatGeo ? `<p class="rv-gris" role="status">${esc(etatGeo)}</p>` : ''}
          ${!db ? attente('Les fiches clients ne sont pas encore chargées, ou votre compte n’a pas accès au CRM.') : sug.length ? `<ul class="rv-proches">${sug.slice(0, nbProches).map((x, i) => `<li>${rond(x.t, x.t.nom, 'grand')}<span class="rv-km">${km(x.d)}</span><h3>${esc(x.t.nom)}</h3><p>${esc(x.but)}</p><small>${esc(x.detail)}</small><button type="button" class="rv-b" data-planifier="${i}">Planifier</button></li>`).join('')}</ul>${sug.length > nbProches ? `<button type="button" class="rv-b" data-plus>Voir les ${sug.length - nbProches} autres</button>` : ''}`
            : etatGeo ? '' : attente(`Aucun client à relancer à moins de ${rayon} km. Agrandissez la distance.`)}</section>
        ${listes.length ? `<section class="rv-cols">${listes.map(([t, l]) => `<div><h2>${t}</h2><ol class="rv-liste">${l.map((e) => ligneRdv(e, true)).join('')}</ol></div>`).join('')}</section>` : ''}
        <section><h2>Organiser</h2><div class="rv-raccourcis">${[['nouveau', 'Nouveau rendez-vous', 'Entreprise, but, adresse', 'toolbox'], ['semaine', 'Ma semaine', 'Heure par heure', 'metre'], ['mois', 'Mon mois', 'Rendez-vous et tâches', 'box'], ['carte', 'Carte des clients', 'Toutes les fiches du CRM', 'loupe']].map(([k, t, x, i]) => `<button type="button" ${k === 'nouveau' ? 'data-nouveau' : `data-vers-vue="${k}"`}><img src="${OBJETS}${i}.webp" alt=""><b>${t}</b><span>${x}</span></button>`).join('')}</div></section>`;
      poserCarte(hote.querySelector('[data-carte]'), [...jour, ...suite.filter((e) => !jour.includes(e))].slice(0, 40), sug.slice(0, 12), (x) => (x.rdv ? ctx.ouvrirDossier(x.rdv[0].id) : planifier(x.proche)));
      hote.querySelectorAll('[data-dossier]').forEach((b) => b.addEventListener('click', () => ctx.ouvrirDossier(b.dataset.dossier)));
      hote.querySelectorAll('[data-nouveau]').forEach((b) => b.addEventListener('click', () => ctx.planifier({ quand: creneauLibre() })));
      hote.querySelector('[data-voir-carte]').addEventListener('click', () => ctx.allerVue('carte'));
      hote.querySelectorAll('[data-vers-vue]').forEach((b) => b.addEventListener('click', () => { if (b.dataset.versVue === 'carte') periode = 'tous'; ctx.allerVue(b.dataset.versVue); }));
      hote.querySelectorAll('[data-planifier]').forEach((b) => b.addEventListener('click', () => planifier(sug[+b.dataset.planifier])));
      hote.querySelectorAll('[data-rayon]').forEach((b) => b.addEventListener('click', () => { rayon = +b.dataset.rayon; nbProches = 6; ecrire('fmd-rdv-rayon', rayon); dessinerAccueil(); }));
      const plus = hote.querySelector('[data-plus]'); if (plus) plus.addEventListener('click', () => { nbProches += 20; dessinerAccueil(); });
      brancherDepart(hote, dessinerAccueil);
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
      const l = (periode === 'jour' ? duJour() : avenir()).filter((e) => new Date(e.debut) < fin); const db = ctx.crm(); const prevus = new Set(l.map((e) => e.tiers));
      const clients = periode === 'tous' && db ? (db.tiers || []).filter((t) => (t.client || t.prospect) && t.etat !== 'ferme' && !t.generique && !prevus.has(t.id) && position(t) && !position(t).approche).map((t) => ({ t, but: '' })) : [];
      const sans = l.filter((e) => !posDe(e));
      hote.innerHTML = `<div class="rv-titre"><h1>Carte</h1><div class="rv-seg" role="group" aria-label="Rendez-vous affichés">${[['jour', 'Aujourd’hui'], ['semaine', '7 jours'], ['tous', 'Tous les clients']].map(([k, t]) => `<button type="button" data-periode="${k}" aria-pressed="${k === periode}">${t}</button>`).join('')}</div></div>${barreDepart()}
        ${etatGeo ? `<p class="rv-gris" role="status">${esc(etatGeo)}</p>` : ''}<div class="rv-grande"><div class="rv-carte" data-carte role="region" aria-label="Carte des entreprises"></div><aside data-choix hidden></aside></div>
        <p class="rv-gris">${l.length ? `${l.length} rendez-vous` : 'Aucun rendez-vous sur cette période'}${clients.length ? `, ${clients.length} autre${clients.length > 1 ? 's' : ''} fiche${clients.length > 1 ? 's' : ''} client` : ''}.${!etatGeo && sans.length ? ` Sans adresse reconnue, donc absent de la carte : ${sans.map((e) => esc(nomRdv(e))).join(', ')}.` : ''}</p>`;
      const choix = hote.querySelector('[data-choix]');
      poserCarte(hote.querySelector('[data-carte]'), l, clients, (x) => {
        const t = x.rdv ? tiersDe(x.rdv[0]) : x.proche.t; const nom = x.rdv ? nomRdv(x.rdv[0]) : t.nom; choix.hidden = false;
        choix.innerHTML = `<button type="button" class="rv-x" data-fermer aria-label="Fermer">×</button>${rond(t, nom, 'grand')}<h2>${esc(nom)}</h2>${x.rdv ? `<ol class="rv-liste">${x.rdv.map((e) => ligneRdv(e, true)).join('')}</ol><div class="rv-actions">${itineraire(x.rdv[0])}</div>` : `<p class="rv-gris">${esc(adresseTiers(t))}</p><div class="rv-actions"><button type="button" class="rv-b plein" data-plan>Planifier un rendez-vous</button></div>`}`;
        choix.querySelector('[data-fermer]').addEventListener('click', () => { choix.hidden = true; });
        choix.querySelectorAll('[data-dossier]').forEach((b) => b.addEventListener('click', () => ctx.ouvrirDossier(b.dataset.dossier)));
        const p = choix.querySelector('[data-plan]'); if (p) p.addEventListener('click', () => planifier(x.proche));
      });
      hote.querySelectorAll('[data-periode]').forEach((b) => b.addEventListener('click', () => { periode = b.dataset.periode; dessinerCarte(); }));
      brancherDepart(hote, dessinerCarte);
    }

    // ---------- dossier d'un rendez-vous ----------
    async function ouvrirDossier(id) {
      const { data: e, error } = await ctx.sb.from('agenda').select('*').eq('id', id).maybeSingle(); if (detruit || ecran !== 'dossier') return;
      if (error || !e) { hote.innerHTML = attente(error ? `Dossier indisponible : ${error.message}` : 'Ce rendez-vous n’existe plus, ou il ne vous est pas ouvert.'); return; }
      const t = tiersDe(e), complet = 'tiers' in e, apres = 'compte_rendu' in e; const tel = t && (t.tel || t.mobile || t.portable); const autres = ctx.collegues();
      D1 = { e, sale: new Set(), minuteur: 0, envoi: Promise.resolve(true), fichiers: [] };
      hote.innerHTML = `<header class="rv-dossier-t">${rond(t, nomRdv(e), 'grand')}<div><p class="rv-quand">${esc(maj(quand(e)))}</p><h1>${esc(nomRdv(e))}</h1><p class="rv-but">${esc(e.but || (e.tiers_nom && e.titre !== e.tiers_nom ? e.titre : '') || 'But à préciser')}</p>${lieuDe(e) ? `<p class="rv-gris">${esc(lieuDe(e))}</p>` : ''}${e.prive ? '<p class="rv-gris">Rendez-vous privé.</p>' : ''}
          <div class="rv-actions">${itineraire(e)}${tel ? `<a class="rv-b" href="tel:${esc(String(tel).replace(/[^\d+]/g, ''))}">Appeler le ${esc(tel)}</a>` : ''}${t && ctx.ouvrirCrm ? '<button type="button" class="rv-b" data-fiche>Fiche client</button>' : ''}<button type="button" class="rv-b" data-modifier>Modifier</button></div></div></header>
        <div class="rv-cols"><section><div class="rv-titre"><h2>Notes</h2><span class="rv-gris" data-etat role="status"></span></div>
            <label class="rv-champ">Avant le rendez-vous<textarea name="description" maxlength="5000" rows="5" placeholder="Points à préparer, questions à poser, documents à apporter…">${esc(e.description)}</textarea></label>
            ${apres ? `<label class="rv-champ">Pendant et après le rendez-vous<textarea name="compte_rendu" maxlength="5000" rows="9" placeholder="Ce qui a été vu, décisions, suites à donner…">${esc(e.compte_rendu)}</textarea></label>` : ''}
            ${autres.length ? `<details class="rv-envoi"><summary class="rv-b">Envoyer par messagerie</summary><div><fieldset><legend>Notes à envoyer</legend><label class="rv-case"><input type="checkbox" data-quoi="description">Avant le rendez-vous</label>${apres ? '<label class="rv-case"><input type="checkbox" data-quoi="compte_rendu">Pendant et après</label>' : ''}</fieldset>
              <fieldset><legend>À qui</legend>${autres.map((c) => `<label class="rv-case"><input type="checkbox" data-vers="${esc(c.id)}">${esc(c.nom)}</label>`).join('')}</fieldset>${e.prive ? '<p class="rv-gris">Rendez-vous privé : l’entreprise, le but et l’adresse seront visibles dans le message.</p>' : ''}
              <button type="button" class="rv-b plein" data-envoyer>Envoyer</button><p class="rv-gris" data-envoi-etat role="status"></p></div></details>` : ''}</section>
          ${complet ? `<section><div class="rv-titre"><h2>Fichiers et images</h2></div><div data-fichiers></div>
            <div class="rv-actions"><label class="rv-b plein">Ajouter des fichiers<input type="file" multiple data-ajout></label>${ctx.mobile ? '<label class="rv-b">Prendre une photo<input type="file" accept="image/*" capture="environment" data-ajout></label>' : ''}</div><p class="rv-gris" data-ajout-etat role="status"></p>
            <div class="rv-titre rv-devis-t"><h2>Devis</h2></div><div data-devis></div></section>` : ''}</div>`;
      const $ = (s) => hote.querySelector(s);
      hote.querySelectorAll('textarea').forEach((x) => { x.addEventListener('input', () => { D1.sale.add(x.name); $('[data-etat]').textContent = 'Modification…'; clearTimeout(D1.minuteur); D1.minuteur = setTimeout(enregistrer, 900); }); x.addEventListener('blur', enregistrer); });
      $('[data-modifier]').addEventListener('click', async () => { await enregistrer(); const r = await formulaire(ctx, D1.e); if (r) { ctx.change(); if (r === 'supprime') ctx.retour(); else { D1 = null; ouvrirDossier(id); } } });
      const fi = $('[data-fiche]'); if (fi) fi.addEventListener('click', () => ctx.ouvrirCrm(`tiers/fiche/${t.id}`));
      brancherEnvoi();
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
      const valeurs = {}; hote.querySelectorAll('.rv-cols textarea[name]').forEach((c) => { if (x.sale.has(c.name)) valeurs[c.name] = c.value.trim() || null; });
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
        for (const c of vers) { let ok = true; for (const m of l) { ok = await ctx.envoyer(c.dataset.vers, m); if (!ok) break; } (ok ? oui : non).push(c.parentNode.textContent.trim()); if (ok) c.checked = false; }
        b.disabled = false; etat([oui.length && `Envoyé à ${oui.join(', ')}.`, non.length && `Non envoyé à ${non.join(', ')}.`].filter(Boolean).join(' '));
      });
    }
    async function chargerFichiers() {
      const x = D1, z = hote.querySelector('[data-fichiers]'); if (!x || !z) return;
      const { data, error } = await ctx.sb.from('agenda_fichiers').select('*').eq('rdv', x.e.id).order('created_at'); if (D1 !== x) return;
      if (error) { z.innerHTML = attente(`Fichiers indisponibles : ${error.message}`); return; }
      x.fichiers = data || []; if (!x.fichiers.length) { z.innerHTML = attente('Aucun fichier. Photos de chantier, plans, documents du client : tout peut être rangé ici.'); return; }
      const liens = {}; await Promise.all(x.fichiers.map(async (f) => { const r = await ctx.sb.storage.from(ESPACE).createSignedUrl(f.chemin, 3600); if (r.data) liens[f.id] = r.data.signedUrl; })); if (D1 !== x) return;
      const image = (f) => /^image\/(png|jpe?g|gif|webp|bmp|avif)$/i.test(f.type || '');
      z.innerHTML = `<ul class="rv-fichiers">${x.fichiers.map((f) => `<li>${image(f) && liens[f.id] ? `<button type="button" class="rv-img" data-voir="${esc(f.id)}" aria-label="Agrandir ${esc(f.nom)}"><img src="${esc(liens[f.id])}" alt="${esc(f.nom)}" loading="lazy"></button>` : `<a class="rv-img" ${liens[f.id] ? `href="${esc(liens[f.id])}" target="_blank" rel="noopener"` : ''}><b>${esc((/\.([a-z0-9]{1,5})$/i.exec(f.nom) || [, 'fichier'])[1].toUpperCase())}</b></a>`}
        <span><b title="${esc(f.nom)}">${esc(f.nom)}</b><small>${taille(+f.taille || 0)}</small></span><button type="button" class="rv-x" data-retirer="${esc(f.id)}" aria-label="Supprimer ${esc(f.nom)}">×</button></li>`).join('')}</ul>`;
      z.querySelectorAll('[data-voir]').forEach((b) => b.addEventListener('click', () => { const f = x.fichiers.find((y) => y.id === b.dataset.voir); const d = document.createElement('dialog'); d.className = 'rv-dlg rv rv-photo'; d.innerHTML = `<img src="${esc(liens[f.id])}" alt="${esc(f.nom)}"><button type="button" class="rv-b">Fermer</button>`; d.addEventListener('click', () => d.close()); d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal(); }));
      z.querySelectorAll('[data-retirer]').forEach((b) => b.addEventListener('click', async () => { const f = x.fichiers.find((y) => y.id === b.dataset.retirer); if (!window.confirm(`Supprimer « ${f.nom} » ?`)) return;
        const r = await ctx.sb.storage.from(ESPACE).remove([f.chemin]); const r2 = r.error ? r : await ctx.sb.from('agenda_fichiers').delete().eq('id', f.id); if (r2.error) ctx.notifier('Non supprimé : ' + r2.error.message); chargerFichiers(); }));
    }
    async function ajouter(l) {
      const x = D1; const etat = (t) => { const z = D1 === x && hote.querySelector('[data-ajout-etat]'); if (z) z.textContent = t; else if (t) ctx.notifier(t); }; const rates = []; let n = 0;
      for (const f of l) {
        n += 1; if (f.size > MAX_FICHIER) { rates.push(`« ${f.name} » dépasse 50 Mo.`); continue; } etat(`Envoi ${n} sur ${l.length} : ${f.name}`);
        const propre = f.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9._-]+/g, '_').slice(-80) || 'fichier'; const chemin = `${x.e.id}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${propre}`;
        const r = await ctx.sb.storage.from(ESPACE).upload(chemin, f, { upsert: false, contentType: f.type || 'application/octet-stream' });
        if (r.error) { rates.push(`« ${f.name} » non envoyé : ${r.error.message}`); continue; }
        const r2 = await ctx.sb.from('agenda_fichiers').insert({ rdv: x.e.id, chemin, nom: f.name.slice(-200), type: f.type || null, taille: f.size });
        if (r2.error) { await ctx.sb.storage.from(ESPACE).remove([chemin]); rates.push(`« ${f.name} » non enregistré : ${r2.error.message}`); }
      }
      etat(rates.join(' ')); if (D1 === x) chargerFichiers();
    }
    function dessinerDevis() {
      const z = hote.querySelector('[data-devis]'), db = ctx.crm(), e = D1 && D1.e; if (!z || !e) return;
      if (!db) { z.innerHTML = attente('Les devis ne sont pas encore chargés, ou votre compte n’a pas accès au CRM.'); return; }
      if (!e.tiers) { z.innerHTML = attente('Choisissez d’abord l’entreprise avec « Modifier » pour lier un de ses devis.'); return; }
      const NOMS = { brouillon: 'Brouillon', ouvert: 'En attente du client', signee: 'Accepté', facturee: 'Facturé', non_signee: 'Refusé' };
      const l = (db.propositions || []).filter((d) => d.tiers === e.tiers).sort((a, b) => String(b.date).localeCompare(String(a.date))); const d = l.find((y) => y.id === e.devis);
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
      hote.querySelectorAll('.rv-cols textarea[name]').forEach((c) => { if (!x.sale.has(c.name) && document.activeElement !== c && c.value.trim() !== (data[c.name] || '')) c.value = data[c.name] || ''; });
      x.e = data; if (!hote.querySelector('[data-devis]')?.contains(document.activeElement)) dessinerDevis(); chargerFichiers();
    }
    function quitter() { enregistrer(); fermerCarte(); if (D1) clearTimeout(D1.minuteur); D1 = null; ecran = null; }
    const planifierClient = (id) => { const db = ctx.crm(), t = db && (db.tiers || []).find((x) => x.id === id); if (t) planifier({ t }); };
    return { afficher, planifierClient, relire: () => (ecran === 'dossier' ? relire() : ecran ? afficher(ecran) : null), quitter, detruire() { quitter(); detruit = true; } };
  }

  window.FMDRdv = { monter, formulaire, demarrer(o) { G = o; }, devisAccepte, direEnvoi, _: { proches, situer, position, lignesCsv, messagesNotes } };
})();
