/**
 * =============================================================================
 * DOUCHETTE (scanner USB / Bluetooth en mode clavier « HID ») : SCAN PARTOUT
 * =============================================================================
 * La douchette « tape » le code très vite puis Entrée. On reconnaît cette
 * rafale (plusieurs caractères à moins de ~45 ms d'intervalle, puis Entrée) où
 * que soit le curseur, et le code part vers le champ code-barres de la page :
 *   - curseur dans le champ code-barres : rien à faire, il reçoit déjà le code ;
 *   - curseur ailleurs (quantité, recherche…) : les caractères tapés par la
 *     douchette sont retirés de ce champ, Entrée n'envoie pas le formulaire,
 *     et le code est envoyé au champ code-barres de la page ;
 *   - curseur nulle part : le code est envoyé au champ code-barres de la page.
 * Une frappe humaine (plus lente) n'est jamais interceptée.
 *
 * Qui reçoit le code ? Le dernier « récepteur » enregistré : chaque
 * ChampCodeBarre s'enregistre (le plus récent gagne, ex. une fenêtre ouverte
 * par-dessus la page). Page de test : Paramétrage > Caisse et périphériques.
 * =============================================================================
 */
import { computed, ref } from 'vue'
import { normaliserCode } from './codeBarre'
import { estMobile } from './mobile'

// ---------------------------------------------------------------------------
// « CE POSTE A UNE DOUCHETTE » (réglage propre au navigateur du poste)
// ---------------------------------------------------------------------------
// Coché dans Paramétrage > Caisse et périphériques : les boutons « 📷 Scanner »
// (caméra) et « 📱 Scanner avec le téléphone » disparaissent des formulaires.
// Sur téléphone / tablette, la caméra reste toujours proposée.
const CLE_POSTE_DOUCHETTE = 'posteAvecDouchette'
const lireReglage = () => {
  try {
    return localStorage.getItem(CLE_POSTE_DOUCHETTE) === '1'
  } catch {
    return false
  }
}
export const posteAvecDouchette = ref(lireReglage())
export function definirPosteAvecDouchette(valeur) {
  posteAvecDouchette.value = !!valeur
  try {
    if (valeur) localStorage.setItem(CLE_POSTE_DOUCHETTE, '1')
    else localStorage.removeItem(CLE_POSTE_DOUCHETTE)
  } catch {
    /* navigateur sans stockage : réglage gardé jusqu'à la fermeture */
  }
}
/** Vrai si les scans par caméra / téléphone doivent être proposés sur ce poste. */
export const scanCameraPropose = computed(() => estMobile.value || !posteAvecDouchette.value)
// Réglage changé dans un autre onglet du même poste
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === CLE_POSTE_DOUCHETTE) posteAvecDouchette.value = lireReglage()
  })
}

const ECART_MAX = 80 // ms : au-delà, nouvelle rafale (frappe humaine)
const MOYENNE_MAX = 45 // ms entre deux caractères, en moyenne, pour une douchette
const LONGUEUR_MIN = 4
const ATTENTE_SANS_ENTREE = 300 // ms sans caractère : rafale terminée sans Entrée

const recepteurs = []
const observateurs = new Set()

/** Le champ code-barres de la page reçoit les scans faits hors de lui. Renvoie la fonction de retrait. */
export function enregistrerRecepteur(fonction) {
  recepteurs.push(fonction)
  return () => {
    const i = recepteurs.lastIndexOf(fonction)
    if (i >= 0) recepteurs.splice(i, 1)
  }
}

/**
 * Page de test : reçoit chaque rafale reconnue
 * { brut, code, moyenne (ms/caractère), entree (Entrée reçue ?), dansChamp }.
 */
export function observerScans(fonction) {
  observateurs.add(fonction)
  return () => observateurs.delete(fonction)
}

let rafale = null
let minuterie = null

const champTexte = (el) => el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit'].includes(el.type)))
const dansChampCodeBarre = (el) => !!el?.closest?.('[data-code-barre]')
const moyenne = (r) => (r.texte.length > 1 ? (r.dernier - r.debut) / (r.texte.length - 1) : Infinity)
const ressembleAUnScan = (r) => r && r.texte.length >= LONGUEUR_MIN && moyenne(r) <= MOYENNE_MAX && r.ecartMax <= ECART_MAX

function prevenir(r, entree) {
  const info = { brut: r.texte, code: normaliserCode(r.texte), moyenne: Math.round(moyenne(r)), entree, dansChamp: dansChampCodeBarre(r.cible) }
  observateurs.forEach((f) => f(info))
}

function surTouche(e) {
  if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return
  // Touche maintenue enfoncée (répétition automatique) : jamais une douchette
  if (e.repeat) {
    rafale = null
    return
  }
  const maintenant = performance.now()

  if (e.key === 'Enter') {
    clearTimeout(minuterie)
    const r = rafale
    rafale = null
    if (!ressembleAUnScan(r) || maintenant - r.dernier > ECART_MAX) return
    prevenir(r, true)
    // Le champ code-barres (ou la page de test) traite lui-même son Entrée
    if (dansChampCodeBarre(r.cible) || !recepteurs.length) return
    e.preventDefault()
    e.stopPropagation()
    // Retire du champ où était le curseur les caractères tapés par la douchette
    if (champTexte(r.cible) && r.cible.value !== r.valeurAvant) {
      r.cible.value = r.valeurAvant
      r.cible.dispatchEvent(new Event('input', { bubbles: true }))
    }
    const code = normaliserCode(r.texte)
    if (code) recepteurs[recepteurs.length - 1](code)
    return
  }

  // Maj, Verr. Maj… : envoyées par la douchette entre les caractères, sans couper la rafale
  if (e.key.length !== 1) return

  if (!rafale || maintenant - rafale.dernier > ECART_MAX) {
    rafale = { texte: '', debut: maintenant, dernier: maintenant, ecartMax: 0, cible: e.target, valeurAvant: champTexte(e.target) ? e.target.value : null }
  } else {
    rafale.ecartMax = Math.max(rafale.ecartMax, maintenant - rafale.dernier)
  }
  rafale.texte += e.key
  rafale.dernier = maintenant

  // Douchette réglée sans « Entrée » après le code : signalé à la page de test
  clearTimeout(minuterie)
  const r = rafale
  minuterie = setTimeout(() => {
    if (rafale === r && ressembleAUnScan(r)) prevenir(r, false)
  }, ATTENTE_SANS_ENTREE)
}

let installee = false
/** Écoute le clavier sur toute l'application (appelé une fois dans main.js). */
export function installerDouchette() {
  if (installee) return
  installee = true
  document.addEventListener('keydown', surTouche, true)
}
