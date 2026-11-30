import { describe, it, expect } from 'vitest';
import { etatsDeFissuration } from '../../src/service/etats-fissuration';
import { crackingState } from '../../src/service/cracking-state';
import { rectangularSection } from '../../src/geometry/rectangle';
import { createConcrete } from '../../src/model/concrete';
import { createSteel } from '../../src/model/steel';
import { ec2Recommended } from '../../src/norms/ec2-recommended';

const profil = ec2Recommended();
const beton = createConcrete(30, profil);
const acier = createSteel(500, 200000, profil);

/** Rectangle 300 × 500, 3 HA16 a d = 450 mm, C30/37, B500. */
function poutre() {
  const As = 3 * ((Math.PI * 16 ** 2) / 4); // 603,19 mm²
  return rectangularSection({
    width: 300,
    height: 500,
    concrete: beton,
    rebars: [{ depthFromTop: 450, area: As, steel: acier }],
  });
}

/** Ecart relatif a la valeur de reference calculee a la main (tolerance 0,2 %). */
function proche(valeur: number, reference: number, tol = 0.002): void {
  expect(Math.abs(valeur - reference) / Math.abs(reference)).toBeLessThan(tol);
}

describe('etatsDeFissuration — cas de reference calcule a la main', () => {
  it('etat I : inertie homogeneisee et centre de gravite', () => {
    const r = etatsDeFissuration(poutre(), { N: 0, M: 80 });

    expect(r.n).toBe(15);
    expect(r.Mser).toBe(80);
    proche(r.etatI.I, 3.4448e9);
    // z_G = 260,66 mm depuis la fibre haute (le centroide du beton est a 250 mm)
    const cr = crackingState(poutre(), { N: 0, M: 80 });
    expect(cr.uncracked.zG + 250).toBeCloseTo(260.66, 1);
  });

  it('moment de fissuration M_cr = f_ctm·I_I/(h − z_G)', () => {
    const r = etatsDeFissuration(poutre(), { N: 0, M: 80 });

    expect(r.Mcr).not.toBeNull();
    proche(r.Mcr!, 41.74);
  });

  it('etat II : axe neutre et inertie fissuree', () => {
    const r = etatsDeFissuration(poutre(), { N: 0, M: 80 });

    expect(r.etatII).not.toBeNull();
    proche(r.etatII!.x!, 137.33);
    proche(r.etatII!.I, 1.1435e9);
  });

  it('sous 80 kN·m : la section fissure, contraintes et deformation de l etat II', () => {
    const r = etatsDeFissuration(poutre(), { N: 0, M: 80 });

    expect(r.fissure).toBe(true);
    const e2 = r.etatII!;
    proche(e2.sigmaHaut, 9.61);
    proche(e2.sigmaS, 328.1);
    proche(e2.epsHaut, 0.721);
    // Beton tendu neglige en etat II.
    expect(e2.sigmaBas).toBe(0);
    // Armature : sigma_s / E_s en ‰
    proche(e2.epsS, (328.1 / 200000) * 1000);
    // Fibre basse : deformation de allongement (negative), lineaire.
    expect(e2.epsBas).toBeLessThan(0);
  });

  it('sous 30 kN·m : la section ne fissure pas', () => {
    const r = etatsDeFissuration(poutre(), { N: 0, M: 30 });

    expect(r.fissure).toBe(false);
    // L etat I reste le plus pertinent : traction du beton sous f_ctm.
    expect(r.etatI.sigmaBas).toBeLessThan(0);
    expect(-r.etatI.sigmaBas).toBeLessThan(2.9);
    expect(r.etatI.x).not.toBeNull();
  });
});

describe('etatsDeFissuration — coherence avec crackingState', () => {
  it('reprend I_I, M_cr et le verdict du critere', () => {
    for (const M of [30, 80]) {
      const action = { N: 0, M };
      const r = etatsDeFissuration(poutre(), action);
      const cr = crackingState(poutre(), action);

      expect(r.etatI.I).toBeCloseTo(cr.uncracked.I, 6);
      expect(r.Mcr).toBe(cr.Mcr);
      expect(r.fissure).toBe(cr.criterionState === 'cracked');
      expect(r.etatI.sigmaHaut).toBeCloseTo(cr.uncracked.sigmaCTop, 9);
      expect(r.etatI.sigmaBas).toBeCloseTo(cr.uncracked.sigmaCBottom, 9);
    }
  });

  it('un moment negatif retourne la section : x est compte depuis la fibre comprimee', () => {
    // Section miroir : armatures en fibre haute, moment oppose.
    const As = 3 * ((Math.PI * 16 ** 2) / 4);
    const miroir = rectangularSection({
      width: 300,
      height: 500,
      concrete: beton,
      rebars: [{ depthFromTop: 50, area: As, steel: acier }],
    });
    const pos = etatsDeFissuration(poutre(), { N: 0, M: 80 });
    const neg = etatsDeFissuration(miroir, { N: 0, M: -80 });

    expect(neg.etatII).not.toBeNull();
    proche(neg.etatII!.x!, pos.etatII!.x!, 1e-6);
    // La face comprimee est maintenant la fibre basse.
    expect(neg.etatII!.sigmaBas).toBeCloseTo(pos.etatII!.sigmaHaut, 6);
    expect(neg.etatII!.sigmaHaut).toBe(0);
  });
});

describe('etatsDeFissuration — section entierement comprimee', () => {
  it('pas d etat II, pas d axe neutre en etat I', () => {
    const r = etatsDeFissuration(poutre(), { N: 1500, M: 10 });

    expect(r.fissure).toBe(false);
    expect(r.etatII).toBeNull();
    expect(r.etatI.x).toBeNull();
    expect(r.etatI.sigmaHaut).toBeGreaterThan(0);
    expect(r.etatI.sigmaBas).toBeGreaterThan(0);
  });
});

describe('etatsDeFissuration — moment qui tend une face sans armature', () => {
  it('pas d etat II, avec son motif, au lieu de contraintes sans equilibre', () => {
    const r = etatsDeFissuration(poutre(), { N: 0, M: -80 });
    expect(r.etatII).toBeNull();
    expect(r.motifEtatII).toContain('aucune armature dans la moitié tendue');
    expect(etatsDeFissuration(poutre(), { N: 0, M: 80 }).motifEtatII).toBeNull();
  });
});
