import type { BondedLayer } from '../model/bonded';

/**
 * Contrainte d'une couche collee (MPa), convention : deformation positive en compression.
 * Deformation propre eps - eps0 ; elastique en traction, nulle en compression (le
 * composite colle ne reprend pas de compression). Pas d'ecretage : le champ de l'ELU ne
 * depasse jamais la limite de la couche.
 */
export function bondedStress(eps: number, layer: BondedLayer): number {
  const e = eps - layer.eps0;
  return e < 0 ? layer.material.E * e : 0;
}
