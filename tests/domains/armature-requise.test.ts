// Tests d'acceptation du PLAN-verificateurs-partages.md (T1 a T3). A ne pas modifier par l'executant.
//
// Cas de reference a la main : rectangle b = 1 000 mm, d = 250 mm, C30/37, B500, alpha_cc = 1, loi
// parabole-rectangle (alpha_R = 17/21, k_a = 99/238 pour f_ck <= 50), acier a palier horizontal :
// M = A f_yd (d - k_a x), x = A f_yd / (alpha_R b f_cd) ; M = 100 kN.m -> A = 961,29 mm2, x = 25,81 mm.
import { describe, expect, it } from 'vitest';
import {
  armatureMinimaleFlexion,
  armatureRequise,
  createConcrete,
  createSteel,
  ec2Recommended,
  rectangularSection,
  sectionRectOuTe,
  minimumFlexuralArea2023,
  verifyUniaxial,
  type Section,
} from '../../src/index';

const norme = ec2Recommended();
const beton = createConcrete(30, norme);
const acier = createSteel(500, 200000, norme);
const proche = (x: number, attendu: number, rel: number) =>
  expect(Math.abs(x - attendu) / Math.abs(attendu)).toBeLessThanOrEqual(rel);

/** Dalle de 1 m, h = 300, nappe tendue a 250 mm, nappe opposee a 50 mm. */
const dalle = (As: number, As2: number): Section =>
  rectangularSection({
    width: 1000,
    height: 300,
    concrete: beton,
    rebars: [
      { depthFromTop: 250, area: As, steel: acier },
      { depthFromTop: 50, area: As2, steel: acier },
    ].filter((b) => b.area > 0),
  });
const mrd = (As: number, As2 = 0) => Math.abs(verifyUniaxial(dalle(As, As2), { N: 0, M: 0 }, norme).M_Rd);

describe('T1 armatureRequise', () => {
  it('cas a la main : A = 961,3 mm2 pour M = 100 kN.m', () => {
    const r = armatureRequise(dalle, 100, norme, { Amax: 0.04 * 1000 * 300 });
    expect(r.statut).toBe('simple');
    expect(r.As2).toBe(0);
    proche(r.As, 961.29, 2e-3);
    proche(r.M_Rd, 100, 1e-4);
    expect(r.xu_d).toBeNull(); // d non fourni
  });
  it('avec d : x_u/d rendu (25,81 / 250)', () => {
    const r = armatureRequise(dalle, 100, norme, { Amax: 12000, d: 250 });
    proche(r.xu_d as number, 25.81 / 250, 5e-3);
  });
  it('M_Ed nul ou negatif : aucune armature', () => {
    for (const M of [0, -5]) {
      const r = armatureRequise(dalle, M, norme, { Amax: 12000 });
      expect([r.statut, r.As, r.As2]).toEqual(['sans-acier', 0, 0]);
    }
  });
  it('au-dela de A_max : hors domaine, As infini', () => {
    const r = armatureRequise(dalle, 5000, norme, { Amax: 12000 });
    expect(r.statut).toBe('hors-domaine');
    expect(r.As).toBe(Infinity);
  });
  it('limite x_u/d : aciers comprimes, x_u/d tenu a la limite et M_Rd = M_Ed', () => {
    // Sans limite : A = 4 966 mm2, x = 133,4 mm, x_u/d = 0,53. Limite 0,448 : M_lim = 368,9 kN.m < 420.
    const lim = 0.448;
    const simple = armatureRequise(dalle, 420, norme, { Amax: 12000, d: 250 });
    expect((simple.xu_d as number) > lim).toBe(true); // sans limite, l'axe descend plus bas
    const r = armatureRequise(dalle, 420, norme, { Amax: 12000, d: 250, xuLimite: lim });
    expect(r.statut).toBe('aciers-comprimes');
    expect(r.As2).toBeGreaterThan(0);
    proche(r.xu_d as number, lim, 2e-3);
    proche(mrd(r.As, r.As2), 420, 1e-3);
  });
  it('limite x_u/d non atteinte : meme resultat qu\'sans limite', () => {
    const a = armatureRequise(dalle, 100, norme, { Amax: 12000, d: 250 });
    const b = armatureRequise(dalle, 100, norme, { Amax: 12000, d: 250, xuLimite: 0.448 });
    expect(b.statut).toBe('simple');
    proche(b.As, a.As, 1e-6);
  });
  it('effort normal de compression : moins d\'acier qu\'en flexion simple', () => {
    const a = armatureRequise(dalle, 100, norme, { Amax: 12000 });
    const b = armatureRequise(dalle, 100, norme, { Amax: 12000, N: 300 });
    expect(b.As).toBeLessThan(a.As);
    proche(Math.abs(verifyUniaxial(dalle(b.As, 0), { N: 300, M: 0 }, norme).M_Rd), 100, 1e-4);
  });
  it('refus : xuLimite sans d, Amax non positif', () => {
    expect(() => armatureRequise(dalle, 100, norme, { Amax: 12000, xuLimite: 0.45 })).toThrow(/d/);
    expect(() => armatureRequise(dalle, 100, norme, { Amax: 0 })).toThrow(/A_max/);
  });
});

describe('T2 sectionRectOuTe', () => {
  const geo = { b_w: 300, h: 600, b_eff: 1200, h_f: 150 };
  it('rectangle : meme section que rectangularSection', () => {
    const s = sectionRectOuTe({ b_w: 300, h: 600 }, [{ profondeur: 550, aire: 1500 }], 1, beton, acier);
    const r = rectangularSection({ width: 300, height: 600, concrete: beton, rebars: [{ depthFromTop: 550, area: 1500, steel: acier }] });
    proche(Math.abs(verifyUniaxial(s, { N: 0, M: 0 }, norme).M_Rd), Math.abs(verifyUniaxial(r, { N: 0, M: 0 }, norme).M_Rd), 1e-9);
  });
  it('te en moment positif : table comprimee, axe dans la table, M_Rd = A f_yd (d - k_a x) a la main', () => {
    // A = 1 500, x = 1 500 x 434,78 / (0,80952 x 1 200 x 20) = 33,57 mm < h_f ; M = 652 174 x (550 - 13,96) = 349,6 kN.m
    const s = sectionRectOuTe(geo, [{ profondeur: 550, aire: 1500 }], 1, beton, acier);
    proche(Math.abs(verifyUniaxial(s, { N: 0, M: 0 }, norme).M_Rd), 349.59, 2e-3);
  });
  it('te en moment negatif : profondeurs comptees depuis la fibre tendue du haut, ame comprimee', () => {
    // Nappe tendue a 50 mm du haut (profondeur 550 depuis la fibre comprimee du bas), ame b_w = 300 :
    // x = 652 174 / (0,80952 x 300 x 20) = 134,27 mm ; M = 652 174 x (550 - 55,85) = 322,3 kN.m
    const s = sectionRectOuTe(geo, [{ profondeur: 550, aire: 1500 }], -1, beton, acier);
    proche(Math.abs(verifyUniaxial(s, { N: 0, M: 0 }, norme).M_Rd), 322.26, 2e-3);
  });
  it('refus : b_eff < b_w, h_f >= h, profondeur hors section', () => {
    expect(() => sectionRectOuTe({ ...geo, b_eff: 200 }, [{ profondeur: 550, aire: 1 }], 1, beton, acier)).toThrow(/b_eff/);
    expect(() => sectionRectOuTe({ ...geo, h_f: 600 }, [{ profondeur: 550, aire: 1 }], 1, beton, acier)).toThrow(/h_f/);
    expect(() => sectionRectOuTe(geo, [{ profondeur: 650, aire: 1 }], 1, beton, acier)).toThrow(/profondeur/);
  });
});

describe('T3 armatureMinimaleFlexion', () => {
  it('2004 (9.1N) : max(0,26 f_ctm/f_yk ; 0,0013) b_t d', () => {
    // f_ctm(C30) = 0,30 x 30^(2/3) = 2,896 MPa ; 0,26 x 2,896 / 500 = 0,001506 > 0,0013 ; x 1 000 x 250 = 376,5
    proche(armatureMinimaleFlexion({ generation: '2004', fck: 30, fyk: 500, b_t: 1000, h: 300, d: 250 }), 376.5, 2e-3);
  });
  it('2023 (12.1) : M_cr / (f_yk 0,9 d) avec la formule de beton-ec2', () => {
    const a = armatureMinimaleFlexion({ generation: '2023', fck: 30, fyk: 500, b_t: 1000, h: 300, d: 250 });
    // meme valeur que minimumFlexuralArea2023 (fonction existante, appelee et non dupliquee)
    expect(a).toBe(minimumFlexuralArea2023(30, 500, 1000, 300, 250));
    expect(a).toBeGreaterThan(0);
  });
  it('refus : d >= h ou valeurs non positives', () => {
    expect(() => armatureMinimaleFlexion({ generation: '2004', fck: 30, fyk: 500, b_t: 1000, h: 300, d: 300 })).toThrow(/d/);
    expect(() => armatureMinimaleFlexion({ generation: '2004', fck: 0, fyk: 500, b_t: 1000, h: 300, d: 250 })).toThrow(/f_ck/);
  });
});
