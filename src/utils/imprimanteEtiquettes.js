/**
 * =============================================================================
 * IMPRESSION DES ÉTIQUETTES CODE-BARRES (même gestion que la clinique)
 * =============================================================================
 * Le serveur dessine les étiquettes au format réglé (Paramétrage > Caisse et
 * périphériques) et renvoie le flux ESC/POS en base64 ; on l'envoie ici à
 * l'imprimante par l'agent d'impression du poste.
 *
 * Imprimante utilisée (réglage propre à CE poste, gardé dans le navigateur) :
 *   - par défaut, l'imprimante de tickets enregistrée dans l'agent ;
 *   - ou une imprimante réservée aux étiquettes (Windows, réseau ou port COM),
 *     passée à l'agent avec chaque impression.
 * =============================================================================
 */
import { AGENT_ABSENT, etatAgent, imprimerOctets } from './agentImpression'
import { IMPRIMANTE_NON_ENREGISTREE, imprimanteEnregistree } from './ticket'

const CLE = 'imprimanteEtiquettes'

/** Imprimante réservée aux étiquettes sur ce poste, ou null (= imprimante de tickets). */
export function imprimanteEtiquettesPoste() {
  try {
    const c = JSON.parse(localStorage.getItem(CLE) || 'null')
    return c && typeof c === 'object' ? c : null
  } catch {
    return null
  }
}

/** Enregistre (objet) ou retire (null) l'imprimante réservée aux étiquettes de ce poste. */
export function definirImprimanteEtiquettesPoste(config) {
  if (config) localStorage.setItem(CLE, JSON.stringify(config))
  else localStorage.removeItem(CLE)
}

/** base64 -> octets */
function octetsDe(base64) {
  const binaire = atob(base64)
  const o = new Uint8Array(binaire.length)
  for (let i = 0; i < binaire.length; i++) o[i] = binaire.charCodeAt(i)
  return o
}

/**
 * Envoie un flux d'étiquettes ({ donnees: base64 } du serveur) à l'imprimante du poste.
 * `essai` : imprimante réservée pas encore enregistrée (bouton de test).
 */
export async function imprimerFluxEtiquettes(donnees, essai) {
  const agent = await etatAgent()
  if (!agent) throw new Error(`${AGENT_ABSENT} Vous pouvez aussi enregistrer les étiquettes en image ou en PDF.`)
  const dediee = essai === undefined ? imprimanteEtiquettesPoste() : essai
  if (dediee) {
    if (!imprimanteEnregistree(dediee)) {
      throw new Error("L'imprimante des étiquettes de ce poste est incomplète : Paramétrage > Caisse et périphériques.")
    }
    await imprimerOctets(octetsDe(donnees), dediee)
  } else {
    if (!imprimanteEnregistree(agent.configuration)) throw new Error(IMPRIMANTE_NON_ENREGISTREE)
    await imprimerOctets(octetsDe(donnees))
  }
}
