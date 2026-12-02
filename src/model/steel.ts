import type { NormProfile } from './norm-profile';

/**
 * Branche inclinee de l'acier (EN 1992-1-1 §3.2.7(2) a), figure 3.8) :
 * k = f_t / f_y, epsUk = deformation sous charge maximale, epsUd = limite de calcul.
 */
export interface SteelDuctility {
  k: number;
  epsUk: number;
  epsUd: number;
}

/**
 * Matériau acier. Sans `ductility` : branche horizontale (EN 1992-1-1 §3.2.7 éq. 3.8),
 * sans limite de deformation. Avec `ductility` : branche inclinee, limitee a epsUd.
 */
export interface SteelMaterial {
  fyk: number;
  gammaS: number;
  Es: number;
  fyd: number;
  epsYd: number;
  ductility?: SteelDuctility;
}

export function createSteel(
  fyk: number,
  Es: number,
  profile: NormProfile,
  inclined?: { k: number; epsUk: number }
): SteelMaterial {
  const fyd = fyk / profile.gammaS;
  const epsYd = fyd / Es;
  if (!inclined) return { fyk, gammaS: profile.gammaS, Es, fyd, epsYd };

  const ratio = profile.epsUdRatio ?? 0.9;
  if (!(ratio > 0 && ratio <= 1)) {
    throw new Error(`Acier : le rapport ε_ud / ε_uk doit être dans ]0 ; 1] (reçu : ${ratio}).`);
  }
  const { k, epsUk } = inclined;
  if (!Number.isFinite(k) || k < 1) {
    throw new Error(`Acier : k doit être fini et au moins égal à 1 (reçu : ${k}).`);
  }
  if (!Number.isFinite(epsUk) || epsUk <= epsYd) {
    throw new Error(`Acier : ε_uk doit être supérieur à ε_yd (reçu : ${epsUk}).`);
  }
  // Arrondi a 12 chiffres significatifs : supprime le bruit flottant (0,9 x 0,05 = 0,045000000000000005).
  const epsUd = Number((ratio * epsUk).toPrecision(12));
  if (epsUd <= epsYd) {
    throw new Error(`Acier : ε_ud doit être supérieur à ε_yd (reçu : ${epsUd}).`);
  }
  return { fyk, gammaS: profile.gammaS, Es, fyd, epsYd, ductility: { k, epsUk, epsUd } };
}
