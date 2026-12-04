import type { Section } from './section';

/**
 * Composite colle (lamelle ou tissu FRP) : module E (MPa) et limite de deformation de
 * calcul en traction epsLim (> 0, sans unite). La limite est deja reduite par l'appelant
 * (environnement, coefficient partiel, decollement) : le moteur beton ne connait aucune
 * formule propre au FRP.
 */
export interface BondedMaterial {
  E: number;
  epsLim: number;
}

/**
 * Couche collee dans le repere de la section (y, z en mm, aire en mm²). `eps0` est la
 * deformation du support au niveau de la couche au moment du collage (positive en
 * compression) : la couche ne voit que la deformation ajoutee ensuite.
 */
export interface BondedLayer {
  y: number;
  z: number;
  area: number;
  material: BondedMaterial;
  eps0: number;
}

export function createBonded(E: number, epsLim: number): BondedMaterial {
  if (!Number.isFinite(E) || E <= 0) {
    throw new Error(`Couche collée : le module E doit être un nombre fini strictement positif (MPa) (reçu : ${E}).`);
  }
  if (!Number.isFinite(epsLim) || epsLim <= 0) {
    throw new Error(
      `Couche collée : la limite de déformation ε_lim doit être un nombre fini strictement positif (sans unité) (reçu : ${epsLim}).`
    );
  }
  return { E, epsLim };
}

/** Controle d'une couche : aire > 0, eps0 fini, reserve epsLim - eps0 > 0. */
export function validerCoucheCollee(c: BondedLayer): void {
  if (!Number.isFinite(c.area) || c.area <= 0) {
    throw new Error(`Couche collée : l'aire doit être un nombre fini strictement positif (mm²) (reçue : ${c.area}).`);
  }
  if (!Number.isFinite(c.eps0)) {
    throw new Error(`Couche collée : la déformation au collage ε_0 doit être finie (sans unité) (reçue : ${c.eps0}).`);
  }
  if (!(c.material.epsLim - c.eps0 > 0)) {
    throw new Error(
      `Couche collée : ε_lim − ε_0 doit être strictement positif (sans unité) (reçu : ${c.material.epsLim - c.eps0}).`
    );
  }
}

/**
 * Leve une Error si la section porte des couches collees : pour les fonctions qui ne
 * savent pas les traiter (service), un refus vaut mieux qu'un oubli silencieux.
 */
export function refuserCouchesCollees(section: Section, fonction: string): void {
  if (section.bonded && section.bonded.length > 0) {
    throw new Error(`${fonction} : les couches collées ne sont pas prises en charge (ELU seulement).`);
  }
}
