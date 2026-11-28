/**
 * Effort tranchant sans armatures d'âme, rendu avec son chemin de calcul (fiche V0, tâche T5).
 *
 * Les valeurs viennent des fonctions du moteur (`shearWithoutLinks`, `shearWithoutLinks2023`) ;
 * les formules Excel les refont sur les noms définis, et les tests vérifient que les deux
 * concordent.
 */
import type { Section } from '../model/section';
import type { NormProfile } from '../model/norm-profile';
import { shearWithoutLinks } from '../shear/shear-without-links';
import { GAMMA_V_2023, shearWithoutLinks2023, type Tranchant2023Entree } from '../generation2023/beton-2023';
import type { DonneeMoteur, EtapeCalcul, VerificationMoteur } from './verification';

const CLAUSE_2004 = 'EN 1992-1-1:2004 §6.2.2';
const CLAUSE_2023 = 'EN 1992-1-1:2023 §8.2.2';

/** V_Rd,c de l'EN 1992-1-1:2004, (6.2.a) et (6.2.b), valeurs recommandées (C_Rd,c, k_1, v_min). */
export function cheminTranchantSansCadres(
  section: Section,
  action: { V_Ed: number; N_Ed: number },
  norm: NormProfile,
  options?: { sensDuMoment?: 1 | -1 },
): VerificationMoteur {
  const r = shearWithoutLinks(section, action.N_Ed, norm, { sensDuMoment: options?.sensDuMoment });
  const { bw, d, Asl, Ac } = r.geometry;
  const donnees: DonneeMoteur[] = [
    { grandeur: 'Résistance caractéristique du béton', symbole: 'f_ck', nom: 'f_ck', valeur: section.concrete.fck, unite: 'MPa' },
    { grandeur: 'Résistance de calcul du béton', symbole: 'f_cd', nom: 'f_cd', valeur: section.concrete.fcd, unite: 'MPa' },
    { grandeur: 'Coefficient partiel du béton', symbole: 'γ_C', nom: 'gamma_C', valeur: norm.gammaC, unite: '' },
    { grandeur: "Largeur de l'âme", symbole: 'b_w', nom: 'b_w', valeur: bw, unite: 'mm' },
    { grandeur: 'Hauteur utile', symbole: 'd', nom: 'd', valeur: d, unite: 'mm' },
    { grandeur: 'Armatures longitudinales tendues', symbole: 'A_sl', nom: 'A_sl', valeur: Asl, unite: 'mm²' },
    { grandeur: 'Aire de la section de béton', symbole: 'A_c', nom: 'A_c', valeur: Ac, unite: 'mm²' },
    { grandeur: 'Coefficient de l’effort normal', symbole: 'k_1', nom: 'k_1', valeur: r.k1, unite: '' },
    { grandeur: 'Effort normal (compression > 0)', symbole: 'N_Ed', nom: 'N_Ed', valeur: action.N_Ed, unite: 'kN' },
    { grandeur: 'Effort tranchant de calcul', symbole: 'V_Ed', nom: 'V_Ed', valeur: action.V_Ed, unite: 'kN' },
  ];
  const etapes: EtapeCalcul[] = [
    { grandeur: "Coefficient d'échelle", symbole: 'k', nom: 'k_echelle', valeur: r.k, unite: '', formule: 'MIN(1+SQRT(200/d),2)', expression: '1 + √(200 / d) ≤ 2', clause: '6.2.2(1)' },
    { grandeur: "Taux d'armature longitudinale", symbole: 'ρ_l', nom: 'rho_l', valeur: r.rhoL, unite: '', decimales: 5, formule: 'MIN(A_sl/(b_w*d),0.02)', expression: 'A_sl / (b_w d) ≤ 0,02', clause: '6.2.2(1)' },
    { grandeur: 'Coefficient C_Rd,c', symbole: 'C_Rd,c', nom: 'C_Rd_c', valeur: r.CRdc, unite: '', decimales: 4, formule: '0.18/gamma_C', expression: '0,18 / γ_C', clause: '6.2.2(1)' },
    { grandeur: 'Contrainte minimale', symbole: 'v_min', nom: 'v_min', valeur: r.vMin, unite: 'MPa', formule: '0.035*POWER(k_echelle,1.5)*SQRT(f_ck)', expression: '0,035 k^(3/2) √f_ck', clause: '(6.3N)' },
    { grandeur: 'Contrainte moyenne de compression', symbole: 'σ_cp', nom: 'sigma_cp', valeur: r.sigmaCp, unite: 'MPa', formule: 'MIN(MAX(N_Ed,0)*1000/A_c,0.2*f_cd)', expression: 'N_Ed / A_c ≤ 0,2 f_cd', clause: '6.2.2(1)' },
    { grandeur: 'Résistance, expression (6.2.a)', symbole: 'V_Rd,c,a', nom: 'V_Rd_c_a', valeur: r.VRdcEquation, unite: 'kN', formule: '(C_Rd_c*k_echelle*POWER(100*rho_l*f_ck,1/3)+k_1*sigma_cp)*b_w*d/1000', expression: '[C_Rd,c k (100 ρ_l f_ck)^(1/3) + k_1 σ_cp] b_w d', clause: '(6.2.a)' },
    { grandeur: 'Résistance minimale, expression (6.2.b)', symbole: 'V_Rd,c,b', nom: 'V_Rd_c_b', valeur: r.VRdcMinimum, unite: 'kN', formule: '(v_min+k_1*sigma_cp)*b_w*d/1000', expression: '(v_min + k_1 σ_cp) b_w d', clause: '(6.2.b)' },
    { grandeur: 'Résistance sans armatures d’âme', symbole: 'V_Rd,c', nom: 'V_Rd_c', valeur: r.VRdc, unite: 'kN', formule: 'MAX(V_Rd_c_a,V_Rd_c_b)', expression: 'max(V_Rd,c,a ; V_Rd,c,b)', clause: '6.2.2(1)' },
  ];
  return {
    nom: "Effort tranchant sans armatures d'âme",
    clause: CLAUSE_2004,
    unite: 'kN',
    donnees,
    etapes,
    sollicitation: 'V_Ed',
    resistance: 'V_Rd_c',
    messages: action.N_Ed < 0 ? ['Effort normal de traction : σ_cp est pris nul (côté sûr).'] : [],
  };
}

/** V_Rd,c de l'EN 1992-1-1:2023, (8.20) et (8.27), z = 0,9 d, effort normal négligé. */
export function cheminTranchantSansCadres2023(e: Tranchant2023Entree & { V_Ed: number }): VerificationMoteur {
  const gammaV = e.gammaV ?? GAMMA_V_2023;
  const r = shearWithoutLinks2023(e);
  const donnees: DonneeMoteur[] = [
    { grandeur: 'Résistance caractéristique du béton', symbole: 'f_ck', nom: 'f_ck', valeur: e.fck, unite: 'MPa' },
    { grandeur: "Limite d'élasticité de l'acier", symbole: 'f_yk', nom: 'f_yk', valeur: e.fyk, unite: 'MPa' },
    { grandeur: "Coefficient partiel de l'acier", symbole: 'γ_S', nom: 'gamma_S', valeur: e.gammaS, unite: '' },
    { grandeur: "Coefficient partiel d'effort tranchant", symbole: 'γ_V', nom: 'gamma_V', valeur: gammaV, unite: '' },
    { grandeur: 'Armatures longitudinales tendues', symbole: 'A_s', nom: 'A_s', valeur: e.As, unite: 'mm²' },
    { grandeur: 'Largeur', symbole: 'b', nom: 'b_largeur', valeur: e.b, unite: 'mm' },
    { grandeur: 'Hauteur utile', symbole: 'd', nom: 'd', valeur: e.d, unite: 'mm' },
    { grandeur: 'Plus petite dimension du plus gros granulat', symbole: 'D_lower', nom: 'D_lower', valeur: e.Dlower, unite: 'mm' },
    { grandeur: 'Effort tranchant de calcul', symbole: 'V_Ed', nom: 'V_Ed', valeur: e.V_Ed, unite: 'kN' },
  ];
  const etapes: EtapeCalcul[] = [
    { grandeur: 'Taille de la rugosité', symbole: 'd_dg', nom: 'd_dg', valeur: r.ddg, unite: 'mm', formule: 'IF(f_ck<=60,MIN(16+D_lower,40),MIN(16+D_lower*POWER(60/f_ck,2),40))', expression: '16 + D_lower ≤ 40', clause: '(8.20)' },
    { grandeur: "Limite d'élasticité de calcul", symbole: 'f_yd', nom: 'f_yd', valeur: e.fyk / e.gammaS, unite: 'MPa', formule: 'f_yk/gamma_S', expression: 'f_yk / γ_S' },
    { grandeur: "Taux d'armature longitudinale", symbole: 'ρ_l', nom: 'rho_l', valeur: r.rho, unite: '', decimales: 5, formule: 'A_s/(b_largeur*d)', expression: 'A_s / (b d)' },
    { grandeur: 'Contrainte minimale', symbole: 'τ_Rd,c,min', nom: 'tau_Rd_c_min', valeur: r.tauMin, unite: 'MPa', formule: '11/gamma_V*SQRT(f_ck/f_yd*d_dg/d)', expression: '(11 / γ_V) √(f_ck d_dg / (f_yd d))', clause: '(8.20)' },
    { grandeur: 'Contrainte résistante', symbole: 'τ_Rd,c', nom: 'tau_Rd_c', valeur: r.tauRdc, unite: 'MPa', formule: 'MAX(0.66/gamma_V*POWER(100*rho_l*f_ck*d_dg/d,1/3),tau_Rd_c_min)', expression: '(0,66 / γ_V) (100 ρ_l f_ck d_dg / d)^(1/3) ≥ τ_Rd,c,min', clause: '(8.27)' },
    { grandeur: 'Résistance sans armatures d’âme', symbole: 'V_Rd,c', nom: 'V_Rd_c', valeur: r.VRdc, unite: 'kN', formule: 'tau_Rd_c*b_largeur*0.9*d/1000', expression: 'τ_Rd,c b z, z = 0,9 d' },
  ];
  return {
    nom: "Effort tranchant sans armatures d'âme",
    clause: CLAUSE_2023,
    unite: 'kN',
    donnees,
    etapes,
    sollicitation: 'V_Ed',
    resistance: 'V_Rd_c',
    messages: ['Effort normal négligé (côté sûr en compression).'],
  };
}
