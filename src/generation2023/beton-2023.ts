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
