import { describe, it, expect } from 'vitest';
import * as api from '../src/index';

/**
 * Entree publique du moteur : tout ce que les apps importent. Retirer un nom casse une app qui
 * l'importe ; en ajouter un se fait en ajoutant aussi son nom ici.
 */
const NOMS = [
  'FCTM_PAR_CLASSE', 'coefficientCRdc', 'coefficientEchelle', 'contrainteMinimale', 'nu1', 'nuPrime', 'barArea', 'barDiameterOf', 'barsAtPitch', 'capacityAtAngle', 'checkBarPlacement',
  'checkLongitudinal', 'checkWebReinforcement', 'choixDeBarres', 'circularRebarCage', 'circularSection',
  'dispositionsPoteau', 'rotateSection', 'PARAMETRES_POTEAU_RECOMMANDES', 'concreteArea', 'concreteStress', 'concreteStressAt', 'crackedProperties', 'crackingState',
  'createConcrete', 'createSteel', 'ec2Recommended', 'effectiveRestraintHeight', 'effectiveTensionArea',
  'equivalentBarDiameter', 'etatsDeFissuration', 'faceSegment', 'facteurContraintesPropres', 'fctmDepuisFck', 'formatRow',
  'integratePolygonBiaxial', 'integrateRectangle', 'interactionCurveAtN', 'interactionCurveNM',
  'interactionDiagramNM', 'isInsideOutline', 'maximumLongitudinalArea', 'meyerRestraintReinforcement',
  'minimumLongitudinalArea', 'minimumRestraintArea', 'minimumWebRatio', 'polygonArea', 'polygonCentroid',
  'polygonSection', 'providedLongitudinalArea', 'rebarRow', 'rectangleToPolygon', 'rectangularRebarLayout',
  'rectangularSection', 'sectionCurvature', 'sectionStateAt', 'shearGeometry', 'shearWithLinks',
  'shearWithoutLinks', 'skinBars', 'spacingOptions', 'steelStress', 'thicknessFactor',
  'uncrackedProperties', 'utilizationRatio', 'verifyBiaxial', 'verifyCrackWidth', 'verifyDetailing',
  'verifySection', 'verifyServiceState', 'verifyServiceUniaxial', 'verifyShear', 'verifyUniaxial',
  'webReinforcementRatio',
  'cheminTranchantAvecCadres', 'cheminTranchantSansCadres', 'cheminTranchantSansCadres2023',
  'GAMMA_V_2023', 'fctm2023', 'ddg2023', 'shearWithoutLinks2023', 'shearWithLinks2023', 'minimumFlexuralArea2023', 'minimumFlexuralArea2004',
  'armatureRequise', 'sectionRectOuTe', 'armatureMinimaleFlexion',
  'createBonded', 'bondedStress', 'modeRupture',
];

describe('entree publique de beton-ec2', () => {
  it('exporte exactement les noms attendus', () => {
    expect(Object.keys(api).sort()).toEqual([...NOMS].sort());
  });
  it("n'exporte rien du format de sauvegarde de section-uls", () => {
    for (const n of ['parseModel', 'serializeModel', 'resolveModel', 'FORMAT_VERSION']) expect(n in api).toBe(false);
  });
});
