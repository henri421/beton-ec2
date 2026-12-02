// Tests d'acceptation (PLAN-acier-incline.md, T1). A ne pas modifier par l'executant.
// Loi de l'acier a branche inclinee, EN 1992-1-1:2004 §3.2.7(2) a) et figure 3.8.
import { describe, expect, it } from 'vitest';
import { createSteel, ec2Recommended, steelStress } from '../../src/index';
import type { SteelMaterial } from '../../src/index';

const FYD = 500 / 1.15;
const EPS_YD = FYD / 200000;
/** Classe B (annexe C) : k = 1,08, eps_uk = 5 % ; eps_ud = 0,9 eps_uk (3.2.7(2) note 1). */
const B = { k: 1.08, epsUk: 0.05 };

describe('T1 acier a branche inclinee', () => {
  it('sans option : materiau identique a celui d avant, sans cle ductility', () => {
    const s = createSteel(500, 200000, ec2Recommended());
    expect(s).toEqual({ fyk: 500, gammaS: 1.15, Es: 200000, fyd: FYD, epsYd: EPS_YD });
    expect('ductility' in s).toBe(false);
    expect(steelStress(-0.05, s)).toBeCloseTo(-FYD, 9);
  });

  it('classe B : eps_ud = 0,9 eps_uk = 45 permille par defaut', () => {
    const s = createSteel(500, 200000, ec2Recommended(), B);
    expect(s.ductility).toEqual({ k: 1.08, epsUk: 0.05, epsUd: 0.045 });
  });

  it('eps_ud / eps_uk pris dans le profil quand il y est (NDP)', () => {
    const s = createSteel(500, 200000, { ...ec2Recommended(), epsUdRatio: 0.8 }, B);
    expect(s.ductility?.epsUd).toBeCloseTo(0.04, 12);
  });

  it('branche inclinee : f_yd a eps_yd, k f_yk / gamma_s a eps_uk, 466 MPa a eps_ud (valeur de la note SCIA)', () => {
    const s = createSteel(500, 200000, ec2Recommended(), B);
    expect(steelStress(0.001, s)).toBeCloseTo(200, 9);
    expect(steelStress(EPS_YD, s)).toBeCloseTo(FYD, 9);
    expect(steelStress(0.05, s)).toBeCloseTo(1.08 * FYD, 9);
    // 434,78 x (1 + 0,08 x (45 - 2,174) / (50 - 2,174)) = 465,93 MPa
    expect(steelStress(-0.045, s)).toBeCloseTo(-465.92885375, 6);
    expect(steelStress(0.045, s)).toBeCloseTo(465.92885375, 6);
  });

  it('refus : k < 1, eps_uk <= eps_yd, eps_ud <= eps_yd, rapport hors de ]0 ; 1]', () => {
    const p = ec2Recommended();
    expect(() => createSteel(500, 200000, p, { k: 0.99, epsUk: 0.05 })).toThrow();
    expect(() => createSteel(500, 200000, p, { k: Number.NaN, epsUk: 0.05 })).toThrow();
    expect(() => createSteel(500, 200000, p, { k: 1.08, epsUk: 0.002 })).toThrow();
    expect(() => createSteel(500, 200000, p, { k: 1.08, epsUk: 0.0023 })).toThrow(); // eps_ud = 2,07 permille < eps_yd
    expect(() => createSteel(500, 200000, { ...p, epsUdRatio: 0 }, B)).toThrow();
    expect(() => createSteel(500, 200000, { ...p, epsUdRatio: 1.1 }, B)).toThrow();
  });

  it('k = 1 : branche horizontale avec limite de deformation', () => {
    const s: SteelMaterial = createSteel(500, 200000, ec2Recommended(), { k: 1, epsUk: 0.05 });
    expect(steelStress(-0.04, s)).toBeCloseTo(-FYD, 9);
  });
});
