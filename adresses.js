// FMD — adresses proposées pendant la saisie (26/12/2026, demande de Yacine), partagé par le logiciel et FMD Mobile.
// Service gratuit de l'État (Base Adresse Nationale, data.geopf.fr), choisi par Yacine plutôt que Google Maps : ni clé, ni compte. France seulement.
// Une seule écoute sur la page : tout champ de CHAMPS est servi, même créé plus tard. Rien n'est écrit sans un choix de l'utilisateur.
// - formulaire avec code postal et ville : la rue va dans l'adresse, le reste (code postal, ville, département, région) dans ses cases ;
// - champ seul (agenda, frais, chantier, livraison) : adresse complète sur une ligne ;
// - code postal ou ville : communes proposées.
(() => {
  'use strict';
  const GEO = 'https://data.geopf.fr/geocodage/search';
  const CHAMPS = '[name=adresse],[name=client_adresse],[name=lieu],[name=depart],[name=arrivee],[data-c=adresse]';
  const COMMUNES = '[name=cp],[name=ville]';
  const PRES = '&lat=47.4879&lon=-0.546'; // Angers : à nom égal, l'adresse la plus proche de FMD d'abord
  const memoire = new Map();
  let champ = null, boite = null, choix = [], actif = -1, minuteur = 0, demande = null, remplit = false;

  const cases = (el) => (el.form ? el.form.elements : {});
  const genre = (el) => {
    if (!el || !el.matches || !/^(text|search|textarea)$/.test(el.type) || el.readOnly || el.disabled) return '';
    if (el.matches(CHAMPS)) return 'adresse';
    return el.matches(COMMUNES) && cases(el).cp && cases(el).ville ? 'commune' : '';
  };
  const enFrance = (el) => { const p = cases(el).pays; return !p || !p.value || /^france/i.test(p.value.trim()); };
  // Adresse sur plusieurs lignes (« Bâtiment B ») : seule la ligne du curseur est cherchée puis remplacée.
  const ligne = (el) => { const v = el.value; const c = el.selectionStart == null ? v.length : el.selectionStart; const d = v.lastIndexOf('\n', c - 1) + 1; const f = v.indexOf('\n', c); return [d, f < 0 ? v.length : f]; };
  const texte = (el) => el.value.slice(...ligne(el)).replace(/\s+/g, ' ').trim();

  async function chercher(q, communes, signal) {
    const cle = (communes ? 'c:' : 'a:') + q.toLowerCase();
    if (memoire.has(cle)) return memoire.get(cle);
    const r = await fetch(`${GEO}?q=${encodeURIComponent(q.slice(0, 200))}&index=address&autocomplete=1&limit=6${communes ? '&type=municipality' : ''}${PRES}`, { signal });
    if (!r.ok) throw new Error(`Adresses : ${r.status}`);
    const l = ((await r.json()).features || []).map((x) => x.properties || {}).filter((p) => p.postcode && p.city)
      .map((p) => ({ rue: p.type === 'municipality' ? '' : p.name, cp: p.postcode, ville: p.city, commune: p.citycode || '', region: String(p.context || '').split(', ').slice(2).join(', ') }));
    if (memoire.size > 200) memoire.clear();
    memoire.set(cle, l); return l;
  }

  function fermer() { clearTimeout(minuteur); if (demande) demande.abort(); demande = null; if (boite) boite.remove(); boite = null; choix = []; actif = -1;
    if (champ) { champ.removeAttribute('aria-expanded'); champ.removeAttribute('aria-activedescendant'); champ.removeAttribute('aria-controls'); } }

  function placer() {
    if (!boite) return; if (!champ.isConnected) { fermer(); return; }
    const r = champ.getBoundingClientRect(); const vue = window.visualViewport; const bas = vue ? vue.offsetTop + vue.height : innerHeight;
    if (r.bottom < 0 || r.top > bas) { fermer(); return; }
    const l = Math.min(Math.max(r.width, 260), innerWidth - 16); const h = boite.offsetHeight;
    boite.style.width = `${l}px`; boite.style.left = `${Math.max(8, Math.min(r.left, innerWidth - l - 8))}px`;
    boite.style.top = `${r.bottom + 4 + h > bas && r.top - h - 4 > 0 ? r.top - h - 4 : r.bottom + 4}px`;
  }

  function marquer(i) { actif = i; [...boite.querySelectorAll('[role=option]')].forEach((o, n) => { o.setAttribute('aria-selected', n === i); if (n === i) o.scrollIntoView({ block: 'nearest' }); });
    if (i < 0) champ.removeAttribute('aria-activedescendant'); else champ.setAttribute('aria-activedescendant', `adr-${i}`); }

  function montrer(l) {
    if (boite) boite.remove(); boite = null; choix = l; actif = -1; if (!l.length) { fermer(); return; }
    boite = document.createElement('div'); boite.className = 'adr-liste'; boite.id = 'adr-liste'; boite.setAttribute('role', 'listbox'); boite.setAttribute('aria-label', 'Adresses proposées');
    l.forEach((a, i) => { const o = document.createElement('div'); o.id = `adr-${i}`; o.setAttribute('role', 'option'); o.setAttribute('aria-selected', 'false');
      const b = document.createElement('b'); b.textContent = a.rue || a.ville; const s = document.createElement('span'); s.textContent = a.rue ? `${a.cp} ${a.ville}` : a.cp; o.append(b, s);
      o.addEventListener('click', () => prendre(a)); boite.append(o); });
    boite.addEventListener('mousedown', (e) => e.preventDefault()); // le champ garde le curseur
    // Dans la fenêtre ouverte s'il y en a une (le reste de la page est bloqué), et au-dessus de tout.
    (champ.closest('dialog') || document.body).append(boite);
    if (boite.showPopover) { boite.popover = 'manual'; boite.showPopover(); }
    champ.setAttribute('aria-expanded', 'true'); champ.setAttribute('aria-controls', 'adr-liste'); placer();
  }

  function ecrire(el, v) { if (!el || el.value === v) return; el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }

  function prendre(a) {
    const el = champ, f = cases(el), g = genre(el); const separe = el.name === 'adresse' && f.cp && f.ville;
    remplit = true;
    try {
      if (g === 'adresse') { const [d, fin] = ligne(el); const t = separe ? a.rue : [a.rue, `${a.cp} ${a.ville}`].filter(Boolean).join(', ');
        const c = d + t.length; ecrire(el, el.value.slice(0, d) + t + el.value.slice(fin)); try { el.setSelectionRange(c, c); } catch { /* champ sans curseur */ } }
      if (separe || g === 'commune') {
        // Une ville a parfois plusieurs codes postaux : celui déjà écrit reste s'il est du même département.
        if (g === 'adresse' || el.name === 'cp' || f.cp.value.slice(0, 2) !== a.cp.slice(0, 2)) ecrire(f.cp, a.cp);
        ecrire(f.ville, a.ville);
        if (f.departement && window.FMDSiret) ecrire(f.departement, window.FMDSiret.departement(a.cp, a.commune));
        if (f.region && a.region) ecrire(f.region, a.region);
      }
    } finally { remplit = false; }
    fermer();
  }

  document.addEventListener('input', (e) => {
    if (remplit) return; const el = e.target; const g = genre(el); fermer(); if (!g) return;
    champ = el; el.setAttribute('autocomplete', 'off'); const q = texte(el);
    if (q.length < 3 || !/^[\p{L}\d]/u.test(q) || (g === 'commune' && /^\d+$/.test(q) && q.length < 5) || !enFrance(el)) return;
    minuteur = setTimeout(async () => { const d = demande = new AbortController();
      try { const l = await chercher(q, g === 'commune', d.signal); if (demande === d && document.activeElement === el && texte(el) === q) montrer(l); } catch { /* hors ligne ou service arrêté : la saisie à la main continue */ } }, 250);
  });
  document.addEventListener('keydown', (e) => {
    if (!boite || e.target !== champ) return; const n = choix.length;
    if (e.key === 'ArrowDown') marquer((actif + 1) % n); else if (e.key === 'ArrowUp') marquer((actif <= 0 ? n : actif) - 1);
    else if (e.key === 'Enter' && actif >= 0) prendre(choix[actif]); else if (e.key === 'Escape') fermer(); else { if (e.key === 'Tab' || e.key === 'Enter') fermer(); return; }
    e.preventDefault(); e.stopPropagation();
  }, true);
  document.addEventListener('focusout', (e) => { if (e.target === champ) fermer(); });
  document.addEventListener('scroll', (e) => { if (boite && e.target !== boite) placer(); }, true);
  addEventListener('resize', placer); if (window.visualViewport) window.visualViewport.addEventListener('resize', placer);
})();
