import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {
  getFirestore,
  collection,
  getDocs,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  doc
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-storage.js";

const firebaseConfig = {
  apiKey: "AIzaSyAWYklROzgUaUvP3tJf-8S1x95aJ-MT49E",
  authDomain: "birkenet-lager.firebaseapp.com",
  projectId: "birkenet-lager",
  storageBucket: "birkenet-lager.firebasestorage.app",
  messagingSenderId: "530753705181",
  appId: "1:530753705181:web:e19e9b7e96b0a1ea57f734"
};

// Keep this in sync with your Firestore & Storage Security Rules
const ALLOWED_EMAILS = [
  "nicolai.birkemose@birkenet.dk",
  "shara.elhami@gmail.com"
];

// Translations
const I18N = {
  da: {
    pageTitle: "birkenet.dk – Lager & Urtepotteskjulere",
    subtitle: "Privat lageroversigt · Urtepotteskjulere",
    brandSub: "Lager / Urtepotteskjulere",
    loginGoogle: "Log ind med Google",
    logout: "Log ud",
    accessDenied: (email) => `Adgang nægtet for ${email}.`,
    searchLabel: "Søg",
    searchPlaceholder: "Navn, placering, materiale eller noter...",
    materialLabel: "Materiale",
    all: "Alle",
    matCeramic: "Keramik",
    matClay: "Ler (Terrakotta)",
    matPlastic: "Plast",
    matGlass: "Glas",
    matConcrete: "Beton",
    matMetal: "Metal",
    matOther: "Andet",
    drainageLabel: "Drænhul",
    yes: "Ja",
    no: "Nej",
    locationLabel: "Placering",
    locationFilterPlaceholder: "F.eks. Kælder...",
    innerDiameterLabel: "Indre diameter (cm)",
    innerDiameterReq: "Indre diameter (cm) *",
    outerDiameterLabel: "Ydre diameter (cm)",
    heightLabel: "Højde (cm)",
    heightReq: "Højde (cm) *",
    min: "Min",
    max: "Max",
    resetFilters: "Nulstil filtre",
    addPot: "+ Tilføj urtepotteskjuler",
    countText: (shown, total) => `Viser ${shown} af ${total} urtepotteskjulere`,
    noPhoto: "Intet foto",
    innerShort: "Indv. Ø",
    outerShort: "ydre",
    heightShort: "H",
    noLocation: "Ingen placering",
    modalAdd: "Tilføj urtepotteskjuler",
    modalEdit: "Redigér urtepotteskjuler",
    nameLabel: "Navn *",
    namePlaceholder: "F.eks. Hvid rillet keramikskjuler",
    locationPlaceholder: "F.eks. Kælder - Reol B - Kasse 2",
    hasDrainage: "Har drænhul i bunden",
    notesLabel: "Beskrivelse / noter (valgfri)",
    notesPlaceholder: "F.eks. Lille skår i bunden, passer til zink-underskål, købt i Silvan...",
    photoLabel: "Foto",
    photoHint: "Billedet komprimeres automatisk i browseren før upload.",
    delete: "Slet",
    cancel: "Annuller",
    save: "Gem",
    saving: "Gemmer...",
    confirmDelete: (name) => `Slet "${name}"?`
  },
  en: {
    pageTitle: "birkenet.dk – Storage & Plant Pots",
    subtitle: "Private storage inventory · Plant pots",
    brandSub: "Storage / Plant pots",
    loginGoogle: "Sign in with Google",
    logout: "Sign out",
    accessDenied: (email) => `Access denied for ${email}.`,
    searchLabel: "Search",
    searchPlaceholder: "Name, location, material or notes...",
    materialLabel: "Material",
    all: "All",
    matCeramic: "Ceramic",
    matClay: "Clay (Terracotta)",
    matPlastic: "Plastic",
    matGlass: "Glass",
    matConcrete: "Concrete",
    matMetal: "Metal",
    matOther: "Other",
    drainageLabel: "Drainage hole",
    yes: "Yes",
    no: "No",
    locationLabel: "Location",
    locationFilterPlaceholder: "e.g. Basement...",
    innerDiameterLabel: "Inner diameter (cm)",
    innerDiameterReq: "Inner diameter (cm) *",
    outerDiameterLabel: "Outer diameter (cm)",
    heightLabel: "Height (cm)",
    heightReq: "Height (cm) *",
    min: "Min",
    max: "Max",
    resetFilters: "Reset filters",
    addPot: "+ Add plant pot",
    countText: (shown, total) => `Showing ${shown} of ${total} plant pots`,
    noPhoto: "No photo",
    innerShort: "Inner Ø",
    outerShort: "outer",
    heightShort: "H",
    noLocation: "No location",
    modalAdd: "Add plant pot",
    modalEdit: "Edit plant pot",
    nameLabel: "Name *",
    namePlaceholder: "e.g. White ribbed ceramic pot",
    locationPlaceholder: "e.g. Basement - Shelf B - Box 2",
    hasDrainage: "Has drainage hole",
    notesLabel: "Description / notes (optional)",
    notesPlaceholder: "e.g. Small chip at the bottom, fits zinc saucer...",
    photoLabel: "Photo",
    photoHint: "The image is automatically compressed in the browser before upload.",
    delete: "Delete",
    cancel: "Cancel",
    save: "Save",
    saving: "Saving...",
    confirmDelete: (name) => `Delete "${name}"?`
  }
};

const MATERIAL_KEYS = {
  Keramik: "matCeramic",
  Ler: "matClay",
  Plast: "matPlastic",
  Glas: "matGlass",
  Beton: "matConcrete",
  Metal: "matMetal",
  Andet: "matOther"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

let currentLang = localStorage.getItem("preferredLang") || "da";
let currentUser = null;
let allItems = [];
let editingItem = null;

// DOM refs
const loginView = document.getElementById("login-view");
const appView = document.getElementById("app-view");
const loginError = document.getElementById("login-error");
const userEmailEl = document.getElementById("user-email");
const grid = document.getElementById("grid");
const countBar = document.getElementById("count-bar");
const modal = document.getElementById("item-modal");
const form = document.getElementById("item-form");
const btnDelete = document.getElementById("btn-delete");
const langSelect = document.getElementById("lang-select");
const langSelectLogin = document.getElementById("lang-select-login");

function t(key, ...args) {
  const val = I18N[currentLang]?.[key] ?? I18N.da[key] ?? key;
  return typeof val === "function" ? val(...args) : val;
}

function applyLanguage(lang) {
  currentLang = I18N[lang] ? lang : "da";
  localStorage.setItem("preferredLang", currentLang);
  document.documentElement.lang = currentLang;
  document.title = t("pageTitle");

  langSelect.value = currentLang;
  langSelectLogin.value = currentLang;

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    el.placeholder = t(el.dataset.i18nPlaceholder);
  });

  if (modal.open) {
    document.getElementById("modal-title").textContent = editingItem ? t("modalEdit") : t("modalAdd");
  }
  renderFiltered();
}

async function setLanguage(lang, persistToDb = true) {
  applyLanguage(lang);
  if (persistToDb && currentUser) {
    try {
      await setDoc(doc(db, "users", currentUser.uid), { lang: currentLang }, { merge: true });
    } catch (_) {}
  }
}

langSelect.addEventListener("change", (e) => setLanguage(e.target.value, true));
langSelectLogin.addEventListener("change", (e) => setLanguage(e.target.value, false));

// Apply initial language before login
applyLanguage(currentLang);

// Auth
document.getElementById("btn-google").addEventListener("click", async () => {
  loginError.classList.add("hidden");
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (err) {
    if (err.code === "auth/popup-closed-by-user" || err.code === "auth/cancelled-popup-request") return;
    console.error(err);
    loginError.textContent = `${err.code || "error"}: ${err.message}`;
    loginError.classList.remove("hidden");
  }
});

document.getElementById("btn-logout").addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    currentUser = null;
    appView.classList.add("hidden");
    loginView.classList.remove("hidden");
    return;
  }

  if (!ALLOWED_EMAILS.includes(user.email)) {
    loginError.textContent = t("accessDenied", user.email);
    loginError.classList.remove("hidden");
    await signOut(auth);
    return;
  }

  currentUser = user;
  userEmailEl.textContent = user.email;
  loginView.classList.add("hidden");
  appView.classList.remove("hidden");

  // Load saved language preference from Firestore
  try {
    const prefSnap = await getDoc(doc(db, "users", user.uid));
    if (prefSnap.exists() && prefSnap.data().lang) {
      applyLanguage(prefSnap.data().lang);
    }
  } catch (_) {}

  await loadItems();
});

// Load & Render
async function loadItems() {
  const snap = await getDocs(collection(db, "items"));
  allItems = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  allItems.sort((a, b) => (a.name || "").localeCompare(b.name || "", currentLang));
  renderFiltered();
}

function getFilters() {
  const num = (id) => {
    const v = document.getElementById(id).value;
    return v === "" ? null : parseFloat(v);
  };
  return {
    q: document.getElementById("f-search").value.trim().toLowerCase(),
    material: document.getElementById("f-material").value,
    drainage: document.getElementById("f-drainage").value,
    location: document.getElementById("f-location").value.trim().toLowerCase(),
    innerMin: num("f-inner-min"),
    innerMax: num("f-inner-max"),
    heightMin: num("f-height-min"),
    heightMax: num("f-height-max")
  };
}

function renderFiltered() {
  const f = getFilters();
  const filtered = allItems.filter((item) => {
    if (f.q) {
      const matLabel = MATERIAL_KEYS[item.material] ? t(MATERIAL_KEYS[item.material]) : item.material;
      const hay = [item.name, item.material, matLabel, item.location, item.notes]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(f.q)) return false;
    }
    if (f.material && item.material !== f.material) return false;
    if (f.drainage !== "" && String(Boolean(item.drainageHole)) !== f.drainage) return false;
    if (f.location && !(item.location || "").toLowerCase().includes(f.location)) return false;
    if (f.innerMin !== null && item.innerDiameterCm < f.innerMin) return false;
    if (f.innerMax !== null && item.innerDiameterCm > f.innerMax) return false;
    if (f.heightMin !== null && item.heightCm < f.heightMin) return false;
    if (f.heightMax !== null && item.heightCm > f.heightMax) return false;
    return true;
  });

  countBar.textContent = t("countText", filtered.length, allItems.length);
  grid.innerHTML = "";

  for (const item of filtered) {
    const card = document.createElement("article");
    card.className = "card";
    card.addEventListener("click", () => openModal(item));

    const imgHtml = item.photoUrl
      ? `<img src="${item.photoUrl}" alt="${escapeHtml(item.name)}" loading="lazy" />`
      : `<div class="card-placeholder">${t("noPhoto")}</div>`;

    const outerText = item.outerDiameterCm ? ` (${t("outerShort")}: ${item.outerDiameterCm} cm)` : "";
    const matText = MATERIAL_KEYS[item.material] ? t(MATERIAL_KEYS[item.material]) : (item.material || "");
    const notesHtml = item.notes
      ? `<div class="card-notes" title="${escapeHtml(item.notes)}">${escapeHtml(item.notes)}</div>`
      : "";

    card.innerHTML = `
      ${imgHtml}
      <div class="card-body">
        <h3 class="card-title">${escapeHtml(item.name)}</h3>
        <div class="card-dims">${t("innerShort")}: ${item.innerDiameterCm} cm${outerText} · ${t("heightShort")}: ${item.heightCm} cm</div>
        <div class="card-meta">${escapeHtml(matText)} · ${t("drainageLabel")}: ${item.drainageHole ? t("yes") : t("no")}</div>
        <div class="card-meta">${escapeHtml(item.location || t("noLocation"))}</div>
        ${notesHtml}
      </div>
    `;
    grid.appendChild(card);
  }
}

// Wire filter inputs
["f-search", "f-material", "f-drainage", "f-location", "f-inner-min", "f-inner-max", "f-height-min", "f-height-max"]
  .forEach((id) => document.getElementById(id).addEventListener("input", renderFiltered));

document.getElementById("btn-reset").addEventListener("click", () => {
  ["f-search", "f-material", "f-drainage", "f-location", "f-inner-min", "f-inner-max", "f-height-min", "f-height-max"]
    .forEach((id) => (document.getElementById(id).value = ""));
  renderFiltered();
});

// Modal logic
document.getElementById("btn-add").addEventListener("click", () => openModal(null));
document.getElementById("btn-cancel").addEventListener("click", () => modal.close());

function openModal(item) {
  editingItem = item;
  form.reset();
  document.getElementById("modal-title").textContent = item ? t("modalEdit") : t("modalAdd");
  document.getElementById("item-id").value = item?.id || "";
  document.getElementById("i-name").value = item?.name || "";
  document.getElementById("i-inner").value = item?.innerDiameterCm ?? "";
  document.getElementById("i-outer").value = item?.outerDiameterCm ?? "";
  document.getElementById("i-height").value = item?.heightCm ?? "";
  document.getElementById("i-material").value = item?.material || "Keramik";
  document.getElementById("i-location").value = item?.location || "";
  document.getElementById("i-drainage").checked = Boolean(item?.drainageHole);
  document.getElementById("i-notes").value = item?.notes || "";
  btnDelete.classList.toggle("hidden", !item);
  modal.showModal();
}

// Compress image in browser (max 1000px wide, WebP)
async function compressImage(file, maxWidth = 1000, quality = 0.8) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxWidth / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/webp", quality));
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const saveBtn = document.getElementById("btn-save");
  saveBtn.disabled = true;
  saveBtn.textContent = t("saving");

  try {
    const outerVal = document.getElementById("i-outer").value;
    const data = {
      category: "urtepotteskjuler",
      name: document.getElementById("i-name").value.trim(),
      innerDiameterCm: parseFloat(document.getElementById("i-inner").value),
      outerDiameterCm: outerVal === "" ? null : parseFloat(outerVal),
      heightCm: parseFloat(document.getElementById("i-height").value),
      material: document.getElementById("i-material").value,
      location: document.getElementById("i-location").value.trim(),
      drainageHole: document.getElementById("i-drainage").checked,
      notes: document.getElementById("i-notes").value.trim(),
      updatedAt: new Date().toISOString()
    };

    const fileInput = document.getElementById("i-photo");
    if (fileInput.files.length > 0) {
      const compressed = await compressImage(fileInput.files[0]);
      const photoPath = `items/${Date.now()}.webp`;
      const storageRef = ref(storage, photoPath);
      await uploadBytes(storageRef, compressed, { contentType: "image/webp" });
      data.photoUrl = await getDownloadURL(storageRef);
      data.photoPath = photoPath;
    }

    if (editingItem) {
      await updateDoc(doc(db, "items", editingItem.id), data);
    } else {
      await addDoc(collection(db, "items"), data);
    }

    modal.close();
    await loadItems();
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = t("save");
  }
});

btnDelete.addEventListener("click", async () => {
  if (!editingItem || !confirm(t("confirmDelete", editingItem.name))) return;
  if (editingItem.photoPath) {
    try { await deleteObject(ref(storage, editingItem.photoPath)); } catch (_) {}
  }
  await deleteDoc(doc(db, "items", editingItem.id));
  modal.close();
  await loadItems();
});

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}