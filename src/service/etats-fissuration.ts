import type { Section, Action } from '../model/section';
import type { Vertex } from '../geometry/polygon';
import { rectangleToPolygon } from '../geometry/rectangle';
import { crackedProperties } from './cracked-section';
import { crackingState } from './cracking-state';
import type { CrackingStateOptions } from './cracking-state';
import { verifyServiceUniaxial } from './verify-service';
import { refuserCouchesCollees } from '../model/bonded';

/**
 * ETATS HOMOGENEISES I ET II D'UNE SECTION EN SERVICE.
 *
 * Met cote a cote, pour une meme sollicitation de service, la section non
 * fissuree (etat I) et la section fissuree (etat II), avec leur axe neutre,
 * leur inertie homogeneisee, et les diagrammes de contraintes et de
 * deformations aux fibres extremes et a l'armature la plus tendue.
 *
 * Aucune integration nouvelle : tout vient de `crackingState` (etat I,
 * `M_cr`, critere du §7.1(2)), de `verifyServiceUniaxial` (axe neutre de
 * l'etat II) et de `crackedProperties` (inertie de l'etat II). Ce module ne
 * fait que les assembler et les exprimer dans une forme directement
 * dessinable.
 *
 * Convention de deformation : eps = sigma / E_c avec E_c = E_s / n, la meme
 * que le noyau (le coefficient d'equivalence porte aussi le fluage
 * forfaitaire). Contraintes positives en compression, deformations en ‰
 * positives en raccourcissement.
 *
 * Flexion droite, comme tout le module de service. Pour un moment negatif,
 * la face comprimee est la fibre basse : l'etat II est calcule sur la
 * section retournee (symetrie en z), puis ses valeurs sont remises dans le
 * repere de la section, de sorte que `x` est toujours compte depuis la fibre
 * la plus comprimee.
 */

export interface EtatHomogeneise {
  /** Profondeur de l'axe neutre depuis la fibre la plus comprimee (mm) ; null si aucun axe dans la section. */
  x: number | null;
  /** Inertie homogeneisee autour de l'axe neutre de flexion de l'etat (mm⁴). */
  I: number;
  /** Contraintes du beton aux fibres haute et basse (MPa, + compression ; etat II : beton tendu = 0). */
  sigmaHaut: number;
  sigmaBas: number;
  /** Deformations aux fibres haute et basse (‰, + raccourcissement). */
  epsHaut: number;
  epsBas: number;
  /** Contrainte de l'armature la plus tendue (MPa, + traction) et sa deformation (‰, + allongement). */
  sigmaS: number;
  epsS: number;
}

export interface EtatsDeFissuration {
  /** Coefficient d'equivalence retenu. */
  n: number;
  /** Moment de service (kN·m), celui de l'action. */
  Mser: number;
  /** Repris de `crackingState`. */
  Mcr: number | null;
  /** Etat designe par le critere du §7.1(2) (`criterionState === 'cracked'`). */
  fissure: boolean;
  etatI: EtatHomogeneise;
  /**
   * null si la section est entierement comprimee (pas d'axe neutre) ou si aucune
   * armature n'est du cote tendu (moment qui tend une face sans acier) : l'etat II,
   * beton tendu neglige, n'equilibre alors rien. `motifEtatII` dit pourquoi.
   */
  etatII: EtatHomogeneise | null;
  motifEtatII: string | null;
}

function verticesDe(section: Section): Vertex[] {
  return section.geometry.kind === 'rectangle'
    ? rectangleToPolygon(section.geometry).vertices
    : section.geometry.vertices;
}

/** Section retournee autour du centroide (z -> -z). */
function retournee(section: Section): Section {
  return {
    geometry: {
      kind: 'polygon',
      vertices: verticesDe(section)
        .map((v) => ({ ...v, z: -v.z }))
        .reverse(),
    },
    concrete: section.concrete,
    rebars: section.rebars.map((r) => ({ ...r, z: -r.z })),
  };
}

export function etatsDeFissuration(
  section: Section,
  action: Action,
  options?: CrackingStateOptions
): EtatsDeFissuration {
  refuserCouchesCollees(section, 'etatsDeFissuration');
  const n = options?.n ?? 15;
  const nBands = options?.nBands ?? 400;
  const cr = crackingState(section, action, options);
  const u = cr.uncracked;

  const zValues = verticesDe(section).map((v) => v.z);
  const zTop = Math.min(...zValues);
  const zBottom = Math.max(...zValues);

  const Es = section.rebars.length > 0 ? section.rebars[0].steel.Es : 200000;
  // eps (‰) = sigma · n / E_s, E_c = E_s / n
  const enDeformation = (sigma: number): number => ((sigma * n) / Es) * 1000;

  // --- Etat I
  const hautComprime = u.sigmaCTop >= u.sigmaCBottom;
  let xI: number | null = null;
  if (u.neutralAxisZ !== null) {
    xI = hautComprime ? u.neutralAxisZ - zTop : zBottom - u.neutralAxisZ;
  }
  const etatI: EtatHomogeneise = {
    x: xI,
    I: u.I,
    sigmaHaut: u.sigmaCTop,
    sigmaBas: u.sigmaCBottom,
    epsHaut: enDeformation(u.sigmaCTop),
    epsBas: enDeformation(u.sigmaCBottom),
    sigmaS: u.sigmaS,
    epsS: (u.sigmaS / Es) * 1000,
  };

  // --- Etat II : sur la section orientee face comprimee en haut
  const inverse = action.M < 0;
  const sectionII = inverse ? retournee(section) : section;
  const actionII: Action = inverse ? { N: action.N, M: -action.M } : action;
  const service = verifyServiceUniaxial(sectionII, actionII, { n, nBands });

  let etatII: EtatHomogeneise | null = null;
  let motifEtatII: string | null = null;
  // Une armature tendue doit etre dans la moitie tendue de la section : une barre
  // juste sous l'axe neutre, pres de la face comprimee, donne un equilibre elastique
  // a bras de levier quasi nul (contraintes sans signification physique).
  const armatureTendue =
    service.converged && Number.isFinite(service.neutralAxisZ) && sectionII.rebars.some((r) => r.z > service.neutralAxisZ && r.z > (zTop + zBottom) / 2);
  if (!service.converged || !Number.isFinite(service.neutralAxisZ)) {
    motifEtatII = 'section entièrement comprimée : pas d’état fissuré';
  } else if (!armatureTendue) {
    motifEtatII = 'aucune armature dans la moitié tendue : l’état fissuré n’a pas de sens physique';
  } else {
    const zNa = service.neutralAxisZ;
    const p = crackedProperties(sectionII, zNa, n, nBands);
    // Transport de l'origine (centroide) a l'axe neutre (Huygens).
    const I = p.I - 2 * zNa * p.S + zNa ** 2 * p.A;
    const hauteurComprimee = zNa - zTop; // la section retournee a les memes bornes en z
    const hauteurTendue = zBottom - zNa;
    const sigmaCompr = service.sigmaC;
    // Fibre opposee : lineaire, beton tendu neglige (contrainte nulle).
    const epsCompr = enDeformation(sigmaCompr);
    const epsOppose = -(epsCompr * hauteurTendue) / hauteurComprimee;

    const face = { sigma: sigmaCompr, eps: epsCompr };
    const opposee = { sigma: 0, eps: epsOppose };
    etatII = {
      x: hauteurComprimee,
      I,
      sigmaHaut: inverse ? opposee.sigma : face.sigma,
      sigmaBas: inverse ? face.sigma : opposee.sigma,
      epsHaut: inverse ? opposee.eps : face.eps,
      epsBas: inverse ? face.eps : opposee.eps,
      sigmaS: service.sigmaS,
      epsS: (service.sigmaS / Es) * 1000,
    };
  }

  return {
    n,
    Mser: action.M,
    Mcr: cr.Mcr,
    fissure: cr.criterionState === 'cracked',
    etatI,
    etatII,
    motifEtatII,
  };
}
