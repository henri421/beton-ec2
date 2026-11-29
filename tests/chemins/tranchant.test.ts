import { describe, it, expect } from 'vitest';
import {
  classeurDeCalcul, constatsAffichage, definirLangue, ecartsDeConcordance, tauxVerification, verifierGabaritXlsx, versClasseur, versElementsNote,
  type ClasseurCalcul, type VerificationMoteur as VerificationUi,
} from 'aedificium-ui';
import {
  cheminTranchantAvecCadres, cheminTranchantSansCadres, cheminTranchantSansCadres2023, shearWithLinks, createConcrete, createSteel, ec2Recommended,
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

describe('chemin du tranchant avec cadres droits, EN 1992-1-1:2004', () => {
  const cadres = { Asw: 2 * aire(8), s: 150, fywk: 500 };
  for (const cotTheta of [1, 2.5]) {
    it(`cot theta = ${cotTheta} : meme V_Rd que le moteur, formules Excel concordantes`, () => {
      const v = cheminTranchantAvecCadres(poutre, cadres, { V_Ed: 150 }, profil, { cotTheta });
      expect(valeur(v, 'V_Rd')).toBe(shearWithLinks(poutre, cadres, profil, { cotTheta }).VRd);
      expect(ecartsDeConcordance(classeur(v))).toEqual([]);
    });
  }

  it('V_Rd,s = (A_sw / s) z f_ywd cot theta = 176,9 kN pour 2 HA 8 / 150, cot theta = 2,5', () => {
    const v = cheminTranchantAvecCadres(poutre, cadres, { V_Ed: 150 }, profil);
    // 100,53 / 150 * 405 * 434,78 * 2,5 / 1000
    expect(valeur(v, 'V_Rd_s')).toBeCloseTo(((2 * aire(8)) / 150) * 405 * (500 / 1.15) * 2.5 / 1000, 9);
    expect(tauxVerification(v)).toBeCloseTo(150 / valeur(v, 'V_Rd'), 12);
  });

  it('note : chaque etape montre son expression avec les valeurs', () => {
    const v = cheminTranchantAvecCadres(poutre, cadres, { V_Ed: 150 }, profil);
    const etapes = versElementsNote(v).flatMap((e) => (e.type === 'etape' ? [e] : []));
    expect(etapes.map((e) => e.substituee)).toEqual([
      '0,9 · 450', '500 / 1,15', '0,6 · (1 − 25 / 250)',
      '(100,531 / 150) · 405 · 434,8 · 2,5', '1 · 300 · 405 · 0,54 · 16,667 / (2,5 + 1 / 2,5)', 'min(295,037 ; 377,069)',
    ]);
  });

  it('nu_1 saisi : donnee, et non etape', () => {
    const v = cheminTranchantAvecCadres(poutre, cadres, { V_Ed: 150 }, profil, { nu1: 0.5 });
    expect(v.donnees.some((d) => d.nom === 'nu_1')).toBe(true);
    expect(v.etapes.some((e) => e.nom === 'nu_1')).toBe(false);
    expect(ecartsDeConcordance(classeur(v))).toEqual([]);
  });

  it('bielles qui gouvernent : message', () => {
    const dense = { Asw: 4 * aire(12), s: 75, fywk: 500 };
    expect(cheminTranchantAvecCadres(poutre, dense, { V_Ed: 150 }, profil).messages[0]).toMatch(/bielles gouvernent/);
  });

  it('le classeur se construit et respecte le gabarit', () => {
    expect(verifierGabaritXlsx(classeurDeCalcul(classeur(cheminTranchantAvecCadres(poutre, cadres, { V_Ed: 150 }, profil))))).toEqual([]);
  });
});

describe('etapes de la note conformes aux regles d affichage de la suite', () => {
  const chemins = (): VerificationMoteur[] => [
    cheminTranchantSansCadres(poutre, { V_Ed: 50, N_Ed: 300 }, profil),
    cheminTranchantSansCadres2023(dalle2023),
    cheminTranchantAvecCadres(poutre, { Asw: 2 * aire(8), s: 150, fywk: 500 }, { V_Ed: 150 }, profil),
  ];
  const texte = (v: VerificationMoteur): string =>
    versElementsNote(v).flatMap((e) => (e.type === 'etape' ? [e.formule, e.substituee, e.resultat] : [])).join(' | ');
  for (const langue of ['fr', 'en'] as const) {
    it(`${langue} : ni chapeau, ni plus de trois decimales${langue === 'en' ? ', ni virgule decimale' : ''}`, () => {
      definirLangue(langue);
      try {
        for (const v of chemins()) {
          // Les symboles a indice (f_ck) sont mis en forme par la note elle-meme : on ne controle que les nombres.
          const c = constatsAffichage(texte(v), { langue }).filter((x) => /chapeau|« \^ »|decimales|virgule decimale|zero inutile/.test(x));
          expect(c, v.nom).toEqual([]);
        }
      } finally {
        definirLangue('fr');
      }
    });
  }
});
