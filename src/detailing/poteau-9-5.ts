/**
 * Dispositions constructives des poteaux, EN 1992-1-1:2004 §9.5.
 *
 * Module pur, sans dependance. Il verifie les constats de §9.5 sur une section
 * rectangulaire ou circulaire, et laisse la resistance a `verifierColonne`.
 * Les valeurs recommandees sont celles de l'EN 1992-1-1 ; celles marquees NDP
 * passent par l'annexe nationale, fournie par `ParametresPoteau95`.
 */

export interface ParametresPoteau95 {
  phiMinLong: number;          // mm, 9.5.2(1)
  coefNEd: number;             // 0,10, 9.5.2(2)
  rhoMin: number;              // 0,002, 9.5.2(2)
  rhoMax: number;              // 0,04, 9.5.2(3)
  rhoMaxRecouvrement: number;  // 0,08, 9.5.2(3)
  kSclt: number;               // 20, 9.5.3(3)
  sCltAbsolu: number;          // 400 mm, 9.5.3(3)
}

export const PARAMETRES_POTEAU_RECOMMANDES: ParametresPoteau95 = {
  phiMinLong: 8,
  coefNEd: 0.1,
  rhoMin: 0.002,
  rhoMax: 0.04,
  rhoMaxRecouvrement: 0.08,
  kSclt: 20,
  sCltAbsolu: 400,
};

export type GeometriePoteau95 =
  | { forme: 'rectangulaire'; b: number; h: number; nb: number; nh: number; dPrime: number }
  | { forme: 'circulaire'; D: number; n: number };

export interface DonneesPoteau95 {
  geometrie: GeometriePoteau95;
  phiLong: number;                           // mm
  NEd: number;                               // kN, compression positive
  fyd: number;                               // MPa
  cadres: { phi: number; s: number } | null; // mm ; null : non saisis
}

export interface ConstatPoteau95 {
  article: string;          // '9.5.2(2)'
  grandeur: string;         // 'h/b', 'phi_l', 'A_s', 'n', 'phi_t', 's_cl,t'
  valeur: number;
  limite: number;
  sens: 'min' | 'max';      // min : valeur >= limite exigee ; max : valeur <= limite
  ok: boolean;
}

export interface ResultatPoteau95 {
  ok: boolean;                         // tous les constats satisfaits
  Ac: number; As: number; nBarres: number;
  AsMin: number; AsMax: number; AsMaxRecouvrement: number;
  phiTMin: number; sCltMax: number; sCltMaxReduit: number;
  distanceMaxAuMaintenu: number | null; // mm ; null pour un cercle
  constats: ConstatPoteau95[];
  violations: string[];                 // une par constat non satisfait, commencant par son article
  avertissements: string[];
}

/** Nombre a la francaise : virgule decimale, une decimale au plus, groupes de milliers insecables. */
function fr(x: number): string {
  const arrondi = Math.round(x * 10) / 10;
  const signe = arrondi < 0 ? '-' : '';
  const [entier = '0', decimales = '0'] = Math.abs(arrondi).toFixed(1).split('.');
  const groupes = entier.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return decimales === '0' ? signe + groupes : `${signe}${groupes},${decimales}`;
}

function strictementPositif(valeur: number, nom: string): void {
  if (!Number.isFinite(valeur) || valeur <= 0) {
    throw new Error(`${nom} doit être strictement positif et fini (reçu ${valeur}).`);
  }
}

/** Aire d'une barre de diametre phi (mm²). */
function aireBarre(phi: number): number {
  return (Math.PI * phi * phi) / 4;
}

/**
 * Distance maximale, sur une face de longueur `longueur` portant `n` barres, entre
 * une barre et la barre d'angle la plus proche, les seules barres d'angle etant
 * reputees maintenues : floor((n - 1) / 2) entraxes.
 */
function distanceMaxSurFace(longueur: number, n: number, dPrime: number): number {
  const entraxe = (longueur - 2 * dPrime) / (n - 1);
  return Math.floor((n - 1) / 2) * entraxe;
}

/**
 * Verifie les dispositions constructives d'un poteau, EN 1992-1-1 §9.5.
 * Le verdict de resistance n'en depend pas.
 */
export function dispositionsPoteau(
  d: DonneesPoteau95,
  p: ParametresPoteau95 = PARAMETRES_POTEAU_RECOMMANDES
): ResultatPoteau95 {
  // --- Donnees impossibles : refus ---
  strictementPositif(d.phiLong, 'phi_l');
  strictementPositif(d.fyd, 'f_yd');
  if (!Number.isFinite(d.NEd)) {
    throw new Error(`N_Ed doit être un nombre fini (reçu ${d.NEd}).`);
  }
  for (const [nom, valeur] of Object.entries(p)) {
    strictementPositif(valeur, nom);
  }
  const cadres = d.cadres ?? null;
  if (cadres !== null) {
    strictementPositif(cadres.phi, 'phi_t');
    strictementPositif(cadres.s, 's');
  }

  const g = d.geometrie;
  let Ac: number;
  let nBarres: number;
  let coteMin: number;
  let distanceMaxAuMaintenu: number | null;

  if (g.forme === 'rectangulaire') {
    strictementPositif(g.b, 'b');
    strictementPositif(g.h, 'h');
    if (!Number.isInteger(g.nb) || g.nb < 2) {
      throw new Error(`nb doit être un entier au moins égal à 2 (reçu ${g.nb}).`);
    }
    if (!Number.isInteger(g.nh) || g.nh < 2) {
      throw new Error(`nh doit être un entier au moins égal à 2 (reçu ${g.nh}).`);
    }
    if (!Number.isFinite(g.dPrime) || g.dPrime < 0) {
      throw new Error(`d' doit être positif ou nul et fini (reçu ${g.dPrime}).`);
    }
    if (2 * g.dPrime >= g.b || 2 * g.dPrime >= g.h) {
      throw new Error(`2 d' doit être inférieur à b et à h (d' = ${fr(g.dPrime)} mm, b = ${fr(g.b)} mm, h = ${fr(g.h)} mm).`);
    }
    Ac = g.b * g.h;
    nBarres = 2 * g.nb + 2 * g.nh - 4;
    coteMin = Math.min(g.b, g.h);
    distanceMaxAuMaintenu = Math.max(
      distanceMaxSurFace(g.b, g.nb, g.dPrime),
      distanceMaxSurFace(g.h, g.nh, g.dPrime)
    );
  } else {
    strictementPositif(g.D, 'D');
    if (!Number.isInteger(g.n) || g.n < 1) {
      throw new Error(`n doit être un entier au moins égal à 1 (reçu ${g.n}).`);
    }
    Ac = (Math.PI * g.D * g.D) / 4;
    nBarres = g.n;
    coteMin = g.D;
    distanceMaxAuMaintenu = null;
  }

  // --- Grandeurs de calcul ---
  const phiTMin = Math.max(6, d.phiLong / 4);
  const As = nBarres * aireBarre(d.phiLong);
  // N_Ed compte nul en traction (9.5.2(2)) ; N_Ed en kN, f_yd en MPa.
  const AsMin = Math.max((p.coefNEd * Math.max(d.NEd, 0) * 1000) / d.fyd, p.rhoMin * Ac);
  const AsMax = p.rhoMax * Ac;
  const AsMaxRecouvrement = p.rhoMaxRecouvrement * Ac;
  const sCltMax = Math.min(p.kSclt * d.phiLong, coteMin, p.sCltAbsolu);
  const sCltMaxReduit = 0.6 * sCltMax;

  // --- Constats, dans l'ordre fixe de la specification ---
  const constats: ConstatPoteau95[] = [];
  const violations: string[] = [];

  const constater = (
    article: string,
    grandeur: string,
    valeur: number,
    limite: number,
    sens: 'min' | 'max',
    unite: string
  ): void => {
    const ok = sens === 'min' ? valeur >= limite : valeur <= limite;
    constats.push({ article, grandeur, valeur, limite, sens, ok });
    if (!ok) {
      const signe = sens === 'min' ? '<' : '>';
      const suffixe = unite === '' ? '' : ` ${unite}`;
      violations.push(`${article} : ${grandeur} = ${fr(valeur)} ${signe} ${fr(limite)}${suffixe}`);
    }
  };

  if (g.forme === 'rectangulaire') {
    constater('9.5.1', 'h/b', Math.max(g.b, g.h) / Math.min(g.b, g.h), 4, 'max', '');
  }
  constater('9.5.2(1)', 'phi_l', d.phiLong, p.phiMinLong, 'min', 'mm');
  constater('9.5.2(2)', 'A_s', As, AsMin, 'min', 'mm²');
  constater('9.5.2(3)', 'A_s', As, AsMax, 'max', 'mm²');
  constater('9.5.2(4)', 'n', nBarres, 4, 'min', '');
  if (cadres !== null) {
    constater('9.5.3(1)', 'phi_t', cadres.phi, phiTMin, 'min', 'mm');
    constater('9.5.3(3)', 's_cl,t', cadres.s, sCltMax, 'max', 'mm');
  }

  // --- Avertissements : ce qui n'est pas une violation ---
  const avertissements: string[] = [];
  avertissements.push(
    `9.5.3(4) : près des poutres et des dalles, et aux recouvrements de phi > 14 mm, ` +
      `s_cl,t doit rester inférieur à 0,6 s_cl,tmax = ${fr(sCltMaxReduit)} mm.`
  );
  if (distanceMaxAuMaintenu !== null && distanceMaxAuMaintenu > 150) {
    avertissements.push(
      `9.5.3(6) : une barre se trouve à ${fr(distanceMaxAuMaintenu)} mm d'une barre maintenue ` +
        `(au plus 150 mm) ; épingles ou cadres intermédiaires à prévoir, non saisis.`
    );
  }
  if (cadres === null) {
    avertissements.push('Cadres non saisis : 9.5.3(1) et 9.5.3(3) non vérifiés.');
  }

  return {
    ok: violations.length === 0,
    Ac,
    As,
    nBarres,
    AsMin,
    AsMax,
    AsMaxRecouvrement,
    phiTMin,
    sCltMax,
    sCltMaxReduit,
    distanceMaxAuMaintenu,
    constats,
    violations,
    avertissements,
  };
}
