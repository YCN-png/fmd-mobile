// FMD — affichage adapté à toutes les tailles de fenêtre (16/12/2026).
// Chaque case d'un tableau reçoit le nom de sa colonne (data-l, lu dans l'en-tête). Quand la place manque, le CSS
// (app.css, « Tableaux en cartes ») range chaque ligne en carte : « NOM DE COLONNE … valeur », sans barre de défilement
// horizontale. Rien n'est changé quand la fenêtre est large. Fonctionne pour tous les modules (CRM, FM'RENOV, Compta…).
(function () {
  'use strict';
  function etiqueter(table) {
    const tete = table.tHead && table.tHead.rows[table.tHead.rows.length - 1];
    if (!tete) return;
    const noms = [];
    for (const th of tete.cells) { const t = (th.innerText || th.textContent || '').replace(/\s+/g, ' ').trim(); for (let i = 0; i < (th.colSpan || 1); i++) noms.push(t); }
    const sig = noms.join('|');
    for (const corps of table.tBodies) for (const tr of corps.rows) {
      if (tr.dataset.lSig === sig) continue;
      let col = 0;
      for (const td of tr.cells) {
        const n = noms[col] || '';
        if (n) td.setAttribute('data-l', n); else td.removeAttribute('data-l');
        col += td.colSpan || 1;
      }
      tr.dataset.lSig = sig;
    }
  }
  const tout = (racine) => { (racine.querySelectorAll ? racine.querySelectorAll('table') : []).forEach(etiqueter); };
  let prevu = false;
  const planifier = () => { if (prevu) return; prevu = true; requestAnimationFrame(() => { prevu = false; tout(document); }); };
  const demarrer = () => { tout(document); new MutationObserver(planifier).observe(document.body, { childList: true, subtree: true }); };
  if (document.body) demarrer(); else document.addEventListener('DOMContentLoaded', demarrer);
  window.FMDAdaptatif = { etiqueter, tout };
})();
