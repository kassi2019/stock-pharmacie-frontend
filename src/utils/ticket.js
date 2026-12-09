/**
 * =============================================================================
 * TICKET DE CAISSE (dispensation)
 * =============================================================================
 * Mise en forme IDENTIQUE au « REÇU PHARMACIE » de l'application clinique
 * (sans accents, montants bruts, « ♥ Merci de votre visite ♥ »).
 * Le ticket est décrit UNE fois sous forme de lignes de texte (largeur fixe :
 * 42 caractères en 80 mm, 32 en 58 mm), puis :
 *   - envoyé en ESC/POS à l'imprimante thermique par l'agent d'impression ;
 *   - ou, sans agent (tablette, poste non équipé), imprimé par le navigateur
 *     (page au format ticket 80 / 58 mm).
 *
 * En-tête : « Informations de la pharmacie » (Paramétrage > Paramètres généraux).
 * Réglages : Paramétrage > Caisse et périphériques (impression automatique,
 * nombre d'exemplaires, message de bas de ticket).
 * =============================================================================
 */
import { listerParametres } from '@/api/parametrage'
import { nomPersonne } from './documentPdf'
import { versEscPos } from './escpos'
import { etatAgent, imprimerOctets } from './agentImpression'

/** Paramètres du ticket (réglés dans l'onglet « Caisse et périphériques », pas dans les réglages généraux). */
export const CLES_TICKET = ['TICKET_IMPRESSION_AUTO', 'TICKET_EXEMPLAIRES', 'TICKET_MESSAGE']

/** Caractères par ligne : 42 en 80 mm (comme la clinique), 32 en 58 mm. */
export const colonnesPapier = (largeur) => (Number(largeur) === 58 ? 32 : 42)

// ---------------------------------------------------------------------------
// Réglages (relus au plus toutes les minutes)
// ---------------------------------------------------------------------------
let cache = null
let lu = 0

export async function chargerReglagesTicket(forcer = false) {
  if (!forcer && cache && Date.now() - lu < 60000) return cache
  const p = Object.fromEntries((await listerParametres()).map((x) => [x.cle, x.valeur]))
  cache = {
    nom: p.PHARMACIE_NOM || 'PHARMACIE',
    adresse: p.PHARMACIE_ADRESSE || '',
    localite: p.PHARMACIE_LOCALITE || '',
    telephone: p.PHARMACIE_TELEPHONE || '',
    auto: p.TICKET_IMPRESSION_AUTO !== 'false',
    exemplaires: Math.max(1, Math.min(5, Number(p.TICKET_EXEMPLAIRES) || 1)),
    message: p.TICKET_MESSAGE ?? '',
  }
  lu = Date.now()
  return cache
}

/** À appeler après un changement des réglages. */
export function oublierReglagesTicket() {
  cache = null
}

// ---------------------------------------------------------------------------
// Mise en page en texte
// ---------------------------------------------------------------------------
/** Coupe un texte en lignes de n caractères au plus (sur les espaces si possible). */
export function decouper(texte, n) {
  const lignes = []
  let reste = String(texte ?? '').trim()
  while (reste.length > n) {
    let coupe = reste.lastIndexOf(' ', n)
    if (coupe < n / 2) coupe = n
    lignes.push(reste.slice(0, coupe).trimEnd())
    reste = reste.slice(coupe).trimStart()
  }
  if (reste || !lignes.length) lignes.push(reste)
  return lignes
}

/** « gauche ........ droite » sur n caractères (deux lignes si trop long). */
export function deuxColonnes(gauche, droite, n) {
  gauche = String(gauche ?? '')
  droite = String(droite ?? '')
  if (gauche.length + droite.length + 1 <= n) return [gauche + ' '.repeat(n - gauche.length - droite.length) + droite]
  return [...decouper(gauche, n), droite.padStart(n)]
}

const texte = (t, options = {}) => ({ texte: t, ...options })
const separateur = (n, c = '-') => texte(c.repeat(n))

/** Texte sans accents, comme les reçus de l'application clinique (é -> e, œ -> oe). */
const sansAccents = (t) =>
  String(t ?? '')
    .replace(/œ/g, 'oe')
    .replace(/Œ/g, 'OE')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')

/** Date JJ/MM/AAAA et heure HH:MM séparées (comme la clinique). */
function dateEtHeure(valeur) {
  const d = new Date(valeur)
  const p = (n) => String(n).padStart(2, '0')
  return { date: `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`, heure: `${p(d.getHours())}:${p(d.getMinutes())}` }
}

/** Montant brut, sans séparateur de milliers (ex. 1500), comme la clinique. */
const brut = (v) => `${Math.round(Number(v ?? 0) * 100) / 100}`

/**
 * Lignes du ticket d'une dispensation (objet renvoyé par le serveur).
 * MÊME MISE EN FORME que le « REÇU PHARMACIE » de l'application clinique :
 *
 *          PHARMACIE DE LA CLINIQUE
 *            COCODY, RUE DES JARDINS
 *   ------------------------------------------
 *               RECU PHARMACIE
 *                 DISP-0007          (gras)
 *   Date                         27/11/2026
 *   Heure                             10:32
 *   Caissiere                  AGENT DE CAISSE
 *   ------------------------------------------
 *   Designation         Qte   P.U.   Montant
 *   PARACETAMOL 500 MG    2   1500      3000
 *   COMPRIME B/20
 *   ------------------------------------------
 *   TOTAL                         4750 FCFA  (gras)
 *   ------------------------------------------
 *          ♥ Merci de votre visite ♥
 */
export function lignesTicketDispensation(d, r, colonnes = 42) {
  const L = colonnes
  const trait = () => texte('-'.repeat(L))
  const centre = (t, options = {}) => decouper(sansAccents(t), L).map((x) => texte(x, { align: 'c', ...options }))
  const deux = (g, dr, options = {}) => deuxColonnes(sansAccents(g), sansAccents(dr), L).map((x) => texte(x, options))
  const { date, heure } = dateEtHeure(d.date)

  const lignes = [...centre(String(r.nom).toUpperCase())]
  if (r.adresse) lignes.push(...centre(r.adresse))
  lignes.push(trait())
  lignes.push(...centre('RECU PHARMACIE'))
  lignes.push(...centre(d.numero, { gras: true }))
  lignes.push(...deux('Date', date), ...deux('Heure', heure))
  const caissier = nomPersonne(d.utilisateur)
  if (caissier) lignes.push(...deux('Caissiere', caissier.toUpperCase()))
  lignes.push(trait())
  // Tableau : désignation (coupée sur plusieurs lignes si besoin), puis
  // quantité, prix unitaire et montant sur la PREMIÈRE ligne du médicament.
  const etroit = L < 40
  const lq = etroit ? 3 : 4
  const lp = etroit ? 6 : 7
  const lm = etroit ? 7 : 9
  const ln = L - lq - lp - lm - 3
  const ligneTableau = (nom, q, pu, mt) => nom.padEnd(ln) + ' ' + q.padStart(lq) + ' ' + pu.padStart(lp) + ' ' + mt.padStart(lm)
  lignes.push(texte(ligneTableau('Designation', 'Qte', 'P.U.', 'Montant')))
  for (const l of d.lignes) {
    const morceaux = decouper(sansAccents(l.produit.designation), ln)
    lignes.push(texte(ligneTableau(morceaux[0], brut(l.quantite), brut(l.prixUnitaire), brut(l.montant))))
    for (const m of morceaux.slice(1)) lignes.push(texte(m))
  }
  lignes.push(trait())
  lignes.push(...deux('TOTAL', `${brut(d.montantTotal)} FCFA`, { gras: true }))
  if (d.statut === 'ANNULEE') lignes.push(...centre('*** DISPENSATION ANNULEE ***', { gras: true }))
  lignes.push(trait())
  if (r.message) lignes.push(...centre(`♥ ${r.message} ♥`))
  lignes.push({ vide: true })
  return lignes
}

/** Dispensation fictive : aperçu et ticket de test. */
export const DISPENSATION_EXEMPLE = {
  numero: 'TEST-0001',
  date: new Date().toISOString(),
  statut: 'VALIDEE',
  utilisateur: { prenoms: 'Agent', nom: 'DE CAISSE' },
  montantTotal: 4750,
  lignes: [
    { quantite: 2, unite: 'BOITE', prixUnitaire: 1500, montant: 3000, produit: { designation: 'PARACÉTAMOL 500 MG COMPRIMÉ B/20', uniteVente: { libelle: 'BOÎTE' } } },
    { quantite: 1, unite: 'PLAQUE', prixUnitaire: 750, montant: 750, produit: { designation: 'AMOXICILLINE 500 MG GÉLULE' } },
    { quantite: 1, unite: 'BOITE', prixUnitaire: 1000, montant: 1000, produit: { designation: 'SÉRUM PHYSIOLOGIQUE', uniteVente: { libelle: 'FLACON' } } },
  ],
}

/** Ticket de test : l'exemple, précédé d'un bandeau « TEST » et d'une règle de largeur. */
export function lignesTicketTest(r, colonnes = 42, poste = '') {
  const regle = '1234567890'.repeat(Math.ceil(colonnes / 10)).slice(0, colonnes)
  return [
    texte('*** TICKET DE TEST ***', { align: 'c', gras: true }),
    texte(poste ? `Poste ${poste}` : '', { align: 'c' }),
    texte(regle),
    { vide: true },
    ...lignesTicketDispensation(DISPENSATION_EXEMPLE, r, colonnes),
  ]
}

// ---------------------------------------------------------------------------
// Sortie navigateur (sans agent) et aperçu
// ---------------------------------------------------------------------------
const echapper = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])

/** Lignes -> HTML (aperçu à l'écran et impression par le navigateur). */
export function versHtml(lignes) {
  return lignes
    .map((l) => {
      if (l.vide) return '<div class="l">&nbsp;</div>'
      const classes = ['l', `a-${l.align ?? 'g'}`, l.gras && 'gras', l.grand && 'grand'].filter(Boolean).join(' ')
      return `<div class="${classes}">${echapper(l.texte) || '&nbsp;'}</div>`
    })
    .join('')
}

export function imprimerNavigateur(lignes, largeur = 80) {
  const cadre = document.createElement('iframe')
  cadre.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
  document.body.appendChild(cadre)
  const doc = cadre.contentDocument
  doc.open()
  doc.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Ticket</title><style>
    @page { size: ${largeur}mm auto; margin: 0 }
    body { margin: 0; padding: 2mm 3mm; width: ${largeur - 8}mm; font: 11px/1.25 'Courier New', monospace; color: #000 }
    .l { white-space: pre; overflow: hidden }
    .a-c { text-align: center } .a-d { text-align: right }
    .gras { font-weight: bold } .grand { font-size: 1.35em }
  </style></head><body>${versHtml(lignes)}</body></html>`)
  doc.close()
  setTimeout(() => {
    cadre.contentWindow.focus()
    cadre.contentWindow.print()
    setTimeout(() => cadre.remove(), 60000)
  }, 200)
}

// ---------------------------------------------------------------------------
// Configuration enregistrée dans l'agent
// ---------------------------------------------------------------------------
export const IMPRIMANTE_NON_ENREGISTREE =
  "L'imprimante de ce poste n'est pas enregistrée : Paramétrage > Caisse et périphériques, choisissez l'imprimante puis cliquez « Enregistrer pour ce poste » (le ticket de test seul ne l'enregistre pas)."

/** Vrai si la configuration GARDÉE par l'agent désigne une imprimante. */
export function imprimanteEnregistree(c) {
  if (!c) return false
  if (c.mode === 'reseau') return !!c.adresseIp
  if (c.mode === 'serie') return !!c.portCom
  return !!c.imprimante
}

// ---------------------------------------------------------------------------
// Impression d'une dispensation
// ---------------------------------------------------------------------------
/**
 * Imprime le ticket d'une dispensation.
 *   - agent présent : ESC/POS direct sur l'imprimante thermique (sans fenêtre) ;
 *   - sinon : impression par le navigateur, sauf en mode « automatique »
 *     (après une vente : on ne bloque pas la caisse avec une fenêtre).
 * Renvoie 'agent', 'navigateur', 'aucun' (impression automatique désactivée)
 * ou 'absent' (automatique, mais pas d'agent sur ce poste).
 */
export async function imprimerTicketDispensation(d, { automatique = false } = {}) {
  const r = await chargerReglagesTicket()
  if (automatique && !r.auto) return 'aucun'
  const agent = await etatAgent()
  if (agent) {
    const c = agent.configuration
    if (!imprimanteEnregistree(c)) throw new Error(IMPRIMANTE_NON_ENREGISTREE)
    const lignes = lignesTicketDispensation(d, r, colonnesPapier(c.largeur))
    const unTicket = versEscPos(lignes, c)
    const octets = new Uint8Array(unTicket.length * r.exemplaires)
    for (let i = 0; i < r.exemplaires; i++) octets.set(unTicket, i * unTicket.length)
    await imprimerOctets(octets)
    return 'agent'
  }
  if (automatique) return 'absent'
  imprimerNavigateur(lignesTicketDispensation(d, r, 48), 80)
  return 'navigateur'
}
