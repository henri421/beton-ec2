// Validation exterieure : CNR-DT 200 R2/2026, annexe H, exemple 3 (14.3.1), poutre renforcee par
// tissu CFRP colle. Le moteur recoit la limite de deformation de la CNR (eps_fd = 3,61 permille, mode 2) :
// on valide l'equilibre de la section, pas les formules de decollement (propres a la CNR).
import { describe, expect, it } from 'vitest';
import { createBonded, createConcrete, createSteel, modeRupture, rectangularSection, verifyUniaxial } from '../../src/index';
import type { NormProfile } from '../../src/index';

// f_cd = f_cm / FC = 25 / 1,2 ; f_yd = f_ym / FC = 440 / 1,2 (gamma_c = gamma_s = 1, FC = 1,2).
const norme: NormProfile = { name: 'CNR-DT200-ex3', gammaC: 1.2, gammaS: 1.2, alphaCc: 1, nBands: 4000 };
const section = rectangularSection({
  width: 300,
  height: 500,
  concrete: createConcrete(25, norme),
  rebars: [
    { depthFromTop: 470, area: 804, steel: createSteel(440, 200000, norme) },
    { depthFromTop: 30, area: 402, steel: createSteel(440, 200000, norme) },
  ],
  bonded: [{ depthFromTop: 500, area: 0.337 * 300, material: createBonded(252000, 0.00361) }],
});

describe('CNR-DT 200 R2, exemple 3 : flexion d une poutre renforcee par tissu CFRP', () => {
  it('M_Rd = 169,10 kN.m et x = 120 mm (CNR), rupture cote composite', () => {
    const r = verifyUniaxial(section, { N: 0, M: 0 }, norme);
    expect(r.converged).toBe(true);
    expect(Math.abs(r.M_Rd - 169.1) / 169.1).toBeLessThan(5e-3);
    // x : 116,6 mm (moteur et calcul independant) contre 120 mm (CNR, iteration arrondie sur psi) ;
    // les deformations concordent : eps_s1 = 3,33 permille (CNR 3,32).
    expect(Math.abs(r.neutralAxisDepth - 120) / 120).toBeLessThan(4e-2);
    expect(modeRupture(section, r.neutralAxisDepth).mode).toBe('couche');
  });
});
