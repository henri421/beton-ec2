/**
 * Armature minimale de flexion selon la generation de l'EN 1992-1-1, par les fonctions existantes de
 * beton-ec2 (aucune formule recodee) : 2004, (9.1N) ; 2023, (12.1). Fonction commune
 * (PLAN-verificateurs-partages.md).
 */
import { minimumFlexuralArea2004, minimumFlexuralArea2023 } from '../generation2023/beton-2023';
import { fctmDepuisFck } from '../model/concrete';

export function armatureMinimaleFlexion(o: { generation: '2004' | '2023'; fck: number; fyk: number; b_t: number; h: number; d: number }): number {
  if (!(o.fck > 0)) throw new Error(`f_ck doit être strictement positive (reçue : ${o.fck} MPa).`);
  if (!(o.fyk > 0)) throw new Error(`f_yk doit être strictement positive (reçue : ${o.fyk} MPa).`);
  if (!(o.b_t > 0) || !(o.h > 0)) throw new Error(`b_t et h doivent être strictement positifs (reçus : ${o.b_t} ; ${o.h} mm).`);
  if (!(o.d > 0 && o.d < o.h)) throw new Error(`La hauteur utile d doit être dans ]0 ; h[ (reçue : ${o.d} mm).`);
  return o.generation === '2004'
    ? minimumFlexuralArea2004(fctmDepuisFck(o.fck), o.fyk, o.b_t, o.d)
    : minimumFlexuralArea2023(o.fck, o.fyk, o.b_t, o.h, o.d);
}
