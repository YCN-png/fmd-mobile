// FMD — lecteur de code-barres (douchette) : Inateck Hyper 160 / BCST-23 et tout lecteur « clavier » (15/12/2026).
// Une douchette n'a PAS de pilote : elle se présente comme un clavier USB / Bluetooth et « tape » le code puis Entrée.
// Problème classique : la langue du clavier de la douchette ne correspond pas à celle de l'ordinateur / du téléphone.
//  - douchette en « US » sur un PC en AZERTY français : 3017620422003 arrive en  "à&é'çé...  (rangée du haut sans Maj) ;
//  - douchette en « Français » sur un téléphone Android (clavier physique US) : 3017620422003 arrive en  #)!&^@)$@@))# .
// Ce fichier remet les chiffres en place AVANT que le logiciel ne lise le champ (Entrée envoyée par la douchette), dans
// tous les champs de saisie du logiciel PC et de FMD Mobile (fichier partagé : mobile/construire.js le copie).
// Règle prudente : seulement un code de 8 à 14 caractères (EAN-8, UPC-A, EAN-13, GTIN-14) fait uniquement de chiffres
// et de ces signes, avec au moins un signe « brouillé » (le tiret seul ne compte pas : références du type 12-345-678).
(function () {
  'use strict';
  const D = (window.FMDERP = window.FMDERP || {});
  const AZERTY = { '&': '1', 'é': '2', '"': '3', "'": '4', '(': '5', '-': '6', 'è': '7', '_': '8', 'ç': '9', 'à': '0' };
  const US_MAJ = { '!': '1', '@': '2', '#': '3', '$': '4', '%': '5', '^': '6', '&': '7', '*': '8', '(': '9', ')': '0' };
  const essayer = (s, table) => {
    let n = 0; let r = '';
    for (const c of s) {
      if (c >= '0' && c <= '9') { r += c; continue; }
      if (!(c in table)) return null;
      if (c !== '-') n++;
      r += table[c];
    }
    return n ? r : null;
  };
  // Code brouillé → chiffres ; sinon le texte tel quel.
  D.reparerScan = (brut) => {
    const s = String(brut == null ? '' : brut).trim();
    if (s.length < 8 || s.length > 14) return String(brut == null ? '' : brut);
    return essayer(s, AZERTY) || essayer(s, US_MAJ) || String(brut);
  };

  // Entrée dans un champ de saisie : on répare la valeur avant que la page ne la lise (phase de capture = en premier),
  // puis on prévient la page (événement « input ») pour que les recherches qui suivent la frappe se mettent à jour.
  const champTexte = (el) => el && el.tagName === 'INPUT' && /^(text|search|tel|)$/i.test(el.getAttribute('type') || '') && !el.readOnly;
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing) return;
    const el = e.target; if (!champTexte(el)) return;
    const v = el.value; const r = D.reparerScan(v);
    if (r === v) return;
    el.value = r;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, true);

  // 28/12/2026 (demande de Yacine : « à chaque fois que j'ai scanné, remets-moi sur la barre de recherche ») : quand aucun champ
  // n'est en cours de saisie (on vient de toucher un bouton, une case…), le scan part dans la barre de recherche du document
  // (attribut data-scan-ici, un seul par écran) au lieu d'être perdu. Jamais pendant une fenêtre ouverte.
  const enSaisie = (el) => !!el && (el.isContentEditable || /^(TEXTAREA|SELECT|IFRAME)$/.test(el.tagName) || (el.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|reset|file|range|color)$/.test(el.type)));
  const visible = (el) => el.getClientRects().length > 0;
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.altKey || e.metaKey || e.key.length !== 1 || e.key === ' ') return;
    if (enSaisie(document.activeElement)) return;
    const c = document.querySelector('[data-scan-ici]'); if (!c || !visible(c)) return;
    if ([...document.querySelectorAll('[role="dialog"], [aria-modal="true"]')].some(visible)) return;
    // 1er caractère écrit ici (il remplace l'ancien texte), les suivants arrivent normalement dans le champ
    e.preventDefault(); c.focus(); c.value = e.key; try { c.setSelectionRange(1, 1); } catch { /* */ }
    c.dispatchEvent(new Event('input', { bubbles: true }));
  });
})();
