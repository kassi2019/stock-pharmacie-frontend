/**
 * =============================================================================
 * DIALOGUE AVEC L'AGENT D'IMPRESSION (programme installé sur le PC de caisse)
 * =============================================================================
 * L'application est en ligne : elle ne voit pas l'imprimante branchée sur le PC.
 * La page parle donc à l'agent, sur le PC lui-même (http://127.0.0.1:17345),
 * qui transmet le ticket à l'imprimante (USB, réseau, Bluetooth, port série).
 * Source et installateur : dossier agent-impression à la racine du projet.
 *
 * Chrome / Edge peuvent demander UNE fois « Autoriser ce site à accéder aux
 * appareils de votre réseau local / aux applications de cet appareil » :
 * répondre « Autoriser ».
 * =============================================================================
 */
import { enBase64 } from './escpos'

export const ADRESSE_AGENT = 'http://127.0.0.1:17345'
export const LIEN_INSTALLATEUR = '/agent-impression/Installer-Agent-Impression-Pharmacie.exe'

export const AGENT_ABSENT =
  "Agent d'impression non détecté sur ce poste : installez-le (Paramétrage > Caisse et périphériques) ou vérifiez qu'il est démarré (icône près de l'horloge)."

async function appel(chemin, { methode = 'GET', corps, delai = 5000 } = {}) {
  const controle = new AbortController()
  const minuterie = setTimeout(() => controle.abort(), delai)
  let reponse
  try {
    reponse = await fetch(ADRESSE_AGENT + chemin, {
      method: methode,
      headers: corps ? { 'Content-Type': 'application/json' } : undefined,
      body: corps ? JSON.stringify(corps) : undefined,
      signal: controle.signal,
      cache: 'no-store',
      targetAddressSpace: 'loopback', // Chrome : accès au programme local
    })
  } catch {
    throw new Error(AGENT_ABSENT)
  } finally {
    clearTimeout(minuterie)
  }
  const donnees = await reponse.json().catch(() => ({}))
  if (!reponse.ok) throw new Error(donnees.message || `Agent d'impression : erreur ${reponse.status}.`)
  return donnees
}

/** État de l'agent ({ version, poste, configuration }) ou null s'il ne répond pas. */
export async function etatAgent() {
  try {
    return await appel('/etat', { delai: 2500 })
  } catch {
    return null
  }
}

/** Imprimantes Windows et ports COM du poste. */
export const listerPeripheriques = () => appel('/imprimantes', { delai: 15000 })

/** Enregistre la configuration de l'imprimante de CE poste (gardée par l'agent). */
export const configurerAgent = (configuration) => appel('/configuration', { methode: 'POST', corps: configuration })

/**
 * Envoie des octets ESC/POS à l'imprimante.
 * « configuration » : essai d'un réglage pas encore enregistré (ticket de test).
 */
export const imprimerOctets = (octets, configuration) =>
  appel('/imprimer', { methode: 'POST', corps: { donnees: enBase64(octets), configuration }, delai: 45000 })
