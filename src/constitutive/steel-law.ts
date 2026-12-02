import type { SteelMaterial } from '../model/steel';

/**
 * Loi de l'acier, convention : deformation positive en compression.
 * Sans ductilite : branche horizontale (EN 1992-1-1 §3.2.7 éq. 3.8).
 * Avec ductilite : branche inclinee de (epsYd, fyd) a (epsUk, k fyd)
 * (§3.2.7(2) a), figure 3.8). Pas d'ecretage au-dela de epsUd : le champ
 * de deformation de l'ELU ne l'atteint jamais.
 */
export function steelStress(eps: number, steel: SteelMaterial): number {
  const { Es, fyd, epsYd, ductility } = steel;

  if (ductility) {
    if (Math.abs(eps) <= epsYd) return Es * eps;
    const { k, epsUk } = ductility;
    const sigma = fyd * (1 + ((k - 1) * (Math.abs(eps) - epsYd)) / (epsUk - epsYd));
    return Math.sign(eps) * sigma;
  }

  if (eps >= epsYd) return fyd;
  if (eps <= -epsYd) return -fyd;
  return Es * eps;
}
