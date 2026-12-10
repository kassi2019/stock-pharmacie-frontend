<!--
  =============================================================================
  ÉTIQUETTES CODE-BARRES (onglet « Caisse et périphériques »)
  =============================================================================
  Même gestion que l'application de la clinique :
    1. IMPRIMANTE DES ÉTIQUETTES (propre à CE poste, gardée dans le navigateur) :
       l'imprimante de tickets, ou une imprimante réservée aux étiquettes
       (utils/imprimanteEtiquettes.js) ;
    2. FORMAT (commun à tous les postes, serveur : GET/PUT /etiquettes/format) :
       modèle, rouleau 58/80 mm continu ou prédécoupé, 1 à 3 étiquettes par
       rangée, mesures, coupe, police et tailles ; aperçu exact en direct
       (POST /etiquettes/apercu-format) et étiquette de test.
  =============================================================================
-->
<template>
  <section class="fiche">
    <header class="fiche-entete">
      <span class="fiche-icone"><Icone nom="code-barre" :taille="22" /></span>
      <div class="fiche-titre">
        <h3>Étiquettes code-barres des médicaments</h3>
        <p>
          Étiquettes autocollantes à coller sur les boîtes (nom, code-barres, prix) : bouton « Étiquettes » de
          Paramétrage › Médicaments. La douchette les reconnaît à la dispensation.
        </p>
      </div>
    </header>

    <!-- 1. Imprimante de ce poste -->
    <div class="grille-formulaire trois-colonnes">
      <h4 class="section pleine-largeur">Imprimante des étiquettes (ce poste)</h4>
      <div class="pleine-largeur choix deux">
        <label class="carte-choix" :class="{ actif: !dediee }">
          <input v-model="dediee" type="radio" :value="false" />
          <strong>Même imprimante que les tickets</strong>
          <small>Rouleau d'étiquettes autocollantes à placer dans l'imprimante de tickets avant d'imprimer.</small>
        </label>
        <label class="carte-choix" :class="{ actif: dediee }">
          <input v-model="dediee" type="radio" :value="true" />
          <strong>Imprimante réservée aux étiquettes</strong>
          <small>Une deuxième imprimante thermique, branchée sur ce poste, qui garde le rouleau d'étiquettes.</small>
        </label>
      </div>

      <template v-if="dediee">
        <p v-if="!agent" class="pleine-largeur aide">
          L'agent d'impression doit être installé sur ce poste (voir « Imprimante de tickets » ci-dessus).
        </p>
        <div>
          <label>Branchement</label>
          <ListeDeroulante v-model="imp.mode" :options="BRANCHEMENTS" :effacable="false" />
        </div>
        <template v-if="imp.mode === 'windows'">
          <div>
            <label class="obligatoire">Imprimante</label>
            <ListeDeroulante v-model="imp.imprimante" :options="peripheriques.windows" placeholder="— Choisir l'imprimante des étiquettes —" />
          </div>
          <div class="bas">
            <button type="button" class="bouton-secondaire" :disabled="!agent" @click="emit('actualiser')">Actualiser la liste</button>
          </div>
        </template>
        <template v-else-if="imp.mode === 'reseau'">
          <div>
            <label class="obligatoire">Adresse IP</label>
            <input v-model.trim="imp.adresseIp" placeholder="ex. 192.168.1.101" />
          </div>
          <div>
            <label>Port</label>
            <input v-model.number="imp.portReseau" type="number" min="1" max="65535" />
          </div>
        </template>
        <template v-else>
          <div>
            <label class="obligatoire">Port COM</label>
            <ListeDeroulante v-model="imp.portCom" :options="peripheriques.ports" champ-valeur="port" champ-libelle="nom" placeholder="— Choisir le port —" />
          </div>
          <div>
            <label>Vitesse (bauds)</label>
            <ListeDeroulante v-model="imp.vitesse" :options="VITESSES" :effacable="false" />
          </div>
        </template>
      </template>

      <div class="pleine-largeur actions-fiche">
        <span v-if="imprimanteModifiee" class="aide">Choix non enregistré</span>
        <button type="button" :disabled="!imprimanteModifiee" @click="enregistrerImprimante">Enregistrer pour ce poste</button>
      </div>
    </div>

    <!-- 2. Format (commun à tous les postes) -->
    <div v-if="fmt" class="grille-formulaire quatre-colonnes">
      <h4 class="section pleine-largeur">Format des étiquettes (tous les postes)</h4>
      <p class="pleine-largeur aide">
        Choisissez un modèle proche de votre rouleau autocollant, puis ajustez les mesures. L'aperçu se met à jour : c'est
        exactement ce qui sera imprimé.
        <template v-if="!estAdmin"> Seul l'administrateur peut modifier le format.</template>
      </p>

      <div class="double">
        <label>Modèle</label>
        <ListeDeroulante :model-value="modeleActuel" :options="optionsModeles" :effacable="false" :desactive="!estAdmin" @update:model-value="appliquerModele" />
      </div>
      <div>
        <label>Largeur du rouleau</label>
        <ListeDeroulante v-model="fmt.rouleau" :options="ROULEAUX" :effacable="false" :desactive="!estAdmin" />
      </div>
      <div>
        <label>Type de rouleau</label>
        <ListeDeroulante v-model="fmt.type" :options="TYPES" :effacable="false" :desactive="!estAdmin" />
      </div>

      <div>
        <label>Étiquettes par rangée</label>
        <ListeDeroulante v-model="fmt.parRangee" :options="PAR_RANGEE" :effacable="false" :desactive="!estAdmin" />
      </div>
      <div>
        <label>Largeur d'une étiquette (mm)</label>
        <input v-model.number="fmt.largeur" type="number" min="10" :max="fmt.rouleau" step="0.5" :disabled="!estAdmin" />
      </div>
      <div>
        <label>Hauteur d'une étiquette (mm)</label>
        <input v-model.number="fmt.hauteur" type="number" min="10" max="100" step="0.5" :disabled="!estAdmin" />
      </div>
      <div v-if="fmt.parRangee > 1">
        <label>Écart entre 2 étiquettes côte à côte (mm)</label>
        <input v-model.number="fmt.ecartColonnes" type="number" min="0" max="20" step="0.5" :disabled="!estAdmin" />
      </div>
      <div v-else></div>

      <div>
        <label>Coupe du papier</label>
        <ListeDeroulante v-model="fmt.coupe" :options="coupes" :effacable="false" :desactive="!estAdmin" />
      </div>
      <div v-if="fmt.type === 'CONTINU' && fmt.coupe === 'RANGEE'">
        <label>Blanc ajouté par la coupe (mm)</label>
        <input v-model.number="fmt.margeCoupe" type="number" min="0" max="30" step="0.5" :disabled="!estAdmin" />
      </div>
      <div v-if="fmt.type === 'PREDECOUPE'">
        <label>Espace entre 2 rangées (mm)</label>
        <input v-model.number="fmt.espace" type="number" min="0" max="20" step="0.5" :disabled="!estAdmin" />
      </div>
      <div>
        <label>Décalage horizontal (mm, + = droite)</label>
        <input v-model.number="fmt.decalageX" type="number" min="-20" max="20" step="0.5" :disabled="!estAdmin" />
      </div>
      <div v-if="fmt.type === 'PREDECOUPE'">
        <label>Avance avant la 1re rangée (mm)</label>
        <input v-model.number="fmt.avanceDebut" type="number" min="0" max="50" step="0.5" :disabled="!estAdmin" />
      </div>

      <div>
        <label>Police d'écriture</label>
        <ListeDeroulante v-model="fmt.police" :options="POLICES" :effacable="false" :desactive="!estAdmin" />
      </div>
      <div>
        <label>Gras</label>
        <ListeDeroulante v-model="fmt.gras" :options="GRAS" :effacable="false" :desactive="!estAdmin" />
      </div>
      <div>
        <label>Taille du nom</label>
        <ListeDeroulante v-model="fmt.tailleNom" :options="TAILLES_NOM" :effacable="false" :desactive="!estAdmin" />
      </div>
      <div>
        <label>Taille du code (sous les barres)</label>
        <ListeDeroulante v-model="fmt.tailleCode" :options="TAILLES_CODE" :effacable="false" :desactive="!estAdmin" />
      </div>
      <div>
        <label>Taille du prix</label>
        <ListeDeroulante v-model="fmt.taillePrix" :options="TAILLES_PRIX" :effacable="false" :desactive="!estAdmin" />
      </div>

      <div class="pleine-largeur">
        <p v-if="erreurFormat" class="erreur">{{ erreurFormat }}</p>
        <template v-else-if="apercuFormat">
          <p v-for="a in apercuFormat.avertissements" :key="a" class="avertissement">⚠️ {{ a }}</p>
          <div class="apercu">
            <RouleauEtiquettes :a="apercuFormat" :quantite="apercuFormat.format.parRangee * 2" :zoom="1.5" />
          </div>
        </template>
      </div>

      <details class="pleine-largeur reglage">
        <summary>Comment régler avec l'étiquette de test ?</summary>
        <ol>
          <li>Enregistrez, puis cliquez sur « Imprimer une étiquette de test » (une rangée d'exemple).</li>
          <li>
            <strong>Rouleau continu coupé à chaque rangée :</strong> si la rangée est plus haute que prévu, mesurez le blanc en
            haut de l'étiquette et saisissez-le dans « Blanc ajouté par la coupe ».
          </li>
          <li><strong>Texte décalé à gauche ou à droite :</strong> corrigez avec « Décalage horizontal ».</li>
          <li>
            <strong>Rouleau prédécoupé :</strong> placez le début d'une étiquette sous la tête avant d'imprimer ; si
            l'impression commence trop haut, augmentez « Avance avant la 1re rangée ». Si elle glisse peu à peu, ajustez la
            hauteur ou l'espace de 0,5 mm.
          </li>
          <li>Scannez le code-barres imprimé avec la douchette (zone de test ci-dessous) pour vérifier qu'il est lu.</li>
        </ol>
      </details>

      <div class="pleine-largeur actions-fiche">
        <span v-if="formatModifie" class="aide">Format non enregistré</span>
        <button type="button" class="bouton-secondaire" :disabled="test || !!erreurFormat || (formatModifie && !estAdmin)" @click="imprimerTest">
          {{ test ? 'Impression…' : formatModifie ? '🏷️ Enregistrer et imprimer une étiquette de test' : '🏷️ Imprimer une étiquette de test' }}
        </button>
        <button v-if="estAdmin" type="button" :disabled="!formatModifie || enregistrement || !!erreurFormat" @click="enregistrerFormat">
          {{ enregistrement ? 'Enregistrement…' : 'Enregistrer le format' }}
        </button>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useStore } from 'vuex'
import api from '@/services/api'
import Icone from '@/components/Icone.vue'
import ListeDeroulante from '@/components/ListeDeroulante.vue'
import RouleauEtiquettes from '@/components/RouleauEtiquettes.vue'
import { definirImprimanteEtiquettesPoste, imprimanteEtiquettesPoste, imprimerFluxEtiquettes } from '@/utils/imprimanteEtiquettes'

defineProps({
  /** État de l'agent d'impression du poste (null s'il est absent) */
  agent: { type: Object, default: null },
  /** Imprimantes Windows et ports COM du poste */
  peripheriques: { type: Object, required: true },
})
const emit = defineEmits(['actualiser'])
const store = useStore()
const estAdmin = computed(() => store.getters['auth/estAdmin'])

// ---------------------------------------------------------------------------
// 1. Imprimante des étiquettes de ce poste
// ---------------------------------------------------------------------------
const BRANCHEMENTS = [
  { id: 'windows', libelle: 'USB (imprimante Windows)' },
  { id: 'reseau', libelle: 'Réseau (Ethernet / Wi-Fi)' },
  { id: 'serie', libelle: 'Bluetooth / port série (COM)' },
]
const VITESSES = [9600, 19200, 38400, 57600, 115200].map((v) => ({ id: v, libelle: `${v}` }))
const CHAMPS_IMPRIMANTE = ['mode', 'imprimante', 'adresseIp', 'portReseau', 'portCom', 'vitesse']

const enregistree = ref(imprimanteEtiquettesPoste())
const dediee = ref(!!enregistree.value)
const imp = reactive({ mode: 'windows', imprimante: '', adresseIp: '', portReseau: 9100, portCom: '', vitesse: 9600, ...(enregistree.value ?? {}) })

const choixImprimante = () => (dediee.value ? Object.fromEntries(CHAMPS_IMPRIMANTE.map((c) => [c, imp[c]])) : null)
const imprimanteModifiee = computed(() => JSON.stringify(choixImprimante()) !== JSON.stringify(enregistree.value))

function enregistrerImprimante() {
  const c = choixImprimante()
  if (c && !(c.mode === 'reseau' ? c.adresseIp : c.mode === 'serie' ? c.portCom : c.imprimante)) {
    store.dispatch('notifications/erreur', "Choisissez l'imprimante des étiquettes.")
    return
  }
  definirImprimanteEtiquettesPoste(c)
  enregistree.value = c
  store.dispatch('notifications/succes', c ? 'Imprimante des étiquettes enregistrée pour ce poste.' : 'Les étiquettes sortiront sur l’imprimante de tickets.')
}

// ---------------------------------------------------------------------------
// 2. Format des étiquettes (serveur)
// ---------------------------------------------------------------------------
const MODELES = [
  { id: '80-2', libelle: '80 mm continu — 2 étiquettes 40 × 25 mm', f: { rouleau: 80, type: 'CONTINU', parRangee: 2, largeur: 40, hauteur: 25, ecartColonnes: 0, coupe: 'RANGEE' } },
  { id: '80-1', libelle: '80 mm continu — 1 grande étiquette 80 × 30 mm', f: { rouleau: 80, type: 'CONTINU', parRangee: 1, largeur: 80, hauteur: 30, ecartColonnes: 0, coupe: 'RANGEE' } },
  { id: '80-3', libelle: '80 mm continu — 3 petites étiquettes 26,5 × 20 mm', f: { rouleau: 80, type: 'CONTINU', parRangee: 3, largeur: 26.5, hauteur: 20, ecartColonnes: 0, coupe: 'RANGEE' } },
  { id: '58-1', libelle: '58 mm continu — 1 étiquette 58 × 25 mm', f: { rouleau: 58, type: 'CONTINU', parRangee: 1, largeur: 58, hauteur: 25, ecartColonnes: 0, coupe: 'RANGEE' } },
  { id: '58-2', libelle: '58 mm continu — 2 étiquettes 29 × 20 mm', f: { rouleau: 58, type: 'CONTINU', parRangee: 2, largeur: 29, hauteur: 20, ecartColonnes: 0, coupe: 'RANGEE' } },
  { id: 'P80-2', libelle: '80 mm prédécoupé — 2 étiquettes 38 × 30 mm', f: { rouleau: 80, type: 'PREDECOUPE', parRangee: 2, largeur: 38, hauteur: 30, ecartColonnes: 2, espace: 2, coupe: 'FIN' } },
  { id: 'P80-1', libelle: '80 mm prédécoupé — 1 étiquette 60 × 40 mm', f: { rouleau: 80, type: 'PREDECOUPE', parRangee: 1, largeur: 60, hauteur: 40, ecartColonnes: 0, espace: 2, coupe: 'FIN' } },
  { id: 'P58-1', libelle: '58 mm prédécoupé — 1 étiquette 50 × 30 mm', f: { rouleau: 58, type: 'PREDECOUPE', parRangee: 1, largeur: 50, hauteur: 30, ecartColonnes: 0, espace: 2, coupe: 'FIN' } },
]
const optionsModeles = [...MODELES.map(({ id, libelle }) => ({ id, libelle })), { id: 'PERSO', libelle: 'Personnalisé' }]
const ROULEAUX = [
  { id: 80, libelle: '80 mm' },
  { id: 58, libelle: '58 mm' },
]
const TYPES = [
  { id: 'CONTINU', libelle: 'Continu (une seule bande)' },
  { id: 'PREDECOUPE', libelle: 'Prédécoupé (étiquettes séparées)' },
]
const PAR_RANGEE = [1, 2, 3].map((n) => ({ id: n, libelle: String(n) }))
const POLICES = [
  { id: 'CONSOLAS', libelle: 'Consolas (largeur fixe)' },
  { id: 'ARIAL', libelle: 'Arial' },
  { id: 'ARIAL_ETROITE', libelle: 'Arial étroite (noms longs)' },
  { id: 'COURIER', libelle: 'Courier New' },
  { id: 'TAHOMA', libelle: 'Tahoma (lisible en petit)' },
]
const GRAS = [
  { id: true, libelle: 'Oui (conseillé sur papier thermique)' },
  { id: false, libelle: 'Non' },
]
const TAILLES_NOM = [
  { id: 'AUTO', libelle: 'Auto (selon la place)' },
  { id: 'PETITE', libelle: 'Petite' },
  { id: 'NORMALE', libelle: 'Normale' },
  { id: 'GRANDE', libelle: 'Grande' },
]
const TAILLES_CODE = [
  { id: 'AUTO', libelle: 'Auto (selon la place)' },
  { id: 'PETITE', libelle: 'Petite' },
  { id: 'NORMALE', libelle: 'Normale' },
  { id: 'MASQUE', libelle: 'Masqué' },
]
const TAILLES_PRIX = [
  { id: 'AUTO', libelle: 'Auto (le plus grand possible)' },
  { id: 'NORMALE', libelle: 'Normale' },
  { id: 'GRANDE', libelle: 'Grande' },
  { id: 'TRES_GRANDE', libelle: 'Très grande' },
]

const fmt = ref(null)
const formatEnregistre = ref(null)
const formatModifie = computed(() => !!fmt.value && JSON.stringify(fmt.value) !== JSON.stringify(formatEnregistre.value))

const coupes = computed(() => [
  ...(fmt.value?.type === 'CONTINU' ? [{ id: 'RANGEE', libelle: 'Après chaque rangée' }] : []),
  { id: 'FIN', libelle: 'Une seule fois, à la fin' },
  { id: 'AUCUNE', libelle: 'Jamais (je déchire moi-même)' },
])

const modeleActuel = computed(() => {
  const f = fmt.value
  if (!f) return 'PERSO'
  const m = MODELES.find((m) => Object.entries(m.f).every(([k, v]) => k === 'coupe' || (k === 'espace' && f.type === 'CONTINU') || f[k] === v))
  return m?.id ?? 'PERSO'
})
function appliquerModele(id) {
  const m = MODELES.find((x) => x.id === id)
  if (m) Object.assign(fmt.value, { espace: 0, margeCoupe: 0, avanceDebut: 0 }, m.f)
}
// Valeurs cohérentes quand on change de type de rouleau
watch(
  () => fmt.value?.type,
  (type) => {
    if (!fmt.value) return
    if (type === 'PREDECOUPE' && fmt.value.coupe === 'RANGEE') fmt.value.coupe = 'FIN'
    if (type === 'PREDECOUPE' && !fmt.value.espace) fmt.value.espace = 2
  },
)

// Aperçu exact, recalculé par le serveur 300 ms après la dernière modification
const apercuFormat = ref(null)
const erreurFormat = ref('')
let minuterie = null
watch(
  () => (fmt.value ? JSON.stringify(fmt.value) : null),
  (json) => {
    clearTimeout(minuterie)
    if (!json) return
    minuterie = setTimeout(async () => {
      try {
        const { data } = await api.post('/etiquettes/apercu-format', { format: JSON.parse(json) })
        apercuFormat.value = data
        erreurFormat.value = ''
      } catch (e) {
        erreurFormat.value = e.response?.data?.message || 'Aperçu impossible.'
      }
    }, 300)
  },
)

onMounted(async () => {
  try {
    const { data } = await api.get('/etiquettes/format')
    formatEnregistre.value = data
    fmt.value = { ...data }
  } catch (e) {
    store.dispatch('notifications/erreurApi', e)
  }
})

const enregistrement = ref(false)
async function enregistrerFormat() {
  enregistrement.value = true
  try {
    const { data } = await api.put('/etiquettes/format', { format: fmt.value })
    formatEnregistre.value = data
    fmt.value = { ...data }
    store.dispatch('notifications/succes', 'Format des étiquettes enregistré.')
    return true
  } catch (e) {
    store.dispatch('notifications/erreurApi', e)
    return false
  } finally {
    enregistrement.value = false
  }
}

/** Une rangée d'exemple au format enregistré, sur l'imprimante choisie (même non enregistrée). */
const test = ref(false)
async function imprimerTest() {
  if (formatModifie.value && !(await enregistrerFormat())) return
  test.value = true
  try {
    const { data } = await api.post('/etiquettes/test')
    await imprimerFluxEtiquettes(data.donnees, choixImprimante())
    store.dispatch('notifications/succes', 'Étiquette de test envoyée.')
  } catch (e) {
    if (e.response) store.dispatch('notifications/erreurApi', e)
    else store.dispatch('notifications/erreur', e.message || 'Impression impossible.')
  } finally {
    test.value = false
  }
}
</script>

<style scoped>
.fiche {
  padding: 1.25rem 1.5rem;
  border: 1px solid var(--border);
  border-top: 4px solid var(--primary);
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}
.fiche-entete {
  display: flex;
  align-items: center;
  gap: 0.85rem;
}
.fiche-titre {
  flex: 1;
}
.fiche-entete h3 {
  margin: 0;
  color: var(--primary-dark);
}
.fiche-entete p {
  margin: 0.15rem 0 0;
  font-size: 0.85rem;
  color: var(--muted);
}
.fiche-icone {
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  border-radius: 12px;
  background: var(--primary-light);
  color: var(--primary-dark);
}
.aide {
  margin: 0;
  font-size: 0.8rem;
  color: var(--muted);
}
.bas {
  align-self: end;
}
.actions-fiche {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
}
.section {
  margin: 0 0 0.6rem;
  padding-bottom: 0.35rem;
  border-bottom: 1px solid var(--border);
  font-size: 0.8rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--primary);
}
.quatre-colonnes {
  grid-template-columns: repeat(4, 1fr);
}
.quatre-colonnes .double {
  grid-column: span 2;
}
@media (max-width: 1100px) {
  .quatre-colonnes {
    grid-template-columns: repeat(2, 1fr);
  }
}
.choix.deux {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.75rem;
}
.carte-choix {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding: 0.8rem 1rem;
  border: 2px solid var(--border);
  border-radius: 12px;
  cursor: pointer;
}
.carte-choix input {
  display: none;
}
.carte-choix small {
  color: var(--muted);
  font-weight: 400;
}
.carte-choix.actif {
  border-color: var(--primary);
  background: var(--primary-light);
}
.erreur {
  color: var(--danger);
  font-weight: 600;
  margin: 0;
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
.apercu {
  background: var(--ciel-pale);
  border: 1px solid var(--bord);
  padding: 14px;
  border-radius: 8px;
  overflow: auto;
  display: flex;
  justify-content: center;
}
.reglage {
  font-size: 0.87rem;
  color: var(--gris);
}
.reglage summary {
  cursor: pointer;
  color: var(--primary);
  font-weight: 600;
}
</style>
