/* ==========================================================
   Inventaire des dispositifs médicaux - logique de l'application
   Données : localStorage (navigateur). Session : sessionStorage.
   Connexion : simulée dans le navigateur (démonstration).
   ========================================================== */

// ---------- 1. Comptes et droits ----------
const COMPTES = {
  responsable: { mdp: "resp123", nom: "Responsable biomédical", role: "responsable" },
  technicien: { mdp: "tech123", nom: "Technicien biomédical", role: "technicien" },
  service: { mdp: "service123", nom: "Personnel du service", role: "service" }
};
const DROITS = {
  responsable: "ajouter, modifier, supprimer",
  technicien: "rechercher et changer l'état",
  service: "consulter"
};

// ---------- 2. Données ----------
const CLE_DONNEES = "equipements";
const CLE_SESSION = "utilisateur";
const CLASSES_ETAT = {
  "En service": "en-service",
  "En panne": "en-panne",
  "En maintenance": "en-maintenance"
};
const DEPART = [
  { id: 1, nom: "Moniteur patient 01", type: "Moniteur", marque: "Philips", modele: "MX450", serie: "SN-100245", service: "Réanimation", etat: "En service" },
  { id: 2, nom: "Pompe à perfusion 07", type: "Pompe", marque: "B. Braun", modele: "Infusomat", serie: "SN-208831", service: "Urgences", etat: "En panne" },
  { id: 3, nom: "Défibrillateur 03", type: "Défibrillateur", marque: "Zoll", modele: "R Series", serie: "SN-331920", service: "Cardiologie", etat: "En maintenance" },
  { id: 4, nom: "Échographe 02", type: "Échographe", marque: "GE Healthcare", modele: "Vivid T8", serie: "SN-447105", service: "Radiologie", etat: "En service" }
];

function lireDonnees() {
  try {
    const d = JSON.parse(localStorage.getItem(CLE_DONNEES));
    if (Array.isArray(d)) return d;
  } catch (err) { /* stockage vide ou indisponible */ }
  return DEPART.map((e) => ({ ...e }));
}
function sauver() {
  try { localStorage.setItem(CLE_DONNEES, JSON.stringify(equipements)); } catch (err) { /* ignoré */ }
}

// ---------- 3. Outils ----------
const $ = (s) => document.querySelector(s);
const esc = (t) =>
  String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const formRecherche = $("#recherche form");
const formAjout = $("#ajout form");
const tbody = $("#liste tbody");

let equipements = lireDonnees();
let enModif = null; // id de l'équipement en cours de modification
let user = null; // utilisateur connecté

try {
  const l = sessionStorage.getItem(CLE_SESSION);
  if (l && Object.prototype.hasOwnProperty.call(COMPTES, l)) user = { login: l, ...COMPTES[l] };
} catch (err) { /* ignoré */ }

function message(texte, erreur) {
  $("#msg-form").textContent = erreur ? texte : "";
  $("#msg-liste").textContent = erreur ? "" : texte || "";
}

// ---------- 4. Droits selon le rôle ----------
const peutModifier = () => user && (user.role === "responsable" || user.role === "technicien");
const peutSupprimer = () => user && user.role === "responsable";

// ---------- 5. Affichage du tableau (avec filtres) ----------
function ligne(e) {
  let actions = `<a href="#" class="lien" data-act="details" data-id="${e.id}">Détails</a>`;
  if (peutModifier()) actions += `<a href="#ajout" class="lien" data-act="modifier" data-id="${e.id}">Modifier</a>`;
  if (peutSupprimer()) actions += `<a href="#" class="lien danger" data-act="supprimer" data-id="${e.id}">Supprimer</a>`;
  return `<tr>
    <td>${esc(e.nom)}</td><td>${esc(e.type)}</td><td>${esc(e.marque)}</td><td>${esc(e.modele)}</td>
    <td>${esc(e.serie)}</td><td>${esc(e.service)}</td>
    <td><span class="etat ${CLASSES_ETAT[e.etat] || ""}">${esc(e.etat)}</span></td>
    <td>${actions}</td></tr>`;
}

function afficher() {
  const nom = $("#r-nom").value.trim().toLowerCase();
  const type = $("#r-type").value;
  const service = $("#r-service").value;
  const etat = $("#r-etat").value;

  const liste = equipements.filter(
    (e) =>
      e.nom.toLowerCase().includes(nom) &&
      (type === "" || e.type === type) &&
      (service === "" || e.service === service) &&
      (etat === "" || e.etat === etat)
  );

  tbody.innerHTML = liste.length
    ? liste.map(ligne).join("")
    : '<tr><td colspan="8">Aucun équipement trouvé.</td></tr>';
  $("#compte").textContent = `${liste.length} équipement(s) affiché(s) sur ${equipements.length}`;
}

// Recherche : au clic sur "Rechercher", à la saisie et sur "Effacer"
formRecherche.addEventListener("submit", (ev) => { ev.preventDefault(); afficher(); });
formRecherche.addEventListener("input", afficher);
formRecherche.addEventListener("reset", () => setTimeout(afficher, 0));

// ---------- 6. Formulaire ajout / modification ----------
function majFormulaire() {
  if (!user) return;
  const visible = user.role === "responsable" || (user.role === "technicien" && enModif !== null);
  $("#ajout").hidden = !visible;
  $("#lien-ajout").hidden = user.role !== "responsable";
  $("#titre-ajout").textContent = enModif === null ? "Ajouter un équipement" : "Modifier un équipement";
}

function demarrerModif(e) {
  enModif = e.id;
  message("");
  const valeurs = { nom: e.nom, type: e.type, marque: e.marque, modele: e.modele, serie: e.serie, service: e.service, etat: e.etat };
  for (const k in valeurs) $("#" + k).value = valeurs[k];
  // Le technicien ne peut changer que l'état
  for (const c of formAjout.querySelectorAll("input, select")) {
    c.disabled = user.role === "technicien" && c.id !== "etat";
  }
  majFormulaire();
  $("#ajout").scrollIntoView({ behavior: "smooth" });
}

formAjout.addEventListener("submit", (ev) => {
  ev.preventDefault();
  message("");
  if (!user || user.role === "service") return;
  if (enModif === null && user.role !== "responsable") return;

  const d = {
    nom: $("#nom").value.trim(),
    type: $("#type").value,
    marque: $("#marque").value.trim(),
    modele: $("#modele").value.trim(),
    serie: $("#serie").value.trim(),
    service: $("#service").value,
    etat: $("#etat").value
  };

  // Numéro de série unique
  const doublon = equipements.some((x) => x.id !== enModif && x.serie.toLowerCase() === d.serie.toLowerCase());
  if (doublon) {
    message(`Le numéro de série « ${d.serie} » existe déjà : enregistrement refusé.`, true);
    return;
  }

  if (enModif === null) {
    const id = Math.max(0, ...equipements.map((x) => x.id)) + 1;
    equipements.push({ id, ...d });
    message("Équipement ajouté.");
  } else {
    const cible = equipements.find((x) => x.id === enModif);
    if (cible) {
      if (user.role === "technicien") cible.etat = d.etat;
      else Object.assign(cible, d);
    }
    message("Équipement modifié.");
  }
  sauver();
  formAjout.reset(); // appelle aussi l'écouteur "reset" ci-dessous
  afficher();
});

// "Annuler" ou fin d'enregistrement : on sort du mode modification
formAjout.addEventListener("reset", () => {
  enModif = null;
  for (const c of formAjout.querySelectorAll("input, select")) c.disabled = false;
  majFormulaire();
});

// ---------- 7. Actions du tableau ----------
function voirFiche(e) {
  $("#fiche-contenu").innerHTML = `<dl class="fiche-liste">
    <dt>Nom</dt><dd>${esc(e.nom)}</dd>
    <dt>Type</dt><dd>${esc(e.type)}</dd>
    <dt>Marque</dt><dd>${esc(e.marque) || "-"}</dd>
    <dt>Modèle</dt><dd>${esc(e.modele) || "-"}</dd>
    <dt>Numéro de série</dt><dd>${esc(e.serie)}</dd>
    <dt>Service</dt><dd>${esc(e.service)}</dd>
    <dt>État</dt><dd><span class="etat ${CLASSES_ETAT[e.etat] || ""}">${esc(e.etat)}</span></dd></dl>`;
  $("#fiche").hidden = false;
  $("#fiche").scrollIntoView({ behavior: "smooth" });
}
$("#btn-fermer").addEventListener("click", () => { $("#fiche").hidden = true; });

tbody.addEventListener("click", (ev) => {
  const a = ev.target.closest("a[data-act]");
  if (!a) return;
  ev.preventDefault();
  const e = equipements.find((x) => x.id === Number(a.dataset.id));
  if (!e) return;

  if (a.dataset.act === "details") voirFiche(e);
  if (a.dataset.act === "modifier" && peutModifier()) demarrerModif(e);
  if (a.dataset.act === "supprimer" && peutSupprimer()) {
    if (confirm(`Supprimer « ${e.nom} » ?`)) {
      equipements = equipements.filter((x) => x.id !== e.id);
      sauver();
      if (enModif === e.id) formAjout.reset();
      $("#fiche").hidden = true;
      message("Équipement supprimé.");
      afficher();
    }
  }
});

// ---------- 8. Connexion / déconnexion ----------
function ecran() {
  const connecte = user !== null;
  $("#zone-login").hidden = connecte;
  $("#contenu").hidden = !connecte;
  $("#barre").hidden = !connecte;
  if (!connecte) return;
  $("#utilisateur").textContent = `Connecté : ${user.nom} (droits : ${DROITS[user.role]})`;
  $("#fiche").hidden = true;
  message("");
  majFormulaire();
  afficher();
}

$("#form-login").addEventListener("submit", (ev) => {
  ev.preventDefault();
  const l = $("#login").value.trim().toLowerCase();
  const compte = Object.prototype.hasOwnProperty.call(COMPTES, l) ? COMPTES[l] : null;
  if (!compte || compte.mdp !== $("#mdp").value) {
    $("#err-login").textContent = "Identifiant ou mot de passe incorrect.";
    return;
  }
  user = { login: l, ...compte };
  try { sessionStorage.setItem(CLE_SESSION, l); } catch (err) { /* ignoré */ }
  $("#form-login").reset();
  $("#err-login").textContent = "";
  ecran();
});

$("#btn-deco").addEventListener("click", () => {
  user = null;
  try { sessionStorage.removeItem(CLE_SESSION); } catch (err) { /* ignoré */ }
  formAjout.reset();
  formRecherche.reset();
  ecran();
  window.scrollTo(0, 0);
});

// ---------- 9. Démarrage ----------
sauver(); // enregistre les 4 équipements de départ au premier lancement
ecran();
