import type { Section, Action } from '../model/section';
import type { NormProfile } from '../model/norm-profile';
import type { RectangularGeometry } from '../geometry/rectangle';
import type { PolygonGeometry } from '../geometry/polygon';
import { integrateRectangle } from '../integration/fiber-rectangle';
import { integratePolygon } from '../integration/fiber-polygon';
import type { StressResultant } from '../integration/fiber-rectangle';

export interface UniaxialResult {
  /**
   * Profondeur de l'axe neutre depuis la fibre superieure (mm). Avec un acier a
   * branche inclinee, pivot A : peut etre negative (axe neutre au-dessus de la
   * section) ou -Infinity (traction uniforme, acier a -eps_ud).
   */
  neutralAxisDepth: number;
  /** Moment resistant a l'effort normal impose (kN·m). */
  M_Rd: number;
  /** Effort normal resultant au point de convergence (kN), doit egaler action.N. */
  N_Rd: number;
  converged: boolean;
}

function zRange(section: Section): { zTop: number; zBottom: number } {
  if (section.geometry.kind === 'rectangle') {
    const { height } = section.geometry;
    return { zTop: -height / 2, zBottom: height / 2 };
  }
  const zValues = section.geometry.vertices.map((v) => v.z);
  return { zTop: Math.min(...zValues), zBottom: Math.max(...zValues) };
}

function integrate(section: Section, strainAt: (z: number) => number, nBands: number): StressResultant {
  if (section.geometry.kind === 'rectangle') {
    return integrateRectangle(section as Section & { geometry: RectangularGeometry }, strainAt, nBands);
  }
  return integratePolygon(section as Section & { geometry: PolygonGeometry }, strainAt, nBands);
}

/**
 * Champ de deformation lineaire cale sur le pivot beton : la fibre extreme
 * comprimee (`zTop`, ou la coordonnee perpendiculaire minimale dans le repere
 * tourne du solveur devie) est a `epsCu2`, la deformation s'annule a la
 * profondeur `x`. Source unique partagee par les solveurs droit et devie —
 * ne pas recopier cette formule ailleurs.
 */
export function concretePivotStrainField(
  zTop: number,
  x: number,
  epsCu2: number
): (z: number) => number {
  return (z: number) => epsCu2 * (1 - (z - zTop) / x);
}

/** Pivot A d'une section (figure 6.1, §6.1(3)) : barre la plus basse et limite de l'acier. */
export interface SteelPivot {
  /** Profondeur de la barre la plus basse depuis la fibre comprimee (mm). */
  d: number;
  /** Limite de deformation de calcul eps_ud (sans signe, mm/mm). */
  epsUd: number;
}

/**
 * Pivot A de la section dans son repere : d = max(z des barres) - zTop.
 * Rend null sans barre ou sans acier a branche inclinee. Refuse un melange
 * (barres avec et sans ductilite) ou des eps_ud differents : une seule loi
 * d'acier par section.
 */
export function steelPivot(section: Section, zTop: number): SteelPivot | null {
  const barres = section.rebars;
  const epsUds = barres.map((b) => b.steel.ductility?.epsUd);
  const avec = epsUds.filter((e): e is number => e !== undefined);
  if (avec.length === 0) return null;
  if (avec.length !== barres.length) {
    throw new Error("Pivot acier : certaines armatures ont une branche inclinée et d'autres non (une seule loi d'acier par section).");
  }
  if (avec.some((e) => e !== avec[0])) {
    throw new Error("Pivot acier : les armatures ont des limites ε_ud différentes (une seule loi d'acier par section).");
  }
  const d = Math.max(...barres.map((b) => b.z)) - zTop;
  if (!(d > 0)) {
    throw new Error(`Pivot acier : la profondeur d de la barre la plus basse doit être positive (reçue : ${d} mm).`);
  }
  return { d, epsUd: avec[0] };
}

/** Profondeur d'axe neutre x_AB ou le beton atteint eps_cu2 pendant que l'acier le plus bas est a -eps_ud. */
export function profondeurPivotA(d: number, epsCu2: number, epsUd: number): number {
  return (d * epsCu2) / (epsCu2 + epsUd);
}

/**
 * Champ de deformation a l'ELU, figure 6.1 et 6.1(5) de l'EN 1992-1-1 :
 *  - x < x_AB, avec acier a branche inclinee (`pivot`) : pivot A, la barre la
 *    plus basse est a -eps_ud et le champ tourne autour d'elle ; x = -Infinity
 *    donne la traction uniforme -eps_ud ;
 *  - x <= h : pivot beton, la fibre extreme comprimee est a `epsCu2` ;
 *  - x > h, section entierement comprimee : le champ tourne autour du point C,
 *    a `epsC2`, situe a (1 - epsC2/epsCu2) h de la fibre la plus comprimee ;
 *  - x infini : deformation uniforme `epsC2`, la compression pure.
 * Les branches coincident en x = x_AB et en x = h. Source unique des solveurs et des
 * diagrammes : ne pas recopier ces formules ailleurs.
 */
export function ultimateStrainField(
  zTop: number,
  hauteur: number,
  x: number,
  concrete: { epsC2: number; epsCu2: number },
  pivot?: SteelPivot | null
): (z: number) => number {
  const { epsC2, epsCu2 } = concrete;
  if (pivot && x < profondeurPivotA(pivot.d, epsCu2, pivot.epsUd)) {
    const { d, epsUd } = pivot;
    if (x === -Infinity) return () => -epsUd;
    return (z: number) => (epsUd * (x - (z - zTop))) / (d - x);
  }
  if (x <= hauteur) return concretePivotStrainField(zTop, x, epsCu2);
  if (x === Infinity) return () => epsC2;
  const profondeurC = (1 - epsC2 / epsCu2) * hauteur;
  return (z: number) => (epsC2 * (x - (z - zTop))) / (x - profondeurC);
}

/**
 * Verification ELU en flexion composee droite (EN 1992-1-1), pour une
 * section rectangulaire ou polygonale quelconque. Recherche par bissection
 * de la profondeur d'axe neutre x telle que N_R(x) = N_Ed, avec le champ de
 * `ultimateStrainField` : pivot beton, puis point C quand la section est
 * entierement comprimee, et pivot A si l'acier a branche inclinee (limite eps_ud).
 *
 * Le pivot est toujours en zTop (fibre la plus haute de la geometrie) : le
 * M_Rd retourne ne couvre donc que le sens de flexion "compression en fibre
 * superieure" pour la `section` fournie. Pour le sens oppose sur une
 * section a ferraillage asymetrique, l'appelant doit fournir une section
 * miroir (armatures et geometrie symetrisees en z).
 */
export function verifyUniaxial(section: Section, action: Action, norm: NormProfile): UniaxialResult {
  const { zTop, zBottom } = zRange(section);
  const totalDepth = zBottom - zTop;

  // Jusqu'a x = h, N_R(x) est strictement croissante en x. Cela tient
  // d'abord pour les materiaux EC2 usuels parce que la raideur tangente
  // initiale de l'acier (Es) domine celle du beton, et parce que le champ de
  // deformation construit ci-dessous ne laisse jamais une fibre depasser
  // epsCu2 : la branche non monotone "beton ecrase" de `concreteStress`
  // reste donc hors d'atteinte (raisonnement herite de la session 1 pour le
  // rectangle). Ce qui est nouveau ici : cet argument est independant de la
  // forme de la geometrie (convexe ou non, p.ex. le saut de largeur
  // aile/ame d'une section en T), car la monotonie se demontre bande par
  // bande en z — pour un z fixe, la deformation de la fibre (donc sa
  // contrainte) est monotone non decroissante en x, et la largeur a ce z
  // (quelle qu'elle soit, toujours >= 0) ne fait que mettre a l'echelle la
  // contribution de cette bande sans affecter le SIGNE de sa variation avec
  // x. Un profil de largeur discontinu ou non convexe ne peut donc pas
  // introduire de non-monotonie dans le N(x) somme. A revoir si une loi de
  // beton plus raide ou une branche descendante de l'acier est introduite
  // (meme reserve que la note originale de la session 1).
  //
  // Au-dela de x = h, autour du point C, l'argument tombe : au-dessus de C la
  // deformation DECROIT quand x grandit. Le beton n'y change rien (il reste sur
  // son palier), mais une barre haute peut retomber de f_yd vers E_s*epsC2. Sur
  // une section tres dissymetrique, le N maximal est donc atteint AVANT la
  // compression uniforme, et un meme N a deux solutions : on balaye depuis x = h
  // et on retient le premier franchissement, celui du plus grand moment. Un pic
  // plus etroit que le pas du balayage serait manque : le solveur refuserait
  // alors un N de la toute fin du domaine, du cote sur.
  const pivot = steelPivot(section, zTop);
  // Borne basse de la recherche : x_AB avec pivot A, sinon 1e-3 (comportement d'avant).
  const xBorne = pivot ? profondeurPivotA(pivot.d, section.concrete.epsCu2, pivot.epsUd) : 1e-3;
  const strainField = (x: number) => ultimateStrainField(zTop, totalDepth, x, section.concrete, pivot);

  const netForceAt = (x: number): number => integrate(section, strainField(x), norm.nBands).N;

  const target = action.N;
  const nonConverge = { neutralAxisDepth: NaN, M_Rd: NaN, N_Rd: NaN, converged: false };

  if (pivot) {
    if (netForceAt(-Infinity) > target) return nonConverge;
    if (netForceAt(xBorne) >= target) {
      // Branche A : bissection sur eps_haut dans [-eps_ud ; eps_cu2], x = d eps_haut / (eps_haut + eps_ud).
      const { d, epsUd } = pivot;
      const epsCu2 = section.concrete.epsCu2;
      const xDeEps = (e: number): number => (e === -epsUd ? -Infinity : (d * e) / (e + epsUd));
      let loA = -epsUd;
      let hiA = epsCu2;
      for (let iter = 0; iter < 60; iter++) {
        const m = (loA + hiA) / 2;
        if (netForceAt(xDeEps(m)) - target < 0) loA = m; else hiA = m;
      }
      const xA = xDeEps((loA + hiA) / 2);
      const resA = integrate(section, strainField(xA), norm.nBands);
      return { neutralAxisDepth: xA, M_Rd: resA.M, N_Rd: resA.N, converged: true };
    }
  } else if (netForceAt(1e-3) > target) {
    return nonConverge;
  }

  // Pivot C : on cherche sur w = h / x, qui va de 1 (x = h) a 0 (x infini).
  const xDeW = (w: number): number => (w === 0 ? Infinity : totalDepth / w);

  let lo: number;
  let hi: number;
  let versX: (t: number) => number;

  if (netForceAt(totalDepth) >= target) {
    lo = xBorne;
    hi = totalDepth;
    versX = (t) => t;
  } else {
    const PAS_C = 24;
    let i = 1;
    while (i <= PAS_C && netForceAt(xDeW(1 - i / PAS_C)) < target) i++;
    if (i > PAS_C) return nonConverge;
    lo = (i - 1) / PAS_C;
    hi = i / PAS_C;
    versX = (t) => xDeW(1 - t);
  }

  let x = versX((lo + hi) / 2);

  for (let iter = 0; iter < 60; iter++) {
    const t = (lo + hi) / 2;
    x = versX(t);
    const f = netForceAt(x) - target;
    if (f < 0) lo = t; else hi = t;
  }

  const result = integrate(section, strainField(x), norm.nBands);

  return { neutralAxisDepth: x, M_Rd: result.M, N_Rd: result.N, converged: true };
}
