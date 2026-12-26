// FMD — Module « Notes » (Organisation, juste au-dessus de Messagerie) — 2 déc. 2026, FMD 0.4.184.
// Demande : « un module Note dans Organisation juste au-dessus de Messagerie ; j'ai déjà une note partagée, je veux que tu
// la déplaces. Un endroit où on met des notes triées par journée, possibilité de les partager aux autres, un vrai endroit
// d'échange avec tableau de bord, bien visuel, comme la version web tablette ».
// Remplace le « Bloc-notes partagé » de Mon espace (même table `notes`, complétée par supabase/notes.sql : titre, jour,
// couleur, épinglée, partage prive / equipe / choix + partage_avec ; réponses dans `notes_reponses`).
// Tableau de bord (chiffres) → note rapide → notes rangées par jour (cartes) + colonne : calendrier, épinglées, échanges.
// Clic sur une note → fiche : modifier (auteur), partager, épingler, supprimer ; échange (réponses) pour tous ceux qui la voient.
// API : window.FMDNotes = { monter(zone, ctx) } ; ctx = { sb, moi, notifier, esc }. localStorage `fmd-notes-ouvrir` = id
// d'une note à ouvrir (notification « note partagée » / « réponse »), lu une fois.
(function () {
  'use strict';
  const pad = (n) => String(n).padStart(2, '0');
  const jourISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const depuisISO = (s) => { const [y, m, j] = String(s).split('-').map(Number); return new Date(y, m - 1, j); };
  const lire = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const ecrire = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignoré */ } };
  const COUL = { rg: '#C9987D', vert: '#86c39f', bleu: '#7fa7d9', ambre: '#e0b45c', rouge: '#e8806d', violet: '#b48ad6' };
  const NOM_COUL = { rg: 'Rose gold', vert: 'Vert', bleu: 'Bleu', ambre: 'Ambre', rouge: 'Rouge', violet: 'Violet' };
  const PARTAGE = { equipe: 'Toute l’équipe', prive: 'Privée', choix: 'Partagée' };
  const heure = (v) => { const d = new Date(v); return isNaN(d) ? '' : `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const libJour = (iso) => {
    const auj = jourISO(new Date()); const hier = jourISO(new Date(Date.now() - 864e5));
    const t = depuisISO(iso).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: depuisISO(iso).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
    return iso === auj ? `Aujourd’hui · ${t}` : iso === hier ? `Hier · ${t}` : t.charAt(0).toUpperCase() + t.slice(1);
  };
  const initiale = (n) => String(n || '?').trim().charAt(0).toUpperCase() || '?';
  const MANQUE = /column|does not exist|schema cache|PGRST20/i; // supabase/notes.sql pas encore exécuté

  function monter(zone, ctx) {
    const { sb, moi, notifier, esc } = ctx;
    let notes = [], reponses = [], users = [], sansReponses = false, baseAncienne = false;
    let vue = ['toutes', 'moi', 'avec', 'equipe', 'epinglees'].includes(lire('fmd-notes-vue')) ? lire('fmd-notes-vue') : 'toutes';
    let jourFiltre = null, recherche = '', mois = new Date();
    let detruit = false, minuteur = null, canal = null, ficheOuverte = null;
    const cleVu = `fmd-notes-vu-${moi.id}`;
    const vuAvant = lire(cleVu) || '';
    ecrire(cleVu, new Date().toISOString());

    const nomDe = (id, repli) => (users.find((u) => u.id === id) || {}).nom || repli || 'Quelqu’un';
    const estNouvelle = (n) => n.auteur !== moi.id && vuAvant && n.created_at > vuAvant;
    const nbRep = (id) => reponses.filter((r) => r.note_id === id).length;
    const partageDe = (n) => n.partage || 'equipe';
    const libPartage = (n) => partageDe(n) === 'choix'
      ? (n.auteur === moi.id ? `Avec ${(n.partage_avec || []).map((id) => nomDe(id).split(' ')[0]).join(', ') || 'personne'}` : 'Partagée avec moi')
      : PARTAGE[partageDe(n)];

    zone.innerHTML = `
      <header class="entete">
        <div class="ag-titre"><h2 style="font-size:20px;margin:0">Notes</h2>
          <span class="discret">Rangées par journée. Privées, pour toute l’équipe ou pour les personnes choisies, avec un échange sous chaque note.</span></div>
        <button type="button" class="btn btn-metal" id="nt-nouvelle">+ Nouvelle note</button>
      </header>
      <div class="contenu-page nt-page">
        <div class="tdb-kpis nt-kpis" id="nt-kpis"></div>
        <form class="nt-rapide" id="nt-rapide">
          <textarea placeholder="Écrire une note pour aujourd’hui… (Entrée pour ajouter, Maj + Entrée pour aller à la ligne)" maxlength="10000" aria-label="Nouvelle note"></textarea>
          <div class="nt-rapide-bas">
            <div class="nt-couleurs" role="radiogroup" aria-label="Couleur">${Object.keys(COUL).map((c, i) => `<label title="${NOM_COUL[c]}"><input type="radio" name="couleur" value="${c}" ${i ? '' : 'checked'}><span style="--c:${COUL[c]}"></span></label>`).join('')}</div>
            <select name="partage" aria-label="Partage"><option value="equipe">Toute l’équipe</option><option value="prive">Privée (moi seul)</option><option value="choix">Choisir les personnes…</option></select>
            <button class="btn btn-metal" type="submit">Ajouter</button>
          </div>
        </form>
        <div class="nt-corps">
          <div class="nt-principal">
            <div class="nt-outils">
              <div class="jr-choix" id="nt-vues">${[['toutes', 'Toutes'], ['moi', 'Mes notes'], ['avec', 'Partagées avec moi'], ['equipe', 'Équipe'], ['epinglees', 'Épinglées']].map(([v, t]) => `<button type="button" data-vue="${v}">${t}</button>`).join('')}</div>
              <div class="jr-date"><button type="button" data-j="-1" aria-label="Jour précédent" title="Jour précédent">‹</button><span class="jr-lib" id="nt-jour-lib"></span><button type="button" data-j="1" aria-label="Jour suivant" title="Jour suivant">›</button></div>
              <button type="button" class="btn btn-ligne petit" id="nt-tous" hidden>Tous les jours</button>
              <input type="search" class="nt-recherche" id="nt-recherche" placeholder="Rechercher une note…" aria-label="Rechercher une note">
            </div>
            <div id="nt-liste"><div class="jr-vide">Chargement…</div></div>
          </div>
          <aside class="nt-cote">
            <div class="jr-widget" id="nt-cal"></div>
            <div class="jr-widget" id="nt-epinglees"></div>
            <div class="jr-widget" id="nt-echanges"></div>
          </aside>
        </div>
      </div>`;
    const $ = (s) => zone.querySelector(s);

    // ---------- Lecture ----------
    async function charger() {
      const r = await sb.from('notes').select('*').order('created_at', { ascending: false }).limit(600);
      if (detruit) return;
      if (r.error) { $('#nt-liste').innerHTML = `<div class="jr-vide">Erreur : ${esc(r.error.message)}</div>`; return; }
      notes = (r.data || []).map((n) => ({ ...n, jour: n.jour || jourISO(new Date(n.created_at)) }));
      baseAncienne = notes.length > 0 && !('partage' in notes[0]);
      if (!sansReponses) {
        const rr = await sb.from('notes_reponses').select('*').order('created_at', { ascending: false }).limit(800);
        if (detruit) return;
        if (rr.error) { sansReponses = MANQUE.test(rr.error.message || rr.error.code || ''); reponses = []; } else reponses = rr.data || [];
      }
      rendre();
      if (ficheOuverte) ficheOuverte.rafraichir();
      const aOuvrir = lire('fmd-notes-ouvrir');
      if (aOuvrir) { try { localStorage.removeItem('fmd-notes-ouvrir'); } catch { /* ignoré */ } const n = notes.find((x) => String(x.id) === aOuvrir); if (n) ouvrirFiche(n); else notifier('Cette note n’existe plus ou ne vous est plus partagée.'); }
    }
    const recharger = () => { clearTimeout(minuteur); minuteur = setTimeout(() => { if (!detruit) charger(); }, 300); };

    // ---------- Affichage ----------
    function filtrees() {
      const q = recherche.trim().toLowerCase();
      return notes.filter((n) => {
        if (vue === 'moi' && n.auteur !== moi.id) return false;
        if (vue === 'avec' && !(n.auteur !== moi.id && partageDe(n) === 'choix')) return false;
        if (vue === 'equipe' && partageDe(n) !== 'equipe') return false;
        if (vue === 'epinglees' && !n.epingle) return false;
        if (jourFiltre && n.jour !== jourFiltre) return false;
        if (q && !`${n.titre || ''} ${n.contenu} ${n.auteur_nom || ''}`.toLowerCase().includes(q)) return false;
        return true;
      });
    }
    const carte = (n) => {
      const nb = nbRep(n.id);
      return `<button type="button" class="nt-carte${n.epingle ? ' epinglee' : ''}" data-note="${esc(n.id)}" style="--c:${COUL[n.couleur] || COUL.rg}">
        <span class="nt-carte-tete">
          <span class="jr-pastille nt-p-${esc(partageDe(n))}">${esc(libPartage(n))}</span>
          ${estNouvelle(n) ? '<span class="jr-pastille nt-nouveau">Nouveau</span>' : ''}
          ${n.epingle ? '<span class="nt-epingle" title="Épinglée" aria-label="Épinglée">📌</span>' : ''}
        </span>
        ${n.titre ? `<b class="nt-titre">${esc(n.titre)}</b>` : ''}
        <span class="nt-texte">${esc(n.contenu)}</span>
        <span class="nt-pied">
          <span class="nt-av" aria-hidden="true">${esc(initiale(n.auteur_nom))}</span>
          <span class="nt-qui">${esc(n.auteur === moi.id ? 'Moi' : n.auteur_nom || 'Utilisateur')} · ${heure(n.created_at)}</span>
          ${nb ? `<span class="nt-rep" title="${nb} réponse${nb > 1 ? 's' : ''}">💬 ${nb}</span>` : ''}
        </span>
      </button>`;
    };

    function rendre() {
      if (detruit) return;
      const auj = jourISO(new Date());
      const visibles = filtrees();
      // Tableau de bord
      const duJour = notes.filter((n) => n.jour === auj);
      const avecMoi = notes.filter((n) => n.auteur !== moi.id && partageDe(n) === 'choix');
      const nouvelles = notes.filter(estNouvelle).length;
      const repAuj = reponses.filter((r) => jourISO(new Date(r.created_at)) === auj);
      const kpi = (ico, nb, lib, sous, action, classe) => `<button type="button" class="tdb-kpi ${classe || ''}" data-kpi="${action}"><span class="tdb-kpi-ico" aria-hidden="true">${ico}</span><span class="tdb-kpi-txt"><span class="tdb-eti">${lib}</span><b>${nb}</b><small>${sous}</small></span></button>`;
      $('#nt-kpis').innerHTML =
        (window.FMDV4 && window.FMDV4.actif ? window.FMDV4.affiche({ titre: duJour.length ? `${window.FMDV4.pluriel(duJour.length, 'note')} du jour.` : 'Une idée ?', objet: 'carnet', classe: 'v4-notes', texte: `${duJour.filter((n) => n.auteur === moi.id).length} de moi, ${duJour.filter((n) => n.auteur !== moi.id).length} de l’équipe. Écrivez la suivante juste en dessous.`, boutons: [['Voir les notes du jour', 'data-kpi="jour"']] })
          : kpi('✎', duJour.length, 'Notes du jour', `${duJour.filter((n) => n.auteur === moi.id).length} de moi · ${duJour.filter((n) => n.auteur !== moi.id).length} de l’équipe`, 'jour', 'tdb-ventes'))
        + kpi('⇄', avecMoi.length, 'Partagées avec moi', nouvelles ? `<b class="tdb-rouge">${nouvelles} nouvelle${nouvelles > 1 ? 's' : ''}</b> depuis ma dernière visite` : 'Rien de nouveau', 'avec')
        + kpi('💬', sansReponses ? '—' : repAuj.length, 'Échanges du jour', sansReponses ? 'Réponses bientôt disponibles' : `${reponses.length} réponse${reponses.length > 1 ? 's' : ''} en tout`, 'echanges')
        + kpi('📌', notes.filter((n) => n.epingle).length, 'Épinglées', `${notes.filter((n) => n.auteur === moi.id).length} note${notes.filter((n) => n.auteur === moi.id).length > 1 ? 's' : ''} écrites par moi`, 'epinglees');
      // Filtres
      zone.querySelectorAll('[data-vue]').forEach((b) => b.classList.toggle('actif', b.dataset.vue === vue));
      $('#nt-jour-lib').textContent = jourFiltre ? libJour(jourFiltre) : 'Tous les jours';
      $('#nt-tous').hidden = !jourFiltre;
      // Liste par journée
      const jours = [...new Set(visibles.map((n) => n.jour))].sort((a, b) => b.localeCompare(a));
      const liste = $('#nt-liste');
      liste.innerHTML = baseAncienne ? '<div class="nt-alerte">Base pas encore à jour (supabase/notes.sql) : les anciennes notes s’affichent, le partage et l’échange arrivent après la mise à jour.</div>' : '';
      liste.innerHTML += jours.length ? jours.map((j) => {
        const ns = visibles.filter((n) => n.jour === j).sort((a, b) => (b.epingle - a.epingle) || String(b.created_at).localeCompare(String(a.created_at)));
        return `<section class="nt-jour"><h3><span>${esc(libJour(j))}</span><span class="jr-nb">${ns.length}</span></h3><div class="nt-grille">${ns.map(carte).join('')}</div></section>`;
      }).join('') : `<div class="jr-vide">${jourFiltre ? 'Aucune note ce jour-là.' : recherche ? 'Aucune note ne correspond à la recherche.' : vue === 'toutes' ? 'Aucune note pour le moment. Écrivez la première ci-dessus.' : 'Aucune note ici.'}</div>`;
      rendreCalendrier();
      // Épinglées
      const ep = notes.filter((n) => n.epingle).slice(0, 8);
      $('#nt-epinglees').innerHTML = `<div class="jr-w-tete"><span class="jr-ico" aria-hidden="true">📌</span><h3>Épinglées</h3><span class="jr-nb">${ep.length}</span></div>`
        + (ep.length ? ep.map((n) => `<button type="button" class="jr-ligne nt-mini" data-note="${esc(n.id)}" style="--c:${COUL[n.couleur] || COUL.rg}"><span class="jr-h">${esc(depuisISO(n.jour).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }))}</span><span class="jr-quoi"><b>${esc(n.titre || n.contenu.slice(0, 60))}</b><small>${esc(n.auteur === moi.id ? 'Moi' : n.auteur_nom || '')}</small></span><span></span></button>`).join('')
          : '<div class="jr-vide">Épinglez une note importante depuis sa fiche.</div>');
      // Échanges récents
      const rec = reponses.slice(0, 6);
      $('#nt-echanges').innerHTML = `<div class="jr-w-tete"><span class="jr-ico" aria-hidden="true">💬</span><h3>Derniers échanges</h3><span class="jr-nb">${sansReponses ? '—' : reponses.length}</span></div>`
        + (sansReponses ? '<div class="jr-vide">L’échange sera disponible après la mise à jour de la base.</div>' : rec.length ? rec.map((r) => {
          const n = notes.find((x) => x.id === r.note_id);
          return n ? `<button type="button" class="jr-ligne nt-mini" data-note="${esc(n.id)}" style="--c:${COUL[n.couleur] || COUL.rg}"><span class="jr-h">${heure(r.created_at)}</span><span class="jr-quoi"><b>${esc(r.auteur === moi.id ? 'Moi' : r.auteur_nom || 'Quelqu’un')}</b><small>${esc(r.contenu.slice(0, 90))}</small></span><span class="jr-pastille">${esc((n.titre || n.contenu).slice(0, 18))}</span></button>` : '';
        }).join('') : '<div class="jr-vide">Aucune réponse pour le moment. Ouvrez une note pour répondre.</div>');
      zone.querySelectorAll('[data-note]').forEach((b) => b.addEventListener('click', () => { const n = notes.find((x) => String(x.id) === b.dataset.note); if (n) ouvrirFiche(n); }));
    }

    function rendreCalendrier() {
      const an = mois.getFullYear(), m = mois.getMonth();
      const premier = new Date(an, m, 1), nbJours = new Date(an, m + 1, 0).getDate();
      const decal = (premier.getDay() + 6) % 7;
      const compte = {}; notes.forEach((n) => { compte[n.jour] = (compte[n.jour] || 0) + 1; });
      const auj = jourISO(new Date());
      let cases = '';
      for (let i = 0; i < decal; i++) cases += '<span></span>';
      for (let j = 1; j <= nbJours; j++) {
        const iso = jourISO(new Date(an, m, j)); const nb = compte[iso] || 0;
        cases += `<button type="button" class="nt-cal-j${iso === auj ? ' auj' : ''}${iso === jourFiltre ? ' choisi' : ''}${nb ? ' plein' : ''}" data-cal="${iso}" title="${nb ? `${nb} note${nb > 1 ? 's' : ''}` : 'Aucune note'}">${j}${nb ? `<i>${nb > 9 ? '9+' : nb}</i>` : ''}</button>`;
      }
      const t = premier.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
      $('#nt-cal').innerHTML = `<div class="jr-w-tete"><span class="jr-ico" aria-hidden="true">▦</span><h3>${esc(t.charAt(0).toUpperCase() + t.slice(1))}</h3>
        <span class="jr-carr-nav"><button type="button" data-mois="-1" aria-label="Mois précédent" title="Mois précédent">‹</button><button type="button" data-mois="1" aria-label="Mois suivant" title="Mois suivant">›</button></span></div>
        <div class="nt-cal">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d) => `<span class="nt-cal-t">${d}</span>`).join('')}${cases}</div>`;
      zone.querySelectorAll('[data-mois]').forEach((b) => b.addEventListener('click', () => { mois = new Date(an, m + Number(b.dataset.mois), 1); rendreCalendrier(); }));
      zone.querySelectorAll('[data-cal]').forEach((b) => b.addEventListener('click', () => { jourFiltre = jourFiltre === b.dataset.cal ? null : b.dataset.cal; rendre(); }));
    }

    // ---------- Fiche d'une note (nouvelle ou existante) + échange ----------
    async function ouvrirFiche(n, defauts) {
      const f = document.getElementById('fenetre');
      if (!f) return;
      if (!users.length && window.FMDTaches) users = await window.FMDTaches.utilisateurs(sb).catch(() => []);
      const nouveau = !n;
      const mien = nouveau || n.auteur === moi.id;
      const v = n || { titre: '', contenu: '', jour: jourISO(new Date()), couleur: 'rg', partage: 'equipe', partage_avec: [], epingle: false, ...(defauts || {}) };
      const autres = users.filter((u) => u.id !== moi.id);
      const formulaire = mien ? `
        <form class="nt-form" novalidate>
          <div class="champ"><label>Titre (facultatif)</label><input name="titre" maxlength="200" value="${esc(v.titre || '')}" placeholder="ex. Infos salon Batimat" autocomplete="off"></div>
          <div class="champ"><label>Note</label><textarea name="contenu" rows="6" maxlength="10000">${esc(v.contenu || '')}</textarea></div>
          <div class="nt-form-ligne">
            <div class="champ"><label>Journée</label><input type="date" name="jour" value="${esc(v.jour)}"></div>
            <div class="champ"><label>Couleur</label><div class="nt-couleurs">${Object.keys(COUL).map((c) => `<label title="${NOM_COUL[c]}"><input type="radio" name="couleur" value="${c}" ${(v.couleur || 'rg') === c ? 'checked' : ''}><span style="--c:${COUL[c]}"></span></label>`).join('')}</div></div>
          </div>
          <div class="champ"><label>Partage</label><div class="jr-choix nt-partage">${['equipe', 'choix', 'prive'].map((p) => `<label><input type="radio" name="partage" value="${p}" ${partageDe(v) === p ? 'checked' : ''}><span>${p === 'equipe' ? 'Toute l’équipe' : p === 'choix' ? 'Personnes choisies' : 'Privée (moi seul)'}</span></label>`).join('')}</div></div>
          <div class="champ" data-choix ${partageDe(v) === 'choix' ? '' : 'hidden'}><label>Partager avec</label><div class="destinataires">${autres.map((u) => `<label class="case"><input type="checkbox" name="avec" value="${esc(u.id)}" ${(v.partage_avec || []).includes(u.id) ? 'checked' : ''}><span>${esc(u.nom)}</span></label>`).join('') || '<span class="discret">Aucun autre utilisateur.</span>'}</div><span class="discret">Les personnes cochées sont prévenues (notification).</span></div>
          <label class="case"><input type="checkbox" name="epingle" ${v.epingle ? 'checked' : ''}><span>Épingler cette note</span></label>
          <div class="message erreur" hidden></div>
          <div class="actions-maj">
            <button class="btn btn-metal" type="submit">${nouveau ? 'Ajouter la note' : 'Enregistrer'}</button>
            <button class="btn btn-ligne" type="button" data-fermer>${nouveau ? 'Annuler' : 'Fermer'}</button>
            ${nouveau ? '' : '<button class="btn btn-ligne btn-danger" type="button" data-supprimer>Supprimer</button>'}
          </div>
        </form>` : `
        <div class="nt-lecture" style="--c:${COUL[v.couleur] || COUL.rg}">
          ${v.titre ? `<h3>${esc(v.titre)}</h3>` : ''}<div class="nt-texte nt-texte-plein">${esc(v.contenu)}</div>
        </div>
        <div class="actions-maj"><button class="btn btn-ligne" type="button" data-fermer>Fermer</button></div>`;
      f.innerHTML = `<div class="boite boite-fiche nt-fiche">
        <h2 id="fenetre-titre">${nouveau ? 'Nouvelle note' : mien ? 'Ma note' : `Note de ${esc(n.auteur_nom || 'Utilisateur')}`}</h2>
        <p class="discret" style="margin:4px 0 16px">${nouveau ? 'Rangée à la journée choisie, visible selon le partage.' : `${esc(libJour(v.jour))} · écrite à ${heure(n.created_at)} · ${esc(libPartage(n))}`}</p>
        ${formulaire}
        ${nouveau ? '' : `<section class="nt-echange"><h3>Échange</h3><div class="nt-fil" data-fil></div>
          ${sansReponses ? '<div class="jr-vide">L’échange sera disponible après la mise à jour de la base (supabase/notes.sql).</div>' : `<form class="nt-repondre" data-repondre><textarea maxlength="4000" rows="2" placeholder="Répondre… (Entrée pour envoyer)" aria-label="Répondre"></textarea><button class="btn btn-metal" type="submit">Envoyer</button></form>`}</section>`}
      </div>`;
      f.hidden = false;
      const fermer = () => { f.hidden = true; f.innerHTML = ''; document.removeEventListener('keydown', echap); ficheOuverte = null; };
      const echap = (e) => { if (e.key === 'Escape') fermer(); };
      document.addEventListener('keydown', echap);
      f.onclick = (e) => { if (e.target === f) fermer(); };
      f.querySelectorAll('[data-fermer]').forEach((b) => b.addEventListener('click', fermer));

      const fil = f.querySelector('[data-fil]');
      const rendreFil = () => {
        if (!fil) return;
        const rs = reponses.filter((r) => r.note_id === n.id).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
        fil.innerHTML = rs.length ? rs.map((r) => `<div class="nt-msg${r.auteur === moi.id ? ' moi' : ''}"><span class="nt-av" aria-hidden="true">${esc(initiale(r.auteur_nom))}</span>
          <div><div class="nt-msg-tete"><b>${esc(r.auteur === moi.id ? 'Moi' : r.auteur_nom || 'Quelqu’un')}</b><span class="discret">${new Date(r.created_at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</span>
          ${r.auteur === moi.id ? `<button type="button" class="btn-icone" data-suppr-rep="${esc(r.id)}" title="Supprimer ma réponse" aria-label="Supprimer ma réponse">✕</button>` : ''}</div>
          <div class="nt-msg-txt">${esc(r.contenu)}</div></div></div>`).join('') : '<div class="jr-vide">Pas encore de réponse. Lancez l’échange.</div>';
        fil.querySelectorAll('[data-suppr-rep]').forEach((b) => b.addEventListener('click', async () => {
          const { error } = await sb.from('notes_reponses').delete().eq('id', b.dataset.supprRep);
          if (error) notifier('Erreur : ' + error.message); else { reponses = reponses.filter((r) => String(r.id) !== b.dataset.supprRep); rendreFil(); rendre(); }
        }));
        fil.scrollTop = fil.scrollHeight;
      };
      rendreFil();
      ficheOuverte = nouveau ? null : { rafraichir: () => { if (!notes.some((x) => x.id === n.id)) { fermer(); notifier('Cette note a été supprimée ou ne vous est plus partagée.'); } else rendreFil(); } };

      const rep = f.querySelector('[data-repondre]');
      if (rep) {
        const champ = rep.querySelector('textarea');
        champ.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); rep.requestSubmit(); } });
        rep.addEventListener('submit', async (e) => {
          e.preventDefault();
          const contenu = champ.value.trim(); if (!contenu) return;
          champ.value = '';
          const { data, error } = await sb.from('notes_reponses').insert({ note_id: n.id, contenu, auteur: moi.id, auteur_nom: moi.nom }).select().single();
          if (error) { champ.value = contenu; notifier('Erreur : ' + error.message); return; }
          if (data && !reponses.some((r) => r.id === data.id)) reponses.unshift(data);
          rendreFil(); rendre();
        });
      }

      const form = f.querySelector('.nt-form');
      if (!form) return;
      const dire = (txt) => { const m = form.querySelector('.message'); m.textContent = txt; m.hidden = !txt; };
      form.querySelectorAll('[name=partage]').forEach((r) => r.addEventListener('change', () => { form.querySelector('[data-choix]').hidden = form.elements.partage.value !== 'choix'; }));
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const el = form.elements;
        const contenu = el.contenu.value.trim();
        if (!contenu) { dire('Écrivez le texte de la note.'); return; }
        const partage = el.partage.value;
        const avec = [...form.querySelectorAll('[name=avec]:checked')].map((c) => c.value);
        if (partage === 'choix' && !avec.length) { dire('Cochez au moins une personne, ou choisissez « Toute l’équipe ».'); return; }
        const ligne = { titre: el.titre.value.trim() || null, contenu, jour: el.jour.value || jourISO(new Date()), couleur: el.couleur.value || 'rg',
          partage, partage_avec: partage === 'choix' ? avec : [], epingle: el.epingle.checked };
        const r = nouveau ? await sb.from('notes').insert({ ...ligne, auteur: moi.id, auteur_nom: moi.nom }) : await sb.from('notes').update(ligne).eq('id', n.id);
        if (r.error) { dire(MANQUE.test(r.error.message || '') ? 'La base n’est pas encore à jour pour les notes (supabase/notes.sql à exécuter).' : 'Erreur : ' + r.error.message); return; }
        fermer(); notifier(nouveau ? 'Note ajoutée.' : 'Note enregistrée.'); charger();
      });
      const sup = form.querySelector('[data-supprimer]');
      if (sup) sup.addEventListener('click', async () => {
        if (!confirm('Supprimer définitivement cette note et son échange ?')) return;
        const { error } = await sb.from('notes').delete().eq('id', n.id);
        if (error) { dire('Erreur : ' + error.message); return; }
        fermer(); notifier('Note supprimée.'); charger();
      });
      if (nouveau) form.elements.contenu.focus();
    }

    // ---------- Branchements ----------
    $('#nt-nouvelle').addEventListener('click', () => ouvrirFiche(null, jourFiltre ? { jour: jourFiltre } : null));
    const rapide = $('#nt-rapide');
    const champRapide = rapide.querySelector('textarea');
    champRapide.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); rapide.requestSubmit(); } });
    rapide.addEventListener('submit', async (e) => {
      e.preventDefault();
      const contenu = champRapide.value.trim();
      const partage = rapide.elements.partage.value, couleur = rapide.elements.couleur.value || 'rg';
      if (partage === 'choix') { champRapide.value = ''; rapide.elements.partage.value = 'equipe'; ouvrirFiche(null, { contenu, couleur, partage: 'choix' }); return; }
      if (!contenu) return;
      champRapide.value = '';
      const r = await sb.from('notes').insert({ contenu, couleur, partage, partage_avec: [], jour: jourISO(new Date()), auteur: moi.id, auteur_nom: moi.nom });
      if (r.error) {
        // Base pas encore à jour : la note est quand même gardée, comme l'ancien bloc-notes (toute l'équipe).
        if (MANQUE.test(r.error.message || '') && partage === 'equipe') { const r2 = await sb.from('notes').insert({ contenu, auteur: moi.id, auteur_nom: moi.nom }); if (!r2.error) { charger(); return; } }
        champRapide.value = contenu; notifier('Erreur : ' + r.error.message); return;
      }
      charger();
    });
    zone.querySelectorAll('[data-vue]').forEach((b) => b.addEventListener('click', () => { vue = b.dataset.vue; ecrire('fmd-notes-vue', vue); rendre(); }));
    zone.querySelectorAll('[data-j]').forEach((b) => b.addEventListener('click', () => {
      const base = jourFiltre ? depuisISO(jourFiltre) : new Date();
      const d = jourFiltre ? new Date(base.getFullYear(), base.getMonth(), base.getDate() + Number(b.dataset.j)) : (Number(b.dataset.j) < 0 ? new Date(Date.now() - 864e5) : new Date());
      jourFiltre = jourISO(d); mois = new Date(d.getFullYear(), d.getMonth(), 1); rendre();
    }));
    $('#nt-tous').addEventListener('click', () => { jourFiltre = null; rendre(); });
    $('#nt-recherche').addEventListener('input', (e) => { recherche = e.target.value; rendre(); });
    $('#nt-kpis').addEventListener('click', (e) => {
      const b = e.target.closest('[data-kpi]'); if (!b) return;
      const k = b.dataset.kpi;
      if (k === 'jour') { vue = 'toutes'; jourFiltre = jourISO(new Date()); }
      else if (k === 'avec' || k === 'epinglees') { vue = k; jourFiltre = null; }
      else if (k === 'echanges') { const r = reponses[0]; const n = r && notes.find((x) => x.id === r.note_id); if (n) { ouvrirFiche(n); return; } }
      ecrire('fmd-notes-vue', vue); rendre();
    });

    canal = sb.channel('notes-module')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notes' }, recharger)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notes_reponses' }, recharger)
      .subscribe();
    (window.FMDTaches ? window.FMDTaches.utilisateurs(sb).catch(() => []) : Promise.resolve([])).then((u) => { users = u || []; if (!detruit && notes.length) rendre(); });
    charger();

    return {
      detruire() {
        detruit = true; clearTimeout(minuteur);
        if (canal) { try { sb.removeChannel(canal); } catch { /* ignoré */ } canal = null; }
        const f = document.getElementById('fenetre'); if (ficheOuverte && f) { f.hidden = true; f.innerHTML = ''; }
      },
    };
  }

  window.FMDNotes = { monter };
})();
