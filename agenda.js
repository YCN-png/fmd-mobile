// FMD — module Agenda : un agenda personnel par utilisateur (table public.agenda, voir supabase/agenda.sql).
// Chacun voit et modifie SON agenda ; les administrateurs voient et modifient tous les agendas.
// 23 nov. 2026 (supabase/agenda-prive.sql) : chacun voit aussi les créneaux de ses collègues (lecture seule) ; un événement
// « Privé » apparaît aux autres « Occupé », sans titre, lieu ni notes (administrateurs compris).
// Ces règles sont appliquées par la base (RLS) : l'écran ne fait que proposer ce qui est autorisé.
// 24 déc. 2026 (D.A. V4) : Accueil, Carte et dossiers de rendez-vous dans js/agenda-rdv.js, partagé avec FMD Mobile.
// Utilisé par js/app.js : window.FMDAgenda.monter(conteneur, { sb, moi: { id, nom }, admin, notifier, esc }).
(function () {
  'use strict';

  const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  const COULEURS = [
    { id: 'rg', nom: 'Rose gold', c: '#C9987D' },
    { id: 'vert', nom: 'Vert', c: '#86c39f' },
    { id: 'bleu', nom: 'Bleu', c: '#7fa7d9' },
    { id: 'ambre', nom: 'Ambre', c: '#e0b45c' },
    { id: 'rouge', nom: 'Rouge', c: '#e8806d' },
  ];
  const couleur = (id) => (COULEURS.find((x) => x.id === id) || COULEURS[0]).c;
  const pad = (n) => String(n).padStart(2, '0');
  const jourISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const heure = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const debutJour = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const ajouterJours = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const lundi = (d) => ajouterJours(debutJour(d), -((d.getDay() + 6) % 7));
  const memeJour = (a, b) => jourISO(a) === jourISO(b);
  const depuisChamps = (date, h) => {
    const [y, m, j] = date.split('-').map(Number);
    const [hh, mm] = (h || '00:00').split(':').map(Number);
    return new Date(y, m - 1, j, hh, mm);
  };
  const lire = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const fmt = (d, o) => d.toLocaleDateString('fr-FR', o);

  function monter(conteneur, ctx) {
    const { sb, moi, admin, notifier, esc } = ctx;
    const VUES = [['accueil', 'Accueil'], ['jour', 'Jour'], ['semaine', 'Semaine'], ['mois', 'Mois'], ['carte', 'Carte']];
    let vue = 'accueil', dossier = null; // dossier = rendez-vous ouvert, par-dessus la vue
    let ref = new Date();
    // Ouverture depuis Mon espace › Ma journée (js/journee.js) : vue « Jour » du jour demandé, une seule fois.
    { const j = lire('fmd-agenda-ouvrir-jour'); if (j) { try { localStorage.removeItem('fmd-agenda-ouvrir-jour'); } catch { /* ignoré */ } const d = new Date(`${j}T12:00:00`); if (!isNaN(d)) { ref = d; vue = 'jour'; } } }
    let proprietaire = moi.id;   // ou l'id d'un autre utilisateur, ou 'tous' (administrateurs)
    let evenements = [];
    let taches = [];             // tâches datées de la période (module Tâches, js/taches.js)
    const T = ctx.taches && window.FMDTaches ? window.FMDTaches : null;
    const ctxT = { sb, moi, admin, notifier, esc };
    let utilisateurs = [];       // liste des comptes validés (choix « Agenda de »)
    // Événements privés + agendas des collègues (supabase/agenda-prive.sql, 23 nov. 2026) : actif quand la fonction
    // agenda_voir existe dans la base (null = pas encore vérifié). Sinon : ancien fonctionnement (son agenda ; admins : tous).
    let partage = null;
    const peutModifier = (e) => !e || (!e.masque && (e.proprietaire === moi.id || admin));
    let canal = null;
    let detruit = false;
    let attente = null;
    let garderDefilement = null; // position dans les 24 h, gardée quand l'agenda se relit sans changement de vue

    const nomDe = (id) => (id === moi.id ? moi.nom : ((utilisateurs.find((u) => u.id === id) || {}).nom || 'Utilisateur'));
    const initiales = (id) => nomDe(id).split(/\s+/).map((m) => m.charAt(0)).join('').slice(0, 2).toUpperCase();
    const tous = () => proprietaire === 'tous';

    function periode() {
      if (vue !== 'mois') { // Jour : toute la semaine est lue, on passe d'un jour à l'autre par la bande du haut
        const a = lundi(ref); return [a, ajouterJours(a, 7)]; }
      const a = lundi(new Date(ref.getFullYear(), ref.getMonth(), 1));
      return [a, ajouterJours(a, 42)];
    }
    const duJour = (d) => {
      const a = debutJour(d), b = ajouterJours(a, 1);
      return evenements.filter((e) => new Date(e.debut) < b && (new Date(e.fin) > a || new Date(e.debut) >= a))
        .sort((x, y) => (y.journee - x.journee) || (new Date(x.debut) - new Date(y.debut)));
    };

    // ---------- Squelette ----------
    conteneur.innerHTML = `
      <header class="entete agenda-entete">
        <div class="ag-titre">
          <button type="button" class="btn btn-ligne" id="ag-retour" hidden>‹ Retour</button>
          <h2>Agenda</h2>
          <label class="ag-qui" ${admin ? '' : 'hidden'}><span class="discret">Agenda de</span><select id="ag-qui"></select></label>
          <span class="discret ag-aide" ${admin ? 'hidden' : ''}>Votre agenda personnel : vous seul le voyez (et les administrateurs de FMD).</span>
        </div>
        <div class="ag-outils">
          <div class="ag-nav">
            <button type="button" class="btn btn-ligne petit" data-nav="-1" title="Précédent" aria-label="Précédent">‹</button>
            <button type="button" class="btn btn-ligne petit" data-nav="0">Aujourd’hui</button>
            <button type="button" class="btn btn-ligne petit" data-nav="1" title="Suivant" aria-label="Suivant">›</button>
            <strong id="ag-periode"></strong>
          </div>
          <div class="onglets ag-vues">
            ${VUES.map(([k, t]) => `<button type="button" data-vue="${k}">${t}</button>`).join('')}
          </div>
          <button type="button" class="btn btn-metal" id="ag-nouveau">Nouveau rendez-vous</button>
          ${T ? '<button type="button" class="btn btn-ligne" id="ag-nouvelle-tache">Nouvelle tâche</button>' : ''}
        </div>
      </header>
      <div id="ag-rdv" hidden></div>
      <div class="agenda-corps">
        <section class="carte ag-calendrier" id="ag-grille"><div class="vide">Chargement…</div></section>
        <aside class="carte ag-avenir"><h2>À venir</h2><div id="ag-avenir"><div class="vide">Chargement…</div></div></aside>
      </div>`;
    conteneur.classList.add('ag-v4');
    const $ = (s) => conteneur.querySelector(s);

    // ---------- Accueil, Carte et dossiers (js/agenda-rdv.js) ----------
    // Le CRM (clients, logos, devis) n'est lu que si le compte y a droit et une fois la version du serveur arrivée.
    const D = window.FMDERP, N = window.FMDERPNuage; let copieCrm = null;
    const ouvrirDossier = (id) => { dossier = id; charger(); conteneur.scrollTop = 0; };
    const ctxR = { sb, moi, admin, notifier,
      crm: () => (ctx.crm && D && (!N || N.pret) ? copieCrm || (copieCrm = D.charger()) : null),
      collegues: () => utilisateurs.filter((u) => u.id !== moi.id && u.actif),
      envoyer: (id, texte, lien) => (window.FMDMessagerie ? window.FMDMessagerie.envoyerA(id, texte, lien) : Promise.resolve(false)),
      async signerDevis(id) { const db = D.charger(); const d = (db.propositions || []).find((x) => x.id === id); if (!d) throw new Error('devis introuvable dans le CRM.'); if (d.etat === 'ouvert') { D.signerProposition(db, d); D.sauver(db); } copieCrm = null; return d; },
      qui: () => proprietaire, ouvrirDossier, retour: () => { dossier = null; charger(); }, ouvrirCrm: ctx.crm ? ctx.ouvrirCrm : null,
      allerVue: (v) => { vue = v; dossier = null; ref = new Date(); charger(); conteneur.scrollTop = 0; }, planifier: (d) => ouvrirFormulaire(d), change: () => {} }; // la base prévient (Realtime)
    const rdv = window.FMDRdv.monter($('#ag-rdv'), ctxR);
    async function ouvrirFormulaire(d) { const r = await window.FMDRdv.formulaire(ctxR, null, { proprietaire: tous() ? moi.id : proprietaire, ...d }); if (r && !detruit) { if (['jour', 'semaine', 'mois'].includes(vue)) ref = new Date(r.debut); charger(); } }
    // Clic sur un événement : son dossier ; celui d'un collègue reste en lecture. Sans événement : nouveau rendez-vous.
    function ouvrirFiche(e, jour) { if (!e) return ouvrirFormulaire({ quand: jour }); if (peutModifier(e)) return ouvrirDossier(e.id); const f = document.getElementById('fenetre'); if (f) ouvrirLecture(e, f); }
    let offMaj = null; if (ctx.crm && N) { if (N.surMaj) offMaj = N.surMaj(() => { copieCrm = null; if (!detruit) rdv.relire(); }); if (!N.pret) N.attendrePret().then(() => { if (!detruit) rdv.relire(); }); }
    $('#ag-retour').addEventListener('click', ctxR.retour);

    conteneur.querySelectorAll('[data-nav]').forEach((b) => b.addEventListener('click', () => {
      const n = Number(b.dataset.nav);
      if (n === 0) ref = new Date();
      else if (vue === 'jour') ref = ajouterJours(ref, n);
      else if (vue === 'semaine') ref = ajouterJours(ref, 7 * n);
      else ref = new Date(ref.getFullYear(), ref.getMonth() + n, 1);
      charger();
    }));
    conteneur.querySelectorAll('[data-vue]').forEach((b) => b.addEventListener('click', () => {
      vue = b.dataset.vue; dossier = null; charger();
    }));
    $('#ag-nouveau').addEventListener('click', () => { const d = vue === 'jour' && !memeJour(ref, new Date()) ? new Date(ref) : new Date(); d.setHours(d.getHours() + 1, 0, 0, 0); ouvrirFiche(null, d); });
    if (T) $('#ag-nouvelle-tache').addEventListener('click', () => T.ouvrirFiche(ctxT, null,
      { date: jourISO(vue === 'jour' ? ref : new Date()), pour: tous() ? moi.id : proprietaire }, charger));
    const tachesDuJour = (d) => taches.filter((t) => t.date_prevue === jourISO(d));
    let prevuesParJour = {};
    const prevuesDuJour = (d) => prevuesParJour[jourISO(d)] || [];
    const pucePrevue = (s) => `<button type="button" class="ag-puce ag-puce-tache prevue" data-prevue title="Tâche répétée : ${esc(T.resume(s))}">↻ ${esc(s.titre)}</button>`;
    const lignePrevue = (s) => `<div class="tache prevue" data-prevue title="${esc(T.resume(s))}"><span class="serie-ico">↻</span><span class="tache-texte"><span class="tache-titre">${esc(s.titre)}</span><span class="discret">prévue${s.heure ? ' · ' + s.heure.slice(0, 5) : ''}</span></span></div>`;
    const puceTache = (t) => `<button type="button" class="ag-puce ag-puce-tache ${t.fait ? 'faite' : ''}" data-tache-id="${esc(t.id)}" title="Tâche : ${esc(t.titre)}">
      <span class="mini-coche">${t.fait ? '✓' : ''}</span>${t.heure ? `<b>${t.heure.slice(0, 5)}</b> ` : ''}${esc(t.titre)}</button>`;

    // ---------- Données ----------
    function relireSurPlace() { const d = conteneur.querySelector('.ag-h-defile'); garderDefilement = d ? d.scrollTop : null; return charger(); }
    async function charger() {
      dessinerEntete();
      if (dossier) return rdv.afficher('dossier', dossier);
      if (vue === 'accueil' || vue === 'carte') return rdv.afficher(vue);
      rdv.quitter();
      const [a, b] = periode();
      const q = lireEvenements(a, b);
      let qt = null;
      if (T) {
        qt = sb.from('taches').select('*').gte('date_prevue', jourISO(a)).lt('date_prevue', jourISO(b));
        if (!tous()) qt = qt.eq('pour', proprietaire);
      }
      let qs = null;
      if (T) {
        qs = sb.from('taches_series').select('*').eq('actif', true);
        if (!tous()) qs = qs.eq('pour', proprietaire);
      }
      const [{ data, error }, rt, rs] = await Promise.all([q, qt || Promise.resolve({ data: [] }), qs || Promise.resolve({ data: [] })]);
      // Tâches répétées : jours à venir pas encore créés, affichés en « prévu »
      prevuesParJour = {};
      for (const s of (rs && rs.data) || []) {
        for (const j of T.prevues(s, a, b)) (prevuesParJour[j] = prevuesParJour[j] || []).push(s);
      }
      if (detruit) return;
      if (error) {
        $('#ag-grille').innerHTML = `<div class="vide">Agenda indisponible : ${esc(error.message)}</div>`;
        return;
      }
      if (dossier || vue === 'accueil' || vue === 'carte') return; // écran changé pendant la lecture
      evenements = data;
      taches = (rt && rt.data) || [];
      if (vue === 'mois') dessinerMois(); else dessinerHeures();
      chargerAVenir();
    }

    // Événements de la période : fonction agenda_voir (créneaux des collègues, privés masqués) ou table (ancien fonctionnement)
    async function lireEvenements(a, b, limite) {
      if (partage !== false) {
        const r = await sb.rpc('agenda_voir', { p_debut: a.toISOString(), p_fin: b.toISOString(), p_qui: tous() ? null : proprietaire });
        if (!r.error) { if (partage !== true) { partage = true; majEntete(); } return { data: limite ? (r.data || []).slice(0, limite) : r.data || [], error: null }; }
        if (partage === true) return r;
        partage = false; majEntete(); // fonction absente : SQL agenda-prive.sql pas encore exécuté
      }
      let q = sb.from('agenda').select('*').lt('debut', b.toISOString()).gte('fin', a.toISOString()).order('debut');
      if (!tous()) q = q.eq('proprietaire', proprietaire);
      if (limite) q = q.limit(limite);
      return q;
    }
    function majEntete() {
      const voirAutres = admin || partage === true;
      const l = $('.ag-qui'), aide = $('.ag-aide');
      if (l) l.hidden = !voirAutres;
      if (aide) { aide.hidden = admin; aide.textContent = partage ? 'Vos collègues voient vos créneaux ; un événement « Privé » leur apparaît « Occupé », sans son intitulé.' : 'Votre agenda personnel : vous seul le voyez (et les administrateurs de FMD).'; }
    }
    async function chargerAVenir() {
      const maintenant = new Date();
      const { data, error } = await lireEvenements(maintenant, new Date(maintenant.getTime() + 366 * 864e5), 8);
      if (detruit) return;
      const zone = $('#ag-avenir');
      if (error) { zone.innerHTML = `<div class="vide">${esc(error.message)}</div>`; return; }
      const auj = new Date(), demain = ajouterJours(auj, 1);
      zone.innerHTML = data.length ? data.map((e) => {
        const d = new Date(e.debut);
        const jour = memeJour(d, auj) ? 'Aujourd’hui' : memeJour(d, demain) ? 'Demain' : fmt(d, { weekday: 'short', day: 'numeric', month: 'short' });
        return `<button type="button" class="ag-ligne" data-id="${esc(e.id)}" style="--c:${couleur(e.couleur)}">
          <span class="ag-quand">${esc(jour)}${e.journee ? '' : ' · ' + heure(d)}</span>
          <span class="ag-quoi">${titreDe(e)}</span>
          ${e.lieu || tous() ? `<span class="discret">${tous() ? esc(nomDe(e.proprietaire)) : ''}${tous() && e.lieu ? ' · ' : ''}${esc(e.lieu || '')}</span>` : ''}
        </button>`;
      }).join('') : '<div class="vide">Rien de prévu.</div>';
      zone.querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', () => {
        const e = data.find((x) => x.id === b.dataset.id); if (e) ouvrirFiche(e);
      }));
    }

    function dessinerEntete() {
      conteneur.querySelectorAll('[data-vue]').forEach((b) => b.classList.toggle('actif', !dossier && b.dataset.vue === vue));
      const ecranRdv = !!dossier || vue === 'accueil' || vue === 'carte';
      $('#ag-rdv').hidden = !ecranRdv; $('.agenda-corps').hidden = ecranRdv; $('.ag-nav').hidden = ecranRdv; $('#ag-retour').hidden = !dossier; if (ecranRdv) return;
      // Semaine : toute la largeur pour les 7 colonnes (la colonne « À venir » est masquée).
      $('.agenda-corps').classList.toggle('pleine-largeur', vue === 'semaine');
      const [a] = periode();
      $('#ag-periode').textContent = vue === 'mois'
        ? fmt(ref, { month: 'long', year: 'numeric' })
        : vue === 'jour' ? fmt(ref, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
        : `${fmt(a, { day: 'numeric', month: 'short' })} – ${fmt(ajouterJours(a, 6), { day: 'numeric', month: 'short', year: 'numeric' })}`;
    }

    // Titre affiché : cadenas pour un événement privé ; « Occupé » (sans intitulé) pour celui d'un collègue
    const titreDe = (e) => `${e.prive ? '<span class="ag-cadenas" title="Privé">🔒</span> ' : ''}${esc(e.titre)}`;
    const puce = (e) => `<button type="button" class="ag-puce ${e.journee ? 'journee' : ''}${e.masque ? ' masque' : ''}" data-id="${esc(e.id)}" style="--c:${e.masque ? '#8d8580' : couleur(e.couleur)}"
      title="${esc(e.masque ? `Occupé (${nomDe(e.proprietaire)})` : e.titre)}">${e.journee ? '' : `<b>${heure(new Date(e.debut))}</b> `}${titreDe(e)}${tous() ? ` <i>${esc(initiales(e.proprietaire))}</i>` : ''}</button>`;

    function brancherGrille(zone) {
      zone.querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const e = evenements.find((x) => x.id === b.dataset.id); if (e) ouvrirFiche(e);
      }));
      zone.querySelectorAll('[data-plus]').forEach((b) => b.addEventListener('click', (ev) => {
        ev.stopPropagation(); ref = depuisChamps(b.dataset.plus); vue = 'jour'; charger();
      }));
      // Semaine : clic sur l'en-tête d'un jour = ce jour heure par heure.
      zone.querySelectorAll('[data-voir-jour]').forEach((b) => b.addEventListener('click', (ev) => {
        ev.stopPropagation(); ref = depuisChamps(b.dataset.voirJour); vue = 'jour'; charger();
      }));
      // Jour, Semaine : clic sur une demi-heure libre = nouvel événement à cette heure.
      zone.querySelectorAll('[data-creneau]').forEach((c) => c.addEventListener('click', () => ouvrirFiche(null, depuisChamps(c.dataset.creneauJour, c.dataset.creneau))));
      zone.querySelectorAll('[data-jour]').forEach((c) => c.addEventListener('click', () => ouvrirFiche(null, depuisChamps(c.dataset.jour, '09:00'))));
      if (T) { // tâches : puce (Mois) = ouvrir ; ligne (Semaine / Jour) = cocher ou ouvrir
        zone.querySelectorAll('[data-tache-id]').forEach((b) => b.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const t = taches.find((x) => x.id === b.dataset.tacheId); if (t) T.ouvrirFiche(ctxT, t, null, charger);
        }));
        T.brancherListe(zone, taches, ctxT, relireSurPlace);
        zone.querySelectorAll('[data-prevue]').forEach((el) => el.addEventListener('click', (ev) => {
          ev.stopPropagation(); notifier('Tâche répétée : elle apparaîtra dans vos tâches la veille du jour prévu.');
        }));
        zone.querySelectorAll('.tache').forEach((el) => el.addEventListener('click', (ev) => ev.stopPropagation()));
      }
    }

    function dessinerMois() {
      const [a] = periode();
      const auj = new Date();
      let cases = '';
      for (let i = 0; i < 42; i++) {
        const d = ajouterJours(a, i);
        const elements = [...duJour(d).map(puce), ...(T ? tachesDuJour(d).map(puceTache) : []), ...(T ? prevuesDuJour(d).map(pucePrevue) : [])];
        cases += `<div class="ag-case ${d.getMonth() !== ref.getMonth() ? 'hors' : ''} ${memeJour(d, auj) ? 'aujourdhui' : ''}" data-jour="${jourISO(d)}" title="Ajouter un événement le ${fmt(d, { day: 'numeric', month: 'long' })}">
          <span class="ag-num">${d.getDate()}</span>
          ${elements.slice(0, 3).join('')}
          ${elements.length > 3 ? `<button type="button" class="ag-plus" data-plus="${jourISO(d)}">+ ${elements.length - 3} autre${elements.length > 4 ? 's' : ''}</button>` : ''}
        </div>`;
      }
      const zone = $('#ag-grille');
      zone.innerHTML = `<div class="ag-mois"><div class="ag-entetes">${JOURS.map((j) => `<div>${j}</div>`).join('')}</div><div class="ag-cases">${cases}</div></div>`;
      brancherGrille(zone);
    }

    // Jour et Semaine : grille heure par heure sur 24 h, disposition de Samsung Agenda (24 déc. 2026, demande de l'utilisateur).
    // Heures à gauche, une colonne par jour, rendez-vous en blocs pleins placés à leur heure (côte à côte s'ils se
    // chevauchent), bande « Journée » et tâches au-dessus, trait de l'heure actuelle. En Jour : bande des 7 jours de la semaine.
    const PX_MIN = 1; // 60 px par heure
    const enTete = (d, choisi) => `<button type="button" class="ag-tete-jour${memeJour(d, new Date()) ? ' aujourdhui' : ''}${choisi ? ' choisi' : ''}" data-voir-jour="${jourISO(d)}" title="Voir le ${esc(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }))}"${choisi ? ' aria-current="date"' : ''}>
      <span>${JOURS[(d.getDay() + 6) % 7]}</span><strong>${d.getDate()}</strong></button>`;
    function blocsDuJour(a) {
      const b = ajouterJours(a, 1);
      const evs = duJour(a);
      const enJournee = (e) => e.journee || (new Date(e.debut) <= a && new Date(e.fin) >= b);
      const items = evs.filter((e) => !enJournee(e)).map((e) => {
        const s = Math.max(0, (new Date(e.debut) - a) / 60000);
        const f = Math.min(1440, Math.max(s + 25, (new Date(e.fin) - a) / 60000));
        return { e, s, f };
      }).sort((x, y) => x.s - y.s || y.f - x.f);
      // Chevauchements : chaque groupe d'événements qui se touchent est réparti en colonnes.
      let groupe = [], finGroupe = -1;
      const placer = () => {
        const cols = [];
        for (const it of groupe) {
          let c = cols.findIndex((fin) => fin <= it.s);
          if (c < 0) { c = cols.length; cols.push(0); }
          cols[c] = it.f; it.col = c;
        }
        groupe.forEach((it) => { it.n = cols.length; });
      };
      for (const it of items) {
        if (groupe.length && it.s >= finGroupe) { placer(); groupe = []; finGroupe = -1; }
        groupe.push(it); finGroupe = Math.max(finGroupe, it.f);
      }
      if (groupe.length) placer();
      return { journee: evs.filter(enJournee), items };
    }
    function dessinerHeures() {
      const semaine = vue === 'semaine';
      const jours = semaine ? Array.from({ length: 7 }, (_, i) => ajouterJours(lundi(ref), i)) : [debutJour(ref)];
      const donnees = jours.map(blocsDuJour);
      const maintenant = new Date();
      const minMaintenant = jours.some((d) => memeJour(d, maintenant)) ? (maintenant - debutJour(maintenant)) / 60000 : null;
      const heures = Array.from({ length: 24 }, (_, h) => `<div class="ag-h-lib" style="top:${h * 60 * PX_MIN}px">${h ? `${pad(h)}:00` : ''}</div>`).join('');
      const colonnes = jours.map((a, i) => {
        let creneaux = '';
        for (let h = 0; h < 24; h++) for (const m of [0, 30]) creneaux += `<button type="button" class="ag-creneau ${m ? 'demi' : ''}" ${semaine ? 'tabindex="-1" ' : ''}data-creneau="${pad(h)}:${pad(m)}" data-creneau-jour="${jourISO(a)}" style="top:${(h * 60 + m) * PX_MIN}px" title="Ajouter un événement à ${pad(h)}:${pad(m)}" aria-label="Ajouter le ${esc(fmt(a, { day: 'numeric', month: 'long' }))} à ${pad(h)}:${pad(m)}"></button>`;
        return `<div class="ag-h-col${semaine && memeJour(a, maintenant) ? ' aujourdhui' : ''}">
          ${creneaux}
          ${donnees[i].items.map(({ e, s, f, col, n }) => `
            <button type="button" class="ag-bloc ${f - s < 50 ? 'court' : ''}${e.masque ? ' masque' : ''}" data-id="${esc(e.id)}" title="${esc(e.masque ? `Occupé (${nomDe(e.proprietaire)})` : e.titre)}" style="--c:${couleur(e.couleur)};top:${s * PX_MIN}px;height:${(f - s) * PX_MIN - 2}px;left:calc(${(col / n) * 100}% + 2px);width:calc(${100 / n}% - 4px)">
              <span class="ag-quoi">${titreDe(e)}</span>
              <span class="ag-heure">${heure(new Date(e.debut))} – ${heure(new Date(e.fin))}</span>
              ${e.lieu ? `<span class="ag-ou">${esc(e.lieu)}</span>` : ''}
              ${tous() ? `<span class="ag-ou">${esc(nomDe(e.proprietaire))}</span>` : ''}
            </button>`).join('')}
          ${memeJour(a, maintenant) ? `<div class="ag-maintenant" style="top:${minMaintenant * PX_MIN}px" title="Maintenant"></div>` : ''}
        </div>`;
      }).join('');
      const enHaut = jours.map((a, i) => [
        ...donnees[i].journee.map(puce),
        ...(T ? tachesDuJour(a).sort((x, y) => String(x.heure || '99').localeCompare(String(y.heure || '99'))).map((t) => T.ligne(t, ctxT, { compact: true })) : []),
        ...(T ? prevuesDuJour(a).map(lignePrevue) : [])].join(''));
      const zone = $('#ag-grille');
      zone.innerHTML = `
        ${semaine ? '' : `<div class="ag-bande">${Array.from({ length: 7 }, (_, i) => ajouterJours(lundi(ref), i)).map((d) => enTete(d, memeJour(d, ref))).join('')}</div>`}
        <div class="ag-h-defile" style="--n:${jours.length}">
          <div class="ag-h-haut">
            ${semaine ? `<div class="ag-h-ligne"><span></span>${jours.map((d) => enTete(d)).join('')}</div>` : ''}
            ${enHaut.some(Boolean) ? `<div class="ag-h-ligne ag-h-journee"><span>Journée</span>${enHaut.map((h) => `<div>${h}</div>`).join('')}</div>` : ''}
          </div>
          <div class="ag-h-ligne ag-h-corps" style="height:${1440 * PX_MIN}px"><div class="ag-h-heures">${heures}</div>${colonnes}</div>
        </div>`;
      brancherGrille(zone);
      // Ouverture vers 7 h (ou une heure avant maintenant, aujourd'hui)
      const defile = zone.querySelector('.ag-h-defile');
      const premier = Math.min(7 * 60, ...donnees.flatMap((d) => d.items.map((x) => x.s)));
      const position = garderDefilement === null ? (minMaintenant !== null ? Math.max(0, minMaintenant - 60) : premier) * PX_MIN : garderDefilement;
      garderDefilement = null;
      defile.scrollTop = position;
    }

    // Événement d'un collègue (pas modifiable) : créneau seul s'il est privé, sinon le détail en lecture
    function ouvrirLecture(e, f) {
      f.innerHTML = `<div class="boite boite-fiche">
        <h2 id="fenetre-titre">${e.masque ? '🔒 Occupé' : esc(e.titre)}</h2>
        <p class="discret" style="margin:4px 0 14px">Agenda de ${esc(nomDe(e.proprietaire))}</p>
        <p><b>${esc(quandTexte(e))}</b></p>
        ${e.masque ? '<p class="discret">Événement privé : seul son propriétaire en voit l’intitulé.</p>' : `${e.lieu ? `<p>⌂ ${esc(e.lieu)}</p>` : ''}${e.description ? `<p class="discret" style="white-space:pre-wrap">${esc(e.description)}</p>` : ''}`}
        <div class="actions-maj"><button class="btn btn-ligne" type="button" data-fermer>Fermer</button></div></div>`;
      f.hidden = false;
      const fermer = () => { f.hidden = true; f.innerHTML = ''; document.removeEventListener('keydown', echap); };
      const echap = (ev) => { if (ev.key === 'Escape') fermer(); };
      document.addEventListener('keydown', echap);
      f.onclick = (ev) => { if (ev.target === f) fermer(); };
      f.querySelector('[data-fermer]').addEventListener('click', fermer);
    }

    // ---------- Choix de l'agenda affiché (administrateurs ; tout le monde quand agenda-prive.sql est exécuté) ----------
    async function chargerUtilisateurs() {
      const { data } = await sb.from('profils').select('id, nom, prenom, nom_famille, email, statut, actif').eq('statut', 'valide');
      if (detruit) return;
      utilisateurs = (data || []).map((p) => ({ id: p.id, actif: p.actif !== false, nom: p.nom || `${p.prenom || ''} ${p.nom_famille || ''}`.trim() || p.email }))
        .sort((x, y) => x.nom.localeCompare(y.nom, 'fr'));
      const sel = $('#ag-qui');
      sel.innerHTML = `<option value="${esc(moi.id)}">Moi (${esc(moi.nom)})</option>
        ${utilisateurs.filter((u) => u.id !== moi.id).map((u) => `<option value="${esc(u.id)}">${esc(u.nom)}</option>`).join('')}
        <option value="tous">Tous les agendas</option>`;
      sel.value = proprietaire;
      sel.addEventListener('change', () => { proprietaire = sel.value; dossier = null; charger(); });
      majEntete();
    }

    // ---------- Direct : modifications faites ailleurs (autre PC, administrateur) ----------
    const relire = () => { clearTimeout(attente); attente = setTimeout(() => { if (!detruit) relireSurPlace(); }, 300); };
    canal = sb.channel('agenda-direct')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'agenda' }, relire);
    if (T) canal = canal.on('postgres_changes', { event: '*', schema: 'public', table: 'taches' }, relire);
    canal = canal.subscribe();
    if (T) { T.utilisateurs(sb); T.generer(sb).then((n) => { if (n && !detruit) charger(); }); } // noms des collègues ; tâches répétées du jour

    chargerUtilisateurs().then(async () => {
      if (detruit) return; await charger();
      // Bouton « Prendre rendez-vous » d'une fiche client (js/erp-tiers.js) : formulaire rempli, une seule fois.
      const id = lire('fmd-agenda-client'); if (!id) return; try { localStorage.removeItem('fmd-agenda-client'); } catch { /* ignoré */ }
      if (N && !N.pret) await N.attendrePret(); if (!detruit) rdv.planifierClient(id);
    });

    return {
      detruire() {
        detruit = true; rdv.detruire(); if (offMaj) offMaj();
        clearTimeout(attente);
        if (canal) sb.removeChannel(canal);
      },
    };
  }

  window.FMDAgenda = { monter };
})();
