import { describe, it, expect } from 'vitest';
import { fctm2023, ddg2023, shearWithoutLinks2023, minimumFlexuralArea2023, minimumFlexuralArea2004 } from '../../src/index';

describe('EN 1992-1-1:2023', () => {
  it('f_ctm : 0,3 fck^(2/3) jusqu a C50, 1,1 fck^(1/3) au-dela', () => {
    expect(fctm2023(30)).toBeCloseTo(0.3 * 30 ** (2 / 3), 12);
    expect(fctm2023(60)).toBeCloseTo(1.1 * 60 ** (1 / 3), 12);
  });

  it('d_dg = 16 + D_lower plafonne a 40, reduit au-dela de C60', () => {
    expect(ddg2023(30, 16)).toBe(32);
    expect(ddg2023(30, 32)).toBe(40);
    expect(ddg2023(80, 16)).toBeCloseTo(16 + 16 * (60 / 80) ** 2, 12);
  });

  it('V_Rd,c d une dalle de 1 m, calcul a la main', () => {
    // C30, B500, gamma_S 1,15, 5 HA12 (565 mm2), d = 250 mm, D_lower = 16.
    const As = 5 * Math.PI * 36;
    const r = shearWithoutLinks2023({ fck: 30, fyk: 500, gammaS: 1.15, As, b: 1000, d: 250, Dlower: 16 });
    const rho = As / 250000;
    const tau = Math.max((0.66 / 1.4) * ((100 * rho * 30 * 32) / 250) ** (1 / 3), (11 / 1.4) * Math.sqrt(((30 / (500 / 1.15)) * 32) / 250));
    expect(r.ddg).toBe(32);
    expect(r.tauRdc).toBeCloseTo(tau, 12);
    expect(r.VRdc).toBeCloseTo((tau * 1000 * 0.9 * 250) / 1000, 9);
    expect(r.VRdc).toBeGreaterThan(100);
    expect(r.VRdc).toBeLessThan(200);
  });

  it('tau_min gouverne pour un ferraillage faible', () => {
    const r = shearWithoutLinks2023({ fck: 30, fyk: 500, gammaS: 1.15, As: 100, b: 1000, d: 250, Dlower: 16 });
    expect(r.tauRdc).toBe(r.tauMin);
  });

  it('minimums de flexion des deux generations', () => {
    expect(minimumFlexuralArea2023(30, 500, 1000, 300, 250)).toBeCloseTo((fctm2023(30) * 1000 * 300 ** 2) / 6 / (500 * 0.9 * 250), 9);
    expect(minimumFlexuralArea2004(2.9, 500, 1000, 250)).toBeCloseTo(0.26 * 2.9 / 500 * 250000, 9);
    expect(minimumFlexuralArea2004(1.0, 500, 1000, 250)).toBeCloseTo(0.0013 * 250000, 9);
  });
});
