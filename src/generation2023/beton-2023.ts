/**
 * Béton armé selon l'EN 1992-1-1:2023 (2ᵉ génération).
 *
 * Formules reprises de mur-en-l le 2026-11-28 (fiche V0, tâche T4), pour qu'elles ne soient
 * codées qu'une fois dans la suite. Unités : mm, MPa, kN.
 */

/** γ_V de l'EN 1992-1-1:2023, valeur recommandée (tableau 4.3). */
export const GAMMA_V_2023 = 1.4;

/** f_ctm de l'EN 1992-1-1:2023, tableau 5.1 (MPa). */
export function fctm2023(fck: number): number {
  return fck <= 50 ? 0.3 * fck ** (2 / 3) : 1.1 * fck ** (1 / 3);
}

/** d_dg de l'EN 1992-1-1:2023 (8.20) : taille caractéristique de la rugosité (mm). */
export function ddg2023(fck: number, Dlower: number): number {
  return fck <= 60 ? Math.min(16 + Dlower, 40) : Math.min(16 + Dlower * (60 / fck) ** 2, 40);
}

export interface Tranchant2023Entree {
  fck: number;
  fyk: number;
  gammaS: number;
  /** Aire des armatures longitudinales tendues sur la largeur b (mm²). */
  As: number;
  /** Largeur (mm). */
  b: number;
  /** Hauteur utile (mm). */
  d: number;
  /** Plus petite dimension du plus gros granulat D_lower (mm). */
  Dlower: number;
  /** γ_V, valeur recommandée par défaut. */
  gammaV?: number;
}

export interface Tranchant2023Resultat {
  ddg: number;
  rho: number;
  tauMin: number;
  tauRdc: number;
  /** V_Rd,c (kN), z = 0,9 d, effort normal négligé (côté sûr). */
  VRdc: number;
}

/** V_Rd,c sans armatures d'effort tranchant, EN 1992-1-1:2023 (8.20) et (8.27). */
export function shearWithoutLinks2023(e: Tranchant2023Entree): Tranchant2023Resultat {
  const gammaV = e.gammaV ?? GAMMA_V_2023;
  const ddg = ddg2023(e.fck, e.Dlower);
  const fyd = e.fyk / e.gammaS;
  const rho = e.As / (e.b * e.d);
  const tauMin = (11 / gammaV) * Math.sqrt(((e.fck / fyd) * ddg) / e.d);
  const tauRdc = Math.max((0.66 / gammaV) * ((100 * rho * e.fck * ddg) / e.d) ** (1 / 3), tauMin);
  return { ddg, rho, tauMin, tauRdc, VRdc: (tauRdc * e.b * 0.9 * e.d) / 1000 };
}

export interface TranchantCadres2023Entree {
  fck: number;
  fywk: number;
  gammaC: number;
  gammaS: number;
  /** Largeur de l'ame (mm). */
  bw: number;
  /** Hauteur utile (mm). */
  d: number;
  /** Aire des cadres (mm2), cadres droits, alpha = 90 degres. */
  Asw: number;
  /** Espacement des cadres (mm). */
  s: number;
  /** cot(theta) : defaut 1 ; 1 <= cot(theta) <= 2,5 (8.41), sinon refus. */
  cotTheta?: number;
  /** nu : defaut 0,5 (8.2.3(6)). */
  nu?: number;
}

export interface TranchantCadres2023Resultat {
  cotTheta: number;
  nu: number;
  /** z = 0,9 d (8.2.1) (mm). */
  z: number;
  /** eta_cc = min(1 ; (40 / f_ck)^(1/3)), k_tc = 1. */
  etaCc: number;
  /** f_cd = eta_cc f_ck / gamma_C (MPa). */
  fcd: number;
  /** f_ywd = f_ywk / gamma_S (MPa). */
  fywd: number;
  /** rho_w = A_sw / (b_w s) (8.43). */
  rhoW: number;
  /** tau_Rd,sy = rho_w f_ywd cot(theta) (8.42) (MPa). */
  tauRdsy: number;
  /** tau_Rd,max = nu f_cd / (cot(theta) + 1 / cot(theta)) (8.44) (MPa). */
  tauRdmax: number;
  /** V_Rd,s = tau_Rd,sy b_w z / 1000 (kN). */
  VRds: number;
  /** V_Rd,max = tau_Rd,max b_w z / 1000 (kN). */
  VRdmax: number;
  /** V_Rd = min(V_Rd,s ; V_Rd,max) (kN). */
  VRd: number;
  /** Vrai si les bielles gouvernent (V_Rd,max < V_Rd,s). */
  strutsGovern: boolean;
}

/** Valeur strictement positive et finie, sinon refus nommant la grandeur. */
function positif(nom: string, valeur: number): number {
  if (!Number.isFinite(valeur) || valeur <= 0) {
    throw new Error(`${nom} doit etre fini et strictement positif (recu ${valeur})`);
  }
  return valeur;
}

/**
 * V_Rd avec armatures d'effort tranchant (cadres droits), EN 1992-1-1:2023 (8.41) a (8.44).
 * Refus si cot(theta) est hors de [1 ; 2,5] ou si une grandeur n'est pas strictement positive.
 */
export function shearWithLinks2023(e: TranchantCadres2023Entree): TranchantCadres2023Resultat {
  const cotTheta = e.cotTheta ?? 1;
  if (!Number.isFinite(cotTheta) || cotTheta < 1 || cotTheta > 2.5) {
    throw new Error(`cot(theta) doit etre compris entre 1 et 2,5 (recu ${cotTheta})`);
  }
  const nu = e.nu ?? 0.5;
  const fck = positif('f_ck', e.fck);
  const fywk = positif('f_ywk', e.fywk);
  const gammaC = positif('gamma_C', e.gammaC);
  const gammaS = positif('gamma_S', e.gammaS);
  const bw = positif('b_w', e.bw);
  const d = positif('d', e.d);
  const Asw = positif('A_sw', e.Asw);
  const s = positif('s', e.s);
  positif('nu', nu);

  const z = 0.9 * d;
  const etaCc = Math.min(1, (40 / fck) ** (1 / 3));
  const fcd = (etaCc * fck) / gammaC;
  const fywd = fywk / gammaS;
  const rhoW = Asw / (bw * s);
  const tauRdsy = rhoW * fywd * cotTheta;
  const tauRdmax = (nu * fcd) / (cotTheta + 1 / cotTheta);
  const VRds = (tauRdsy * bw * z) / 1000;
  const VRdmax = (tauRdmax * bw * z) / 1000;
  return {
    cotTheta,
    nu,
    z,
    etaCc,
    fcd,
    fywd,
    rhoW,
    tauRdsy,
    tauRdmax,
    VRds,
    VRdmax,
    VRd: Math.min(VRds, VRdmax),
    strutsGovern: VRdmax < VRds,
  };
}

/**
 * Armature minimale de flexion d'une section rectangulaire, EN 1992-1-1:2023 (12.1) :
 * A_s,min = M_cr / (f_yk z), avec M_cr = f_ctm b h² / 6 et z = 0,9 d (mm²).
 */
export function minimumFlexuralArea2023(fck: number, fyk: number, b: number, h: number, d: number): number {
  return (fctm2023(fck) * b * h ** 2) / 6 / (fyk * 0.9 * d);
}

/**
 * Armature minimale de flexion, EN 1992-1-1:2004 (9.1N) sur une largeur b :
 * max(0,26 f_ctm / f_yk ; 0,0013) b d (mm²).
 */
export function minimumFlexuralArea2004(fctm: number, fyk: number, b: number, d: number): number {
  return Math.max((0.26 * fctm) / fyk, 0.0013) * b * d;
}
