import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  OAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {
  getFirestore,
  collection,
  getDocs,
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

// 1. Replace with your own config from Firebase Console
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT",
  storageBucket: "YOUR_PROJECT.firebasestorage.app",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

// 2. Keep this in sync with your Firestore & Storage Security Rules
const ALLOWED_EMAILS = [
  "nicolai.birkemose@birkenet.dk",
  "shara.elhami@gmail.com"
];

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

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

// Auth buttons
document.getElementById("btn-google").addEventListener("click", async () => {
  loginError.classList.add("hidden");
  await signInWithPopup(auth, new GoogleAuthProvider());
});

document.getElementById("btn-microsoft").addEventListener("click", async () => {
  loginError.classList.add("hidden");
  const provider = new OAuthProvider("microsoft.com");
  await signInWithPopup(auth, provider);
});

document.getElementById("btn-logout").addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    appView.classList.add("hidden");
    loginView.classList.remove("hidden");
    return;
  }

  if (!ALLOWED_EMAILS.includes(user.email)) {
    loginError.textContent = `Adgang nægtet for ${user.email}.`;
    loginError.classList.remove("hidden");
    await signOut(auth);
    return;
  }

  userEmailEl.textContent = user.email;
  loginView.classList.add("hidden");
  appView.classList.remove("hidden");
  await loadItems();
});

// Load & Render
async function loadItems() {
  const snap = await getDocs(collection(db, "items"));
  allItems = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  allItems.sort((a, b) => (a.name || "").localeCompare(b.name || "", "da"));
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
      const hay = [item.name, item.material, item.location, item.notes]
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

  countBar.textContent = `Viser ${filtered.length} af ${allItems.length} urtepotteskjulere`;
  grid.innerHTML = "";

  for (const item of filtered) {
    const card = document.createElement("article");
    card.className = "card";
    card.addEventListener("click", () => openModal(item));

    const imgHtml = item.photoUrl
      ? `<img src="${item.photoUrl}" alt="${escapeHtml(item.name)}" loading="lazy" />`
      : `<div class="card-placeholder">Intet foto</div>`;

    const outerText = item.outerDiameterCm ? ` (ydre: ${item.outerDiameterCm} cm)` : "";
    const notesHtml = item.notes
      ? `<div class="card-notes" title="${escapeHtml(item.notes)}">${escapeHtml(item.notes)}</div>`
      : "";

    card.innerHTML = `
      ${imgHtml}
      <div class="card-body">
        <h3 class="card-title">${escapeHtml(item.name)}</h3>
        <div class="card-dims">Indv. Ø: ${item.innerDiameterCm} cm${outerText} · H: ${item.heightCm} cm</div>
        <div class="card-meta">${escapeHtml(item.material || "")} · Drænhul: ${item.drainageHole ? "Ja" : "Nej"}</div>
        <div class="card-meta">${escapeHtml(item.location || "Ingen placering")}</div>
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
  document.getElementById("modal-title").textContent = item ? "Redigér urtepotteskjuler" : "Tilføj urtepotteskjuler";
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
  saveBtn.textContent = "Gemmer...";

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
    saveBtn.textContent = "Gem";
  }
});

btnDelete.addEventListener("click", async () => {
  if (!editingItem || !confirm(`Slet "${editingItem.name}"?`)) return;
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