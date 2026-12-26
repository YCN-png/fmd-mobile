// Remplissage automatique d'un tiers à partir de son SIRET (demande du 30 nov. 2026 :
// « quand je saisis le SIRET, toutes les données se remplissent toutes seules »).
// Source : API publique « Recherche d'entreprises » de l'État (recherche-entreprises.api.gouv.fr),
// alimentée par la base Sirene de l'INSEE. Pas de clé : fonctionne sur tous les PC, sans rien installer
// (la clé Sirene du Radar reste sur chaque PC et n'est jamais en ligne, voir cerveau/FM'RADAR).
// Expose window.FMDSiret = { nettoyer, valide, chercher, convertir }.
(function () {
  const API = 'https://recherche-entreprises.api.gouv.fr/search';

  const REGIONS = { '01': 'Guadeloupe', '02': 'Martinique', '03': 'Guyane', '04': 'La Réunion', '06': 'Mayotte', '11': 'Île-de-France',
    '24': 'Centre-Val de Loire', '27': 'Bourgogne-Franche-Comté', '28': 'Normandie', '32': 'Hauts-de-France', '44': 'Grand Est',
    '52': 'Pays de la Loire', '53': 'Bretagne', '75': 'Nouvelle-Aquitaine', '76': 'Occitanie', '84': 'Auvergne-Rhône-Alpes',
    '93': 'Provence-Alpes-Côte d’Azur', '94': 'Corse' };

  const DEPARTEMENTS = { '01': 'Ain', '02': 'Aisne', '03': 'Allier', '04': 'Alpes-de-Haute-Provence', '05': 'Hautes-Alpes', '06': 'Alpes-Maritimes',
    '07': 'Ardèche', '08': 'Ardennes', '09': 'Ariège', '10': 'Aube', '11': 'Aude', '12': 'Aveyron', '13': 'Bouches-du-Rhône', '14': 'Calvados',
    '15': 'Cantal', '16': 'Charente', '17': 'Charente-Maritime', '18': 'Cher', '19': 'Corrèze', '2A': 'Corse-du-Sud', '2B': 'Haute-Corse',
    '21': 'Côte-d’Or', '22': 'Côtes-d’Armor', '23': 'Creuse', '24': 'Dordogne', '25': 'Doubs', '26': 'Drôme', '27': 'Eure', '28': 'Eure-et-Loir',
    '29': 'Finistère', '30': 'Gard', '31': 'Haute-Garonne', '32': 'Gers', '33': 'Gironde', '34': 'Hérault', '35': 'Ille-et-Vilaine', '36': 'Indre',
    '37': 'Indre-et-Loire', '38': 'Isère', '39': 'Jura', '40': 'Landes', '41': 'Loir-et-Cher', '42': 'Loire', '43': 'Haute-Loire',
    '44': 'Loire-Atlantique', '45': 'Loiret', '46': 'Lot', '47': 'Lot-et-Garonne', '48': 'Lozère', '49': 'Maine-et-Loire', '50': 'Manche',
    '51': 'Marne', '52': 'Haute-Marne', '53': 'Mayenne', '54': 'Meurthe-et-Moselle', '55': 'Meuse', '56': 'Morbihan', '57': 'Moselle',
    '58': 'Nièvre', '59': 'Nord', '60': 'Oise', '61': 'Orne', '62': 'Pas-de-Calais', '63': 'Puy-de-Dôme', '64': 'Pyrénées-Atlantiques',
    '65': 'Hautes-Pyrénées', '66': 'Pyrénées-Orientales', '67': 'Bas-Rhin', '68': 'Haut-Rhin', '69': 'Rhône', '70': 'Haute-Saône',
    '71': 'Saône-et-Loire', '72': 'Sarthe', '73': 'Savoie', '74': 'Haute-Savoie', '75': 'Paris', '76': 'Seine-Maritime', '77': 'Seine-et-Marne',
    '78': 'Yvelines', '79': 'Deux-Sèvres', '80': 'Somme', '81': 'Tarn', '82': 'Tarn-et-Garonne', '83': 'Var', '84': 'Vaucluse', '85': 'Vendée',
    '86': 'Vienne', '87': 'Haute-Vienne', '88': 'Vosges', '89': 'Yonne', '90': 'Territoire de Belfort', '91': 'Essonne', '92': 'Hauts-de-Seine',
    '93': 'Seine-Saint-Denis', '94': 'Val-de-Marne', '95': 'Val-d’Oise', '971': 'Guadeloupe', '972': 'Martinique', '973': 'Guyane',
    '974': 'La Réunion', '976': 'Mayotte' };

  // Formes juridiques les plus courantes (codes INSEE « catégorie juridique »).
  const FORMES = { '1000': 'Entrepreneur individuel', '5202': 'SNC', '5306': 'SCS', '5308': 'SCA', '5385': 'SELARL', '5410': 'SARL', '5422': 'SARL',
    '5426': 'SARL', '5430': 'SARL', '5431': 'SARL coopérative', '5432': 'SARL', '5442': 'SARL', '5443': 'SARL', '5451': 'SARL', '5453': 'SARL',
    '5454': 'SARL', '5455': 'SARL', '5458': 'SARL', '5459': 'SARL', '5460': 'SARL', '5485': 'SELARL', '5488': 'EURL', '5498': 'EURL', '5499': 'SARL',
    '5505': 'SA', '5510': 'SA', '5515': 'SA', '5520': 'SA', '5522': 'SA', '5525': 'SA', '5530': 'SA', '5531': 'SA', '5532': 'SA', '5542': 'SA',
    '5543': 'SA', '5546': 'SA', '5547': 'SA', '5548': 'SA', '5551': 'SA', '5552': 'SA', '5553': 'SA', '5554': 'SA', '5555': 'SA', '5558': 'SA',
    '5559': 'SA', '5560': 'SA', '5585': 'SELAFA', '5599': 'SA', '5605': 'SA', '5610': 'SA', '5699': 'SA', '5710': 'SAS', '5720': 'SASU',
    '5785': 'SELAS', '5800': 'Société européenne', '6220': 'GIE', '6316': 'CUMA', '6317': 'Coopérative agricole', '6411': 'Mutuelle',
    '6540': 'SCI', '6541': 'SCI', '6542': 'SCI', '6543': 'SCI', '6544': 'SCI', '6585': 'SCP', '6588': 'SCM', '6599': 'Société civile',
    '7111': 'Autorité constitutionnelle', '7210': 'Commune', '7220': 'Département', '7229': 'Collectivité territoriale', '7230': 'Région',
    '7312': 'Commune associée', '7346': 'Communauté de communes', '7348': 'Communauté d’agglomération', '7353': 'Syndicat intercommunal',
    '7354': 'Syndicat mixte', '7361': 'Centre communal d’action sociale', '7364': 'Établissement d’hospitalisation', '7381': 'Office public de l’habitat',
    '7383': 'Établissement public local d’enseignement', '7389': 'Établissement public local', '9210': 'Association', '9220': 'Association',
    '9221': 'Association', '9222': 'Association', '9223': 'Groupement de coopération sanitaire', '9230': 'Association', '9240': 'Congrégation',
    '9260': 'Association', '9300': 'Fondation' };

  // Tranches d'effectif INSEE → choix du formulaire FMD ('', '1-5', '6-10', '11-50', '51-100', '100+').
  const effectif = (code) => {
    const c = String(code || '');
    if (c === '01' || c === '02') return '1-5';
    if (c === '03') return '6-10';
    if (c === '11' || c === '12') return '11-50';
    if (c === '21') return '51-100';
    if (/^(22|3\d|4\d|5\d)$/.test(c)) return '100+';
    return '';
  };

  const typeTiers = (r) => {
    const nj = String(r.nature_juridique || '');
    if (/^7/.test(nj)) return 'Administration';
    if (r.categorie_entreprise === 'GE' || r.categorie_entreprise === 'ETI') return 'Grand compte';
    const e = effectif(r.tranche_effectif_salarie || (r.siege || {}).tranche_effectif_salarie);
    return e === '11-50' || e === '51-100' || e === '100+' ? 'PME/PMI' : 'TPE';
  };

  // Numéro de TVA intracommunautaire français, calculé depuis le SIREN (si l'API ne le donne pas).
  const tvaDepuisSiren = (siren) => {
    if (!/^\d{9}$/.test(siren)) return '';
    const cle = (12 + 3 * (Number(siren) % 97)) % 97;
    return `FR${String(cle).padStart(2, '0')}${siren}`;
  };

  const departementDe = (cp, commune) => {
    const c = String(commune || '');
    if (/^97\d/.test(c)) return c.slice(0, 3);
    if (/^2[AB]/.test(c)) return c.slice(0, 2);
    const p = String(cp || '');
    if (/^97\d/.test(p)) return p.slice(0, 3);
    if (/^20/.test(p)) return Number(p) < 20200 ? '2A' : '2B';
    return p.slice(0, 2) || c.slice(0, 2);
  };

  const nomDepartement = (dep) => (dep && DEPARTEMENTS[dep] ? `${dep} – ${DEPARTEMENTS[dep]}` : dep || '');

  const nettoyer = (s) => String(s || '').replace(/\D/g, '');

  // Clé de Luhn (les SIRET de La Poste suivent une autre règle : acceptés tels quels).
  const valide = (siret) => {
    const s = nettoyer(siret);
    if (s.length !== 14) return false;
    if (s.startsWith('356000000')) return true;
    let somme = 0;
    for (let i = 0; i < 14; i++) { let d = Number(s[13 - i]); if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; } somme += d; }
    return somme % 10 === 0;
  };

  const majuscules = (s) => String(s || '').trim();

  // Réponse de l'API → champs du formulaire tiers de FMD.
  function convertir(r, siret) {
    const etab = (r.matching_etablissements || []).find((e) => e.siret === siret) || (r.siege && r.siege.siret === siret ? r.siege : null);
    if (!etab) return null;
    const cp = etab.code_postal || '';
    const ville = etab.libelle_commune || '';
    // L'adresse complète de l'API finit par « CP VILLE » : on garde seulement la rue (le CP et la ville ont leurs champs).
    let adresse = majuscules(etab.adresse);
    const fin = `${cp} ${ville}`.trim();
    if (fin && adresse.toUpperCase().endsWith(fin.toUpperCase())) adresse = adresse.slice(0, adresse.length - fin.length).trim();
    const dep = departementDe(cp, etab.commune);
    const regionCode = etab.region || (r.siege && r.siege.departement === dep ? r.siege.region : '');
    const enseigne = (etab.liste_enseignes || [])[0] || etab.nom_commercial || '';
    const nom = majuscules(r.nom_raison_sociale || r.nom_complet);
    return {
      nom,
      alt: enseigne && enseigne.toUpperCase() !== nom.toUpperCase() ? enseigne : (r.sigle || ''),
      adresse,
      cp,
      ville,
      departement: nomDepartement(dep),
      region: REGIONS[regionCode] || '',
      pays: 'France',
      siren: r.siren || siret.slice(0, 9),
      siret,
      naf: etab.activite_principale || r.activite_principale || '',
      forme_juridique: FORMES[String(r.nature_juridique || '')] || '',
      tva_num: (r.tva && r.tva[0]) || tvaDepuisSiren(r.siren || siret.slice(0, 9)),
      assujetti: '1',
      effectif: effectif(etab.tranche_effectif_salarie),
      type: typeTiers(r),
      ferme: etab.etat_administratif === 'F' || r.etat_administratif === 'C',
    };
  }

  // Cherche un SIRET en ligne. Renvoie { ok, champs } ou { ok: false, message }.
  async function chercher(siret, fetchFn) {
    const s = nettoyer(siret);
    if (s.length !== 14) return { ok: false, message: 'Le SIRET doit faire 14 chiffres.' };
    const f = fetchFn || (typeof fetch === 'function' ? fetch : null);
    let rep;
    try {
      rep = await f(`${API}?q=${s}&per_page=1&minimal=false`, { headers: { Accept: 'application/json' } });
    } catch {
      return { ok: false, message: 'Pas de connexion à l’annuaire des entreprises. Remplissez à la main ou réessayez.' };
    }
    if (rep.status === 429) return { ok: false, message: 'Trop de recherches d’un coup : réessayez dans quelques secondes.' };
    if (!rep.ok) return { ok: false, message: `Annuaire des entreprises indisponible (${rep.status}). Réessayez plus tard.` };
    const j = await rep.json();
    const r = (j.results || [])[0];
    const champs = r && convertir(r, s);
    // La clé de contrôle sert seulement à mieux expliquer l'échec (certains SIRET, ex. La Poste, ont une règle à part).
    if (!champs) return { ok: false, message: valide(s) ? 'SIRET introuvable dans la base Sirene (entreprise non diffusible ou trop récente ?).' : 'SIRET introuvable : vérifiez les chiffres (erreur de frappe ?).' };
    return { ok: true, champs };
  }

  // Cherche une entreprise par son nom (22/12/2026, « Vérifier tiers » : fiche sans SIRET, donc sans code APE).
  // Renvoie { ok, liste: [champs] } (5 au plus) ou { ok: false, message }.
  async function chercherNom(nom, cp, fetchFn) {
    const q = String(nom || '').trim();
    if (q.length < 3) return { ok: false, message: 'Nom trop court pour chercher.' };
    const f = fetchFn || (typeof fetch === 'function' ? fetch : null); const code = /^\d{5}$/.test(String(cp || '').trim()) ? String(cp).trim() : '';
    let rep;
    try { rep = await f(`${API}?q=${encodeURIComponent(q)}${code ? `&code_postal=${code}` : ''}&per_page=5&minimal=false`, { headers: { Accept: 'application/json' } }); }
    catch { return { ok: false, message: 'Pas de connexion à l’annuaire des entreprises. Réessayez.' }; }
    if (rep.status === 429) return { ok: false, message: 'Trop de recherches d’un coup : réessayez dans quelques secondes.' };
    if (!rep.ok) return { ok: false, message: `Annuaire des entreprises indisponible (${rep.status}). Réessayez plus tard.` };
    const j = await rep.json();
    const liste = (j.results || []).map((r) => { const e = (r.matching_etablissements || []).find((x) => !code || x.code_postal === code) || r.siege; return e && e.siret ? convertir(r, e.siret) : null; }).filter(Boolean);
    return liste.length ? { ok: true, liste } : { ok: false, message: `Aucune entreprise trouvée pour « ${q} »${code ? ` au ${code}` : ''}. Vérifiez le nom, ou saisissez le SIRET.` };
  }

  window.FMDSiret = { chercherNom, nettoyer, valide, chercher, convertir, tvaDepuisSiren, departement: (cp, commune) => nomDepartement(departementDe(cp, commune)) };
})();
