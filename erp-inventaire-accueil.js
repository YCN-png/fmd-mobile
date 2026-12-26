// FMD — CRM › Inventaire : accueil et tableau de bord, D.A. V4 (24/12/2026, js/erp-inventaire.js + css/inventaire-accueil.css).
// Demandes de Yacine : « un dashboard avec graphique des résultats des articles, savoir combien il y a d'articles en magasin, classer
// par catégories, valeur de chaque rayon, valeur des catégories, puis la valeur du stock, dans la D.A. V4 » ; « dans l'accueil du module
// inventaire dans le CRM » ; « le résultat on peut le trier par projet, chaque projet aura sa date ».
// - Un projet = un inventaire. Tout est calculé en direct sur ses articles comptés et leurs fiches : rien n'est enregistré.
// - Valeur = quantité comptée × prix d'achat (prix moyen, sinon meilleur prix fournisseur). Inventaire terminé : prix figé à la fin.
// - Rayon = emplacement du magasin (A01, B02…) ; catégorie = rayon du catalogue (Visserie, Outillage…).
// Logiciel PC seulement : la tablette garde sa liste simple (ecranListe).
(function () {
  'use strict';
  const D = (window.FMDERP = window.FMDERP || {}); const I = D.inventaire; if (!I) return;
  const esc = D.ui && D.ui.esc ? D.ui.esc : (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const nb = (n) => (+n || 0).toLocaleString('fr-FR'); const s = (n) => (n > 1 ? 's' : '');
  const eur = (n) => Math.round(+n || 0).toLocaleString('fr-FR') + ' €'; // tableau de bord : à l'euro près
  const pct = (a, b) => (b > 0 ? (100 * a) / b : 0); const part = (a, b) => { const p = pct(a, b); return p > 0 && p < 1 ? '< 1 %' : `${Math.round(p)} %`; };
  const dateDe = (x) => { const m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(x.nom || ''); const d = m ? new Date(+m[3], m[2] - 1, +m[1], 12) : new Date(String(x.date || x.cree).slice(0, 10) + 'T12:00:00'); return Number.isNaN(+d) ? null : d; };
  const titreDe = (x) => { const d = dateDe(x); if (!d) return x.nom || 'Sans date'; const n = /\((\d+)\)$/.exec(x.nom || ''); return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) + (n ? ` (${n[1]})` : ''); };
  const recents = (db) => [...(db.inventaires || [])].sort((a, b) => (+dateDe(b) || 0) - (+dateDe(a) || 0) || String(b.cree).localeCompare(String(a.cree)));

  // Chiffres d'un projet. Pur calcul, essayé par outils/essais/essai-inventaire-accueil.js.
  function tableau(db, x, produits) {
    const r = I.resume(db, x, produits); const fini = x.etat === 'fini';
    const t = { articles: 0, absents: 0, pieces: 0, valeur: 0, vente: 0, achatVendable: 0, sansPa: 0, avecPa: 0, avecPv: 0, avecPmp: 0, douteux: 0, nb: r.nb, complets: r.complets, rayons: [], groupes: [], categories: [], top: [] };
    const ray = new Map(); const cat = new Map(); const plus = (m, k, v, q) => { const y = m.get(k) || { id: k, valeur: 0, pieces: 0, articles: 0 }; y.valeur += v; y.pieces += q; y.articles += 1; m.set(k, y); };
    for (const a of r.lignes) {
      const q = Math.max(0, +a.l.compte || 0); const pa = fini && +a.l.pa > 0 ? +a.l.pa : a.pa; const v = q * pa;
      if (pa > 0) t.avecPa += 1; if (a.pv > 0) t.avecPv += 1; if (a.pmp > 0) t.avecPmp += 1; if (a.douteux) t.douteux += 1;
      if (!q) { t.absents += 1; continue; }
      t.articles += 1; t.pieces += q; t.valeur += v; if (!(pa > 0)) t.sansPa += 1;
      // Prix de vente à vérifier (vis achetées 0,01 €, tarif provisoire…) : hors de la valeur de vente, sinon elle ne veut rien dire.
      if (a.pv > 0 && pa > 0 && !a.douteux) { t.vente += q * a.pv; t.achatVendable += v; }
      plus(cat, (a.p && a.p.categorie) || '-', v, q); t.top.push({ a, q, pa, v });
      const rs = Object.entries(a.l.rayons || {}).filter((y) => +y[1] > 0); if (rs.length) rs.forEach(([k, n]) => plus(ray, k, n * pa, +n)); else plus(ray, '—', v, q);
    }
    const connus = new Set(); t.groupes = I.groupesDe(x).map(([nom, l]) => ({ nom, rayons: l.map((k) => { connus.add(k); return ray.get(k) || { id: k, valeur: 0, pieces: 0, articles: 0 }; }) })).filter((g) => g.rayons.length);
    // Rayon compté mais absent du plan (ex. A26) : rangé avec les rayons de la même lettre, sinon à part.
    const autres = [...ray.values()].filter((y) => !connus.has(y.id)).filter((y) => { const g = /^[A-Z]\d/.test(y.id) && t.groupes.find((z) => z.rayons[0].id[0] === y.id[0]); if (g) { g.rayons.push(y); g.rayons.sort((a, b) => a.id.localeCompare(b.id, 'fr', { numeric: true })); } return !g; });
    if (autres.length) t.groupes.push({ nom: 'Sans rayon', rayons: autres });
    t.rayons = t.groupes.flatMap((g) => g.rayons);
    t.categories = [...cat.values()].map((y) => ({ ...y, nom: y.id === '-' ? 'À classer' : D.categorie(y.id) })).sort((a, b) => b.valeur - a.valeur || b.pieces - a.pieces);
    t.top = t.top.filter((y) => y.v > 0).sort((a, b) => b.v - a.v).slice(0, 6);
    return t;
  }

  // Mosaïque : l'aire de chaque tuile suit la valeur. Coupe en deux moitiés équilibrées, dans le sens le plus long.
  function mosaique(l, x, y, w, h, r = []) {
    if (!l.length) return r; if (l.length === 1) { r.push({ c: l[0], x, y, w, h }); return r; }
    const tot = l.reduce((t, c) => t + c.valeur, 0); let i = 0; let g = 0;
    do { g += l[i].valeur; i += 1; } while (i < l.length - 1 && g + l[i].valeur / 2 < tot / 2);
    const k = g / tot;
    if (w >= h) { mosaique(l.slice(0, i), x, y, w * k, h, r); mosaique(l.slice(i), x + w * k, y, w * (1 - k), h, r); }
    else { mosaique(l.slice(0, i), x, y, w, h * k, r); mosaique(l.slice(i), x, y + h * k, w, h * (1 - k), r); }
    return r;
  }

  const objet = (id) => `assets/rayons/${D.rayonsVisuels ? D.rayonsVisuels.objet(id) : 'toolbox'}.webp`;
  const MESURES = { valeur: ['Valeur', eur], pieces: ['Pièces', (n) => `${nb(n)} pièce${s(n)}`], articles: ['Articles', (n) => `${nb(n)} article${s(n)}`] };
  const CHOIX = { id: '', mesure: 'valeur' }; // projet et mesure gardés tant que FMD est ouvert

  D.inventaireAccueil = (ctx) => {
    const S = ctx.source; const projets = () => recents(S.db());
    return { html: `<div class="inv iva">
      <header class="iva-hero"><div class="iva-hero-t"><h1>L’inventaire.</h1><div data-iva-intro></div></div><img src="assets/rayons/box.webp" alt="" width="420" height="420"></header>
      <div data-iva-corps></div>
      <section class="iva-projets" aria-labelledby="iva-tp"><div class="iva-titre"><h2 id="iva-tp">Tous les projets</h2><button type="button" class="iva-b plein" data-iva-nouveau>Nouvel inventaire</button></div><div data-iva-projets></div></section></div>`,
    apres: async (el) => {
      const intro = el.querySelector('[data-iva-intro]'); const corps = el.querySelector('[data-iva-corps]'); const liste = el.querySelector('[data-iva-projets]'); let tour = 0; let t = null; let deplie = false;
      const choisi = () => { const l = projets(); return l.find((y) => y.id === CHOIX.id) || l.find((y) => (y.lignes || []).length) || l[0] || null; };

      const dessinerProjets = () => { const l = projets(); const x = choisi();
        liste.innerHTML = l.length ? `<ul>${l.map((y) => { const n = (y.lignes || []).length; const fini = y.etat === 'fini';
          return `<li class="${x && y.id === x.id ? 'actif' : ''}"><div><b>${esc(titreDe(y))}</b><span>${fini ? `Terminé le ${D.jour(y.fini)}` : 'En cours'} · ${nb(n)} article${s(n)} compté${s(n)}${y.par ? ` · ${esc(y.par)}` : ''}</span></div>
            <div class="iva-actions"><button type="button" class="iva-b" data-iva-projet="${esc(y.id)}"${x && y.id === x.id ? ' disabled' : ''}>${x && y.id === x.id ? 'Affiché' : 'Voir les résultats'}</button><button type="button" class="iva-b" data-inv-aller="${fini ? 'analyse' : 'saisie'}/${esc(y.id)}">${fini ? 'Écarts' : 'Compter'}</button></div></li>`; }).join('')}</ul>` : '<p class="iva-gris">Aucun inventaire pour l’instant.</p>'; };

      const dessinerRayons = () => { const [, fmt] = MESURES[CHOIX.mesure]; const k = CHOIX.mesure; const max = Math.max(1, ...t.rayons.map((y) => y[k])); const tri = [...t.rayons].sort((a, b) => b[k] - a[k]);
        corps.querySelector('[data-iva-rayons]').innerHTML = `<p class="iva-lecture" data-iva-lecture aria-live="polite"></p>
          <div class="iva-allees">${t.groupes.map((g) => `<div class="iva-allee" style="--n:${g.rayons.length}"><div class="iva-barres">${g.rayons.map((y) => `<button type="button" class="${y === tri[0] ? 'max' : ''}" data-iva-rayon="${esc(y.id)}" style="--h:${((100 * y[k]) / max).toFixed(2)}%" aria-label="${esc(`Rayon ${y.id} : ${eur(y.valeur)}, ${nb(y.pieces)} pièces, ${nb(y.articles)} articles`)}"><i></i><span>${esc(y.id)}</span></button>`).join('')}</div><p>${esc(g.nom)}<b>${fmt(g.rayons.reduce((n, y) => n + y[k], 0))}</b></p></div>`).join('')}</div>`;
        lire(tri[0]); };
      const lire = (y) => { const z = corps.querySelector('[data-iva-lecture]'); if (z && y) z.innerHTML = `<b>${esc(y.id)}</b> <strong>${eur(y.valeur)}</strong> <span>${nb(y.pieces)} pièce${s(y.pieces)}, ${nb(y.articles)} article${s(y.articles)}, ${part(y.valeur, t.valeur)} du stock</span>`; };

      // Mosaïque : les 9 plus grandes catégories et une tuile « N autres », qui se déplie au clic (demande de Yacine, 24/12/2026).
      const dessinerCats = () => { const cats = t.categories.filter((c) => c.valeur > 0); let l = cats.slice(0, 9); const reste = cats.slice(9); if (!reste.length) deplie = false;
        // Dépliées : les plus petites gardent une place minimum, sinon leur tuile serait illisible. Le montant écrit reste exact.
        if (deplie) { const min = reste.reduce((n, c) => n + c.valeur, 0) * 0.07; l = reste.map((c) => ({ ...c, valeur: Math.max(c.valeur, min), vrai: c.valeur })); }
        else if (reste.length) l.push({ id: '', nom: `${reste.length} autre${s(reste.length)}`, valeur: reste.reduce((n, c) => n + c.valeur, 0), objets: reste.slice(0, 3).map((c) => objet(c.id)) });
        corps.querySelector('[data-iva-replier]').hidden = !deplie;
        corps.querySelector('[data-iva-mosaique]').innerHTML = mosaique(l, 0, 0, 250, 90).map((m, i) => { const c = m.c; const v = eur(c.vrai || c.valeur); const cl = (m.w * m.h) / 225 > 9 && m.h > 28 && m.w > 34 ? 'grand' : m.h < 24 ? 'bas' : '';
          return `<button type="button" class="${cl}${c.objets ? ' autres' : ''}" style="left:${(m.x / 2.5).toFixed(3)}%;top:${(m.y / 0.9).toFixed(3)}%;width:${(m.w / 2.5).toFixed(3)}%;height:${(m.h / 0.9).toFixed(3)}%;--i:${i}" ${c.objets ? 'data-iva-deplier' : `data-iva-cat="${esc(c.id)}"`} title="${esc(`${c.nom} : ${v}`)}"><b>${esc(c.nom)}</b><span>${v}</span><i>${(c.objets || [objet(c.id)]).map((o) => `<img src="${esc(o)}" alt="" loading="lazy">`).join('')}</i></button>`; }).join(''); };

      const ligneprix = (nom, n, avec, sans) => `<div class="iva-prix"><div><b>${nom}</b><span>${part(n, t.nb)}</span></div><i style="--l:${pct(n, t.nb).toFixed(1)}%"></i><div><button type="button" data-iva-prix="${avec}">${nb(n)} avec</button><button type="button" data-iva-prix="${sans}">${nb(t.nb - n)} sans</button></div></div>`;
      const dessiner = (x) => {
        const l = projets(); const fini = x.etat === 'fini';
        intro.innerHTML = `<label class="iva-choix"><span>Projet</span><select data-iva-choix data-sans-recherche>${l.map((y) => `<option value="${esc(y.id)}"${y.id === x.id ? ' selected' : ''}>${esc(titreDe(y))} · ${y.etat === 'fini' ? 'terminé' : 'en cours'}</option>`).join('')}</select></label>
          <p class="iva-total">${eur(t.valeur)}</p><p class="iva-sous">Valeur du stock compté, au prix d’achat hors taxes.${t.sansPa ? ` ${nb(t.sansPa)} article${s(t.sansPa)} sans prix d’achat n’y ${t.sansPa > 1 ? 'sont' : 'est'} pas.` : ''}</p>
          <div class="iva-actions"><button type="button" class="iva-b plein" data-inv-aller="${fini ? 'analyse' : 'saisie'}/${esc(x.id)}">${fini ? 'Voir les écarts' : 'Continuer le comptage'}</button><button type="button" class="iva-b" data-iva-filtre="{}">Compte rendu</button></div>`;
        corps.innerHTML = `<div class="iva-chiffres">
            <article class="cuivre"><b>${nb(t.pieces)}</b><span>pièces en magasin</span></article>
            <article><b>${nb(t.articles)}</b><span>articles différents${t.absents ? `, et ${nb(t.absents)} cherché${s(t.absents)} mais absent${s(t.absents)}` : ''}</span></article>
            <article><b>${eur(t.vente)}</b><span>au prix de vente hors taxes${t.douteux ? `, sans les ${nb(t.douteux)} prix à vérifier` : ''}</span></article>
            <article><b>${t.achatVendable > 0 ? (t.vente / t.achatVendable).toLocaleString('fr-FR', { maximumFractionDigits: 2, minimumFractionDigits: 2 }) : '—'}</b><span>coefficient moyen entre l’achat et la vente</span></article></div>
          <section aria-labelledby="iva-tr"><div class="iva-titre"><h2 id="iva-tr">Rayon par rayon</h2><div class="iva-seg" role="group" aria-label="Mesure affichée">${Object.entries(MESURES).map(([k, m]) => `<button type="button" data-iva-mesure="${k}" aria-pressed="${k === CHOIX.mesure}">${m[0]}</button>`).join('')}</div></div><div class="iva-panneau" data-iva-rayons></div></section>
          <section aria-labelledby="iva-tc"><div class="iva-titre"><h2 id="iva-tc">Par catégorie</h2><button type="button" class="iva-b" data-iva-replier hidden>Revenir aux plus grandes</button></div>
            <div class="iva-cats"><div class="iva-mosaique" data-iva-mosaique></div>
            <ol class="iva-liste">${t.categories.map((c) => `<li><button type="button" data-iva-cat="${esc(c.id)}"><b>${esc(c.nom)}</b><span>${nb(c.articles)} article${s(c.articles)}, ${nb(c.pieces)} pièce${s(c.pieces)}</span><strong>${eur(c.valeur)}</strong><em>${part(c.valeur, t.valeur)}</em></button></li>`).join('')}</ol></div></section>
          <div class="iva-deux"><section aria-labelledby="iva-tx"><div class="iva-titre"><h2 id="iva-tx">Les prix</h2></div><div class="iva-panneau">
              ${ligneprix('Prix d’achat', t.avecPa, 'avec-pa', 'sans-pa')}${ligneprix('Prix de vente', t.avecPv, 'avec-pv', 'sans-pv')}${ligneprix('Prix moyen', t.avecPmp, 'avec-pmp', 'sans-pmp')}
              ${t.douteux ? `<button type="button" class="iva-b" data-iva-prix="douteux">${nb(t.douteux)} prix à vérifier</button>` : ''}</div></section>
            <section aria-labelledby="iva-tg"><div class="iva-titre"><h2 id="iva-tg">Ce qui pèse le plus</h2></div><ol class="iva-top">${t.top.map((y) => `<li><button type="button" data-iva-article="${esc(y.a.id)}"${S.ouvrirFiche && y.a.p ? '' : ' disabled'}><span class="iva-ph">${y.a.image ? `<img src="${esc(y.a.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}</span><span><b>${esc(y.a.nom || y.a.ref)}</b><small>${nb(y.q)} × ${D.euros(y.pa)}</small></span><strong>${eur(y.v)}</strong></button></li>`).join('')}</ol></section></div>`;
        dessinerRayons(); dessinerCats();
      };

      const charger = async () => { const n = ++tour; const x = choisi(); dessinerProjets();
        if (!x) { intro.innerHTML = '<p class="iva-sous">Créez un premier inventaire : ses résultats s’afficheront ici.</p>'; corps.innerHTML = ''; return; }
        try { const f = await S.produits((x.lignes || []).map((y) => y.produit).filter(Boolean)); if (n !== tour || !el.isConnected) return; t = tableau(S.db(), x, f); dessiner(x); }
        catch (err) { if (n === tour && el.isConnected) { intro.innerHTML = '<p class="iva-sous">Les résultats n’ont pas pu être lus.</p>'; corps.innerHTML = `<p class="iva-gris">${esc(err.message)}</p>`; } } };
      const vers = (f) => { const x = choisi(); const hote = el.closest('[data-inv-hote]') || el.parentElement; I.filtrer(x.id, f); ctx.aller(`resume/${x.id}`); if (hote) requestAnimationFrame(() => hote.scrollIntoView({ block: 'start' })); }; // l'accueil est long : le compte rendu s'ouvre en haut
      const montrer = (id) => { CHOIX.id = id; deplie = false; charger(); };

      el.addEventListener('change', (e) => { const c = e.target.closest('[data-iva-choix]'); if (c) montrer(c.value); });
      const survol = (e) => { const b = e.target.closest && e.target.closest('[data-iva-rayon]'); if (b && t) lire(t.rayons.find((y) => y.id === b.dataset.ivaRayon)); };
      el.addEventListener('pointerover', survol); el.addEventListener('focusin', survol);
      el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
        if (d.ivaProjet) { montrer(d.ivaProjet); el.scrollIntoView({ block: 'start' }); }
        else if (d.ivaMesure) { CHOIX.mesure = d.ivaMesure; corps.querySelectorAll('[data-iva-mesure]').forEach((y) => y.setAttribute('aria-pressed', y === b)); dessinerRayons(); }
        else if (d.ivaRayon) vers({ rayon: d.ivaRayon === '—' ? '' : d.ivaRayon }); else if (d.ivaCat) vers({ cat: d.ivaCat }); else if (d.ivaPrix) vers({ prix: d.ivaPrix }); else if (d.ivaFiltre) vers({});
        else if ('ivaDeplier' in d || 'ivaReplier' in d) { deplie = 'ivaDeplier' in d; dessinerCats(); corps.querySelector(deplie ? '[data-iva-replier]' : '[data-iva-deplier]').focus({ preventScroll: true }); }
        else if (d.ivaArticle) S.ouvrirFiche(d.ivaArticle);
        else if ('ivaNouveau' in d) { const ouverts = projets().filter((y) => y.etat === 'en_cours');
          const creer = async () => { b.disabled = true; try { const id = D.id('inv'); await S.modifier((db) => I.nouveau(db, { id })); CHOIX.id = ''; ctx.aller(`saisie/${id}`); } catch (err) { b.disabled = false; ctx.notifier('Inventaire non créé : ' + err.message); } };
          if (ouverts.length) I.fenetre(el, 'Un inventaire est déjà en cours', `L’inventaire du <b>${esc(titreDe(ouverts[0]))}</b> n’est pas terminé. Créer quand même un nouvel inventaire ?`, 'Créer un nouvel inventaire', creer); else creer(); } });
      if (S.ecouter) S.ecouter(() => { if (!el.isConnected) return false; charger(); });
      await charger();
    } };
  };
  D.inventaireAccueil.tableau = tableau; D.inventaireAccueil.mosaique = mosaique;
})();
