/**
 * Coefficients de l'EN 1992-1-1:2004 communs a l'effort tranchant, au poinconnement et aux
 * bielles-tirants (fiche V0 : un moteur par domaine). Valeurs recommandees ; les outils qui
 * exposent une annexe nationale passent leurs propres valeurs a la place.
 *
 * Unites : mm, MPa.
 */

/** Coefficient d'echelle k = 1 + racine(200 / d) <= 2, d en mm, §6.2.2(1) et §6.4.4(1). */
export function coefficientEchelle(d: number): number {
  return Math.min(1 + Math.sqrt(200 / d), 2.0);
}

/** Contrainte minimale v_min = 0,035 k^(3/2) racine(f_ck) (MPa), expression (6.3N). */
export function contrainteMinimale(k: number, fck: number): number {
  return 0.035 * k ** 1.5 * Math.sqrt(fck);
}

/** C_Rd,c = 0,18 / gamma_C, §6.2.2(1) et §6.4.4(1). */
export function coefficientCRdc(gammaC: number): number {
  return 0.18 / gammaC;
}

/** nu' = 1 - f_ck / 250, expression (6.57N) (bielles et noeuds, §6.5). */
export function nuPrime(fck: number): number {
  return 1 - fck / 250;
}

/** nu_1 = nu = 0,6 (1 - f_ck / 250), expression (6.6N) (bielles d'effort tranchant, poinconnement). */
export function nu1(fck: number): number {
  return 0.6 * (1 - fck / 250);
}
