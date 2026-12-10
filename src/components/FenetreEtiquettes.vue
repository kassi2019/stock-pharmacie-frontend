<!--
  =============================================================================
  ÉTIQUETTES CODE-BARRES D'UN MÉDICAMENT (même gestion que la clinique)
  =============================================================================
  Aperçu du rouleau tel qu'il sortira de l'imprimante, au format réglé dans
  Paramétrage > Caisse et périphériques (rouleau 58/80 mm, continu ou prédécoupé,
  1 à 3 étiquettes par rangée…). Les images viennent du serveur : ce sont
  exactement celles qui seront imprimées. Puis :
    - 🖨️ impression par l'agent d'impression du poste (utils/imprimanteEtiquettes.js) ;
    - 💾 image PNG ou 📄 PDF (impression du navigateur).
  Le code-barres contient le code interne sans tiret (MED-0001 -> MED0001) :
  la douchette le reconnaît à la dispensation.

  Utilisation :
      <FenetreEtiquettes v-if="med" :medicament="med" @fermer="med = null" />
  =============================================================================
-->
<template>
  <FenetreModale :titre="`🏷️ Étiquettes — ${medicament.designation}`" large @fermer="emit('fermer')">
    <p v-if="apresCreation" class="note">
      Médicament enregistré. Vous pouvez imprimer ou enregistrer ses étiquettes maintenant,
      ou plus tard (bouton « Étiquettes » de la liste).
    </p>

    <p v-if="chargement" class="tableau-vide">Préparation de l'aperçu…</p>
    <p v-else-if="erreur" class="erreur">{{ erreur }}</p>
    <template v-else-if="apercu">
      <div class="barre">
        <div class="champ">
          <label for="etq-quantite">Nombre d'étiquettes</label>
          <input id="etq-quantite" v-model.number="quantite" type="number" min="1" :max="QUANTITE_MAX" class="quantite" />
        </div>
        <div class="info">
          Code <strong class="code">{{ apercu.codeProduit }}</strong> · {{ nbRangees }} rangée(s) · {{ descriptionFormat }}
        </div>
      </div>

      <p v-for="a in apercu.avertissements" :key="a" class="avertissement">⚠️ {{ a }}</p>

      <!-- Aperçu : le rouleau tel qu'il sortira de l'imprimante -->
      <div class="rouleau">
        <RouleauEtiquettes v-if="quantiteValide" :a="apercu" :quantite="quantite" :zoom="ZOOM" />
      </div>
      <p class="note">
        Aperçu agrandi ({{ ZOOM }}×). Format et imprimante des étiquettes : Paramétrage › Caisse et périphériques.
      </p>
    </template>

    <template #pied>
      <button type="button" class="bouton-secondaire" @click="emit('fermer')">
        {{ apresCreation ? 'Plus tard' : 'Fermer' }}
      </button>
      <span class="espace"></span>
      <button
        type="button"
        class="bouton-secondaire"
        :disabled="!apercu || !quantiteValide"
        title="Télécharger les étiquettes en image (dossier Téléchargements)"
        @click="enregistrerImage"
      >
        💾 Image PNG
      </button>
      <button
        type="button"
        class="bouton-secondaire"
        :disabled="!apercu || !quantiteValide"
        title="Ouvre l'impression du navigateur : choisir « Enregistrer au format PDF »"
        @click="enregistrerPdf"
      >
        📄 PDF
      </button>
      <button type="button" :disabled="!apercu || envoi || !quantiteValide" @click="imprimer">
        {{ envoi ? 'Envoi…' : `🖨️ Imprimer ${quantiteValide ? quantite : ''} étiquette(s)` }}
      </button>
    </template>
  </FenetreModale>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useStore } from 'vuex'
import api from '@/services/api'
import FenetreModale from '@/components/FenetreModale.vue'
import RouleauEtiquettes from '@/components/RouleauEtiquettes.vue'
import { ouvrirPdf, telechargerPng } from '@/utils/etiquettesImage'
import { imprimerFluxEtiquettes } from '@/utils/imprimanteEtiquettes'

const props = defineProps({
  /** Médicament de la liste (id, designation, stock…) */
  medicament: { type: Object, required: true },
  /** Ouverte juste après la création du médicament (bouton « Plus tard ») */
  apresCreation: { type: Boolean, default: false },
  /** Nombre proposé (sinon : le stock en unités de vente, 1 au moins) */
  quantiteInitiale: { type: Number, default: null },
})
const emit = defineEmits(['fermer'])
const store = useStore()

const ZOOM = 1.5
const QUANTITE_MAX = 200

const apercu = ref(null)
const chargement = ref(true)
const erreur = ref('')
const envoi = ref(false)

const stockEnUnites = Math.floor(Number(props.medicament.stockDisponible ?? 0) / (Number(props.medicament.plaquesParBoite) || 1))
const quantite = ref(Math.min(Math.max(props.quantiteInitiale ?? stockEnUnites, 1), QUANTITE_MAX))

const quantiteValide = computed(() => Number.isInteger(quantite.value) && quantite.value >= 1 && quantite.value <= QUANTITE_MAX)
const nbRangees = computed(() => (apercu.value && quantiteValide.value ? Math.ceil(quantite.value / apercu.value.format.parRangee) : 0))
const descriptionFormat = computed(() => {
  const f = apercu.value.format
  return `rouleau ${f.rouleau} mm ${f.type === 'PREDECOUPE' ? 'prédécoupé' : 'continu'} · ${f.parRangee} × ${f.largeur} × ${f.hauteur} mm`
})

onMounted(async () => {
  try {
    const { data } = await api.get(`/etiquettes/produit/${props.medicament.id}`)
    apercu.value = data
  } catch (e) {
    erreur.value = e.response?.data?.message || "Impossible de préparer l'aperçu."
  } finally {
    chargement.value = false
  }
})

/** Image PNG de toutes les étiquettes (avec repères de coupe), dans Téléchargements. */
async function enregistrerImage() {
  try {
    await telechargerPng(apercu.value, quantite.value, `etiquettes-${apercu.value.code}-x${quantite.value}.png`)
    store.dispatch('notifications/succes', 'Image enregistrée dans le dossier Téléchargements.')
  } catch (e) {
    store.dispatch('notifications/erreur', e.message || "Enregistrement de l'image impossible.")
  }
}

/** PDF via l'impression du navigateur (une rangée = une page à la taille du rouleau). */
function enregistrerPdf() {
  if (!ouvrirPdf(apercu.value, quantite.value, `Etiquettes ${apercu.value.codeProduit}`)) {
    store.dispatch('notifications/erreur', 'Le navigateur a bloqué la fenêtre : autorisez les fenêtres pop-up pour ce site.')
    return
  }
  store.dispatch(
    'notifications/info',
    "Dans la fenêtre d'impression, choisissez « Enregistrer au format PDF » (ou « Microsoft Print to PDF »), puis Enregistrer.",
  )
}

/** Flux ESC/POS préparé par le serveur, envoyé à l'imprimante par l'agent du poste. */
async function imprimer() {
  envoi.value = true
  try {
    const { data } = await api.post(`/etiquettes/produit/${props.medicament.id}`, { quantite: quantite.value })
    await imprimerFluxEtiquettes(data.donnees)
    store.dispatch('notifications/succes', `${quantite.value} étiquette(s) envoyée(s) à l'imprimante.`)
    emit('fermer')
  } catch (e) {
    if (e.response) store.dispatch('notifications/erreurApi', e)
    else store.dispatch('notifications/erreur', e.message || 'Impression des étiquettes impossible.')
  } finally {
    envoi.value = false
  }
}
</script>

<style scoped>
.note {
  font-size: 0.87rem;
  color: var(--gris);
  margin: 4px 0 10px;
}
.erreur {
  color: var(--danger);
  font-weight: 600;
}
.avertissement {
  background: #fff4e5;
  border: 1px solid #ffd8a8;
  color: #8a4b00;
  border-radius: 6px;
  padding: 6px 10px;
  font-size: 0.87rem;
  margin: 0 0 8px;
}
.barre {
  display: flex;
  align-items: flex-end;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
.champ {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.quantite {
  width: 110px;
}
.info {
  font-size: 0.87rem;
  color: var(--gris);
  padding-bottom: 8px;
}
.code {
  font-family: var(--police-code);
  color: var(--primaire-fonce);
}
.rouleau {
  background: var(--ciel-pale);
  border: 1px solid var(--bord);
  padding: 14px;
  border-radius: 8px;
  max-height: 55vh;
  overflow: auto;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.espace {
  flex: 1;
}
</style>
