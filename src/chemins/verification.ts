/**
 * Chemin de calcul d'une vérification, au format `VerificationMoteur` d'aedificium-ui (v1.18.0).
 *
 * Les types sont recopiés ici pour que le moteur n'ait aucune dépendance. `tests/chemins/` vérifie
 * qu'ils restent compatibles avec ceux d'aedificium-ui : la note de calcul et le classeur Excel
 * s'écrivent alors une fois ici, pour tous les outils qui appellent le moteur.
 */

/** Échelle d'affichage dans la note (aedificium-ui v1.22.1). */
export interface AffichageNote {
  facteur: number;
  unite: string;
  decimales?: number;
}

export interface DonneeMoteur {
  grandeur: string;
  symbole: string;
  /** Nom défini Excel. */
  nom: string;
  valeur: number;
  unite: string;
  decimales?: number;
  source?: string;
  affichage?: AffichageNote;
}

export interface EtapeCalcul {
  grandeur: string;
  symbole: string;
  nom: string;
  valeur: number;
  unite: string;
  decimales?: number;
  clause?: string;
  /** Formule Excel sur les noms, sans « = ». Absente : valeur figée. */
  formule?: string;
  /** Expression lisible pour la note. */
  expression?: string;
  affichage?: AffichageNote;
}

export interface VerificationMoteur {
  nom: string;
  clause: string;
  unite: string;
  donnees: readonly DonneeMoteur[];
  etapes: readonly EtapeCalcul[];
  sollicitation: string;
  resistance: string;
  messages: readonly string[];
}
