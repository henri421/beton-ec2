// Tests d'acceptation (PLAN-couches-collees.md, T2 a T5). A ne pas modifier par l'executant.
// Pivot generalise : plusieurs couches a deformation limitee (acier a branche inclinee, couches collees).
// Attendus calcules hors du moteur : loi parabole-rectangle integree analytiquement, bissection a 200
// iterations (script de controle decrit dans PLAN-couches-collees.md, « Attendus »).
import { describe, expect, it } from 'vitest';
import {
  capacityAtAngle,
  createBonded,
  createConcrete,
  createSteel,
  ec2Recommended,
  integratePolygonBiaxial,
  integrateRectangle,
  interactionCurveNM,
  modeRupture,
  rectangularSection,
  rotateSection,
  verifyUniaxial,
} from '../../src/index';
import type { BondedMaterial, NormProfile, Section, SteelMaterial } from '../../src/index';
import { couchesLimites, profondeurPivotGeneralise, ultimateStrainField } from '../../src/solvers/uls-uniaxial';

const norme: NormProfile = { ...ec2Recommended(), nBands: 4000 };
const beton = createConcrete(25, norme);
const palier = createSteel(500, 200000, norme);
const incline = createSteel(500, 200000, norme, { k: 1.08, epsUk: 0.025 }); // eps_ud = 22,5 permille
const frp = createBonded(165000, 0.008);
const frpLarge = createBonded(165000, 0.024); // limite fictive, plus grande que eps_ud : cas de bascule

/** Poutre 300 x 500, C25/30, 603 mm² a d = 450 mm, couche collee en sous-face (profondeur 500 mm). */
function poutre(acier: SteelMaterial, Af: number, materiau: BondedMaterial = frp, eps0 = 0): Section {
  return rectangularSection({
    width: 300,
    height: 500,
    concrete: beton,
    rebars: [{ depthFromTop: 450, area: 603, steel: acier }],
    bonded: [{ depthFromTop: 500, area: Af, material: materiau, eps0 }],
  });
}
const F0 = rectangularSection({ width: 300, height: 500, concrete: beton, rebars: [{ depthFromTop: 450, area: 603, steel: palier }] });
const F1 = poutre(palier, 120); // lamelle 100 x 1,2 : rupture de la couche
const F2 = poutre(palier, 120, frp, -0.001); // idem, collee sur un support tendu a 1 permille
const F3 = poutre(palier, 600); // 5 lamelles : ecrasement du beton
const F4 = poutre(incline, 120, frpLarge); // deux couches limitees, la gouvernante change avec x

const proche = (valeur: number, attendu: number, tol = 1e-3) =>
  expect(Math.abs(valeur - attendu) / Math.abs(attendu)).toBeLessThan(tol);

describe('T2 integration par fibres', () => {
  it('traction uniforme -8 permille : acier au palier et couche collee a sa limite', () => {
    // N = -(603 x 434,78 + 120 x 165000 x 0,008) = -420,574 kN ; M = 262,174 x 0,2 + 158,4 x 0,25 = 92,035 kN.m
    const r = integrateRectangle(F1 as Section & { geometry: { kind: 'rectangle'; width: number; height: number } }, () => -0.008, 4000);
    expect(r.N).toBeCloseTo(-420.574, 3);
    expect(r.M).toBeCloseTo(92.035, 3);
    const b = integratePolygonBiaxial(rotateSection(F1, 0), () => -0.008, 4000);
    expect(b.N).toBeCloseTo(-420.574, 3);
    expect(b.My).toBeCloseTo(92.035, 3);
  });

  it('compression : la couche collee ne reprend rien', () => {
    const avec = integrateRectangle(F1 as Section & { geometry: { kind: 'rectangle'; width: number; height: number } }, () => 0.001, 400);
    const sans = integrateRectangle(F0 as Section & { geometry: { kind: 'rectangle'; width: number; height: number } }, () => 0.001, 400);
    expect(avec).toEqual(sans);
  });
});

describe('T3 couches limitees et champ de deformation', () => {
  it('couchesLimites : acier ductile puis couches collees, limite totale epsLim - eps0', () => {
    expect(couchesLimites(F1, -250)).toEqual([{ s: 500, L: 0.008, genre: 'collee', indice: 0 }]);
    const c2 = couchesLimites(F2, -250);
    expect(c2).toHaveLength(1);
    expect(c2[0].L).toBeCloseTo(0.009, 12);
    expect(couchesLimites(F4, -250)).toEqual([
      { s: 450, L: 0.0225, genre: 'acier', indice: 0 },
      { s: 500, L: 0.024, genre: 'collee', indice: 0 },
    ]);
    expect(couchesLimites(F0, -250)).toEqual([]);
  });

  it('profondeurPivotGeneralise : max des s eps_cu2 / (eps_cu2 + L)', () => {
    expect(profondeurPivotGeneralise(couchesLimites(F1, -250), 0.0035)).toBeCloseTo(152.173913, 5);
    expect(profondeurPivotGeneralise(couchesLimites(F2, -250), 0.0035)).toBeCloseTo(140, 6);
    // F4 : acier 60,577 mm, couche 63,636 mm -> la couche gouverne en x_AB.
    expect(profondeurPivotGeneralise(couchesLimites(F4, -250), 0.0035)).toBeCloseTo(63.636364, 5);
    expect(() => profondeurPivotGeneralise([], 0.0035)).toThrow();
  });

  it('champ : la couche gouvernante change avec x (bascule en x = -300 mm pour F4)', () => {
    const couches = couchesLimites(F4, -250);
    // x = 0 : c = min(0,0225/450 ; 0,024/500) = 4,8e-5 -> couche collee a sa limite.
    const a = ultimateStrainField(-250, 500, 0, beton, couches);
    expect(a(200)).toBeCloseTo(-0.0216, 12);
    expect(a(250)).toBeCloseTo(-0.024, 12);
    // x = -400 : c = min(0,0225/850 ; 0,024/900) = 2,647e-5 -> acier a sa limite, couche en dessous.
    const b = ultimateStrainField(-250, 500, -400, beton, couches);
    expect(b(200)).toBeCloseTo(-0.0225, 12);
    expect(b(250)).toBeCloseTo(-0.0238235294, 9);
    // x = -Infinity : traction uniforme a la plus petite limite.
    const t = ultimateStrainField(-250, 500, -Infinity, beton, couches);
    expect(t(-250)).toBe(-0.0225);
    expect(t(250)).toBe(-0.0225);
    // Continuite en x_AB avec le pivot beton.
    const xAB = 500 * 0.0035 / (0.0035 + 0.024);
    const avant = ultimateStrainField(-250, 500, xAB * (1 - 1e-12), beton, couches);
    const apres = ultimateStrainField(-250, 500, xAB, beton, couches);
    for (const z of [-250, 0, 200, 250]) expect(avant(z)).toBeCloseTo(apres(z), 9);
    // Tableau vide : comportement sans pivot.
    expect(ultimateStrainField(-250, 500, 100, beton, [])(250)).toBeCloseTo(0.0035 * (1 - 500 / 100), 12);
  });

  it('modeRupture : rupture de la couche ou ecrasement du beton, taux de deformation de chaque couche', () => {
    const m1 = modeRupture(F1, 116.106);
    expect(m1.mode).toBe('couche');
    expect(m1.gouvernante).toEqual({ s: 500, L: 0.008, genre: 'collee', indice: 0 });
    expect(m1.ratios[0]).toBeCloseTo(1, 9);
    const m3 = modeRupture(F3, 196.734);
    expect(m3.mode).toBe('beton');
    expect(m3.gouvernante).toBeNull();
    expect(m3.ratios[0]).toBeCloseTo(0.67441, 4); // 0,0035 (500 - 196,734) / 196,734 / 0,008
    expect(modeRupture(F4, -400).gouvernante?.genre).toBe('acier');
    expect(modeRupture(F4, 0).gouvernante?.genre).toBe('collee');
    expect(modeRupture(F0, 64.77)).toEqual({ mode: 'beton', gouvernante: null, ratios: [] });
  });
});

describe('T4 verifyUniaxial avec couches collees', () => {
  it('sans couche : resultat d avant (M_Rd = 110,914 kN.m) ; tableau vide identique a l absence', () => {
    const r = verifyUniaxial(F0, { N: 0, M: 0 }, norme);
    proche(r.M_Rd, 110.9145);
    proche(r.neutralAxisDepth, 64.7724);
    expect(verifyUniaxial({ ...F0, bonded: [] }, { N: 0, M: 0 }, norme)).toEqual(r);
  });

  it('F1 : rupture de la lamelle avant l ecrasement du beton', () => {
    const r = verifyUniaxial(F1, { N: 0, M: 0 }, norme);
    expect(r.converged).toBe(true);
    expect(r.neutralAxisDepth).toBeLessThan(152.173913);
    proche(r.neutralAxisDepth, 116.10595);
    proche(r.M_Rd, 178.2107);
    expect(r.N_Rd).toBeCloseTo(0, 6);
  });

  it('F2 : la deformation au collage reduit la reserve de la lamelle', () => {
    const r = verifyUniaxial(F2, { N: 0, M: 0 }, norme);
    proche(r.neutralAxisDepth, 112.79652);
    proche(r.M_Rd, 178.4617);
  });

  it('F3 : ecrasement du beton, la lamelle sous sa limite', () => {
    const r = verifyUniaxial(F3, { N: 0, M: 0 }, norme);
    expect(r.neutralAxisDepth).toBeGreaterThan(152.173913);
    proche(r.neutralAxisDepth, 196.73404);
    proche(r.M_Rd, 319.8782);
  });

  it('F4 : deux couches limitees, branche pivot beton puis branche des couches', () => {
    const b = verifyUniaxial(F4, { N: 0, M: 0 }, norme);
    proche(b.neutralAxisDepth, 120.42106);
    proche(b.M_Rd, 205.8450);
    const a = verifyUniaxial(F4, { N: -500, M: 0 }, norme);
    proche(a.neutralAxisDepth, 63.11667);
    proche(a.M_Rd, 231.7855);
  });

  it('F4 : N(x) non monotone, premier franchissement depuis x_AB ; au-dela du minimum, non converge', () => {
    // N(-Infinity) = -726,35 kN mais N(x = -300) = -756,05 kN : un N_Ed de -740 kN a une solution.
    const r = verifyUniaxial(F4, { N: -740, M: 0 }, norme);
    expect(r.converged).toBe(true);
    proche(r.neutralAxisDepth, 11.68499, 3e-3);
    proche(r.M_Rd, 178.5263);
    const s = verifyUniaxial(F4, { N: -750, M: 0 }, norme);
    expect(s.converged).toBe(true);
    proche(s.M_Rd, 176.0853);
    expect(verifyUniaxial(F4, { N: -760, M: 0 }, norme).converged).toBe(false);
  });
});

describe('T5 courbe N-M et flexion deviee', () => {
  it('interactionCurveNM : branche des couches depuis la traction uniforme, puis x_AB', () => {
    const c = interactionCurveNM(F1, norme, { steps: 40 });
    expect(c).toHaveLength(50);
    expect(c[0].neutralAxisDepth).toBe(-Infinity);
    expect(c[0].N).toBeCloseTo(-420.574, 2);
    expect(c[0].M).toBeCloseTo(92.035, 2);
    expect(c[10].neutralAxisDepth).toBeCloseTo(152.173913, 5);
    expect(c[9].neutralAxisDepth).toBeLessThan(152.173913);
  });

  it('capacityAtAngle : theta = 0 rend le moment de la flexion droite', () => {
    const e = capacityAtAngle(F1, 0, 0, norme);
    expect(e).not.toBeNull();
    proche(Math.hypot(e!.M.y, e!.M.z), 178.2107, 2e-3);
  });
});
