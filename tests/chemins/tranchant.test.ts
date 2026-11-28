import { describe, it, expect } from 'vitest';
import {
  classeurDeCalcul, ecartsDeConcordance, tauxVerification, verifierGabaritXlsx, versClasseur,
  type ClasseurCalcul, type VerificationMoteur as VerificationUi,
} from 'aedificium-ui';
import {
  cheminTranchantSansCadres, cheminTranchantSansCadres2023, createConcrete, createSteel, ec2Recommended,
  rectangularSection, shearWithoutLinks, shearWithoutLinks2023, type VerificationMoteur,
} from '../../src/index';

const profil = ec2Recommended();
const aire = (phi: number): number => (Math.PI * phi ** 2) / 4;
const poutre = rectangularSection({
  width: 300, height: 500, concrete: createConcrete(25, profil),
  rebars: [{ area: 3 * aire(20), depthFromTop: 450, steel: createSteel(500, 200000, profil) }],
});
const dalle2023 = { fck: 30, fyk: 500, gammaS: 1.15, As: 5 * aire(12), b: 1000, d: 250, Dlower: 16, V_Ed: 90 };

/** Classeur d'une seule verification, comme l'ecrira un outil. */
function classeur(v: VerificationMoteur): ClasseurCalcul {
  const ui: VerificationUi = v; // compatibilite des types avec aedificium-ui
  const g = versClasseur(ui);
  return {
    cartouche: { titre: v.nom, projet: 'Essai', element: 'Poutre', outil: 'beton-ec2', version: '0.3.0', norme: v.clause, date: '2026-11-29' },
    donnees: [g.donnees], calcul: [g.calcul], verifications: [g.verification],
  };
}

const valeur = (v: VerificationMoteur, nom: string): number => [...v.donnees, ...v.etapes].find((l) => l.nom === nom)!.valeur;

describe('chemin du tranchant sans cadres, EN 1992-1-1:2004', () => {
  for (const [cas, N_Ed] of [['sans effort normal', 0], ['compression', 300], ['traction', -100]] as const) {
    it(`${cas} : meme V_Rd,c que le moteur, formules Excel concordantes`, () => {
      const v = cheminTranchantSansCadres(poutre, { V_Ed: 50, N_Ed }, profil);
      expect(valeur(v, 'V_Rd_c')).toBe(shearWithoutLinks(poutre, N_Ed, profil).VRdc);
      expect(ecartsDeConcordance(classeur(v))).toEqual([]);
    });
  }

  it('taux : V_Ed / V_Rd,c (V_Rd,c = 70,04 kN)', () => {
    const v = cheminTranchantSansCadres(poutre, { V_Ed: 50, N_Ed: 0 }, profil);
    expect(tauxVerification(v)).toBeCloseTo(50 / 70.036, 4);
  });

  it('le classeur se construit et respecte le gabarit', () => {
    const octets = classeurDeCalcul(classeur(cheminTranchantSansCadres(poutre, { V_Ed: 50, N_Ed: 0 }, profil)));
    expect(verifierGabaritXlsx(octets)).toEqual([]);
  });

  it('traction : un message dit que sigma_cp est pris nul', () => {
    expect(cheminTranchantSansCadres(poutre, { V_Ed: 50, N_Ed: -100 }, profil).messages[0]).toMatch(/σ_cp est pris nul/);
  });
});

describe('chemin du tranchant sans cadres, EN 1992-1-1:2023', () => {
  it('meme V_Rd,c que le moteur, formules Excel concordantes', () => {
    const v = cheminTranchantSansCadres2023(dalle2023);
    expect(valeur(v, 'V_Rd_c')).toBe(shearWithoutLinks2023(dalle2023).VRdc);
    expect(ecartsDeConcordance(classeur(v))).toEqual([]);
  });

  it('au-dela de C60, d_dg est reduit, et la formule le suit', () => {
    const v = cheminTranchantSansCadres2023({ ...dalle2023, fck: 80 });
    expect(ecartsDeConcordance(classeur(v))).toEqual([]);
  });

  it('le classeur se construit et respecte le gabarit', () => {
    expect(verifierGabaritXlsx(classeurDeCalcul(classeur(cheminTranchantSansCadres2023(dalle2023))))).toEqual([]);
  });
});
