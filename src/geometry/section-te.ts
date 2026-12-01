/**
 * Section rectangulaire ou en te avec ses lits d'armatures, profondeurs comptees depuis la fibre comprimee.
 * En moment negatif (sens = -1), la table passe en bas (tendue) : miroir de la section. Fonction commune a
 * poutres-continues et mur-en-l (PLAN-verificateurs-partages.md).
 */
import type { ConcreteMaterial } from '../model/concrete';
import type { Section } from '../model/section';
import type { SteelMaterial } from '../model/steel';
import { polygonSection } from './polygon';
import { rectangularSection } from './rectangle';

export interface GeometrieTe {
  b_w: number;
  h: number;
  /** Largeur de table ; absente : rectangle. */
  b_eff?: number;
  /** Epaisseur de table. */
  h_f?: number;
}

export interface LitProfondeur {
  /** Profondeur depuis la fibre comprimee (mm). */
  profondeur: number;
  /** Aire (mm²) ; 0 : lit omis. */
  aire: number;
}

export function sectionRectOuTe(g: GeometrieTe, lits: LitProfondeur[], sens: 1 | -1, beton: ConcreteMaterial, acier: SteelMaterial): Section {
  const { b_w, h } = g;
  if (!(b_w > 0) || !(h > 0)) throw new Error(`b_w et h doivent être strictement positifs (reçus : ${b_w} ; ${h} mm).`);
  const te = g.b_eff !== undefined;
  if (te) {
    if (!((g.b_eff as number) >= b_w)) throw new Error(`b_eff doit être au moins égale à b_w (reçue : ${g.b_eff} mm).`);
    if (!(g.h_f !== undefined && g.h_f > 0 && g.h_f < h)) throw new Error(`h_f doit être dans ]0 ; h[ (reçue : ${g.h_f} mm).`);
  }
  for (const l of lits) {
    if (!(l.profondeur > 0 && l.profondeur < h)) throw new Error(`La profondeur d'un lit doit être dans ]0 ; h[ (reçue : ${l.profondeur} mm).`);
    if (!(l.aire >= 0)) throw new Error(`L'aire d'un lit doit être positive ou nulle (reçue : ${l.aire} mm²).`);
  }
  const barres = lits.filter((l) => l.aire > 0);
  if (!te) {
    return rectangularSection({ width: b_w, height: h, concrete: beton, rebars: barres.map((l) => ({ depthFromTop: l.profondeur, area: l.aire, steel: acier })) });
  }
  const b_eff = g.b_eff as number;
  const h_f = g.h_f as number;
  // Table en haut ; en moment negatif, le miroir la met en bas.
  const z = (v: number): number => (sens === 1 ? v : h - v);
  const contour = [
    [-b_eff / 2, 0],
    [b_eff / 2, 0],
    [b_eff / 2, h_f],
    [b_w / 2, h_f],
    [b_w / 2, h],
    [-b_w / 2, h],
    [-b_w / 2, h_f],
    [-b_eff / 2, h_f],
  ].map(([y, zz]) => ({ y, z: z(zz) }));
  return polygonSection({
    vertices: sens === 1 ? contour : contour.reverse(),
    concrete: beton,
    rebars: barres.map((l) => ({ y: 0, z: l.profondeur, area: l.aire, steel: acier })),
  });
}
