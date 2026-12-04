// Tests d'acceptation (PLAN-couches-collees.md, T6). A ne pas modifier par l'executant.
// Les fonctions de service ne savent pas traiter une couche collee : elles la refusent au lieu de l'ignorer.
import { describe, expect, it } from 'vitest';
import {
  createBonded,
  createConcrete,
  createSteel,
  crackedProperties,
  crackingState,
  ec2Recommended,
  effectiveTensionArea,
  etatsDeFissuration,
  rectangularSection,
  sectionCurvature,
  sectionStateAt,
  uncrackedProperties,
  verifyCrackWidth,
  verifyServiceState,
  verifyServiceUniaxial,
} from '../../src/index';

const norme = ec2Recommended();
const section = rectangularSection({
  width: 300,
  height: 500,
  concrete: createConcrete(25, norme),
  rebars: [{ depthFromTop: 450, area: 603, steel: createSteel(500, 200000, norme) }],
  bonded: [{ depthFromTop: 500, area: 120, material: createBonded(165000, 0.008) }],
});
const action = { N: 0, M: 80 };
const MOTIF = /couches? coll[ée]es?/i;

describe('T6 refus des couches collees hors ELU', () => {
  it('chaque fonction de service leve une erreur qui nomme les couches collees', () => {
    expect(() => verifyServiceUniaxial(section, action)).toThrow(MOTIF);
    expect(() => crackedProperties(section, 0, 15, 400)).toThrow(MOTIF);
    expect(() => uncrackedProperties(section, 15, 400)).toThrow(MOTIF);
    // sectionStateAt (lois de l'ELU) traite les couches collees depuis la v0.11.0.
    expect(sectionStateAt(section, action, norme).couches).toHaveLength(1);
    expect(() => crackingState(section, action)).toThrow(MOTIF);
    expect(() => verifyServiceState(section, action)).toThrow(MOTIF);
    expect(() => etatsDeFissuration(section, action)).toThrow(MOTIF);
    expect(() => sectionCurvature(section, action)).toThrow(MOTIF);
    expect(() => verifyCrackWidth(section, action)).toThrow(MOTIF);
    expect(() => effectiveTensionArea(section, 150)).toThrow(MOTIF);
  });

  it('un tableau vide n est pas une couche : pas de refus', () => {
    expect(() => verifyServiceUniaxial({ ...section, bonded: [] }, action)).not.toThrow();
  });
});
