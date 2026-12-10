<!--
  =============================================================================
  ONGLET « CAISSE ET PÉRIPHÉRIQUES »
  =============================================================================
  1. IMPRIMANTE DE TICKETS (propre à CE poste) : réglée dans l'agent d'impression
     installé sur le PC (utils/agentImpression.js). Branchements : imprimante
     Windows (USB…), réseau (Ethernet / Wi-Fi, port 9100), port COM (Bluetooth,
     série). Ticket de test avant d'enregistrer.
  2. CONTENU DU TICKET (commun à tous les postes, paramètres du serveur) :
     impression automatique, exemplaires, message ; aperçu en direct.
  ÉTIQUETTES CODE-BARRES (views/parametrage/SectionEtiquettes.vue) : imprimante des
     étiquettes de ce poste et format commun (même gestion que la clinique).
  3. DOUCHETTE : réglages à faire sur le scanner et zone de test (vitesse,
     touche Entrée, langue du clavier, médicament trouvé) ; case « Ce poste a une
     douchette » (propre au poste) qui retire les scans caméra / téléphone des formulaires.
  =============================================================================
-->
<template>
  <div class="peripheriques">
    <!-- ===================== 1. IMPRIMANTE DE TICKETS ===================== -->
    <section class="fiche">
      <header class="fiche-entete">
        <span class="fiche-icone"><Icone nom="imprimante" :taille="22" /></span>
        <div class="fiche-titre">
          <h3>Imprimante de tickets</h3>
          <p>Imprimante thermique 80 mm (YDH, Xprinter, Epson…) reliée à <strong>ce poste</strong> : USB, réseau, Bluetooth ou port série.</p>
        </div>
        <span v-if="!verification" class="badge" :class="agent ? 'badge-vert' : 'badge-rouge'">
          {{ agent ? `Agent connecté — poste ${agent.poste}` : 'Agent non détecté' }}
        </span>
      </header>

      <p v-if="verification" class="tableau-vide">Recherche de l'agent d'impression sur ce poste…</p>

      <!-- Agent absent : installation -->
      <div v-else-if="!agent" class="encadre">
        <strong>L'agent d'impression n'est pas installé (ou pas démarré) sur ce poste.</strong>
        <p>
          L'application est en ligne : pour imprimer sur l'imprimante branchée à ce PC, un petit programme doit y être installé.
        </p>
        <ol>
          <li>Téléchargez puis lancez l'installateur (Windows 10 / 11, aucun droit administrateur demandé).</li>
          <li>Une <strong>icône d'imprimante bleue</strong> apparaît près de l'horloge : l'agent démarre ensuite tout seul avec Windows.</li>
          <li>
            Revenez ici et cliquez « Vérifier à nouveau ». Si le navigateur demande l'accès
            <em>aux applications de cet appareil</em> ou <em>au réseau local</em>, répondez <strong>Autoriser</strong>.
          </li>
        </ol>
        <div class="actions-ligne">
          <a class="bouton-lien-plein" :href="LIEN_INSTALLATEUR" download>
            <Icone nom="telecharger" :taille="18" /> Télécharger l'agent d'impression
          </a>
          <button type="button" class="bouton-secondaire" @click="verifier">Vérifier à nouveau</button>
        </div>
        <small class="aide">Sans agent (tablette, téléphone…), le bouton « Ticket de caisse » d'une dispensation imprime par le navigateur.</small>
      </div>

      <!-- Agent présent : réglage de l'imprimante de ce poste -->
      <form v-else class="grille-formulaire trois-colonnes" @submit.prevent="enregistrerPoste">
        <h4 class="section pleine-largeur">Branchement de l'imprimante</h4>
        <div class="pleine-largeur choix">
          <label v-for="b in BRANCHEMENTS" :key="b.id" class="carte-choix" :class="{ actif: cfg.mode === b.id }">
            <input v-model="cfg.mode" type="radio" name="mode" :value="b.id" />
            <strong>{{ b.titre }}</strong>
            <small>{{ b.aide }}</small>
          </label>
        </div>

        <!-- Imprimante Windows -->
        <template v-if="cfg.mode === 'windows'">
          <div class="double">
            <label class="obligatoire">Imprimante</label>
            <ListeDeroulante v-model="cfg.imprimante" :options="peripheriques.windows" placeholder="— Choisir l'imprimante de tickets —" />
          </div>
          <div class="bas">
            <button type="button" class="bouton-secondaire" :disabled="chargementListes" @click="chargerListes">
              {{ chargementListes ? 'Recherche…' : 'Actualiser la liste' }}
            </button>
          </div>
          <p class="pleine-largeur aide">
            USB : installez d'abord le <strong>pilote</strong> fourni avec l'imprimante (YDH : souvent « POS-80C » ou « POS-80 Series ») ;
            elle apparaît alors dans cette liste. Une imprimante Bluetooth ou partagée installée dans Windows se choisit aussi ici.
          </p>
        </template>

        <!-- Réseau -->
        <template v-else-if="cfg.mode === 'reseau'">
          <div>
            <label class="obligatoire">Adresse IP</label>
            <input v-model.trim="cfg.adresseIp" placeholder="ex. 192.168.1.100" required pattern="[0-9a-zA-Z.\-]+" />
          </div>
          <div>
            <label>Port</label>
            <input v-model.number="cfg.portReseau" type="number" min="1" max="65535" />
          </div>
          <div></div>
          <p class="pleine-largeur aide">
            L'adresse IP est imprimée sur la <strong>page d'auto-test</strong> (imprimante éteinte : maintenir le bouton FEED en l'allumant).
            Le poste et l'imprimante doivent être sur le même réseau. Port habituel : 9100.
          </p>
        </template>

        <!-- Port COM : Bluetooth / série -->
        <template v-else>
          <div class="double">
            <label class="obligatoire">Port</label>
            <ListeDeroulante v-model="cfg.portCom" :options="peripheriques.ports" champ-valeur="port" champ-libelle="nom" placeholder="— Choisir le port COM —" />
          </div>
          <div>
            <label>Vitesse (bauds)</label>
            <ListeDeroulante v-model="cfg.vitesse" :options="VITESSES" :effacable="false" />
          </div>
          <div class="pleine-largeur ligne-aide">
            <p class="aide">
              <strong>Bluetooth</strong> : allumez l'imprimante, puis Windows > Paramètres > Bluetooth > Ajouter un appareil (code PIN
              habituel : 0000 ou 1234). Windows crée des ports « Lien série sur Bluetooth » : en cas de doute, essayez-les un par un avec
              « Imprimer un ticket de test ». <strong>Câble série / USB-série</strong> : vitesse indiquée sur la page d'auto-test (souvent 9600 ou 115200).
            </p>
            <button type="button" class="bouton-secondaire" :disabled="chargementListes" @click="chargerListes">
              {{ chargementListes ? 'Recherche…' : 'Actualiser la liste' }}
            </button>
          </div>
        </template>

        <h4 class="section pleine-largeur">Papier et caractères</h4>
        <div>
          <label>Largeur du papier</label>
          <ListeDeroulante v-model="cfg.largeur" :options="LARGEURS" :effacable="false" />
        </div>
        <div>
          <label>Accents (page de code)</label>
          <ListeDeroulante v-model="cfg.pageCode" :options="PAGES_CODE" :effacable="false" />
        </div>
        <div>
          <label>Couper le papier</label>
          <ListeDeroulante v-model="cfg.couper" :options="OUI_NON_BOOLEEN" :effacable="false" />
        </div>
        <div>
          <label>Avance avant la coupe (lignes)</label>
          <input v-model.number="cfg.lignesAvantCoupe" type="number" min="0" max="15" />
        </div>
        <p class="double aide bas">
          Accents mal imprimés (é → Ú, ‚…) ? Essayez l'autre page de code, puis « Sans accents » en dernier recours.
        </p>

        <div v-if="!imprimanteEnregistree(agent.configuration)" class="pleine-largeur encadre">
          <strong>Aucune imprimante n'est encore enregistrée pour ce poste.</strong>
          Le ticket de test utilise les réglages affichés, mais les tickets de dispensation utilisent les réglages
          <strong>enregistrés</strong> : cliquez « Enregistrer pour ce poste ».
        </div>

        <div class="pleine-largeur actions-fiche">
          <span v-if="posteModifie" class="aide">Réglages non enregistrés</span>
          <button type="button" class="bouton-secondaire" :disabled="test" @click="imprimerTest">
            {{ test ? 'Impression…' : 'Imprimer un ticket de test' }}
          </button>
          <button type="submit" :disabled="!posteModifie || enregistrementPoste">
            {{ enregistrementPoste ? 'Enregistrement…' : 'Enregistrer pour ce poste' }}
          </button>
        </div>
      </form>
    </section>

    <!-- ===================== 2. CONTENU DU TICKET ===================== -->
    <section class="fiche">
      <header class="fiche-entete">
        <span class="fiche-icone"><Icone nom="liste" :taille="22" /></span>
        <div class="fiche-titre">
          <h3>Ticket de caisse</h3>
          <p>Commun à tous les postes. L'en-tête reprend les « Informations de la pharmacie » (onglet Paramètres généraux).</p>
        </div>
      </header>

      <div class="ticket-colonnes">
        <form class="formulaire-ticket" @submit.prevent="enregistrerTicket">
          <div>
            <label>Impression automatique après chaque dispensation</label>
            <ListeDeroulante v-model="ticket.TICKET_IMPRESSION_AUTO" :options="OUI_NON" :effacable="false" :desactive="!estAdmin" />
            <small class="aide">Sur les postes équipés de l'agent. Sinon : bouton « Ticket de caisse » sur la fiche de la dispensation.</small>
          </div>
          <div>
            <label>Nombre d'exemplaires</label>
            <input v-model="ticket.TICKET_EXEMPLAIRES" type="number" min="1" max="5" :disabled="!estAdmin" />
          </div>
          <div>
            <label>Message en bas du ticket</label>
            <textarea v-model="ticket.TICKET_MESSAGE" rows="2" maxlength="300" :disabled="!estAdmin"></textarea>
          </div>
          <div v-if="estAdmin" class="actions-fiche">
            <span v-if="ticketModifie" class="aide">Modifications non enregistrées</span>
            <button type="submit" :disabled="!ticketModifie || enregistrementTicket">
              {{ enregistrementTicket ? 'Enregistrement…' : 'Enregistrer le ticket' }}
            </button>
          </div>
          <p v-else class="aide">Seul l'administrateur peut modifier le contenu du ticket.</p>
        </form>

        <div>
          <label class="titre-apercu">Aperçu ({{ colonnes }} caractères par ligne)</label>
          <div class="apercu-ticket" :style="{ width: `${colonnes * 0.62 + 2}em` }" v-html="apercu"></div>
        </div>
      </div>
    </section>

    <!-- ===================== ÉTIQUETTES CODE-BARRES ===================== -->
    <SectionEtiquettes :agent="agent" :peripheriques="peripheriques" @actualiser="chargerListes" />

    <!-- ===================== 3. DOUCHETTE ===================== -->
    <section class="fiche">
      <header class="fiche-entete">
        <span class="fiche-icone"><Icone nom="code-barre" :taille="22" /></span>
        <div class="fiche-titre">
          <h3>Douchette (scanner de codes-barres)</h3>
          <p>USB ou Bluetooth (ex. Inateck 1D/2D/QR) : elle se comporte comme un clavier, aucun programme à installer.</p>
        </div>
      </header>

      <div class="douchette-colonnes">
        <div>
          <h4 class="section">Réglages à faire sur la douchette</h4>
          <ol class="reglages-douchette">
            <li><strong>Connexion : mode HID</strong> (clavier), pas GATT ni SPP. Bluetooth : appairez-la dans Windows (ou avec son dongle USB).</li>
            <li><strong>Suffixe : Entrée</strong> (CR) — souvent le réglage d'usine.</li>
            <li><strong>Langue du clavier : Français (AZERTY)</strong>. En QWERTY, « 3400930000120 » arrive en « "'ààç"àààà&éà ».</li>
            <li>Préfixe : aucun. Mode de scan : manuel (gâchette).</li>
          </ol>
          <p class="aide">
            Ensuite, dans les écrans avec un champ code-barres (dispensation, réception, médicaments), un scan est reçu
            <strong>même si le curseur est dans un autre champ</strong>.
          </p>

          <div class="reglage-poste">
            <label class="case-a-cocher">
              <input type="checkbox" :checked="posteAvecDouchette" @change="definirPosteAvecDouchette($event.target.checked)" />
              <strong>Ce poste a une douchette</strong>
            </label>
            <small>
              Réglage propre à cet ordinateur (et à ce navigateur). Coché : les boutons « 📷 Scanner » (caméra) et
              « 📱 Scanner avec le téléphone » sont retirés des formulaires. La saisie du code au clavier reste possible.
              Sur téléphone et tablette, la caméra est toujours proposée.
            </small>
          </div>
        </div>

        <div>
          <h4 class="section">Tester la douchette</h4>
          <div class="zone-test" :class="{ recu: !!scans.length }">
            <Icone nom="code-barre" :taille="34" />
            <strong>Scannez une boîte maintenant</strong>
            <small>Pas besoin de cliquer : le scan est reconnu partout sur cette page.</small>
            <input
              v-model="saisieTest"
              class="champ-test"
              placeholder="Rien ne s'affiche ? Cliquez ici puis scannez"
              autocomplete="off"
              @keydown.enter.prevent="saisieLente"
            />
          </div>

          <ul class="resultats">
            <li v-for="s in scans" :key="s.id" class="resultat">
              <div class="resultat-entete">
                <span class="code grand-code">{{ s.code || '(vide)' }}</span>
                <span v-if="s.produit" class="badge badge-vert">{{ s.produit }}</span>
                <span v-else-if="s.produit === null" class="badge badge-orange">Code inconnu dans le catalogue</span>
                <span v-else class="badge badge-gris">Recherche…</span>
              </div>
              <ul class="verifications">
                <li v-if="s.brut !== s.code" class="neutre">Reçu tel quel : <span class="code">{{ s.brut }}</span></li>
                <li v-if="s.moyenne !== null" class="ok">✓ Douchette reconnue ({{ s.moyenne }} ms par caractère)</li>
                <li v-else class="alerte">⚠ Saisie lente : pas reconnue comme une douchette (mode HID ? scan trop lent ?)</li>
                <li v-if="s.entree" class="ok">✓ Touche Entrée envoyée après le code</li>
                <li v-else class="alerte">⚠ Pas de touche Entrée après le code : réglez le suffixe « Entrée (CR) » sur la douchette</li>
                <li v-if="s.mauvaisClavier" class="alerte">
                  ⚠ La douchette tape en QWERTY : réglez sa langue de clavier sur Français (AZERTY). L'application corrige les chiffres,
                  mais pas les lettres.
                </li>
                <li v-else class="ok">✓ Langue du clavier correcte</li>
              </ul>
            </li>
          </ul>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useStore } from 'vuex'
import Icone from '@/components/Icone.vue'
import ListeDeroulante from '@/components/ListeDeroulante.vue'
import SectionEtiquettes from './SectionEtiquettes.vue'
import api from '@/services/api'
import { listerParametres, modifierParametre } from '@/api/parametrage'
import { configurerAgent, etatAgent, imprimerOctets, LIEN_INSTALLATEUR, listerPeripheriques } from '@/utils/agentImpression'
import { versEscPos } from '@/utils/escpos'
import {
  chargerReglagesTicket,
  CLES_TICKET,
  colonnesPapier,
  DISPENSATION_EXEMPLE,
  imprimanteEnregistree,
  lignesTicketDispensation,
  lignesTicketTest,
  oublierReglagesTicket,
  versHtml,
} from '@/utils/ticket'
import { bip, clavierMalRegle, normaliserCode } from '@/utils/codeBarre'
import { definirPosteAvecDouchette, enregistrerRecepteur, observerScans, posteAvecDouchette } from '@/utils/douchette'

const store = useStore()
const estAdmin = computed(() => store.getters['auth/estAdmin'])
const erreur = (e) => store.dispatch('notifications/erreur', e?.message ?? String(e))

const BRANCHEMENTS = [
  { id: 'windows', titre: 'USB (imprimante Windows)', aide: 'Câble USB avec pilote installé, ou toute imprimante visible dans Windows' },
  { id: 'reseau', titre: 'Réseau (Ethernet / Wi-Fi)', aide: 'Imprimante branchée sur la box ou le switch, avec une adresse IP' },
  { id: 'serie', titre: 'Bluetooth / port série', aide: 'Bluetooth appairé dans Windows, câble série RS-232 ou USB-série (port COM)' },
]
const VITESSES = [9600, 19200, 38400, 57600, 115200].map((v) => ({ id: v, libelle: `${v}` }))
const LARGEURS = [
  { id: 80, libelle: '80 mm (42 caractères)' },
  { id: 58, libelle: '58 mm (32 caractères)' },
]
const PAGES_CODE = [
  { id: 'PC850', libelle: 'PC850 (recommandé, YDH / Xprinter)' },
  { id: 'WPC1252', libelle: 'Windows 1252 (Epson, Star…)' },
  { id: 'SANS_ACCENTS', libelle: 'Sans accents' },
]
const OUI_NON = [
  { id: 'true', libelle: 'Oui' },
  { id: 'false', libelle: 'Non' },
]
const OUI_NON_BOOLEEN = [
  { id: true, libelle: 'Oui' },
  { id: false, libelle: 'Non' },
]
const CHAMPS_POSTE = ['mode', 'imprimante', 'adresseIp', 'portReseau', 'portCom', 'vitesse', 'largeur', 'pageCode', 'couper', 'lignesAvantCoupe']

// ---------------------------------------------------------------------------
// 1. Agent et imprimante de ce poste
// ---------------------------------------------------------------------------
const agent = ref(null)
const verification = ref(true)
const cfg = reactive({})
const peripheriques = reactive({ windows: [], ports: [] })
const chargementListes = ref(false)
const enregistrementPoste = ref(false)
const test = ref(false)

const posteModifie = computed(() => !!agent.value && CHAMPS_POSTE.some((c) => cfg[c] !== agent.value.configuration[c]))

async function verifier() {
  verification.value = true
  agent.value = await etatAgent()
  verification.value = false
  if (agent.value) {
    Object.assign(cfg, agent.value.configuration)
    chargerListes()
  }
}

async function chargerListes() {
  chargementListes.value = true
  try {
    const l = await listerPeripheriques()
    peripheriques.windows = l.windows
    peripheriques.ports = l.ports.map((p) => ({ ...p, nom: p.nom === p.port ? p.port : p.nom }))
    // Première configuration : imprimante de tickets probable présélectionnée
    if (cfg.mode === 'windows' && !cfg.imprimante) {
      cfg.imprimante = l.windows.find((n) => /pos|ydh|xp-|thermal|receipt|80/i.test(n)) ?? ''
    }
  } catch (e) {
    erreur(e)
  } finally {
    chargementListes.value = false
  }
}

const reglagePoste = () => Object.fromEntries(CHAMPS_POSTE.map((c) => [c, cfg[c]]))

async function imprimerTest() {
  test.value = true
  try {
    const r = await reglagesApercu()
    const octets = versEscPos(lignesTicketTest(r, colonnesPapier(cfg.largeur), agent.value.poste), cfg)
    await imprimerOctets(octets, reglagePoste())
    store.dispatch('notifications/succes', posteModifie.value ? 'Ticket de test envoyé. Si tout est correct, enregistrez les réglages.' : 'Ticket de test envoyé.')
  } catch (e) {
    erreur(e)
  } finally {
    test.value = false
  }
}

async function enregistrerPoste() {
  enregistrementPoste.value = true
  try {
    const c = await configurerAgent(reglagePoste())
    agent.value = { ...agent.value, configuration: c }
    Object.assign(cfg, c)
    store.dispatch('notifications/succes', `Imprimante enregistrée pour le poste ${agent.value.poste}.`)
  } catch (e) {
    erreur(e)
  } finally {
    enregistrementPoste.value = false
  }
}

// ---------------------------------------------------------------------------
// 2. Contenu du ticket (paramètres du serveur) et aperçu
// ---------------------------------------------------------------------------
const parametres = ref([])
const ticket = reactive({})
const enregistrementTicket = ref(false)
const reglagesBase = ref(null)

const valeurEnregistree = (cle) => parametres.value.find((p) => p.cle === cle)?.valeur ?? ''
const ticketModifie = computed(() => CLES_TICKET.some((cle) => String(ticket[cle] ?? '') !== valeurEnregistree(cle)))

async function chargerTicket() {
  try {
    parametres.value = await listerParametres()
    for (const cle of CLES_TICKET) ticket[cle] = valeurEnregistree(cle)
    reglagesBase.value = await chargerReglagesTicket(true)
  } catch (e) {
    store.dispatch('notifications/erreurApi', e)
  }
}

/** Réglages du ticket avec les valeurs en cours de saisie (aperçu, ticket de test). */
async function reglagesApercu() {
  const base = reglagesBase.value ?? (await chargerReglagesTicket())
  return { ...base, message: String(ticket.TICKET_MESSAGE ?? '') }
}

const colonnes = computed(() => colonnesPapier(agent.value ? cfg.largeur : 80))
const apercu = computed(() =>
  reglagesBase.value
    ? versHtml(lignesTicketDispensation(DISPENSATION_EXEMPLE, { ...reglagesBase.value, message: String(ticket.TICKET_MESSAGE ?? '') }, colonnes.value))
    : '',
)

async function enregistrerTicket() {
  enregistrementTicket.value = true
  try {
    for (const cle of CLES_TICKET) {
      const valeur = String(ticket[cle] ?? '')
      if (valeur === valeurEnregistree(cle)) continue
      const misAJour = await modifierParametre(cle, valeur)
      const p = parametres.value.find((x) => x.cle === cle)
      if (p) p.valeur = misAJour.valeur
      ticket[cle] = misAJour.valeur
    }
    oublierReglagesTicket()
    reglagesBase.value = await chargerReglagesTicket(true)
    store.dispatch('notifications/succes', 'Réglages du ticket enregistrés.')
  } catch (e) {
    store.dispatch('notifications/erreurApi', e)
  } finally {
    enregistrementTicket.value = false
  }
}

// ---------------------------------------------------------------------------
// 3. Test de la douchette
// ---------------------------------------------------------------------------
const scans = ref([])
const saisieTest = ref('')
let numero = 0

async function ajouterScan({ brut, moyenne, entree }) {
  const s = reactive({ id: ++numero, brut, code: normaliserCode(brut), moyenne, entree, mauvaisClavier: clavierMalRegle(brut), produit: undefined })
  scans.value.unshift(s)
  scans.value.splice(5)
  saisieTest.value = ''
  if (!s.code) return
  try {
    const { data } = await api.get(`/produits/code-barre/${encodeURIComponent(s.code)}`)
    s.produit = data.produit.designation
    bip()
  } catch {
    s.produit = null
    bip(true)
  }
}

/** Entrée dans le champ de test sans rafale reconnue (frappe ou douchette lente). */
function saisieLente() {
  if (saisieTest.value.trim()) ajouterScan({ brut: saisieTest.value.trim(), moyenne: null, entree: true })
}

let arreterObservation = null
let retirerRecepteur = null
onMounted(() => {
  verifier()
  chargerTicket()
  arreterObservation = observerScans(ajouterScan)
  // Sur cette page, un scan ne doit rien écrire dans les autres champs (il est seulement analysé)
  retirerRecepteur = enregistrerRecepteur(() => {})
})
onBeforeUnmount(() => {
  arreterObservation?.()
  retirerRecepteur?.()
})
</script>

<style scoped>
.peripheriques {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}
.fiche {
  padding: 1.25rem 1.5rem;
  border: 1px solid var(--border);
  border-top: 4px solid var(--primary);
  border-radius: 14px;
}
.fiche-entete {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  margin-bottom: 0.75rem;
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

/* Installation de l'agent */
.encadre {
  padding: 1rem 1.25rem;
  border-radius: 12px;
  background: var(--primary-light);
  color: var(--texte-sur-fond);
}
.encadre p,
.encadre ol {
  margin: 0.5rem 0;
}
.encadre li {
  margin: 0.25rem 0;
}
.actions-ligne {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin: 0.85rem 0 0.5rem;
}
.bouton-lien-plein {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.6rem 1.1rem;
  border-radius: 10px;
  background: var(--primary);
  color: #fff;
  font-weight: 600;
  text-decoration: none;
}
.bouton-lien-plein:hover {
  background: var(--primary-dark);
}

/* Choix du branchement */
.choix {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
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
.ligne-aide {
  display: flex;
  gap: 1rem;
  align-items: flex-start;
}
.ligne-aide .aide {
  flex: 1;
}

/* Ticket */
.ticket-colonnes {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 1.5rem;
  align-items: start;
}
.formulaire-ticket {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}
.formulaire-ticket textarea {
  width: 100%;
  resize: vertical;
}
.titre-apercu {
  display: block;
  margin-bottom: 0.4rem;
}
.apercu-ticket {
  max-width: 100%;
  overflow-x: auto;
  padding: 1rem 0.75rem 1.5rem;
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 4px;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.08);
  font: 12px/1.3 'Courier New', monospace;
  color: #111;
}
.apercu-ticket :deep(.l) {
  white-space: pre;
}
.apercu-ticket :deep(.a-c) {
  text-align: center;
}
.apercu-ticket :deep(.a-d) {
  text-align: right;
}
.apercu-ticket :deep(.gras) {
  font-weight: 700;
}
.apercu-ticket :deep(.grand) {
  font-size: 1.3em;
}

/* Douchette */
.reglage-poste {
  margin-top: 1rem;
  padding: 0.75rem 1rem;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: #f3fbff;
}
.reglage-poste small {
  display: block;
  margin-top: 0.35rem;
  color: var(--muted);
}
.douchette-colonnes {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.5rem;
}
.reglages-douchette {
  margin: 0 0 0.75rem;
  padding-left: 1.2rem;
}
.reglages-douchette li {
  margin: 0.35rem 0;
}
.zone-test {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  padding: 1.25rem;
  border: 2px dashed var(--primary);
  border-radius: 14px;
  color: var(--primary-dark);
  text-align: center;
}
.zone-test small {
  color: var(--muted);
}
.zone-test.recu {
  background: #f3fbff;
}
.champ-test {
  width: 100%;
  max-width: 340px;
  margin-top: 0.4rem;
  text-align: center;
}
.resultats {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  margin: 0.85rem 0 0;
  padding: 0;
  list-style: none;
}
.resultat {
  padding: 0.7rem 0.9rem;
  border: 1px solid var(--border);
  border-radius: 10px;
}
.resultat:first-child {
  border-color: var(--primary);
}
.resultat-entete {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
}
.grand-code {
  font-size: 1.05rem;
  font-weight: 700;
}
.verifications {
  margin: 0.45rem 0 0;
  padding: 0;
  list-style: none;
  font-size: 0.83rem;
}
.verifications .ok {
  color: #15803d;
}
.verifications .alerte {
  color: #b35c00;
}
.verifications .neutre {
  color: var(--muted);
}

@media (max-width: 900px) {
  .choix,
  .ticket-colonnes,
  .douchette-colonnes {
    grid-template-columns: 1fr;
  }
}
</style>
