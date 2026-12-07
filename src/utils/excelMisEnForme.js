/**
 * =============================================================================
 * EXPORT EXCEL MIS EN FORME (même présentation que l'application clinique)
 * =============================================================================
 * Bandeau de la pharmacie en couleur, titre, période et date d'export ; en-tête du
 * tableau en bleu ciel figé à l'écran ; bordures, lignes alternées, filtres ; montants
 * en NOMBRES (« 150 000 F », calculables) ; ligne TOTAL en formules SOMME() ;
 * impression A4 paysage sur une largeur de page, en-tête répété, « Page X / Y ».
 * ExcelJS est chargé seulement au moment de l'export.
 *
 *     await exporterExcelMisEnForme({
 *       titre: 'État de la paie',
 *       periode: 'novembre 2026',                 // facultatif
 *       feuille: 'Paie',                          // nom de l'onglet (facultatif)
 *       nomFichier: 'etat_paie_2026-11',
 *       colonnes: [
 *         { titre: 'Matricule', type: 'centre', valeur: (l) => l.matricule },
 *         { titre: 'Net à payer', type: 'montant', valeur: (l) => l.net, total: true },
 *       ],
 *       lignes,
 *     })
 *
 * Types de colonne : texte (défaut), centre, nombre, montant, date (JJ/MM/AAAA).
 * Une colonne « total: true » est additionnée en bas du tableau.
 * =============================================================================
 */
import { infosPharmacie } from './exportPdf'

const POLICE = 'Calibri'
const COULEURS = {
  primaire: 'FF0288D1', // bleu ciel de l'application
  primaireFonce: 'FF01579B',
  texte: 'FF1E293B',
  discret: 'FF64748B',
  bordure: 'FFE2E8F0',
  ligneAlternee: 'FFF0F8FE',
  total: 'FFE1F5FE',
  blanc: 'FFFFFFFF',
}

// Format et alignement des cellules selon le type de colonne
const TYPES = {
  texte: { align: 'left' },
  centre: { align: 'center' },
  nombre: { align: 'right', format: '#,##0' },
  montant: { align: 'right', format: '#,##0" F";[Red]-#,##0" F"' },
  date: { align: 'center', format: 'dd/mm/yyyy' },
}

const fond = (argb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } })

/** Nom de feuille Excel valide (31 caractères, sans : \ / ? * [ ]). */
const nomFeuille = (nom) => String(nom || 'Feuille').replace(/[:\\/?*[\]]/g, '-').slice(0, 31)
/** Nom de fichier sans caractères interdits. */
const nomFichierPropre = (nom) => String(nom).replace(/[\\/?*[\]:|"<>]/g, ' ').slice(0, 80)

/** Valeur d'une cellule : nombre pour les montants, date pour les dates, sinon texte. */
function valeurCellule(colonne, ligne) {
  const v = colonne.valeur(ligne)
  if (v === null || v === undefined || v === '') return null
  if (colonne.type === 'montant' || colonne.type === 'nombre') return Number(v) || 0
  if (colonne.type === 'date') {
    // 'AAAA-MM-JJ…' → date Excel à minuit (sans décalage de fuseau)
    const [a, m, j] = String(v).slice(0, 10).split('-').map(Number)
    return a ? new Date(Date.UTC(a, m - 1, j)) : String(v)
  }
  return typeof v === 'number' ? v : String(v)
}

/** Largeur adaptée au contenu (bornée, le texte trop long passe à la ligne). */
function largeurColonne(colonne, index, lignes) {
  if (colonne.type === 'date') return 13
  const marge = colonne.type === 'montant' ? 8 : 5
  const longueur = (v) => (v == null ? 0 : v instanceof Date ? 10 : typeof v === 'number' ? v.toLocaleString('fr-FR').length : String(v).length)
  const contenu = lignes.reduce((max, l) => Math.max(max, longueur(l[index])), 0) + marge
  // + 5 : place du bouton de filtre dans l'en-tête
  return Math.min(45, Math.max(11, contenu, colonne.titre.length + 5))
}

export async function exporterExcelMisEnForme({ titre, periode = '', feuille, nomFichier, colonnes, lignes: objets }) {
  const [module, pharmacie] = await Promise.all([import('exceljs'), infosPharmacie()])
  const ExcelJS = module.default ?? module
  const classeur = new ExcelJS.Workbook()
  classeur.creator = pharmacie.nom
  classeur.created = new Date()

  const LIGNE_ENTETE = 6
  const ws = classeur.addWorksheet(nomFeuille(feuille ?? titre), {
    views: [{ state: 'frozen', ySplit: LIGNE_ENTETE, showGridLines: false }],
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      horizontalCentered: true,
      printTitlesRow: `${LIGNE_ENTETE}:${LIGNE_ENTETE}`,
      margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.6, header: 0.3, footer: 0.3 },
    },
    headerFooter: { oddFooter: '&RPage &P / &N' },
  })

  const lignes = objets.map((o) => colonnes.map((c) => valeurCellule(c, o)))
  const nb = colonnes.length
  colonnes.forEach((c, i) => {
    ws.getColumn(i + 1).width = largeurColonne(c, i, lignes)
  })

  // ---------- Bandeau : pharmacie, coordonnées, titre, période (ligne 5 = espacement) ----------
  const bandeau = [
    {
      texte: pharmacie.nom.toUpperCase(),
      hauteur: 26,
      font: { size: 15, bold: true, color: { argb: COULEURS.blanc } },
      fill: fond(COULEURS.primaire),
    },
    { texte: pharmacie.contact, hauteur: 16, font: { size: 9, color: { argb: COULEURS.discret } } },
    { texte: titre, hauteur: 24, font: { size: 13, bold: true, color: { argb: COULEURS.primaireFonce } } },
    {
      texte: [periode && `Période : ${periode}`, `Exporté le ${new Date().toLocaleString('fr-FR')}`, `${objets.length} ligne(s)`]
        .filter(Boolean)
        .join('   •   '),
      hauteur: 18,
      font: { size: 10, italic: true, color: { argb: COULEURS.discret } },
    },
  ]
  bandeau.forEach((b, i) => {
    ws.mergeCells(i + 1, 1, i + 1, nb)
    const cellule = ws.getCell(i + 1, 1)
    cellule.value = b.texte || ''
    cellule.font = { name: POLICE, ...b.font }
    cellule.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
    if (b.fill) cellule.fill = b.fill
    ws.getRow(i + 1).height = b.hauteur
  })
  ws.getRow(5).height = 8
  if (!pharmacie.contact) ws.getRow(2).height = 4 // coordonnées non renseignées

  const trait = { style: 'thin', color: { argb: COULEURS.bordure } }
  const bordure = { top: trait, left: trait, bottom: trait, right: trait }
  const bordureTotal = { ...bordure, top: { style: 'medium', color: { argb: COULEURS.primaire } } }

  // ---------- En-tête du tableau ----------
  const entete = ws.getRow(LIGNE_ENTETE)
  entete.height = 30
  colonnes.forEach((c, i) => {
    const cellule = entete.getCell(i + 1)
    cellule.value = c.titre
    cellule.font = { name: POLICE, size: 11, bold: true, color: { argb: COULEURS.blanc } }
    cellule.fill = fond(COULEURS.primaire)
    cellule.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
    cellule.border = bordure
  })

  const derniere = LIGNE_ENTETE + lignes.length
  const ecrireLigne = (numero, valeurs, { estTotal = false, fill = null } = {}) => {
    const ligne = ws.getRow(numero)
    colonnes.forEach((c, i) => {
      const { align, format } = TYPES[c.type] ?? TYPES.texte
      const valeur = valeurs[i]
      const horizontal = estTotal && typeof valeur === 'string' ? 'left' : align
      const cellule = ligne.getCell(i + 1)
      cellule.value = valeur
      if (estTotal && typeof valeur === 'number' && lignes.length) {
        const lettre = ws.getColumn(i + 1).letter
        cellule.value = { formula: `SUM(${lettre}${LIGNE_ENTETE + 1}:${lettre}${derniere})`, result: valeur }
      }
      if (format) cellule.numFmt = format
      cellule.font = { name: POLICE, size: 11, bold: estTotal, color: { argb: estTotal ? COULEURS.primaireFonce : COULEURS.texte } }
      cellule.alignment = {
        horizontal,
        vertical: 'middle',
        indent: horizontal === 'center' ? 0 : 1, // le texte ne colle pas aux bordures
        wrapText: align === 'left',
      }
      cellule.border = estTotal ? bordureTotal : bordure
      if (fill) cellule.fill = fill
    })
    return ligne
  }

  // ---------- Lignes (Excel agrandit celles dont le texte passe à la ligne) ----------
  lignes.forEach((valeurs, i) => {
    ecrireLigne(LIGNE_ENTETE + 1 + i, valeurs, { fill: i % 2 ? fond(COULEURS.ligneAlternee) : null })
  })
  // Le filtre exclut la ligne de total : elle reste visible, en bas du tableau
  ws.autoFilter = { from: { row: LIGNE_ENTETE, column: 1 }, to: { row: Math.max(derniere, LIGNE_ENTETE), column: nb } }

  // ---------- Ligne TOTAL ----------
  if (lignes.length && colonnes.some((c) => c.total)) {
    const total = colonnes.map((c, i) => (c.total ? lignes.reduce((s, l) => s + (Number(l[i]) || 0), 0) : null))
    const libelle = total.findIndex((v) => v == null)
    if (libelle >= 0) total[libelle] = `TOTAL (${lignes.length})`
    ecrireLigne(derniere + 1, total, { estTotal: true, fill: fond(COULEURS.total) }).height = 24
  }

  // ---------- Téléchargement ----------
  const contenu = await classeur.xlsx.writeBuffer()
  const url = URL.createObjectURL(new Blob([contenu], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  const lien = document.createElement('a')
  lien.href = url
  lien.download = `${nomFichierPropre(nomFichier)}.xlsx`
  document.body.appendChild(lien)
  lien.click()
  lien.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
