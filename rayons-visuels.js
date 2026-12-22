// FMD — parcourir le catalogue en images : rayons › familles › sous-familles (22/12/2026, demande : « j'aimerais que la
// recherche de produits sur le CRM tablette soit à peu près pareille que sur la boutique, pour que ce soit visuel », et
// « dans le stock et catalogue afin de mieux trouver nos produits »). Un seul code pour le PC (js/erp-catalogue.js) et la
// tablette (mobile/app.js) : ce module fabrique les tuiles, chaque écran charge ses propres produits.
// Images : assets/rayons/<objet>.webp, choisies dans js/rayons-objets.js (fabriqué par outils/catalogue/arborescence.py).
// Styles : css/rayons.css.
(function () {
  'use strict';
  const D = (window.FMDERP = window.FMDERP || {});
  const V = (D.rayonsVisuels = {});
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nombre = (n) => Number(n).toLocaleString('fr-FR');
  // choix = { cat, sous, ssous } ; écrit « cat/sous/ssous » dans data-ray
  V.lireCle = (k) => { const [cat, sous, ssous] = String(k || '').split('/'); return { cat: cat || '', sous: sous || '', ssous: ssous || '' }; };
  const cle = (...l) => l.filter(Boolean).join('/');
  // rayon ajouté à la main dans l'arborescence : pas d'image choisie, on prend celle du rayon puis la caisse à outils
  V.objet = (cat, sous) => { const o = D.OBJETS_RAYONS || {}; return o[`${cat}/${sous}`] || o[cat] || 'toolbox'; };
  // Comptage en une seule lecture de la liste (PC) : clé « cat », « cat/sous », « cat/sous/ssous » → nombre
  V.compter = (produits) => { const n = {}; const plus = (k) => { n[k] = (n[k] || 0) + 1; };
    produits.forEach((p) => { const c = p.categorie || ''; plus(c); if (p.souscat) { plus(`${c}/${p.souscat}`); if (p.soussouscat) plus(`${c}/${p.souscat}/${p.soussouscat}`); } }); return n; };
  // Même comptage à partir des lignes de crm_rayons_nombre (tablette) ; enStock = seulement les produits en stock
  V.compterLignes = (lignes, enStock) => { const n = {}; const plus = (k, v) => { n[k] = (n[k] || 0) + v; };
    lignes.forEach((l) => { const v = +(enStock ? l.en_stock : l.nombre) || 0; plus(l.categorie, v); if (l.souscat) { plus(`${l.categorie}/${l.souscat}`, v); if (l.soussouscat) plus(`${l.categorie}/${l.souscat}/${l.soussouscat}`, v); } }); return n; };
  V.dans = (p, x) => !x || !x.cat || (p.categorie === x.cat && (!x.sous || p.souscat === x.sous) && (!x.ssous || p.soussouscat === x.ssous));
  V.nom = (arbo, x) => { const r = (arbo || []).find((y) => y.id === (x || {}).cat); if (!r) return ''; const s = x.sous && (r.sous || []).find((y) => y.id === x.sous); if (!s) return r.nom; const t = x.ssous && (s.sous || []).find((y) => y.id === x.ssous); return t ? t.nom : s.nom; };
  // arbo : arborescence du CRM · x : choix en cours · n : comptage (null = pas encore connu) · base : dossier des images
  // filSeul : pendant une recherche, seulement « Tous les rayons › … » pour savoir où l'on cherche
  V.html = (arbo, x, n, base = 'assets/rayons/', filSeul = false) => {
    if (!Array.isArray(arbo) || !arbo.length) return '';
    x = x || {}; const nb = (k) => (n ? n[k] || 0 : null); const garder = (k) => !n || n[k] > 0;
    const compte = (k) => (n ? `<span>${nombre(nb(k))} produit${nb(k) > 1 ? 's' : ''}</span>` : '');
    const tuile = (k, nom, objet) => `<button type="button" class="ray-tuile" data-ray="${esc(k)}"><img src="${base}${esc(objet)}.webp" alt="" loading="lazy" decoding="async" width="180" height="180"><strong>${esc(nom)}</strong>${compte(k)}</button>`;
    const r = arbo.find((y) => y.id === x.cat);
    if (!r) return `<div class="ray-zone"><div class="ray-grille" role="group" aria-label="Rayons">${arbo.filter((y) => garder(y.id)).map((y) => tuile(y.id, y.court || y.nom, V.objet(y.id))).join('')}</div></div>`;
    const s = x.sous && (r.sous || []).find((y) => y.id === x.sous);
    const fil = `<nav class="ray-fil" aria-label="Où je suis"><button type="button" data-ray="">Tous les rayons</button><i>›</i>${s ? `<button type="button" data-ray="${esc(r.id)}">${esc(r.court || r.nom)}</button>${filSeul ? `<i>›</i><b>${esc(s.nom)}</b>` : ''}` : `<b>${esc(r.nom)}</b>`}</nav>`;
    if (filSeul) return `<div class="ray-zone">${fil}</div>`;
    if (!s) { const l = (r.sous || []).filter((y) => garder(cle(r.id, y.id)));
      return `<div class="ray-zone">${fil}${l.length ? `<div class="ray-grille ray-familles" role="group" aria-label="Familles">${l.map((y) => tuile(cle(r.id, y.id), y.nom, V.objet(r.id, y.id))).join('')}</div>` : ''}</div>`; }
    const l = (s.sous || []).filter((y) => garder(cle(r.id, s.id, y.id)) || y.id === x.ssous);
    return `<div class="ray-zone">${fil}<div class="ray-famille"><img src="${base}${esc(V.objet(r.id, s.id))}.webp" alt=""><div><strong>${esc(s.nom)}</strong>${compte(cle(r.id, s.id))}</div></div>
      ${l.length ? `<div class="ray-puces" role="group" aria-label="Sous-familles"><button type="button" data-ray="${esc(cle(r.id, s.id))}" class="${x.ssous ? '' : 'actif'}">Tout</button>${l.map((y) => { const k = cle(r.id, s.id, y.id); return `<button type="button" data-ray="${esc(k)}" class="${y.id === x.ssous ? 'actif' : ''}">${esc(y.nom)}${n ? ` <small>${nombre(nb(k))}</small>` : ''}</button>`; }).join('')}</div>` : ''}</div>`;
  };
})();
