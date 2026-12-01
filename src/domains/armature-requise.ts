/**
 * Armature tendue requise pour un moment donne, par dichotomie sur M_Rd(A) (verifyUniaxial), avec, si une
 * limite de x_u/d est donnee, des aciers comprimes au-dela. Fonction commune a mur-en-l, poutres-continues
 * et section-uls (PLAN-verificateurs-partages.md) : la section est fournie par une fabrique, la loi des
 * materiaux et l'equilibre sont ceux du moteur. L'outil constate : la valeur rendue est l'aire qui donne
 * M_Rd = M_Ed, pas une prescription de ferraillage.
 */
import type { NormProfile } from '../model/norm-profile';
import type { Section } from '../model/section';
import { verifyUniaxial } from '../solvers/uls-uniaxial';

export interface OptionsArmatureRequise {
  /** Borne de recherche de l'aire tendue (mm²). */
  Amax: number;
  /** Effort normal (kN), convention de verifyUniaxial (compression positive) ; 0 par defaut. */
  N?: number;
  /** Hauteur utile (mm), requise pour xu_d et xuLimite. */
  d?: number;
  /** x_u/d maximal ; au-dela, aciers comprimes. */
  xuLimite?: number;
}

export interface ArmatureRequise {
  statut: 'sans-acier' | 'simple' | 'aciers-comprimes' | 'hors-domaine';
  /** Aire tendue (mm²) ; Infinity si hors domaine. */
  As: number;
  /** Aire comprimee (mm²). */
  As2: number;
  /** |M_Rd| de la section retenue (kN.m). */
  M_Rd: number;
  /** x_u/d de la section retenue ; null sans d ou sans acier. */
  xu_d: number | null;
}

const TOLERANCE = 1e-7;
const ITERATIONS_MAX = 200;

/** Plus petite valeur de [lo ; hi] ou f passe de negatif a positif (f croissante). */
function dichotomie(f: (a: number) => number, lo: number, hi: number): number {
  let a = lo;
  let b = hi;
  for (let i = 0; i < ITERATIONS_MAX && b - a > TOLERANCE * Math.max(b, 1); i++) {
    const m = (a + b) / 2;
    if (f(m) < 0) a = m;
    else b = m;
  }
  return b;
}

export function armatureRequise(
  fabrique: (As: number, As2: number) => Section,
  M_Ed: number,
  norm: NormProfile,
  options: OptionsArmatureRequise
): ArmatureRequise {
  const { Amax, N = 0, d, xuLimite } = options;
  if (!(Number.isFinite(Amax) && Amax > 0)) throw new Error(`A_max doit être strictement positive (reçue : ${Amax} mm²).`);
  if (xuLimite !== undefined && (d === undefined || !(d > 0))) throw new Error('La limite de x_u/d demande la hauteur utile d (mm).');
  if (d !== undefined && !(Number.isFinite(d) && d > 0)) throw new Error(`La hauteur utile d doit être strictement positive (reçue : ${d} mm).`);
  if (!(M_Ed > 0)) return { statut: 'sans-acier', As: 0, As2: 0, M_Rd: 0, xu_d: null };

  const etat = (As: number, As2: number): { M: number; x: number } => {
    const r = verifyUniaxial(fabrique(As, As2), { N, M: 0 }, norm);
    return r.converged ? { M: Math.abs(r.M_Rd), x: r.neutralAxisDepth } : { M: 0, x: Infinity };
  };
  const xuD = (As: number, As2: number): number | null => (d === undefined ? null : etat(As, As2).x / d);
  const horsDomaine: ArmatureRequise = { statut: 'hors-domaine', As: Infinity, As2: 0, M_Rd: 0, xu_d: null };

  let Alim = Amax;
  if (xuLimite !== undefined && d !== undefined && etat(Amax, 0).x / d > xuLimite) {
    Alim = dichotomie((A) => etat(A, 0).x / d - xuLimite, 0, Amax);
  }
  if (etat(Alim, 0).M >= M_Ed) {
    const As = dichotomie((A) => etat(A, 0).M - M_Ed, 0, Alim);
    return { statut: 'simple', As, As2: 0, M_Rd: etat(As, 0).M, xu_d: xuD(As, 0) };
  }
  if (xuLimite === undefined || d === undefined) return horsDomaine;

  // Aciers comprimes : pour chaque As2, l'aire tendue qui garde x_u/d a la limite.
  const tendue = (As2: number): number => dichotomie((A) => etat(A, As2).x / d - xuLimite, 0, 2 * Amax);
  if (etat(tendue(Amax), Amax).M < M_Ed) return horsDomaine;
  const As2 = dichotomie((A2) => etat(tendue(A2), A2).M - M_Ed, 0, Amax);
  const As = tendue(As2);
  return { statut: 'aciers-comprimes', As, As2, M_Rd: etat(As, As2).M, xu_d: xuD(As, As2) };
}
