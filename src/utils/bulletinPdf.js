/**
 * =============================================================================
 * BULLETIN DE PAIE EN PDF (module Gestion de la paie)
 * =============================================================================
 * Le bulletin sort en DEUX EXEMPLAIRES IDENTIQUES sur la même feuille A4 (un pour
 * le salarié, un pour la pharmacie), séparés au milieu par une ligne de découpe
 * en pointillés avec ciseaux. Chaque exemplaire : en-tête de la pharmacie, titre,
 * encadrés Salarié / Période, tableau Gains / Retenues, NET À PAYER, observation et
 * deux grands cadres de signature centrés (employeur, salarié).
 * Plus de 5 primes / retenues : lignes resserrées. Si le bulletin ne tient pas dans
 * une demi-feuille (place mesurée après le tableau, ou plus de 15 lignes), il sort
 * sur une page entière, en un exemplaire (documentPdf.js).
 *     await imprimerBulletin(bulletin)
 * =============================================================================
 */
import { exporterDocumentPdf, nomPersonne } from '@/utils/documentPdf'
import { infosPharmacie, nettoyerTexte } from '@/utils/exportPdf'
import { date, montant } from '@/utils/format'
import { MODES_PAIEMENT, STATUTS_BULLETIN, libelleMois } from '@/api/paie'

const BLEU = [2, 136, 209]
const BLEU_FONCE = [1, 87, 155]
const BLEU_PALE = [240, 248, 254]
const TEXTE = [31, 41, 55]
const GRIS = [107, 114, 128]

/** Au-delà, deux exemplaires ne tiennent jamais sur une feuille : page entière directement. */
const LIGNES_MAX_DEMI_PAGE = 15
/** Hauteur minimale des cadres de signature (mm). */
const HAUTEUR_MIN_SIGNATURE = 18

/** Lignes du tableau : salaire de base, primes et retenues. */
function lignesBulletin(b) {
  return [
    { libelle: 'SALAIRE DE BASE', gain: Number(b.salaireBase), retenue: null },
    ...b.lignes.map((l) => ({
      libelle: l.libelle,
      gain: l.type === 'PRIME' ? Number(l.montant) : null,
      retenue: l.type === 'RETENUE' ? Number(l.montant) : null,
    })),
  ]
}

export async function imprimerBulletin(b) {
  if (b.lignes.length > LIGNES_MAX_DEMI_PAGE) return imprimerPageEntiere(b)

  const [{ jsPDF }, { autoTable }, pharmacie] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
    infosPharmacie(),
  ])
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const largeur = doc.internal.pageSize.getWidth()
  const moitie = doc.internal.pageSize.getHeight() / 2

  // Le 1er exemplaire dit s'il tient dans la demi-feuille ; sinon : page entière
  if (!dessinerExemplaire(doc, autoTable, b, pharmacie, 0)) return imprimerPageEntiere(b)
  ligneDeCoupe(doc, largeur, moitie)
  dessinerExemplaire(doc, autoTable, b, pharmacie, moitie)

  doc.save(`bulletin_${b.numero}.pdf`)
}

/**
 * Un exemplaire du bulletin dans la demi-feuille qui commence à y0.
 * Renvoie false (sans dessiner les signatures) s'il déborde de la demi-feuille.
 */
function dessinerExemplaire(doc, autoTable, b, pharmacie, y0) {
  const p = b.personnel
  const largeur = doc.internal.pageSize.getWidth()
  const marge = 12
  const serre = b.lignes.length > 5
  const mode = MODES_PAIEMENT.find((m) => m.id === b.modePaiement)?.libelle

  // ---------- En-tête : pharmacie à gauche, titre à droite ----------
  doc.setFillColor(...BLEU)
  doc.rect(marge, y0 + 6, largeur - 2 * marge, 1.2, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11.5)
  doc.setTextColor(...BLEU_FONCE)
  doc.text(nettoyerTexte(pharmacie.nom).toUpperCase(), marge, y0 + 13)
  if (pharmacie.contact) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(...GRIS)
    doc.text(doc.splitTextToSize(nettoyerTexte(pharmacie.contact), 95)[0], marge, y0 + 17.5)
  }
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12.5)
  doc.setTextColor(...TEXTE)
  doc.text(nettoyerTexte(`BULLETIN DE PAIE — ${libelleMois(b.mois)}`).toUpperCase(), largeur - marge, y0 + 13, { align: 'right' })
  doc.setFontSize(8.5)
  doc.setTextColor(...BLEU_FONCE)
  doc.text(
    nettoyerTexte(`N° ${b.numero} · ${STATUTS_BULLETIN[b.statut]?.libelle ?? ''}`),
    largeur - marge,
    y0 + 17.5,
    { align: 'right' },
  )

  // ---------- Encadrés Salarié / Période ----------
  const encadres = [
    {
      titre: 'Salarié',
      lignes: [
        ['Matricule', p.matricule],
        ['Nom et prénoms', nomPersonne(p)],
        ['Fonction', p.fonction?.libelle || '—'],
        ['Embauché le', p.dateEmbauche ? date(p.dateEmbauche) : '—'],
      ],
    },
    {
      titre: 'Période',
      lignes: [
        ['Mois de paie', libelleMois(b.mois)],
        ['Payé le', b.datePaiement ? date(b.datePaiement) : '—'],
        ['Mode de paiement', mode || '—'],
      ],
    },
  ]
  const yEncadres = y0 + 21
  const espace = 5
  const largeurEncadre = (largeur - 2 * marge - espace) / 2
  const hauteurEncadre = 24
  encadres.forEach((e, i) => {
    const x = marge + i * (largeurEncadre + espace)
    doc.setFillColor(...BLEU_PALE)
    doc.setDrawColor(187, 222, 251)
    doc.roundedRect(x, yEncadres, largeurEncadre, hauteurEncadre, 1.5, 1.5, 'FD')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(...BLEU_FONCE)
    doc.text(e.titre.toUpperCase(), x + 3, yEncadres + 4.5)
    e.lignes.forEach(([libelle, valeur], n) => {
      const y = yEncadres + 9.5 + n * 4.2
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8)
      doc.setTextColor(...GRIS)
      doc.text(nettoyerTexte(libelle), x + 3, y)
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(...TEXTE)
      doc.text(doc.splitTextToSize(nettoyerTexte(valeur), largeurEncadre - 34)[0], x + 31, y)
    })
  })

  // ---------- Tableau Gains / Retenues + totaux ----------
  const lignes = lignesBulletin(b)
  autoTable(doc, {
    startY: yEncadres + hauteurEncadre + 3,
    margin: { left: marge, right: marge, top: y0 + 6, bottom: 4 },
    pageBreak: 'avoid',
    head: [['Libellé', 'Gains', 'Retenues']],
    body: lignes.map((l) => [
      nettoyerTexte(l.libelle),
      l.gain === null ? '' : nettoyerTexte(montant(l.gain)),
      l.retenue === null ? '' : nettoyerTexte(montant(l.retenue)),
    ]),
    foot: [
      [
        'TOTAUX',
        nettoyerTexte(montant(Number(b.salaireBase) + Number(b.totalPrimes))),
        nettoyerTexte(montant(b.totalRetenues)),
      ],
      [
        { content: 'NET À PAYER', styles: { fontSize: serre ? 9.5 : 10.5 } },
        { content: nettoyerTexte(montant(b.netAPayer)), colSpan: 2, styles: { halign: 'right', fontSize: serre ? 9.5 : 10.5 } },
      ],
    ],
    showFoot: 'lastPage',
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: serre ? 7.6 : 8.4,
      cellPadding: serre ? 0.9 : 1.5,
      textColor: TEXTE,
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: { fillColor: BLEU, textColor: [255, 255, 255], fontStyle: 'bold' },
    footStyles: { fillColor: [225, 245, 254], textColor: BLEU_FONCE, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: BLEU_PALE },
    columnStyles: { 1: { halign: 'right', cellWidth: 38 }, 2: { halign: 'right', cellWidth: 38 } },
    didParseCell: (d) => {
      if (d.section === 'head' && d.column.index > 0) d.cell.styles.halign = 'right'
      if (d.section === 'foot' && d.column.index > 0) d.cell.styles.halign = 'right'
    },
  })
  let y = doc.lastAutoTable.finalY + 3

  // ---------- Observation ----------
  if (b.observation) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...TEXTE)
    doc.text(doc.splitTextToSize(nettoyerTexte(`Observation : ${b.observation}`), largeur - 2 * marge)[0], marge, y + 2)
    y += 5
  }

  // ---------- Signatures : deux grands cadres centrés ----------
  // Le cadre descend jusqu'au bas de la demi-feuille (au moins 18 mm de haut).
  const basZone = y0 + doc.internal.pageSize.getHeight() / 2 - 6
  if (basZone - y - 2 < HAUTEUR_MIN_SIGNATURE) return false
  const hauteurCadre = Math.min(serre ? 24 : 30, basZone - y - 2)
  const largeurCadre = (largeur - 2 * marge - espace) / 2
  const signatures = [
    { libelle: "L'employeur", detail: 'Signature et cachet' },
    { libelle: 'Le salarié', detail: nomPersonne(p) },
  ]
  signatures.forEach((s, i) => {
    const x = marge + i * (largeurCadre + espace)
    const centre = x + largeurCadre / 2
    doc.setDrawColor(148, 163, 184)
    doc.setLineWidth(0.3)
    doc.rect(x, y + 1, largeurCadre, hauteurCadre)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.setTextColor(...TEXTE)
    doc.text(nettoyerTexte(s.libelle), centre, y + 6, { align: 'center' })
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.text(doc.splitTextToSize(nettoyerTexte(s.detail), largeurCadre - 6)[0], centre, y + 10.5, { align: 'center' })
  })
  return true
}

/** Ligne de découpe en pointillés au milieu de la feuille, avec des ciseaux. */
function ligneDeCoupe(doc, largeur, y) {
  doc.setDrawColor(100, 116, 139)
  doc.setLineWidth(0.25)
  doc.setLineDashPattern([1.5, 1.2], 0)
  doc.line(16, y, largeur - 6, y)
  doc.setLineDashPattern([], 0)
  // Ciseaux : deux anneaux et deux lames croisées
  const x = 6
  doc.setLineWidth(0.35)
  doc.circle(x, y - 1.4, 1, 'S')
  doc.circle(x, y + 1.4, 1, 'S')
  doc.line(x + 0.9, y - 1, x + 7, y + 1)
  doc.line(x + 0.9, y + 1, x + 7, y - 1)
}

/** Bulletin trop long pour une demi-feuille : une page entière (un seul exemplaire). */
async function imprimerPageEntiere(b) {
  const p = b.personnel
  const mode = MODES_PAIEMENT.find((m) => m.id === b.modePaiement)?.libelle
  const lignes = [
    ...lignesBulletin(b),
    { libelle: 'TOTAUX', gain: Number(b.salaireBase) + Number(b.totalPrimes), retenue: Number(b.totalRetenues), total: true },
  ]
  await exporterDocumentPdf({
    titre: 'BULLETIN DE PAIE',
    numero: b.numero,
    statut: STATUTS_BULLETIN[b.statut]?.libelle,
    encadres: [
      {
        titre: 'Salarié',
        lignes: [
          ['Matricule', p.matricule],
          ['Nom et prénoms', nomPersonne(p)],
          ['Fonction', p.fonction?.libelle || '—'],
          ['Embauché le', p.dateEmbauche ? date(p.dateEmbauche) : '—'],
        ],
      },
      {
        titre: 'Période',
        lignes: [
          ['Mois de paie', libelleMois(b.mois)],
          ['Payé le', b.datePaiement ? date(b.datePaiement) : '—'],
          ['Mode de paiement', mode || '—'],
        ],
      },
    ],
    colonnes: [
      { titre: 'Libellé', valeur: (l) => l.libelle },
      { titre: 'Gains', valeur: (l) => (l.gain === null ? '' : montant(l.gain)), droite: true, largeur: 40 },
      { titre: 'Retenues', valeur: (l) => (l.retenue === null ? '' : montant(l.retenue)), droite: true, largeur: 40 },
    ],
    lignes,
    total: { libelle: 'NET À PAYER', valeur: montant(b.netAPayer) },
    observations: b.observation || '',
    signatures: [{ libelle: "L'employeur", pharmacie: true }, { libelle: 'Le salarié', nom: nomPersonne(p) }],
    nomFichier: `bulletin_${b.numero}`,
  })
}
