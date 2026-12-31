// FMD — Module « Mails » (Organisation) — 31 déc. 2026, demande de Yacine : « mettre la boîte mail directement sur le logiciel,
// voir et répondre aux mails depuis le logiciel, sur PC ou Android ». Même fichier sur PC et dans FMD Mobile.
// Tout passe par la fonction serveur « mails » (infra/vps/fonctions/mails) : IONOS en IMAP / SMTP, mot de passe chiffré sur le serveur,
// une boîte par compte. Rien n'est copié dans la base ni gardé sur l'appareil, sauf le brouillon en cours (localStorage).
// Un mail reçu est un contenu étranger : il s'affiche dans un cadre isolé, sans script ni formulaire, images d'Internet bloquées
// jusqu'à « Afficher les images » (elles préviennent l'expéditeur que le mail est ouvert).
// « Rédiger avec l'IA » (31/12/2026) : le texte proposé arrive dans la réponse, au-dessus de la signature ; il se relit, se corrige, s'annule, et ne part jamais seul.
// API : window.FMDMails = { monter(zone, ctx), appeler(sb, demande) } ; ctx = { sb, moi, notifier, esc, plein(oui) facultatif }.
(function () {
  'use strict';
  const MAX = 10 * 1024 * 1024, ROLES = { reception: 'Boîte de réception', envoyes: 'Envoyés', brouillons: 'Brouillons', archives: 'Archives', indesirables: 'Indésirables', corbeille: 'Corbeille' }, ORDRE = Object.keys(ROLES);
  const TRAITS = { reception: 'M3 13l3-8h12l3 8v6H3zM3 13h5l1.500 3h5L16 13h5', envoyes: 'M21 3L10 14M21 3l-7 18-4-7-7-4z', brouillons: 'M4 20l1-5L16 4l4 4L9 19z', archives: 'M3 5h18v4H3zM5 9v11h14V9M10 13h4', indesirables: 'M12 3l9 5v8l-9 5-9-5V8zM12 8v5M12 16v.5', corbeille: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', dossier: 'M3 6h6l2 2h10v11H3z',
    trombone: 'M20 11l-8.500 8.500a5 5 0 0 1-7-7L13 4a3.300 3.300 0 0 1 4.700 4.700L9.500 17a1.700 1.700 0 0 1-2.400-2.400L14.500 7', repondre: 'M9 6L3 12l6 6M3 12h11a7 7 0 0 1 7 7', tous: 'M8 6l-6 6 6 6M13 6l-6 6 6 6M7 12h8a6 6 0 0 1 6 6', transferer: 'M15 6l6 6-6 6M21 12H10a7 7 0 0 0-7 7', etoile: 'M12 3.500l2.700 5.500 6 .9-4.300 4.200 1 6-5.400-2.800-5.400 2.800 1-6L3.300 9.900l6-.9z', nonlu: 'M3 6h18v12H3zM3 7l9 7 9-7', actualiser: 'M20 11a8 8 0 1 0-2 6M20 5v6h-6', retour: 'M15 5l-7 7 7 7', reglages: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 4.500v5M8 14.500v5', crayon: 'M4 20l1-5L16 4l4 4L9 19z', ia: 'M10 4l1.800 5.200L17 11l-5.200 1.800L10 18l-1.800-5.200L3 11l5.200-1.800zM18.500 3v4M16.500 5h4M18.500 16v4M16.500 18h4' };
  const ico = (n, t = 18) => `<svg viewBox="0 0 24 24" width="${t}" height="${t}" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${TRAITS[n] || TRAITS.dossier}"/></svg>`;
  const poids = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1).replace('.', ',')} Mo` : `${Math.max(1, Math.round(n / 1024))} Ko`);
  const quand = (v, long) => { const d = new Date(v), auj = new Date(); if (isNaN(d) || +d < 1e9) return ''; if (long) return d.toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    return d.toDateString() === auj.toDateString() ? d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('fr-FR', d.getFullYear() === auj.getFullYear() ? { day: 'numeric', month: 'short' } : { day: '2-digit', month: '2-digit', year: '2-digit' }); };
  const nomDe = (x) => (x ? x.nom || x.adresse : ''), ecrit = (x) => (x.nom && !/[,;<>"]/.test(x.nom) ? `${x.nom} <${x.adresse}>` : x.adresse);
  const lire = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
  const ecrire = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* brouillon non gardé */ } };
  const jeton = () => { const o = crypto.getRandomValues(new Uint8Array(16)); return [...o].map((x) => x.toString(16).padStart(2, '0')).join(''); };

  /** Appel de la fonction serveur. Une erreur expliquée garde son « code » (relier, motdepasse, incertain). */
  async function appeler(sb, demande) {
    const { data, error } = await sb.functions.invoke('mails', { body: demande }); if (!error) return data;
    let j = null; try { j = await error.context.json(); } catch { /* pas de réponse lisible */ }
    const e = new Error((j && j.erreur) || 'Pas de réponse du serveur FMD : vérifiez Internet, puis réessayez.'); e.code = (j && j.code) || (j && j.erreur ? '' : 'reseau'); throw e;
  }
  const enB64 = (f) => new Promise((oui, non) => { const r = new FileReader(); r.onload = () => oui(String(r.result).replace(/^[^,]*,/, '')); r.onerror = () => non(new Error('fichier illisible')); r.readAsDataURL(f); });

  /** HTML d'un mail reçu, nettoyé. Le cadre isolé et sa règle de contenu bloquent déjà scripts et formulaires : ceci est la seconde barrière. */
  function nettoyer(html, images, distantes) {
    const d = new DOMParser().parseFromString(html, 'text/html'); let bloquees = 0;
    d.querySelectorAll('script,iframe,frame,object,embed,form,base,meta,link,audio,video,svg,math,template,noscript,input,button,select,textarea').forEach((x) => { if (x.tagName === 'FORM') x.replaceWith(...x.childNodes); else x.remove(); });
    d.querySelectorAll('*').forEach((x) => { for (const a of [...x.attributes]) if (/^on/i.test(a.name) || a.name === 'srcset' || (/^(href|src|action|background|poster|xlink:href)$/i.test(a.name) && /^\s*(javascript|vbscript|file|blob)\s*:/i.test(a.value.replace(/[\u0000-\u0020]/g, '')))) x.removeAttribute(a.name); });
    d.querySelectorAll('img').forEach((i) => { const s = (i.getAttribute('src') || '').trim(); if (/^cid:/i.test(s)) { let c = s.slice(4); try { c = decodeURIComponent(c); } catch { /* tel quel */ } if (images[c]) i.src = images[c]; else i.remove(); } else if (/^(https?:)?\/\//i.test(s)) { if (!distantes) { bloquees++; i.removeAttribute('src'); } else i.setAttribute('src', s.replace(/^(http:)?\/\//i, 'https://')); } else if (!/^data:image\//i.test(s)) i.remove(); });
    if (!distantes && /url\(\s*['"]?\s*(https?:)?\/\//i.test(d.documentElement.outerHTML)) bloquees++; if (!distantes) bloquees += d.querySelectorAll('[background]').length;
    const csp = `default-src 'none'; style-src 'unsafe-inline'; img-src data:${distantes ? ' https:' : ''}`;
    return { bloquees, page: `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="referrer" content="no-referrer"><style>html{background:#fff;color:#1a1310}body{margin:0;padding:18px 20px;font:15px/1.55 Arial,sans-serif;overflow-wrap:anywhere}img{max-width:100%;height:auto}table{max-width:100%}pre{white-space:pre-wrap}</style>${[...d.querySelectorAll('style')].map((x) => { const t = x.outerHTML; x.remove(); return t; }).join('')}</head>${d.body.outerHTML}</html>` };
  }
  const enTexte = (html) => { const d = new DOMParser().parseFromString(html, 'text/html'); d.querySelectorAll('script,style,head,title').forEach((x) => x.remove()); d.querySelectorAll('br').forEach((x) => x.replaceWith('\n')); d.querySelectorAll('p,div,tr,li,h1,h2,h3,h4,table').forEach((x) => x.append('\n')); return d.body.textContent.replace(/[ \t\u00a0]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim(); };

  function monter(zone, ctx) {
    const { sb, moi, notifier, esc } = ctx, cleB = `fmd-mails-brouillon-${moi.id}`, api = (o) => appeler(sb, o);
    const S = { boite: null, dossiers: [], dossier: 'INBOX', mails: [], suite: null, total: 0, q: '', nonLus: false, ouvert: null, mail: null, distantes: false, vue: '', ecrit: null, signature: '' };
    let detruit = false, tour = 0, tourMail = 0, minuteur = null, attente = null, envoiEnCours = false;
    zone.classList.add('page-mails'); const $ = (s) => zone.querySelector(s);
    const telephone = () => window.matchMedia('(max-width: 899px)').matches;
    const roleActuel = () => (S.dossiers.find((d) => d.chemin === S.dossier) || {}).role || (S.dossier === 'INBOX' ? 'reception' : ''), nomDossier = (d) => ROLES[d.role] || d.nom;
    /** « lecture » ou « ecriture » : sur téléphone, prend tout l'écran à la place de la liste. */
    function montrer(vue) { S.vue = vue; zone.dataset.vue = vue; if (ctx.plein) ctx.plein(!!vue && telephone()); }
    function erreur(e, ou) {
      if (detruit) return; if (e.code === 'relier' || e.code === 'motdepasse') { formulaire(e.code === 'motdepasse' ? e.message : ''); return; }
      if (ou) ou.innerHTML = `<div class="ma-vide"><b>${esc(e.message)}</b><button type="button" class="btn btn-ligne petit" data-ma-reessayer>Réessayer</button></div>`; else notifier(e.message);
    }

    /* ---------- Relier la boîte ---------- */
    async function formulaire(message) {
      montrer(''); clearInterval(minuteur); const p = await profil(); if (detruit) return;
      const pm = (p.preferences || {}).mail_ionos || {}, a = (S.boite && S.boite.adresse) || pm.adresse || (/@fmdistrib\.fr$/i.test(p.email || '') ? p.email : ''), relie = S.boite && S.boite.relie;
      zone.innerHTML = `<form class="ma-relier" novalidate><h2>${relie ? 'Votre boîte mail' : 'Reliez votre boîte mail'}</h2><p>Lisez vos mails IONOS et répondez sans quitter FMD. Vous le faites une seule fois : la boîte s’ouvre ensuite sur tous vos appareils.</p>
        <label>Adresse<input type="email" name="adresse" value="${esc(a)}" placeholder="prenom.nom@fmdistrib.fr" autocomplete="username" required></label>
        <label>Mot de passe de la boîte mail<input type="password" name="motdepasse" autocomplete="current-password" required></label>
        <label>Nom affiché aux destinataires<input name="nom" maxlength="80" value="${esc((S.boite && S.boite.nom) || pm.nom || moi.nom || '')}"></label>
        <p class="ma-info${message ? ' erreur' : ''}" role="status">${esc(message || '')}</p>
        <div class="ma-boutons"><button class="btn btn-metal" type="submit">${relie ? 'Enregistrer' : 'Relier ma boîte'}</button>${relie ? '<button type="button" class="btn btn-ligne" data-ma-fermer-regl>Retour aux mails</button><button type="button" class="btn btn-ligne" data-ma-delier>Délier la boîte</button>' : ''}</div>
        <small>C’est le mot de passe de la boîte mail, pas celui de FMD ni du compte client IONOS. Il est chiffré sur le serveur FMD et n’est jamais réaffiché. Vous seul voyez vos mails dans FMD.</small></form>`;
      const f = $('form'), info = $('.ma-info');
      f.addEventListener('submit', async (e) => { e.preventDefault(); const b = f.querySelector('[type=submit]'); if (b.disabled) return; b.disabled = true; info.className = 'ma-info'; info.textContent = 'Connexion à IONOS…';
        try { const r = await api({ action: 'relier', adresse: f.adresse.value, motdepasse: f.motdepasse.value, nom: f.nom.value }); if (detruit) return; S.boite = r; S.dossier = 'INBOX'; S.q = ''; S.nonLus = false; S.dossiers = []; notifier(`Boîte ${r.adresse} reliée.`); ecran(); }
        catch (er) { if (detruit) return; b.disabled = false; info.className = 'ma-info erreur'; info.textContent = er.message; } });
    }
    let fiche = null; async function profil() { if (!fiche) { const { data } = await sb.from('profils').select('*').eq('id', moi.id).single(); fiche = data || {}; } return fiche; }
    async function chargerSignature() { // celle des devis (Paramètres › Général), sinon faite avec la fiche du compte
      const p = await profil(), s = (p.preferences || {}).signature_mail;
      S.signature = typeof s === 'string' && s.trim() ? s.trim() : [p.nom || moi.nom, p.fonction ? `${p.fonction} · FMD` : 'FMD · Quincaillerie · Outillage · Climatisation', [p.telephone, S.boite.adresse].filter(Boolean).join(' · '), 'www.fmdistrib.fr'].filter(Boolean).join('\n');
    }

    /* ---------- Écran ---------- */
    function ecran() {
      montrer(''); S.ouvert = null; S.mail = null; S.ecrit = null;
      zone.innerHTML = `<aside class="ma-cote"><button type="button" class="btn btn-metal" data-ma-ecrire>${ico('crayon')} Nouveau mail</button><nav class="ma-dossiers" aria-label="Dossiers"></nav><button type="button" class="ma-boite" data-ma-reglages title="Régler la boîte">${ico('reglages', 16)}<span>${esc(S.boite.adresse)}</span></button></aside>
        <section class="ma-liste" aria-label="Mails"><header><div class="ma-tete"><select class="ma-choix" aria-label="Dossier"></select><h2></h2><button type="button" class="ma-rond" data-ma-actualiser aria-label="Actualiser" title="Actualiser">${ico('actualiser')}</button><button type="button" class="ma-rond ma-tel" data-ma-reglages aria-label="Régler la boîte">${ico('reglages')}</button><button type="button" class="ma-rond ma-tel plein" data-ma-ecrire aria-label="Nouveau mail">${ico('crayon')}</button></div>
          <div class="ma-filtres"><input type="search" placeholder="Rechercher dans ce dossier" aria-label="Rechercher dans ce dossier"><button type="button" data-ma-nonlus aria-pressed="false">Non lus</button></div></header><div class="ma-lignes"></div></section>
        <section class="ma-lecture" aria-label="Mail ouvert"></section>`;
      vide(); dessinerDossiers(); charger(); chargerDossiers(); chargerSignature().catch(() => {});
      const b = lire(cleB); if (b && b.jeton && (b.texte || b.a || b.sujet)) $('.ma-lecture').insertAdjacentHTML('afterbegin', '<button type="button" class="ma-reprendre" data-ma-reprendre>Reprendre le mail commencé</button>'), telephone() && $('.ma-liste header').insertAdjacentHTML('beforeend', '<button type="button" class="ma-reprendre" data-ma-reprendre>Reprendre le mail commencé</button>');
      clearInterval(minuteur); minuteur = setInterval(() => { if (!document.hidden) rafraichir(); }, 120000);
    }
    const vide = () => { $('.ma-lecture').innerHTML = '<div class="ma-vide"><b>Choisissez un mail</b><p>Il s’ouvre ici, avec ses pièces jointes.</p></div>'; };
    function dessinerDossiers() {
      const l = S.dossiers.length ? S.dossiers : [{ chemin: 'INBOX', nom: 'INBOX', role: 'reception', nonLus: 0 }]; l.sort((a, b) => ((ORDRE.indexOf(a.role) + 99) % 99) - ((ORDRE.indexOf(b.role) + 99) % 99) || a.nom.localeCompare(b.nom, 'fr'));
      $('.ma-dossiers').innerHTML = l.map((d) => `<button type="button" data-ma-dossier="${esc(d.chemin)}" class="${d.chemin === S.dossier ? 'actif' : ''}"${d.chemin === S.dossier ? ' aria-current="true"' : ''}>${ico(d.role || 'dossier')}<span>${esc(nomDossier(d))}</span>${d.nonLus && d.role !== 'corbeille' ? `<em>${d.nonLus}</em>` : ''}</button>`).join('');
      $('.ma-choix').innerHTML = l.map((d) => `<option value="${esc(d.chemin)}"${d.chemin === S.dossier ? ' selected' : ''}>${esc(nomDossier(d))}${d.nonLus && d.role !== 'corbeille' ? ` (${d.nonLus})` : ''}</option>`).join('');
      $('.ma-liste h2').textContent = nomDossier(l.find((d) => d.chemin === S.dossier) || l[0]);
    }
    async function chargerDossiers() { try { const r = await api({ action: 'dossiers' }); if (detruit || !$('.ma-dossiers')) return; S.dossiers = r.dossiers; dessinerDossiers(); if (S.mail) dessinerMail(); } catch { /* la liste dit déjà ce qui ne va pas */ } }
    const compterNonLus = (n) => { const d = S.dossiers.find((x) => x.chemin === S.dossier); if (d) { d.nonLus = Math.max(0, d.nonLus + n); dessinerDossiers(); } };
    function ligne(m) {
      const role = roleActuel(), sortant = role === 'envoyes' || role === 'brouillons', qui = sortant ? (m.a.length ? 'À : ' + m.a.map(nomDe).join(', ') : 'Sans destinataire') : nomDe(m.de[0]) || 'Expéditeur inconnu';
      return `<button type="button" class="ma-ligne${m.lu ? '' : ' non-lu'}${S.ouvert === m.uid ? ' actif' : ''}" data-ma-mail="${m.uid}"><span class="ma-qui">${esc(qui)}</span><time>${esc(quand(m.date))}</time><span class="ma-sujet">${esc(m.sujet || '(sans objet)')}</span><span class="ma-signes">${m.repondu ? `<i title="Répondu">${ico('repondre', 15)}</i>` : ''}${m.pieces ? `<i title="Pièce jointe">${ico('trombone', 15)}</i>` : ''}${m.suivi ? `<i class="suivi" title="Suivi">${ico('etoile', 15)}</i>` : ''}</span>${m.lu ? '' : '<span class="ma-cache">Non lu</span>'}</button>`;
    }
    function dessinerListe() {
      const z = $('.ma-lignes'); if (!z) return;
      z.innerHTML = S.mails.length ? S.mails.map(ligne).join('') + (S.suite != null ? '<button type="button" class="btn btn-ligne petit ma-suite" data-ma-suite>Afficher les mails plus anciens</button>' : '') : `<div class="ma-vide"><b>${S.q ? 'Aucun mail trouvé' : S.nonLus ? 'Aucun mail non lu' : 'Ce dossier est vide'}</b>${S.q ? '<p>La recherche porte sur l’objet, les adresses et le texte de ce dossier.</p>' : ''}</div>`;
    }
    const demande = (debut) => ({ action: 'liste', dossier: S.dossier, debut, q: S.q, nonLus: S.nonLus });
    async function charger() {
      const t = ++tour, z = $('.ma-lignes'); z.innerHTML = '<div class="ma-vide"><span class="spin" aria-hidden="true"></span><p>Lecture de la boîte…</p></div>';
      try { const r = await api(demande(0)); if (detruit || t !== tour) return; S.mails = r.mails; S.suite = r.suite; dessinerListe(); } catch (e) { if (t === tour) erreur(e, z); }
    }
    async function suite(b) {
      const t = tour; b.disabled = true; b.textContent = 'Lecture…';
      try { const r = await api(demande(S.suite)); if (detruit || t !== tour) return; const deja = new Set(S.mails.map((m) => m.uid)); S.mails = S.mails.concat(r.mails.filter((m) => !deja.has(m.uid))); S.suite = r.suite; dessinerListe(); } catch (e) { if (t !== tour) return; dessinerListe(); erreur(e); }
    }
    /** Nouveaux mails, sans déranger la lecture ni les pages déjà ouvertes. */
    async function rafraichir(dire) {
      if (!$('.ma-lignes')) return; const t = tour;
      try { const r = await api(demande(0)); if (detruit || t !== tour) return;
        const bas = r.mails.length ? r.mails[r.mails.length - 1].uid : 0, restes = r.suite == null ? [] : S.mails.filter((m) => m.uid < bas), avant = JSON.stringify(S.mails); S.mails = r.mails.concat(restes); S.suite = r.suite == null ? null : S.mails.length < r.total ? S.mails.length : null;
        if (JSON.stringify(S.mails) !== avant || !$('.ma-ligne')) { const z = $('.ma-lignes'), h = z.scrollTop; dessinerListe(); z.scrollTop = h; } chargerDossiers(); if (dire) notifier('Boîte à jour.'); }
      catch (e) { if (dire && t === tour) erreur(e); }
    }

    /* ---------- Un mail ---------- */
    async function ouvrirMail(u) {
      if (S.ecrit) garder(); S.ecrit = null; S.ouvert = u; S.mail = null; S.distantes = false; const t = ++tourMail, z = $('.ma-lecture'), dossier = S.dossier; montrer('lecture'); dessinerActif();
      z.innerHTML = `${telephone() ? `<div class="ma-barre"><button type="button" class="ma-rond" data-ma-retour aria-label="Retour à la liste">${ico('retour')}</button></div>` : ''}<div class="ma-corps"><div class="ma-vide"><span class="spin" aria-hidden="true"></span></div></div>`;
      try { const m = await api({ action: 'lire', dossier, uid: u }); if (detruit || t !== tourMail || S.ecrit) return; S.mail = Object.assign(m, { dossier }); const x = S.mails.find((y) => y.uid === u); if (x && !x.lu && dossier === S.dossier) { x.lu = true; compterNonLus(-1); dessinerActif(); } dessinerMail(); }
      catch (e) { if (t === tourMail && !S.ecrit) { const c = $('.ma-lecture .ma-corps'); erreur(e, c); const r = c && c.querySelector('[data-ma-reessayer]'); if (r) r.dataset.maReessayer = 'mail'; } }
    }
    function dessinerActif() { zone.querySelectorAll('[data-ma-mail]').forEach((b) => { const m = S.mails.find((x) => String(x.uid) === b.dataset.maMail); if (m) { b.classList.toggle('actif', m.uid === S.ouvert); b.classList.toggle('non-lu', !m.lu); const c = b.querySelector('.ma-cache'); if (c && m.lu) c.remove(); } }); }
    function dessinerMail() {
      const m = S.mail, z = $('.ma-lecture'); if (!m || !z || S.ecrit) return; const h = m.html ? nettoyer(m.html, m.images || {}, S.distantes) : null, role = (S.dossiers.find((d) => d.chemin === m.dossier) || {}).role, autres = m.a.length + m.cc.length > 1;
      const b = (a, i, t, seul) => `<button type="button" class="${seul ? 'ma-rond' : 'btn btn-ligne petit'}" ${a} title="${t}"${seul ? ` aria-label="${t}"` : ''}>${ico(i)}${seul ? '' : `<span>${t}</span>`}</button>`, cibles = S.dossiers.filter((d) => d.chemin !== m.dossier && d.role !== 'envoyes' && d.role !== 'brouillons' && d.role !== 'corbeille');
      z.innerHTML = `<div class="ma-barre">${telephone() ? b('data-ma-retour', 'retour', 'Retour à la liste', 1) : ''}${b('data-ma-rep="repondre"', 'repondre', 'Répondre')}${autres ? b('data-ma-rep="tous"', 'tous', 'Répondre à tous') : ''}${telephone() ? '' : b('data-ma-rep="ia"', 'ia', 'Répondre avec l’IA')}${b('data-ma-rep="transferer"', 'transferer', 'Transférer')}<span class="ma-pousse"></span>
          ${b('data-ma-suivi', 'etoile', m.suivi ? 'Ne plus suivre' : 'Suivre', 1).replace('ma-rond', m.suivi ? 'ma-rond suivi' : 'ma-rond')}${b('data-ma-nonlu', 'nonlu', 'Marquer comme non lu', 1)}${cibles.length ? `<label class="ma-rond ma-deplacer" title="Déplacer vers un dossier">${ico('dossier')}<select class="ma-ranger" aria-label="Déplacer vers un dossier"><option value="">Déplacer vers…</option>${cibles.map((d) => `<option value="${esc(d.chemin)}">${esc(nomDossier(d))}</option>`).join('')}</select></label>` : ''}${role === 'corbeille' ? '' : b('data-ma-corbeille', 'corbeille', 'Mettre à la corbeille', 1)}</div>
        <div class="ma-corps"><h3>${esc(m.sujet || '(sans objet)')}</h3><div class="ma-entete"><b>${esc(nomDe(m.de[0]) || 'Expéditeur inconnu')}</b>${m.de[0] && m.de[0].nom ? `<span>${esc(m.de[0].adresse)}</span>` : ''}<time>${esc(quand(m.date, 1))}</time><small>À : ${esc(m.a.map(ecrit).join(', ') || '—')}${m.cc.length ? `<br>Copie : ${esc(m.cc.map(ecrit).join(', '))}` : ''}</small></div>
        ${telephone() ? b('data-ma-rep="ia"', 'ia', 'Répondre avec l’IA').replace('petit', 'petit ma-rep-ia') : ''}${m.pieces.length ? `<div class="ma-pieces">${m.pieces.map((p, i) => `<button type="button" data-ma-piece="${i}">${ico('trombone', 16)}<span>${esc(p.nom)}</span><small>${poids(p.taille)}</small></button>`).join('')}</div>` : ''}
        ${h && h.bloquees && !S.distantes ? '<div class="ma-images">Les images d’Internet sont bloquées : les afficher peut prévenir l’expéditeur que vous avez ouvert le mail. <button type="button" class="ma-lien" data-ma-images>Afficher les images</button></div>' : ''}${h ? '<iframe class="ma-cadre" title="Contenu du mail" sandbox="allow-same-origin" referrerpolicy="no-referrer"></iframe>' : `<div class="ma-texte">${liens(m.texte.trim() || 'Ce mail ne contient pas de texte.')}</div>`}</div>`;
      if (h) { const c = z.querySelector('.ma-cadre');
        // « allow-same-origin » sans « allow-scripts » : aucun script du mail ne tourne, FMD peut mesurer la hauteur et reprendre les liens.
        c.addEventListener('load', () => { const d = c.contentDocument; if (!d || !d.body) return; const mesurer = () => { if (c.isConnected) c.style.height = Math.min(30000, Math.max(d.body.scrollHeight, d.documentElement.offsetHeight) + 4) + 'px'; }; mesurer(); [...d.images].forEach((i) => i.addEventListener('load', mesurer)); new ResizeObserver(mesurer).observe(c.parentElement); d.addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('a[href],area[href]'); if (!a) return; e.preventDefault(); suivre(a.getAttribute('href')); }); });
        c.srcdoc = h.page; }
    }
    const liens = (t) => esc(t).replace(/\bhttps?:\/\/[^\s<]+[^\s<.,;:!?)]/g, (u) => `<a href="${u}" data-ma-url>${u}</a>`);
    function suivre(u) { u = String(u || '').trim(); if (/^mailto:/i.test(u)) { let a = u.slice(7).split('?')[0]; try { a = decodeURIComponent(a); } catch { /* tel quel */ } composer({ a }); } else if (/^https?:\/\//i.test(u)) window.open(u, '_blank', 'noopener,noreferrer'); }
    async function piece(i, b) {
      const m = S.mail, p = m.pieces[i]; if (b.disabled) return; b.disabled = true; b.classList.add('attend');
      try {
        const d = await api({ action: 'piece', dossier: m.dossier, uid: m.uid, part: p.part }); const f = new File([d], p.nom, { type: p.type });
        // Appli Android : pas de dossier « Téléchargements » pour une page, le menu de partage permet d'ouvrir ou d'enregistrer.
        if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: p.nom }); return; } catch (e) { if (e.name === 'AbortError') return; } }
        const u = URL.createObjectURL(f), a = document.createElement('a'); a.href = u; a.download = p.nom; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
      } catch (e) { erreur(e); } finally { b.disabled = false; b.classList.remove('attend'); }
    }
    function retirer(u) { const i = S.mails.findIndex((x) => x.uid === u), suivant = S.mails[i + 1] || S.mails[i - 1]; if (i >= 0) S.mails.splice(i, 1); if (S.suite != null) S.suite = Math.max(0, S.suite - 1); if (S.ouvert === u) { S.ouvert = null; S.mail = null; if (!S.ecrit) { montrer(''); vide(); } } dessinerListe(); if (suivant && !telephone()) { const b = $(`[data-ma-mail="${suivant.uid}"]`); if (b) b.focus(); } }
    async function deplacer(vers, dit) { const m = S.mail; if (!m || m.part) return; m.part = true; try { await api({ action: 'deplacer', dossier: m.dossier, uids: [m.uid], vers }); if (detruit) return; if (m.dossier === S.dossier) retirer(m.uid); notifier(dit); chargerDossiers(); } catch (e) { m.part = false; dessinerMail(); erreur(e); } }
    async function marquer(quoi, oui) { const m = S.mail; try { await api({ action: 'marquer', dossier: m.dossier, uids: [m.uid], quoi, oui }); const x = S.mails.find((y) => y.uid === m.uid); if (detruit) return; if (quoi === 'suivi') { m.suivi = oui; if (x) x.suivi = oui; dessinerListe(); if (S.mail === m) dessinerMail(); } else { if (x) x.lu = oui; compterNonLus(1); S.ouvert = null; S.mail = null; montrer(''); vide(); dessinerListe(); } } catch (e) { erreur(e); } }

    /* ---------- Écrire ---------- */
    function repondre(genre) {
      const m = S.mail, moiA = S.boite.adresse.toLowerCase(), deMoi = m.de[0] && m.de[0].adresse.toLowerCase() === moiA, pas = (l, non = []) => l.filter((x) => x.adresse && x.adresse.toLowerCase() !== moiA && !non.includes(x.adresse.toLowerCase()));
      const corps = (m.texte.trim() || enTexte(m.html)).slice(0, 60000), s = m.sujet.replace(/^\s*((re|r[ée]p|fw|fwd|tr)\s*:\s*)+/i, ''), signe = '\n\n' + (S.signature ? S.signature + '\n\n' : '');
      if (genre === 'transferer') return composer({ sujet: 'Tr : ' + s, texte: `${signe}---------- Mail transféré ----------\nDe : ${m.de.map(ecrit).join(', ')}\nDate : ${quand(m.date, 1)}\nObjet : ${m.sujet}\nÀ : ${m.a.map(ecrit).join(', ')}\n\n${corps}`, source: { genre: 'transferer', dossier: m.dossier, uid: m.uid }, origine: m.pieces.map((p) => ({ part: p.part, nom: p.nom, taille: p.taille })) });
      const a = deMoi ? m.a : m.repondreA.length ? m.repondreA : m.de, pris = a.map((x) => x.adresse.toLowerCase());
      composer({ ia: genre === 'ia', a: a.map(ecrit).join(', '), cc: genre === 'tous' ? pas(deMoi ? m.cc : [...m.a, ...m.cc], pris).map(ecrit).join(', ') : '', sujet: 'Re: ' + s, texte: `${signe}Le ${quand(m.date, 1)}, ${nomDe(m.de[0])} a écrit :\n${corps.split('\n').map((l) => '> ' + l).join('\n')}`, source: { genre: 'repondre', dossier: m.dossier, uid: m.uid } });
    }
    function composer(o, repris) {
      if (envoiEnCours) return; const b = lire(cleB); if (S.ecrit) garder();
      if (!repris && b && b.touche && (b.texte || b.a) && !window.confirm('Un mail commencé n’est pas envoyé. L’abandonner pour en écrire un nouveau ?')) return composer(b, true);
      if (!repris) ecrire(cleB, null);
      S.ecrit = Object.assign({ a: '', cc: '', cci: '', sujet: '', texte: S.signature ? '\n\n' + S.signature : '', source: null, origine: [], jeton: jeton(), touche: false }, o, { fichiers: [] }); const E = S.ecrit;
      montrer('ecriture'); $('.ma-lecture').innerHTML = `<form class="ma-ecrire" novalidate><div class="ma-barre"><button type="button" class="ma-rond" data-ma-quitter aria-label="Fermer, le mail reste commencé" title="Fermer, le mail reste commencé">${ico('retour')}</button><b>${E.source ? (E.source.genre === 'repondre' ? 'Répondre' : 'Transférer') : 'Nouveau mail'}</b><span class="ma-pousse"></span><button type="button" class="btn btn-ligne petit" data-ma-jeter>Abandonner</button><button type="submit" class="btn btn-metal petit">${ico('envoyes', 16)} Envoyer</button></div>
        <div class="ma-champs"><label>À<input name="a" type="text" inputmode="email" autocapitalize="off" autocomplete="off" value="${esc(E.a)}" placeholder="adresse@client.fr, autre@client.fr"></label>${E.cc || E.cci ? '' : '<button type="button" class="ma-lien" data-ma-copies>Ajouter une copie</button>'}<div class="ma-copies"${E.cc || E.cci ? '' : ' hidden'}><label>Copie<input name="cc" type="text" inputmode="email" autocapitalize="off" autocomplete="off" value="${esc(E.cc)}"></label><label>Copie cachée<input name="cci" type="text" inputmode="email" autocapitalize="off" autocomplete="off" value="${esc(E.cci)}"></label></div><label>Objet<input name="sujet" maxlength="300" value="${esc(E.sujet)}"></label></div>
        ${E.source && E.source.genre === 'repondre' ? `<div class="ma-ia"><button type="button" class="btn btn-ligne petit" data-ma-ia aria-expanded="${!!E.ia}"${E.ia ? ' hidden' : ''}>${ico('ia', 16)} Rédiger avec l’IA</button><div class="ma-ia-zone"${E.ia ? '' : ' hidden'}><label>Ce que vous voulez répondre<input name="indications" maxlength="1000" autocomplete="off" placeholder="Facultatif : d’accord pour mardi, demander les dimensions…"></label><div class="ma-ia-actions"><button type="button" class="btn btn-metal petit" data-ma-proposer>${ico('ia', 16)} <span>Proposer une réponse</span></button><button type="button" class="btn btn-ligne petit" data-ma-ia-annuler hidden>Annuler la proposition</button></div><small>Le mail est transmis à Claude (Anthropic). Relisez avant d’envoyer.</small></div></div>` : ''}
        <textarea name="texte" aria-label="Message" placeholder="Votre message"></textarea>
        <div class="ma-joindre"><label class="btn btn-ligne petit">${ico('trombone', 16)} Joindre des fichiers<input type="file" multiple hidden></label><div class="ma-pieces"></div></div><p class="ma-info" role="status"></p></form>`;
      const f = $('.ma-ecrire'), t = f.texte; t.value = E.texte; dessinerFichiers();
      f.addEventListener('input', (e) => { if (e.target.type === 'file' || e.target.name === 'indications') return; E.touche = true; clearTimeout(attente); attente = setTimeout(garder, 400); });
      f.querySelector('[type=file]').addEventListener('change', (e) => { ajouter([...e.target.files]); e.target.value = ''; });
      f.addEventListener('dragover', (e) => e.preventDefault()); f.addEventListener('drop', (e) => { if (e.dataTransfer.files.length) { e.preventDefault(); ajouter([...e.dataTransfer.files]); } });
      if (f.indications) f.indications.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); proposer(); } });
      f.addEventListener('submit', (e) => { e.preventDefault(); envoyer(); });
      if (E.ia) f.indications.focus(); else if (E.a) { t.focus(); t.setSelectionRange(0, 0); t.scrollTop = 0; } else f.a.focus();
      if (repris && E.avaitFichiers) info('Les pièces jointes sont à ajouter de nouveau.');
    }
    /** Coupe le message en deux : ce que l'utilisateur a écrit, puis la signature et le mail cité. */
    function couper(t) {
      const m = t.match(/^Le .+ a écrit :$/m), cite = m ? m.index : t.length, sig = S.signature ? t.slice(0, cite).lastIndexOf(S.signature) : -1, fin = sig >= 0 ? sig : cite;
      return { debut: t.slice(0, fin).trim(), suite: t.slice(fin), cite: t.slice(cite).trim() };
    }
    async function proposer() {
      const E = lireForm(), f = $('.ma-ecrire'); if (!E || !f || envoiEnCours || f.dataset.ia) return; const avant = E.texte, c = couper(avant), b = f.querySelector('[data-ma-proposer]'), annuler = f.querySelector('[data-ma-ia-annuler]'), bloques = [f.texte, f.indications, b, annuler, f.querySelector('[type=submit]')];
      f.dataset.ia = '1'; bloques.forEach((x) => { x.disabled = true; }); f.classList.add('ma-ia-ecrit'); info('L’IA écrit la réponse…'); let r = null, err = null;
      try { r = await api({ action: 'rediger', conversation: c.cite, brouillon: c.debut, indications: f.indications.value, sujet: E.sujet }); } catch (e) { err = e; }
      if (detruit || S.ecrit !== E || $('.ma-ecrire') !== f) return; // mail quitté entre-temps : la proposition est oubliée
      delete f.dataset.ia; bloques.forEach((x) => { x.disabled = false; }); f.classList.remove('ma-ia-ecrit');
      if (err) { if (err.code === 'relier') { garder(); formulaire(err.message); return; } info(err.code === 'reseau' ? 'Pas de réponse du serveur : réessayez dans un instant.' : err.message, true); return; }
      f.texte.value = r.texte + '\n\n' + c.suite; f.texte.scrollTop = 0; E.avantIA = avant; E.touche = true; annuler.hidden = false; f.indications.value = ''; f.indications.placeholder = 'Une retouche ? Plus court, plus chaleureux…'; b.querySelector('span').textContent = 'Refaire'; info('Réponse proposée par l’IA : relisez-la avant d’envoyer.'); garder(); f.texte.focus({ preventScroll: true }); f.texte.setSelectionRange(0, 0);
    }
    function annulerIA() { const E = S.ecrit, f = $('.ma-ecrire'); if (!E || !f || E.avantIA == null) return; f.texte.value = E.avantIA; delete E.avantIA; f.querySelector('[data-ma-ia-annuler]').hidden = true; f.querySelector('[data-ma-proposer] span').textContent = 'Proposer une réponse'; info('Votre texte d’avant est revenu.'); garder(); }
    function lireForm() { const f = $('.ma-ecrire'), E = S.ecrit; if (f && E) for (const k of ['a', 'cc', 'cci', 'sujet', 'texte']) E[k] = f[k].value; return E; }
    function garder() { clearTimeout(attente); const E = lireForm(); if (!E || !E.touche) return; const { fichiers, avantIA, ...b } = E; ecrire(cleB, { ...b, avaitFichiers: fichiers.length > 0 }); }
    const info = (t, err) => { const p = $('.ma-ecrire .ma-info'); if (p) { p.textContent = t || ''; p.classList.toggle('erreur', !!err); } };
    const total = () => S.ecrit.fichiers.reduce((n, f) => n + f.size, 0) + S.ecrit.origine.reduce((n, p) => n + p.taille, 0);
    function ajouter(l) { const E = S.ecrit; if (!E || envoiEnCours) return; let trop = false; for (const f of l) { if (total() + f.size > MAX) trop = true; else E.fichiers.push(f); } E.touche = true; dessinerFichiers(); info(trop ? 'Pièces jointes trop lourdes : 10 Mo au plus au total.' : '', trop); garder(); }
    function dessinerFichiers() { const E = S.ecrit; $('.ma-joindre .ma-pieces').innerHTML = [...E.origine.map((p, i) => [p.nom, p.taille, `o${i}`]), ...E.fichiers.map((f, i) => [f.name, f.size, `f${i}`])].map(([n, t, k]) => `<span class="ma-jointe"><span>${esc(n)}</span><small>${poids(t)}</small><button type="button" data-ma-oter="${k}" aria-label="Retirer ${esc(n)}">×</button></span>`).join(''); }
    async function envoyer() {
      const E = lireForm(), f = $('.ma-ecrire'); if (envoiEnCours || !E || f.dataset.ia) return; if (!E.a.trim()) { info('Indiquez au moins un destinataire.', true); f.a.focus(); return; }
      if (total() > MAX) { info('Pièces jointes trop lourdes : 10 Mo au plus au total.', true); return; }
      if (!E.sujet.trim() && !window.confirm('Envoyer ce mail sans objet ?')) { f.sujet.focus(); return; }
      E.touche = true; garder(); envoiEnCours = true; const actifs = [...f.querySelectorAll('button,input,textarea')]; actifs.forEach((x) => { x.disabled = true; }); info('Envoi en cours…');
      try {
        const pieces = []; for (const x of E.fichiers) pieces.push({ nom: x.name, type: x.type, b64: await enB64(x) });
        const r = await api({ action: 'envoyer', jeton: E.jeton, a: E.a, cc: E.cc, cci: E.cci, sujet: E.sujet, texte: E.texte, pieces, source: E.source ? { ...E.source, parts: E.origine.map((p) => p.part) } : null });
        ecrire(cleB, null); envoiEnCours = false; notifier(r.deja ? 'Ce mail était déjà parti : il n’a pas été renvoyé.' : r.refuses ? `Mail envoyé, sauf à : ${r.refuses.join(', ')} (adresse refusée).` : r.range ? 'Mail envoyé.' : 'Mail envoyé. Il n’a pas pu être rangé dans « Envoyés ».'); if (detruit) return;
        S.ecrit = null; const x = E.source && E.source.genre === 'repondre' && E.source.dossier === S.dossier && S.mails.find((y) => y.uid === E.source.uid); if (x) { x.repondu = true; dessinerListe(); }
        zone.querySelectorAll('[data-ma-reprendre]').forEach((b) => b.remove()); if (S.mail) { montrer(telephone() ? '' : 'lecture'); dessinerMail(); } else { montrer(''); vide(); } if (roleActuel() === 'envoyes') rafraichir();
      } catch (e) { envoiEnCours = false; if (detruit) { notifier('Mail non envoyé : ' + e.message); return; } if (e.code === 'motdepasse' || e.code === 'relier') { formulaire(e.message + ' Votre mail commencé est gardé.'); return; } actifs.forEach((x) => { x.disabled = false; }); info(e.code === 'reseau' ? 'Pas de réponse du serveur. Appuyez de nouveau sur « Envoyer » : si le mail est déjà parti, il ne partira pas deux fois.' : e.message, true); }
    }
    function quitter() { garder(); const garde = S.ecrit && S.ecrit.touche; S.ecrit = null; if (S.mail) { montrer('lecture'); dessinerMail(); } else { montrer(''); vide(); } if (garde && !$('[data-ma-reprendre]')) $('.ma-liste header').insertAdjacentHTML('beforeend', '<button type="button" class="ma-reprendre" data-ma-reprendre>Reprendre le mail commencé</button>'); }

    /* ---------- Évènements ---------- */
    function changerDossier(d) { if (S.ecrit) { garder(); S.ecrit = null; } S.dossier = d; S.q = ''; S.nonLus = false; S.ouvert = null; S.mail = null; tourMail++; const i = $('.ma-filtres input'), n = $('[data-ma-nonlus]'); i.value = ''; n.setAttribute('aria-pressed', 'false'); montrer(''); vide(); dessinerDossiers(); charger(); }
    const clic = async (e) => {
      const b = e.target.closest('button,a'); if (!b || !zone.contains(b) || (envoiEnCours && b.closest('.ma-cote,.ma-liste'))) return; const d = b.dataset;
      if ('maUrl' in d) { e.preventDefault(); suivre(b.getAttribute('href')); } else if (d.maDossier) changerDossier(d.maDossier); else if (d.maMail) ouvrirMail(Number(d.maMail)); else if ('maSuite' in d) suite(b);
      else if ('maReessayer' in d) { if (d.maReessayer === 'mail') ouvrirMail(S.ouvert); else if (!S.boite) demarrer(); else charger(); }
      else if ('maActualiser' in d) { b.disabled = true; await rafraichir(true); b.disabled = false; } else if ('maNonlus' in d) { S.nonLus = !S.nonLus; b.setAttribute('aria-pressed', String(S.nonLus)); charger(); }
      else if ('maEcrire' in d) composer({}); else if ('maReprendre' in d) { const x = lire(cleB); zone.querySelectorAll('[data-ma-reprendre]').forEach((y) => y.remove()); if (x) composer(x, true); }
      else if ('maReglages' in d) { if (S.ecrit) garder(); S.ecrit = null; formulaire(''); } else if ('maFermerRegl' in d) ecran();
      else if ('maDelier' in d) { if (!window.confirm('Délier cette boîte de FMD ? Vos mails restent chez IONOS, le mot de passe est effacé du serveur FMD.')) return; try { await api({ action: 'delier' }); S.boite = null; ecrire(cleB, null); notifier('Boîte déliée.'); if (!detruit) formulaire(''); } catch (er) { erreur(er); } }
      else if ('maRetour' in d) { S.ouvert = null; S.mail = null; tourMail++; montrer(''); vide(); dessinerActif(); } else if (d.maRep) repondre(d.maRep); else if (d.maPiece) piece(Number(d.maPiece), b); else if ('maImages' in d) { S.distantes = true; dessinerMail(); }
      else if ('maSuivi' in d) marquer('suivi', !S.mail.suivi); else if ('maNonlu' in d) marquer('lu', false); else if ('maCorbeille' in d) { b.disabled = true; deplacer('corbeille', 'Mail mis à la corbeille.'); }
      else if ('maIa' in d) { b.hidden = true; $('.ma-ia-zone').hidden = false; S.ecrit.ia = true; $('.ma-ecrire').indications.focus(); } else if ('maProposer' in d) proposer(); else if ('maIaAnnuler' in d) annulerIA();
      else if ('maCopies' in d) { $('.ma-copies').hidden = false; b.remove(); $('.ma-ecrire').cc.focus(); } else if (d.maOter) { const l = d.maOter[0] === 'o' ? S.ecrit.origine : S.ecrit.fichiers; l.splice(Number(d.maOter.slice(1)), 1); dessinerFichiers(); garder(); }
      else if ('maQuitter' in d) quitter(); else if ('maJeter' in d) { const E = lireForm(); if (E.touche && !window.confirm('Abandonner ce mail ? Son texte sera perdu.')) return; clearTimeout(attente); ecrire(cleB, null); S.ecrit = null; quitter(); }
    };
    const change = (e) => { if (e.target.matches('.ma-choix')) changerDossier(e.target.value); else if (e.target.matches('.ma-ranger') && e.target.value) { const o = e.target.selectedOptions[0].textContent; e.target.disabled = true; deplacer(e.target.value, `Mail déplacé dans « ${o} ».`); } };
    let saisie = null; const input = (e) => { if (!e.target.matches('.ma-filtres input')) return; clearTimeout(saisie); saisie = setTimeout(() => { const q = e.target.value.trim(); if (!detruit && q !== S.q) { S.q = q; charger(); } }, 500); };
    const visible = () => { if (!document.hidden && S.boite && S.boite.relie) rafraichir(); };
    zone.addEventListener('click', clic); zone.addEventListener('change', change); zone.addEventListener('input', input); document.addEventListener('visibilitychange', visible);

    async function demarrer() {
      zone.innerHTML = '<div class="ma-vide"><span class="spin" aria-hidden="true"></span><p>Ouverture de la boîte…</p></div>';
      try { const r = await api({ action: 'etat' }); if (detruit) return; S.boite = r; if (r.relie) ecran(); else formulaire(''); } catch (e) { S.boite = null; if (!detruit) erreur(e, zone); }
    }
    demarrer();
    return { detruire() { garder(); detruit = true; clearInterval(minuteur); clearTimeout(saisie); clearTimeout(attente); zone.removeEventListener('click', clic); zone.removeEventListener('change', change); zone.removeEventListener('input', input); document.removeEventListener('visibilitychange', visible); zone.classList.remove('page-mails'); delete zone.dataset.vue; if (ctx.plein) ctx.plein(false); } };
  }
  window.FMDMails = { monter, appeler, nettoyer };
})();
