import { describe, it, expect } from 'vitest';
import { coefficientCRdc, coefficientEchelle, contrainteMinimale, nu1, nuPrime } from '../../src/index';

describe('coefficients communs de l EN 1992-1-1', () => {
  it('k = 1 + racine(200 / d), plafonne a 2', () => {
    expect(coefficientEchelle(200)).toBe(2);
    expect(coefficientEchelle(100)).toBe(2);
    expect(coefficientEchelle(450)).toBeCloseTo(1 + Math.sqrt(200 / 450), 15);
  });
  it('v_min = 0,035 k^1,5 racine(f_ck) : 0,495 MPa pour k = 2, C25', () => {
    expect(contrainteMinimale(2, 25)).toBeCloseTo(0.035 * 2 ** 1.5 * 5, 15);
  });
  it('C_Rd,c = 0,18 / gamma_C = 0,12', () => {
    expect(coefficientCRdc(1.5)).toBeCloseTo(0.12, 15);
  });
  it('nu prime = 1 - f_ck / 250 et nu_1 = 0,6 nu prime : 0,88 et 0,528 en C30', () => {
    expect(nuPrime(30)).toBeCloseTo(0.88, 15);
    expect(nu1(30)).toBeCloseTo(0.528, 15);
  });
});
