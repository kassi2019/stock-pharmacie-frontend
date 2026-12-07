<!--
  =============================================================================
  PAIE — FENÊTRE « PARAMÈTRES » : libellés des primes et retenues
  =============================================================================
  Chaque libellé est rattaché à UN seul type (Prime / indemnité ou Retenue) et
  n'est proposé que pour ce type dans les bulletins. Un libellé désactivé n'est
  plus proposé. Les bulletins déjà enregistrés ne changent jamais.
  Droits (Utilisateurs > Profils & droits, ligne « Paramètres de la paie ») :
  VOIR = consulter la liste ; MODIFIER = ajouter, modifier, désactiver, supprimer.
  Événements : @fermer, @modifie (la liste a changé : la page la relit)
  =============================================================================
-->
<template>
  <FenetreModale titre="Paramètres de la paie — primes et retenues" tres-large @fermer="emit('fermer')">
    <p class="note">
      Rattachez chaque libellé à son type : il ne sera proposé que pour ce type dans les bulletins.
      Les bulletins déjà enregistrés ne changent pas.
    </p>

    <form v-if="peutModifier" class="formulaire" @submit.prevent="enregistrer">
      <div class="champ-type">
        <label class="obligatoire">Type</label>
        <select v-model="form.type">
          <option v-for="(t, code) in TYPES_LIGNE" :key="code" :value="code">{{ t.libelle }}</option>
        </select>
      </div>
      <div class="champ-nom">
        <label class="obligatoire">{{ form.id ? 'Modifier le libellé' : 'Nouveau libellé' }}</label>
        <input ref="champLibelle" v-model="form.libelle" class="maj" maxlength="100" placeholder="ex. PRIME DE RISQUE" />
      </div>
      <div class="boutons">
        <button type="submit" :disabled="envoi || !form.libelle.trim()">{{ form.id ? 'Enregistrer' : '+ Ajouter' }}</button>
        <button v-if="form.id" type="button" class="bouton-secondaire" @click="reinitialiser">Annuler</button>
      </div>
    </form>

    <p v-if="chargement" class="tableau-vide">Chargement…</p>
    <div v-else class="colonnes">
      <section v-for="(t, code) in TYPES_LIGNE" :key="code">
        <h4>
          <span class="badge" :class="t.badge">{{ t.libelle }}</span>
          <small>{{ parType[code].length }} libellé(s)</small>
        </h4>
        <p v-if="!parType[code].length" class="vide">Aucun libellé.</p>
        <ul v-else class="liste">
          <li v-for="l in parType[code]" :key="l.id" :class="{ inactif: !l.actif, 'en-cours': l.id === form.id }">
            <span class="nom">
              {{ l.libelle }}
              <span v-if="!l.actif" class="badge badge-gris">Inactif</span>
            </span>
            <template v-if="peutModifier">
              <button class="bouton-lien" title="Modifier le libellé ou son type" :disabled="envoi" @click="modifier(l)">Modifier</button>
              <button class="bouton-lien" :disabled="envoi" @click="basculer(l)">{{ l.actif ? 'Désactiver' : 'Réactiver' }}</button>
              <button class="bouton-lien danger" :disabled="envoi" @click="supprimer(l)">Supprimer</button>
            </template>
          </li>
        </ul>
      </section>
    </div>

    <template #pied>
      <button class="bouton-secondaire" @click="emit('fermer')">Fermer</button>
    </template>
  </FenetreModale>
</template>

<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { useStore } from 'vuex'
import FenetreModale from '@/components/FenetreModale.vue'
import { confirmer } from '@/utils/alertes'
import { TYPES_LIGNE, creerLibelle, listerLibelles, modifierLibelle, supprimerLibelle } from '@/api/paie'

const emit = defineEmits(['fermer', 'modifie'])
const store = useStore()
const peutModifier = computed(() => store.getters['auth/peutModifier']('paieParametres'))

const libelles = ref([])
const chargement = ref(false)
const envoi = ref(false)
const champLibelle = ref(null)
const form = ref({ id: null, type: 'PRIME', libelle: '' })

const parType = computed(() =>
  Object.fromEntries(Object.keys(TYPES_LIGNE).map((code) => [code, libelles.value.filter((l) => l.type === code)])),
)

async function charger() {
  chargement.value = true
  try {
    libelles.value = await listerLibelles()
  } catch (e) {
    store.dispatch('notifications/erreurApi', e)
  } finally {
    chargement.value = false
  }
}
onMounted(charger)

/** Vide le formulaire ; le type reste choisi pour enchaîner les ajouts. */
function reinitialiser() {
  form.value = { id: null, type: form.value.type, libelle: '' }
}
function modifier(l) {
  form.value = { id: l.id, type: l.type, libelle: l.libelle }
  nextTick(() => champLibelle.value?.focus())
}

async function executer(appel, message) {
  envoi.value = true
  try {
    await appel()
    store.dispatch('notifications/succes', message)
    await charger()
    emit('modifie', libelles.value)
    return true
  } catch (e) {
    store.dispatch('notifications/erreurApi', e)
    return false
  } finally {
    envoi.value = false
  }
}

async function enregistrer() {
  const { id, type } = form.value
  const libelle = form.value.libelle.trim()
  if (!libelle) return
  const ok = await executer(
    () => (id ? modifierLibelle(id, { libelle, type }) : creerLibelle({ libelle, type })),
    id ? 'Libellé modifié.' : 'Libellé ajouté.',
  )
  if (!ok) return
  reinitialiser()
  nextTick(() => champLibelle.value?.focus())
}
function basculer(l) {
  return executer(() => modifierLibelle(l.id, { actif: !l.actif }), l.actif ? 'Libellé désactivé.' : 'Libellé réactivé.')
}
async function supprimer(l) {
  const ok = await confirmer({
    titre: 'Supprimer ce libellé ?',
    texte: `« ${l.libelle} » ne sera plus proposé. Les bulletins qui l'utilisent déjà le gardent.`,
    boutonConfirmer: 'Oui, supprimer',
    danger: true,
  })
  if (!ok) return
  const fait = await executer(() => supprimerLibelle(l.id), 'Libellé supprimé.')
  if (fait && form.value.id === l.id) reinitialiser()
}
</script>

<style scoped>
.note { margin: 0 0 0.9rem; color: var(--muted); font-size: 0.88rem; }
.formulaire {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 0.7rem;
  padding: 0.8rem 1rem;
  border-radius: 10px;
  background: var(--primary-light);
}
.champ-type { flex: 0 1 210px; }
.champ-nom { flex: 1 1 260px; }
.boutons { display: flex; gap: 0.5rem; }
.colonnes {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 1.1rem;
  margin-top: 1rem;
}
.colonnes h4 { display: flex; align-items: center; gap: 0.5rem; margin: 0 0 0.5rem; }
.colonnes h4 small { color: var(--muted); font-weight: 500; }
.vide { color: var(--muted); margin: 0; }
.liste { margin: 0; padding: 0; list-style: none; }
.liste li {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.4rem 0.5rem;
  border-bottom: 1px solid var(--border);
}
.liste .nom { flex: 1; min-width: 0; font-size: 0.88rem; font-weight: 600; overflow-wrap: break-word; }
.liste .bouton-lien { flex-shrink: 0; font-size: 0.8rem; white-space: nowrap; }
.liste .inactif .nom { color: var(--muted); }
.liste .en-cours { background: #fffbeb; }
</style>
