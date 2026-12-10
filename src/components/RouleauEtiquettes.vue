<!--
  Rouleau d'étiquettes tel qu'il sortira de l'imprimante (repris de l'application de la clinique).
  `a` = aperçu du serveur : GET /etiquettes/produit/:id ou POST /etiquettes/apercu-format.
-->
<template>
  <!-- Le rouleau tel qu'il sortira de l'imprimante (mêmes images que celles imprimées) -->
  <div class="rlx" :style="{ width: mm(a.format.rouleau) }">
    <div
      v-for="(nb, i) in rangeesAffichees"
      :key="i"
      class="rlx-rangee"
      :class="{
        'rlx-coupe': a.format.type === 'CONTINU' && a.format.coupe === 'RANGEE',
        'rlx-pre': a.format.type === 'PREDECOUPE',
      }"
      :style="{ height: mm(a.pasMm) }"
    >
      <!-- Étiquettes prédécoupées : contour des étiquettes sur le support -->
      <template v-if="a.format.type === 'PREDECOUPE'">
        <div
          v-for="(x, c) in a.colonnesMm"
          :key="c"
          class="rlx-cadre"
          :style="{ left: mm(x), width: mm(a.format.largeur), height: mm(a.format.hauteur) }"
        ></div>
      </template>
      <img
        v-if="nb"
        :src="a.images[nb]"
        alt=""
        class="rlx-img"
        :style="{ left: mm(a.margeTeteMm), width: mm(a.imprimableMm), height: mm(a.hauteurImageMm) }"
      />
    </div>
    <div v-if="rangees.length > rangeesAffichees.length" class="rlx-suite">
      … et {{ rangees.length - rangeesAffichees.length }} autre(s) rangée(s) identique(s)
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  /** Réponse d'aperçu du serveur (images + mesures en mm). */
  a: { type: Object, required: true },
  quantite: { type: Number, required: true },
  zoom: { type: Number, default: 1.5 },
  maxRangees: { type: Number, default: 10 },
})

const mm = (v) => `${v * props.zoom}mm`

/** Nombre d'étiquettes de chaque rangée (la dernière peut être incomplète). */
const rangees = computed(() => {
  const par = props.a.format.parRangee
  const n = Math.max(0, props.quantite)
  return Array.from({ length: Math.ceil(n / par) }, (_, r) => Math.min(par, n - r * par))
})
const rangeesAffichees = computed(() => {
  const r = rangees.value
  if (r.length <= props.maxRangees) return r
  return [...r.slice(0, props.maxRangees - 1), r[r.length - 1]]
})
</script>

<style scoped>
.rlx {
  background: #fff;
  box-shadow: 0 1px 4px rgba(1, 87, 155, 0.2);
  flex-shrink: 0;
}
.rlx-rangee {
  position: relative;
  overflow: hidden;
}
.rlx-coupe {
  border-bottom: 2px dashed #90a4ae;
  box-sizing: border-box;
}
.rlx-pre {
  background: #eef6fb; /* support siliconé visible entre les étiquettes */
}
.rlx-cadre {
  position: absolute;
  top: 0;
  background: #fff;
  border: 1px solid #b0bec5;
  border-radius: 4px;
  box-sizing: border-box;
}
.rlx-img {
  position: absolute;
  top: 0;
  image-rendering: pixelated;
}
.rlx-suite {
  font-size: 0.87rem;
  color: var(--gris);
  padding: 10px;
  text-align: center;
  background: var(--ciel-pale);
}
</style>
