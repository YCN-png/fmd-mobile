// FMD — DA V4 dans tout le logiciel (26/12/2026, demande de Yacine). Style : css/v4.css, chargé en dernier.
// Le style ne s'applique que si <html data-v4="…"> est posé, page par page (app.js) :
//   page  = écran de la liste V4 : cadre + contenu ;
//   cadre = Inventaire ouvert dans le CRM : seule la barre du CRM change ;
//   menu  = Agenda, FM'STUDIO, WEB'Studio, Maintenance (déjà en V4, exclus) : seul le menu de gauche change.
// Tablette et FMD Mobile : jamais posé, donc rien ne change.
// Apparence : un réglage sombre / clair pour tout le logiciel (Paramètres › Apparence, bouton de la messagerie), et un pour
// le CRM seul (Paramètres › Apparence du CRM, bouton du CRM). Le CRM ouvert, tout l'écran prend son mode, menu compris.
(function () {
  'use strict';
  const racine = document.documentElement;
  const actif = !window.FMD_TABLETTE;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const EXCLUS = ['agenda', 'studio', 'webstudio', 'maintenance'];

  const V4 = {
    actif,
    clair: () => racine.dataset.theme === 'clair',
    // Remplacé par app.js : enregistre aussi le choix dans la fiche en ligne.
    changer(choix) { racine.dataset.theme = choix; V4.suivre(); },
    changerCrm(choix) { V4.changer(choix); },
    zone(type) { if (actif) racine.dataset.v4 = type; },
    page(id) { V4.zone(EXCLUS.includes(id) ? 'menu' : 'page'); },
    // Met les écrans du CRM (classe crm-clair) au même mode que le reste du logiciel, puis prévient les modules ouverts.
    suivre() {
      if (!actif) return;
      document.querySelectorAll('.page-erp, .page-messagerie, #fenetre').forEach((e) => { if (e.id !== 'fenetre' || document.querySelector('.page-erp')) e.classList.toggle('crm-clair', V4.clair()); });
      document.dispatchEvent(new CustomEvent('fmd-apparence'));
    },
    // Affiche d'accueil d'un module. boutons : [[texte, attributs HTML]] ; dedans et bas : HTML déjà échappé.
    affiche({ titre, texte = '', objet, classe = '', boutons = [], dedans = '', bas = '' }) {
      if (!actif) return '';
      return `<section class="v4-une ${classe}"><div class="v4-une-t"><h1>${esc(titre)}</h1>${texte ? `<p>${esc(texte)}</p>` : ''}${dedans}
        ${boutons.length ? `<div class="v4-act">${boutons.map(([t, a], i) => `<button type="button" class="btn ${i ? 'btn-ligne' : 'btn-metal'}" ${a}>${esc(t)}</button>`).join('')}</div>` : ''}</div>
        <img src="assets/v4/${objet}.webp" alt="" draggable="false">${bas}</section>`;
    },
    pluriel: (n, un, des) => `${n} ${n > 1 ? des || un + 's' : un}`,
  };
  window.FMDV4 = V4;
  V4.zone('page');
})();
