// Tests d'acceptation (PLAN-acier-incline.md, T2). A ne pas modifier par l'executant.
// Pivot A (EN 1992-1-1 §6.1(3) et figure 6.1) : deformation de l'acier le plus tendu limitee a eps_ud.
import { describe, expect, it } from 'vitest';
import {
  armatureRequise,
  capacityAtAngle,
  createConcrete,
  createSteel,
  ec2Recommended,
  interactionCurveNM,
  interactionDiagramNM,
  rectangularSection,
  steelStress,
  verifyUniaxial,
} from '../../src/index';
import type { NormProfile, Section, SteelMaterial } from '../../src/index';
import { steelPivot, ultimateStrainField } from '../../src/solvers/uls-uniaxial';

const norme: NormProfile = { ...ec2Recommended(), nBands: 4000 };
const beton = createConcrete(25, norme);
const palier = createSteel(500, 200000, norme);
const incline = createSteel(500, 200000, norme, { k: 1.08, epsUk: 0.05 });
const SIGMA_UD = 465.92885375; // MPa, voir acier-incline.test.ts

/** Poteau B1 de la note SCIA : 300 x 400, 4 HA16 a 51 mm des parements. */
function b1(acier: SteelMaterial): Section {
  const a = Math.PI * 64;
  const rebars = [-1, 1].flatMap((sy) => [-1, 1].map((sz) => ({ y: sy * 99, z: sz * 149, area: a, steel: acier })));
  return rectangularSection({ width: 300, height: 400, concrete: createConcrete(30, norme), rebars });
}

/** Dalle 1000 x 200, un lit de 300 mm² a d = 170 mm : l'acier atteint eps_ud avant que le beton atteigne eps_cu2. */
function dalle(acier: SteelMaterial, As = 300): Section {
  return rectangularSection({ width: 1000, height: 200, concrete: beton, rebars: [{ depthFromTop: 170, area: As, steel: acier }] });
}

describe('T2 pivot A', () => {
  it('steelPivot : profondeur de la barre la plus basse et eps_ud ; null sans ductilite ; melange refuse', () => {
    expect(steelPivot(b1(incline), -200)).toEqual({ d: 349, epsUd: 0.045 });
    expect(steelPivot(b1(palier), -200)).toBeNull();
    const melange = { ...b1(incline), rebars: [...b1(incline).rebars.slice(0, 3), b1(palier).rebars[3]] };
    expect(() => steelPivot(melange, -200)).toThrow();
  });

  it('champ de deformation : continu en x_AB, acier a -eps_ud en dessous, traction uniforme a x = -Infinity', () => {
    const pivot = { d: 170, epsUd: 0.045 };
    const xAB = (170 * 0.0035) / (0.0035 + 0.045);
    const avant = ultimateStrainField(-100, 200, xAB * (1 - 1e-12), beton, pivot);
    const apres = ultimateStrainField(-100, 200, xAB, beton, pivot);
    for (const z of [-100, -50, 0, 70]) expect(avant(z)).toBeCloseTo(apres(z), 9);
    const a = ultimateStrainField(-100, 200, 5, beton, pivot);
    expect(a(70)).toBeCloseTo(-0.045, 12); // z = 70 : d = 170 depuis la fibre haute
    expect(a(-95)).toBeCloseTo(0, 12); // l'axe neutre
    const t = ultimateStrainField(-100, 200, -Infinity, beton, pivot);
    expect(t(-100)).toBe(-0.045);
    expect(t(100)).toBe(-0.045);
    // Sans pivot : champ d'avant, inchange.
    expect(ultimateStrainField(-100, 200, 5, beton, null)(70)).toBeCloseTo(0.0035 * (1 - 170 / 5), 12);
  });

  it('poteau B1, traction pure : 375 kN avec la branche inclinee (SCIA : 375 kN), 350 kN au palier', () => {
    const tractionMax = (-4 * Math.PI * 64 * SIGMA_UD) / 1000; // -374,7 kN
    expect(verifyUniaxial(b1(incline), { N: tractionMax * 0.999, M: 0 }, norme).converged).toBe(true);
    expect(verifyUniaxial(b1(incline), { N: tractionMax * 1.001, M: 0 }, norme).converged).toBe(false);
    expect(verifyUniaxial(b1(palier), { N: -351, M: 0 }, norme).converged).toBe(false);
    const premier = interactionCurveNM(b1(incline), norme)[0];
    expect(premier.neutralAxisDepth).toBe(-Infinity);
    expect(premier.N).toBeCloseTo(tractionMax, 6);
    expect(premier.M).toBeCloseTo(0, 9);
  });

  it('dalle peu armee : pivot A, M_Rd = 23,15 kN.m (integration a la main, eps_c,haut = 3,04 permille)', () => {
    const r = verifyUniaxial(dalle(incline), { N: 0, M: 0 }, norme);
    expect(r.converged).toBe(true);
    const xAB = (170 * 0.0035) / (0.0035 + 0.045);
    expect(r.neutralAxisDepth).toBeLessThan(xAB);
    expect(r.neutralAxisDepth).toBeCloseTo(10.746, 2);
    expect(Math.abs(r.M_Rd - 23.153) / 23.153).toBeLessThan(2e-3);
    expect(r.N_Rd).toBeCloseTo(0, 6);
  });

  it('section armee normalement : pivot B, la branche inclinee ne change que la contrainte de l acier', () => {
    // As = 1500 mm² : x > x_AB, eps_s < eps_ud ; l'acier est sur la branche inclinee, pas a sa limite.
    const r = verifyUniaxial(dalle(incline, 1500), { N: 0, M: 0 }, norme);
    const xAB = (170 * 0.0035) / (0.0035 + 0.045);
    expect(r.neutralAxisDepth).toBeGreaterThan(xAB);
    const epsS = 0.0035 * (1 - 170 / r.neutralAxisDepth);
    const T = (1500 * steelStress(epsS, incline)) / 1000;
    const C = (17 / 21) * (25 / 1.5) * 1000 * r.neutralAxisDepth / 1000;
    expect(C + T).toBeCloseTo(0, 1); // T < 0 : acier tendu
    const p = verifyUniaxial(dalle(palier, 1500), { N: 0, M: 0 }, norme);
    expect(r.M_Rd).toBeGreaterThan(p.M_Rd);
  });

  it('sans ductilite : resultats strictement identiques a ceux d avant (aucun pivot A)', () => {
    const r = verifyUniaxial(dalle(palier), { N: 0, M: 0 }, norme);
    expect(r.neutralAxisDepth).toBeGreaterThan(0);
    const eps = 0.0035 * (1 - 170 / r.neutralAxisDepth);
    expect(eps).toBeLessThan(-0.045); // le palier laisse l'acier au-dela de eps_ud : c'est le comportement d'avant
    const c = interactionCurveNM(dalle(palier), norme, { steps: 30 });
    expect(c).toHaveLength(30);
    expect(c[0].neutralAxisDepth).toBeCloseTo(0.2, 12); // 1e-3 h
  });

  it('courbe N-M : steps points de plus que nA = max(2, round(steps/4)) points de pivot A, N croissant', () => {
    const c = interactionCurveNM(b1(incline), norme, { steps: 40 });
    expect(c).toHaveLength(50);
    for (let i = 1; i < c.length; i++) expect(c[i].N).toBeGreaterThan(c[i - 1].N - 1e-9);
    const xAB = (349 * 0.0035) / (0.0035 + 0.045);
    expect(c[10].neutralAxisDepth).toBeCloseTo(xAB, 9);
    expect(c[9].neutralAxisDepth).toBeLessThan(xAB);
    expect(c.at(-1)?.neutralAxisDepth).toBe(Infinity);
  });

  it('diagramme N-M complet : les deux branches se rejoignent en traction pure', () => {
    const d = interactionDiagramNM(b1(incline), norme, { steps: 40 });
    const premier = d[0];
    const dernier = d.at(-1)!;
    expect(premier.N).toBeCloseTo(dernier.N, 6);
    expect(premier.M).toBeCloseTo(dernier.M, 6);
  });

  it('flexion deviee : la limite de traction tient aussi a un angle quelconque', () => {
    const tractionMax = (-4 * Math.PI * 64 * SIGMA_UD) / 1000;
    expect(capacityAtAngle(b1(incline), 0.7, tractionMax * 0.999, norme)).not.toBeNull();
    expect(capacityAtAngle(b1(incline), 0.7, tractionMax * 1.001, norme)).toBeNull();
  });

  it('armature requise : moins d acier avec la branche inclinee', () => {
    const fab = (acier: SteelMaterial) => (As: number) => dalle(acier, As);
    const i = armatureRequise(fab(incline), 40, norme, { Amax: 4000 });
    const p = armatureRequise(fab(palier), 40, norme, { Amax: 4000 });
    expect(i.statut).toBe('simple');
    expect(i.As).toBeLessThan(p.As);
    expect(verifyUniaxial(dalle(incline, i.As), { N: 0, M: 0 }, norme).M_Rd).toBeCloseTo(40, 3);
  });
});
