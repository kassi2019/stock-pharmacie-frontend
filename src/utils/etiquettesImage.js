/**
 * Enregistrement des étiquettes sans imprimer (image PNG, PDF), à partir de l'aperçu
 * du serveur : ce sont exactement les images envoyées à l'imprimante thermique.
 *
 * `a` = réponse de GET /etiquettes/produit/:id (ou POST /etiquettes/apercu-format)
 * (images des rangées + mesures en mm : rouleau, zone imprimable, pas des rangées).
 */

const PX_MM = 8 // les images sont à la résolution de l'imprimante (203 dpi = 8 points/mm)

function chargerImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Image des étiquettes illisible'))
    img.src = src
  })
}

/** Nombre d'étiquettes de chaque rangée. */
function rangees(a, quantite) {
  const par = a.format.parRangee
  return Array.from({ length: Math.ceil(quantite / par) }, (_, r) => Math.min(par, quantite - r * par))
}

/**
 * Télécharge une image PNG de toutes les étiquettes, à la taille réelle du rouleau,
 * avec repères de découpe gris (contours des étiquettes, coupes entre rangées).
 */
export async function telechargerPng(a, quantite, nomFichier) {
  const f = a.format
  const liste = rangees(a, quantite)
  const images = {}
  for (const nb of new Set(liste)) images[nb] = await chargerImage(a.images[nb])

  const pas = Math.round(a.pasMm * PX_MM)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(f.rouleau * PX_MM)
  canvas.height = pas * liste.length
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.imageSmoothingEnabled = false
  ctx.strokeStyle = '#b0b8c4'
  ctx.setLineDash([6, 6])

  liste.forEach((nb, r) => {
    const y = r * pas
    ctx.drawImage(images[nb], Math.round(a.margeTeteMm * PX_MM), y)
    if (f.type === 'PREDECOUPE') {
      a.colonnesMm.slice(0, nb).forEach((x) => {
        ctx.strokeRect(x * PX_MM + 0.5, y + 0.5, f.largeur * PX_MM - 1, f.hauteur * PX_MM - 1)
      })
    } else if (f.coupe === 'RANGEE') {
      ctx.beginPath()
      ctx.moveTo(0, y + pas - 0.5)
      ctx.lineTo(canvas.width, y + pas - 0.5)
      ctx.stroke()
    }
  })

  const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/png'))
  if (!blob) throw new Error('Conversion en image impossible')
  const lien = document.createElement('a')
  lien.href = URL.createObjectURL(blob)
  lien.download = nomFichier
  lien.click()
  setTimeout(() => URL.revokeObjectURL(lien.href), 1000)
}

/**
 * Ouvre une page « une rangée = une page » à la taille du rouleau et lance l'impression
 * du navigateur : choisir « Enregistrer au format PDF » (ou une imprimante Windows).
 * Retourne false si le navigateur a bloqué la fenêtre.
 */
export function ouvrirPdf(a, quantite, titre) {
  const f = a.format
  const pages = rangees(a, quantite)
    .map(
      (nb) =>
        `<div class="p"><img src="${a.images[nb]}" style="left:${a.margeTeteMm}mm;width:${a.imprimableMm}mm;height:${a.hauteurImageMm}mm"></div>`,
    )
    .join('')
  const fenetre = window.open('', '_blank')
  if (!fenetre) return false
  const t = String(titre).replace(/[<>&"]/g, '')
  fenetre.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${t}</title>
<style>
  @page { size: ${f.rouleau}mm ${a.pasMm}mm; margin: 0; }
  html, body { margin: 0; }
  .p { position: relative; width: ${f.rouleau}mm; height: ${a.pasMm}mm; overflow: hidden;
       break-after: page; page-break-after: always; }
  .p:last-child { break-after: auto; page-break-after: auto; }
  .p img { position: absolute; top: 0; image-rendering: pixelated; }
</style></head><body>${pages}
<script>window.onload = function () { setTimeout(function () { window.print() }, 200) }<\/script>
</body></html>`)
  fenetre.document.close()
  return true
}
