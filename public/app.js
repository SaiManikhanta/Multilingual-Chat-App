// Firebase imports (v10.11.0)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
  updateProfile,
} from "https://www.gstatic.com/firebasejs/10.11.0/firebase-auth.js";

import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  serverTimestamp,
  collection,
  addDoc,
  query,
  orderBy,
  onSnapshot,
  updateDoc,
  deleteDoc,
} from "https://www.gstatic.com/firebasejs/10.11.0/firebase-firestore.js";

import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL,
} from "https://www.gstatic.com/firebasejs/10.11.0/firebase-storage.js";

// >>>> ADDED: functions import for callable Cloud Function
import {
  getFunctions,
  httpsCallable
} from "https://www.gstatic.com/firebasejs/10.11.0/firebase-functions.js";

// Your Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDUT93Jn99I7RpTTYOjlRYU5U2k-I8SiY4",
  authDomain: "multilingual-chat-app-74866.firebaseapp.com",
  projectId: "multilingual-chat-app-74866",
  storageBucket: "multilingual-chat-app-74866.firebasestorage.app",
  messagingSenderId: "131365432212",
  appId: "1:131365432212:web:304b16a8435b3a433b3d81",
};

const DEFAULT_AVATAR = "images/default.jpg";

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

// >>>> ADDED: initialize functions (region us-central1 used for deploy)
const functions = getFunctions(app, "us-central1");
const translateFn = httpsCallable(functions, "translateMessage");


console.log("Firebase Connected:", app.name);

document.addEventListener("DOMContentLoaded", () => {
  // ====== SCREEN ELEMENTS ======
  const landingScreen = document.getElementById("landing-screen");
  const authScreen = document.getElementById("auth-screen");
  const chatSection = document.getElementById("chat-section");

  // Landing
  const getStartedBtn = document.getElementById("get-started-btn");

  // Auth panels
  const loginPanel = document.getElementById("login-panel");
  const signupPanel = document.getElementById("signup-panel");
  const resetPanel = document.getElementById("reset-panel");

  // Auth navigation
  const goToSignup = document.getElementById("go-to-signup");
  const goToLogin = document.getElementById("go-to-login");
  const forgotPassword = document.getElementById("forgot-password");
  const resetBackToLogin = document.getElementById("reset-back-to-login");

  // Auth fields
  const loginEmail = document.getElementById("login-email");
  const loginPassword = document.getElementById("login-password");
  const loginBtn = document.getElementById("login-btn");

  const signupName = document.getElementById("signup-name");
  const signupEmail = document.getElementById("signup-email");
  const signupPassword = document.getElementById("signup-password");
  const signupLanguage = document.getElementById("signup-language");
  const signupBtn = document.getElementById("signup-btn");

  const resetEmail = document.getElementById("reset-email");
  const resetBtn = document.getElementById("reset-btn");
  const resetMessage = document.getElementById("reset-message");

  const authMessage = document.getElementById("auth-message");

  // Chat elements
  const chatTitleEl = document.getElementById("chat-title");
  const messagesEl = document.getElementById("messages");
  const messageInput = document.getElementById("message-input");
  const sendBtn = document.getElementById("send-btn");
  const chatListEl = document.getElementById("chat-list-items");
  const chatHeaderAvatar = document.getElementById("chat-header-avatar");
  const mediaInput = document.getElementById("media-input");
  /* ================= MEDIA SHARING LOGIC ================= */
  mediaInput.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file || !currentUser || !activeChatUser) return;

  try {
    const convId = getConversationId(currentUser.uid, activeChatUser.uid);
    const messageId = Date.now().toString();

    // Storage path
    const mediaRef = ref(
      storage,
      `chat_media/${convId}/${messageId}_${file.name}`
    );

    // Upload file
    await uploadBytes(mediaRef, file);

    // Get public URL
    const downloadURL = await getDownloadURL(mediaRef);

    // Save as message
    const msgsCol = collection(db, "conversations", convId, "messages");
    const isImage = file.type.startsWith("image/");
    await addDoc(msgsCol, {
      senderId: currentUser.uid,
      senderEmail: currentUser.email,
      type: isImage ? "image" : "file",
      fileUrl: downloadURL,
      fileName: file.name,
      mimeType: file.type,
      createdAt: serverTimestamp()
    });

    // Reset input
    mediaInput.value = "";

    console.log("Media message sent ✅");

  } catch (err) {
    console.error("Media upload error ❌", err);
  }
  });

  // Profile (popup) elements
  const profilePanel = document.getElementById("profile-panel");
  const profilePhotoPreview = document.getElementById("profile-photo-preview");
  const profilePhotoInput = document.getElementById("profile-photo-input");
  const profileNameInput = document.getElementById("profile-name-input");
  const profileLanguageSelect = document.getElementById(
    "profile-language-select"
  );
  const profileSaveBtn = document.getElementById("profile-save-btn");
  const profileCloseBtn = document.getElementById("profile-close-btn");
  const logoutBtn = document.getElementById("logout-btn");

  // Sidebar self profile row
  const sidebarUser = document.getElementById("sidebar-user");
  const sidebarUserPhoto = document.getElementById("sidebar-user-photo");
  const sidebarUserName = document.getElementById("sidebar-user-name");

  // Global photo viewer
  const photoViewer = document.getElementById("photo-viewer");
  const photoViewerImg = document.getElementById("photo-viewer-img");

  // State variables
  let currentUser = null;
  let activeChatUser = null; // { uid, name, email, preferredLanguage, photoURL }
  let messagesUnsubscribe = null;
  let usersUnsubscribe = null;

  let currentUserProfile = {
    name: "",
    preferredLanguage: "en",
    photoURL: "",
    aesKey: null, // >>>> ADDED per-user AES key stored locally after fetch
  };

  // ====== HELPERS ======

  function setAuthMessage(msg, isError = true) {
    authMessage.style.color = isError ? "#ef4444" : "#16a34a";
    authMessage.textContent = msg;
  }

  function getConversationId(uid1, uid2) {
    return [uid1, uid2].sort().join("_");
  }

  function clearMessages() {
    messagesEl.innerHTML = "";
  }

  // >>>> MODIFIED renderMessage -> now expects prepared message object (not docSnap)
  function renderMessageElement(messageObj) {
    // messageObj: { id, senderId, translatedText, originalPreview (optional), isCurrentUser }
    const div = document.createElement("div");
    div.classList.add("message");
    div.setAttribute("data-msg-id", messageObj.id);
    div.classList.add(messageObj.isCurrentUser ? "outgoing" : "incoming");

    // text content
    // TEXT MESSAGE
    if (messageObj.type === "text") {
      const p = document.createElement("div");
      p.classList.add("message-text");
      p.textContent = messageObj.translatedText || messageObj.originalPreview || "";
      div.appendChild(p);
    }

    // IMAGE MESSAGE
    if (messageObj.type === "image") {
      const img = document.createElement("img");
      img.src = messageObj.imageUrl;
      img.classList.add("chat-image");
      img.onclick = () => openPhotoViewer(messageObj.imageUrl);
      div.appendChild(img);
    }
    // FILE MESSAGE
    // FILE MESSAGE (clean UX)
    if (messageObj.type === "file") {
      const fileBox = document.createElement("div");
      fileBox.classList.add("chat-file");

      const name = document.createElement("a");
      name.href = messageObj.fileUrl;
      name.textContent = messageObj.fileName || "Open file";
      name.target = "_blank";
      name.rel = "noopener noreferrer";

      fileBox.appendChild(name);
      div.appendChild(fileBox);
    }


    messagesEl.appendChild(div);

    // ✅ Right-click / long-press menu for own messages
  if (messageObj.isCurrentUser) {
    div.addEventListener("contextmenu", (e) => {
      e.preventDefault();

      const action = prompt(
        "Choose an action:\nE = Edit\nD = Delete"
      );

      if (!action) return;

      if (action.toLowerCase() === "e") {
        const newText = prompt(
          "Edit your message:",
          messageObj.originalPreview || ""
        );
        if (newText !== null) {
          editMessage(messageObj.id, newText);
        }
      }

      if (action.toLowerCase() === "d") {
        if (confirm("Delete this message?")) {
          deleteMessage(messageObj.id);
        }
      }
    });
  }
      messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function setActiveChatListItem(userId) {
    const items = chatListEl.querySelectorAll(".chat-list-item");
    items.forEach((li) => {
      if (li.dataset.uid === userId) {
        li.classList.add("active");
      } else {
        li.classList.remove("active");
      }
    });
  }

  function openPhotoViewer(url) {
    if (!url || url.includes("placeholder.com")) return;
    photoViewerImg.src = url;
    photoViewer.classList.remove("hidden");
  }

  // Close viewer on click
  photoViewer.addEventListener("click", () => {
    photoViewer.classList.add("hidden");
  });

  // ====== UI NAVIGATION ======

  getStartedBtn.addEventListener("click", () => {
    landingScreen.classList.add("hidden");
    authScreen.classList.remove("hidden");

    loginPanel.classList.remove("hidden");
    signupPanel.classList.add("hidden");
    resetPanel.classList.add("hidden");
    authMessage.textContent = "";
  });

  goToSignup.addEventListener("click", () => {
    loginPanel.classList.add("hidden");
    signupPanel.classList.remove("hidden");
    resetPanel.classList.add("hidden");
    authMessage.textContent = "";
  });

  goToLogin.addEventListener("click", () => {
    signupPanel.classList.add("hidden");
    loginPanel.classList.remove("hidden");
    resetPanel.classList.add("hidden");
    authMessage.textContent = "";
  });

  forgotPassword.addEventListener("click", () => {
    loginPanel.classList.add("hidden");
    signupPanel.classList.add("hidden");
    resetPanel.classList.remove("hidden");
    resetMessage.textContent = "";
    authMessage.textContent = "";
  });

  resetBackToLogin.addEventListener("click", () => {
    resetPanel.classList.add("hidden");
    signupPanel.classList.add("hidden");
    loginPanel.classList.remove("hidden");
    resetMessage.textContent = "";
    authMessage.textContent = "";
  });

  // ====== CRYPTO HELPERS (AES) ======
  // >>>> ADDED: requires CryptoJS script in index.html. If not present, the code will warn.

  const APP_CONVERSATION_SALT = "change_this_app_salt_please"; // >>>> ADJUST for production

  function hasCryptoJS() {
    return typeof CryptoJS !== "undefined";
  }

  function generateUserAESKey() {
    if (!hasCryptoJS()) {
      console.error("CryptoJS is required. Add the CDN script to index.html.");
      return null;
    }
    // generate 32-byte (256-bit) random hex key
    return CryptoJS.lib.WordArray.random(32).toString();
  }

  function encryptAES(plainText, key) {
    if (!hasCryptoJS()) return null;
    return CryptoJS.AES.encrypt(plainText, key).toString();
  }

  function decryptAES(cipherText, key) {
    if (!hasCryptoJS()) return null;
    try {
      const bytes = CryptoJS.AES.decrypt(cipherText, key);
      const out = bytes.toString(CryptoJS.enc.Utf8);
      return out;
    } catch (e) {
      console.error("AES decrypt failed", e);
      return null;
    }
  }

  // Derive a conversation-level key from both UIDs so both participants can encrypt/decrypt originals
  function deriveConversationKey(uidA, uidB) {
    if (!hasCryptoJS()) {
      console.error("CryptoJS is required for deriving conversation key.");
      return null;
    }
    const sorted = [uidA, uidB].sort().join("_");
    // produce a deterministic key using SHA256 and app salt
    const hash = CryptoJS.SHA256(sorted + APP_CONVERSATION_SALT).toString();
    return hash; // use hex string as passphrase for CryptoJS AES
  }

  // Get current user's AES key (cached in currentUserProfile or fetched from Firestore)
  async function getMyAESKey() {
    if (currentUserProfile && currentUserProfile.aesKey) return currentUserProfile.aesKey;

    // fetch from users collection
    try {
      const userRef = doc(db, "users", currentUser.uid);
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const data = snap.data();
        currentUserProfile.aesKey = data.aesKey || null;
        return currentUserProfile.aesKey || null;
      }
    } catch (e) {
      console.error("Failed to fetch aesKey from Firestore", e);
    }
    return null;
  }

  // ====== AUTH: SIGNUP ======
  signupBtn.addEventListener("click", async () => {
    const name = signupName.value.trim();
    const email = signupEmail.value.trim();
    const password = signupPassword.value.trim();
    const language = signupLanguage.value;

    if (!name || !email || !password) {
      setAuthMessage("Please fill in all signup fields.");
      return;
    }

    try {
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );
      const user = userCredential.user;

      await updateProfile(user, { displayName: name });

      // >>>> ADDED: generate per-user AES key and store it in user doc
      const aesKey = generateUserAESKey();
      const userRef = doc(db, "users", user.uid);
      await setDoc(userRef, {
        name,
        email,
        preferredLanguage: language,
        createdAt: serverTimestamp(),
        aesKey, // NOTE: stored in Firestore for demo/FYP; in production protect this
      });

      setAuthMessage("Account created successfully! Logging you in...", false);
    } catch (error) {
      console.error("Signup error:", error);
      setAuthMessage(error.message || "Signup failed.");
    }
  });

  // ====== AUTH: LOGIN ======
  loginBtn.addEventListener("click", async () => {
    const email = loginEmail.value.trim();
    const password = loginPassword.value.trim();

    if (!email || !password) {
      setAuthMessage("Please enter email and password.");
      return;
    }

    try {
      await signInWithEmailAndPassword(auth, email, password);
      setAuthMessage("Login successful.", false);
    } catch (error) {
      console.error("Login error:", error);
      setAuthMessage(error.message || "Login failed.");
    }
  });

  // ====== AUTH: RESET PASSWORD ======
  resetBtn.addEventListener("click", async () => {
    const email = resetEmail.value.trim();
    resetMessage.style.color = "#ef4444";

    if (!email) {
      resetMessage.textContent = "Please enter your email.";
      return;
    }

    try {
      await sendPasswordResetEmail(auth, email);
      resetMessage.style.color = "#16a34a";
      resetMessage.textContent = "Reset link sent! Check your inbox.";
    } catch (error) {
      console.error("Password reset error:", error);
      resetMessage.textContent =
        error.message || "Failed to send reset link.";
    }
  });

  // ====== AUTH: LOGOUT ======
  logoutBtn.addEventListener("click", async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Logout error:", error);
    }
  });

  // ====== CHAT: LISTEN TO MESSAGES FOR ONE CONVERSATION ======
  function startMessagesListenerForConversation(conversationId) {
    if (messagesUnsubscribe) {
      messagesUnsubscribe();
      messagesUnsubscribe = null;
    }

    const msgsCol = collection(
      db,
      "conversations",
      conversationId,
      "messages"
    );
    const q = query(msgsCol, orderBy("createdAt", "asc"));

    messagesUnsubscribe = onSnapshot(
      q,
      async (snapshot) => {
        // process the whole snapshot in async manner
        clearMessages();
        await processMessagesSnapshot(snapshot);
      },
      (error) => {
        console.error("Messages listener error:", error);
      }
    );
  }

  // ====== PROCESS MESSAGES SNAPSHOT ======
  // ====== PROCESS MESSAGES SNAPSHOT ======
  async function processMessagesSnapshot(snapshot) {
  if (!currentUser || !activeChatUser) return;

  const myUid = currentUser.uid;
  const myLang = currentUserProfile.preferredLanguage || "en";
  const convoKey = deriveConversationKey(currentUser.uid, activeChatUser.uid);
  const convoId = getConversationId(currentUser.uid, activeChatUser.uid);

  // >>>> OPTIMIZATION: Fetch the key ONCE here, not 50 times in a loop
  const myPersonalKey = await getMyAESKey();

  clearMessages(); // Ensure messages don't duplicate on refresh

  for (const docSnap of snapshot.docs) {
    const d = docSnap.data();
    const docId = docSnap.id;
    const isMe = d.senderId === myUid;
    let displayText = "[Unable to read message]";

    if (d.type === "image") {
      renderMessageElement({
        id: docId,
        senderId: d.senderId,
        type: "image",
        imageUrl: d.imageUrl,
        isCurrentUser: isMe
      });
      continue; // skip text/translation logic
    }

    // FILE
    if (d.type === "file") {
      renderMessageElement({
        id: docId,
        senderId: d.senderId,
        type: "file",
        fileUrl: d.fileUrl,
        fileName: d.fileName,
        isCurrentUser: isMe
      });
      continue;
    }
    const cached = d.translations?.[myUid]?.[myLang];

    if (cached && myPersonalKey) {
      // Use the key we fetched outside the loop
      displayText = decryptAES(cached, myPersonalKey);
    } else {
      const plain = decryptAES(d.text, convoKey);
      if (plain) {
        displayText = plain;
        if (myLang && !isMe && !cached) {
          triggerTranslationCache(docId, plain.trim(), convoId);
        }
      }
    }

    renderMessageElement({
      id: docId,
      senderId: d.senderId,
      type: "text",
      translatedText: displayText,
      originalPreview: displayText,
      isCurrentUser: isMe
    });
  }
}
async function triggerTranslationCache(msgId, plainText, lockedConvoId) {
  console.log("DEBUG: 1. Starting translation process for text:", plainText);

  if (!plainText || typeof plainText !== "string") return;

  const myLang = currentUserProfile.preferredLanguage;
  if (!myLang) return;

  try {
    const myUid = auth.currentUser.uid;
    const myAesKey = await getMyAESKey();

    if (!myAesKey) {
      console.error("DEBUG: Aborted - AES Key missing");
      return;
    }

    // USE THE LOCKED ID passed from the listener
    const msgRef = doc(db, "conversations", lockedConvoId, "messages", msgId);

    console.log("DEBUG: 2. Calling translateFn... Target:", myLang);

    const res = await translateFn({
      text: plainText.trim(),
      target: myLang
    });

    console.log("DEBUG: 3. Cloud Function Response received:", res.data);

    const translated = res && res.data && res.data.translation;
    if (!translated) return;

    const encrypted = encryptAES(translated, myAesKey);

    // This will now update the correct document every time
    await updateDoc(msgRef, {
      [`translations.${myUid}.${myLang}`]: encrypted
    });

    console.log("DEBUG: 4. Firestore updated with translated text!");

  } catch (e) {
    console.error("DEBUG: CRITICAL ERROR in triggerTranslationCache:", e);
  }
}
  // ====== CHAT: LOAD USER LIST IN SIDEBAR ======
  function startUsersListener() {
    if (usersUnsubscribe) {
      usersUnsubscribe();
      usersUnsubscribe = null;
    }

    const usersCol = collection(db, "users");

    usersUnsubscribe = onSnapshot(
      usersCol,
      (snapshot) => {
        chatListEl.innerHTML = "";
        snapshot.forEach((docSnap) => {
          if (!currentUser || docSnap.id === currentUser.uid) return;

          const data = docSnap.data();
          const li = document.createElement("li");
          li.classList.add("chat-list-item");
          li.dataset.uid = docSnap.id;

          const avatarUrl = data.photoURL || DEFAULT_AVATAR;

          const avatarEl = document.createElement("img");
          avatarEl.classList.add("chat-list-avatar");
          avatarEl.src = avatarUrl;
          avatarEl.alt = data.name || data.email || "User";


          // Click avatar -> open big circular viewer (do NOT open chat)
          avatarEl.addEventListener("click", (event) => {
            event.stopPropagation();
            openPhotoViewer(avatarUrl);
          });

          const textWrapper = document.createElement("div");
          textWrapper.classList.add("chat-list-text");

          const nameEl = document.createElement("span");
          nameEl.classList.add("chat-list-name");
          nameEl.textContent = data.name || data.email || "User";

          const emailEl = document.createElement("span");
          emailEl.classList.add("chat-list-email");
          emailEl.textContent = data.email || "Tap to start chatting";

          textWrapper.appendChild(nameEl);
          textWrapper.appendChild(emailEl);

          li.appendChild(avatarEl);
          li.appendChild(textWrapper);

          /* ===== UNREAD BADGE (UI ONLY) ===== */
          const unreadBadge = document.createElement("div");
          unreadBadge.classList.add("unread-badge", "unread-hidden");
          unreadBadge.id = `unread-badge-${docSnap.id}`;
          unreadBadge.textContent = "0";
          li.appendChild(unreadBadge);
          // Click list item -> open chat with that user
          li.addEventListener("click", async () => {
            activeChatUser = {
              uid: docSnap.id,
              name: data.name || data.email || "User",
              email: data.email || "",
              preferredLanguage: data.preferredLanguage || "en",
              photoURL: data.photoURL || avatarUrl,
              aesKey: data.aesKey || null // other user's aesKey (we don't need it for decrypting original)
            };

            /* ===== RESET UNREAD COUNT ===== */
            const resetRef = doc(
              db,
              "users",
              currentUser.uid,   // current user
              "unread",
              docSnap.id         // sender user
            );

            await setDoc(resetRef, { count: 0 }, { merge: true });
            /* ============================== */


            chatTitleEl.textContent = activeChatUser.name;
            chatHeaderAvatar.classList.remove("hidden");
            if (activeChatUser.photoURL && activeChatUser.photoURL.trim() !== "") {
              chatHeaderAvatar.src = activeChatUser.photoURL;
            } else {
              chatHeaderAvatar.src = "";
              chatHeaderAvatar.classList.add("hidden"); // 🔥 hide avatar completely
            }


            setActiveChatListItem(activeChatUser.uid);

            const convId = getConversationId(
              currentUser.uid,
              activeChatUser.uid
            );
            startMessagesListenerForConversation(convId);
          });

          chatListEl.appendChild(li);
        });

        if (!chatListEl.hasChildNodes()) {
          const empty = document.createElement("li");
          empty.classList.add("chat-list-item");
          empty.textContent = "No other users yet.";
          chatListEl.appendChild(empty);
        }
      },
      (error) => {
        console.error("Users listener error:", error);
      }
    );
  }

  // ====== CHAT: SEND MESSAGE ======
  async function sendMessage() {
  const text = messageInput.value.trim();
  if (!text || !currentUser || !activeChatUser) return;

  const convId = getConversationId(currentUser.uid, activeChatUser.uid);
  const msgsCol = collection(db, "conversations", convId, "messages");

  try {
    const convoKey = deriveConversationKey(currentUser.uid, activeChatUser.uid);
    const encryptedOriginal = encryptAES(text, convoKey);

    await addDoc(msgsCol, {
      text: encryptedOriginal,
      senderId: currentUser.uid,
      senderEmail: currentUser.email,
      createdAt: serverTimestamp()
    });

    /* ===== UNREAD COUNT LOGIC ===== */
    const unreadRef = doc(
      db,
      "users",
      activeChatUser.uid,      // receiver
      "unread",
      currentUser.uid          // sender
    );

    const unreadSnap = await getDoc(unreadRef);

    if (unreadSnap.exists()) {
      const prev = unreadSnap.data().count || 0;
      await setDoc(unreadRef, { count: prev + 1 }, { merge: true });
    } else {
      await setDoc(unreadRef, { count: 1 });
    }

        messageInput.value = "";
      } catch (err) {
        console.error("Send message error:", err);
        alert("Send failed. Check console.");
      }
    }
  sendBtn.addEventListener("click", sendMessage);
  messageInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      sendMessage();
    }
  });

  // ====== PROFILE: OPEN/CLOSE (from sidebar row) ======
  if (sidebarUser) {
    sidebarUser.addEventListener("click", () => {
      if (!currentUser) return;

      profilePhotoInput.value = "";

      profileNameInput.value =
        currentUserProfile.name ||
        currentUser.displayName ||
        currentUser.email ||
        "";
      profileLanguageSelect.value =
        currentUserProfile.preferredLanguage || "en";

      if (currentUserProfile.photoURL || currentUser.photoURL) {
        profilePhotoPreview.src =
          currentUserProfile.photoURL || currentUser.photoURL;
      } else {
        profilePhotoPreview.src = DEFAULT_AVATAR;
      }

      profilePanel.classList.remove("hidden");
    });
  }

  // click ONLY on your small photo -> open viewer, not panel
  if (sidebarUserPhoto) {
    sidebarUserPhoto.addEventListener("click", (e) => {
      e.stopPropagation();
      openPhotoViewer(sidebarUserPhoto.src);
    });
  }

  profileCloseBtn.addEventListener("click", () => {
    profilePanel.classList.add("hidden");
  });

  // Live preview when user selects a new photo
  profilePhotoInput.addEventListener("change", () => {
    const file = profilePhotoInput.files && profilePhotoInput.files[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    profilePhotoPreview.src = objectUrl;
  });

  // Clicking small profile photo in modal -> big viewer
  profilePhotoPreview.addEventListener("click", () => {
    openPhotoViewer(profilePhotoPreview.src);
  });

  // ====== PROFILE: SAVE CHANGES ======
  profileSaveBtn.addEventListener("click", async () => {
  if (!currentUser) return;

  const newName = profileNameInput.value.trim() || currentUser.email || "User";
  const newLang = profileLanguageSelect.value || "en";
  let newPhotoURL = currentUserProfile.photoURL || currentUser.photoURL || "";

  try {
    // Check for a new profile photo
    const file =
      profilePhotoInput.files && profilePhotoInput.files[0]
        ? profilePhotoInput.files[0]
        : null;

    // Upload new profile picture if selected
    if (file) {
      const photoRef = ref(storage, `profilePhotos/${currentUser.uid}`);
      await uploadBytes(photoRef, file);
      newPhotoURL = await getDownloadURL(photoRef);
    }

    // Update Firebase Auth profile
    await updateProfile(currentUser, {
      displayName: newName,
      photoURL: newPhotoURL || null,
    });

    // Build update object for Firestore
    const userRef = doc(db, "users", currentUser.uid);
    const updateObj = {
      name: newName,
      preferredLanguage: newLang,
      photoURL: newPhotoURL || "",
      email: currentUser.email,
      updatedAt: serverTimestamp()
    };

    // Add AES key only if it exists (avoid undefined)
    if (currentUserProfile && currentUserProfile.aesKey) {
      updateObj.aesKey = currentUserProfile.aesKey;
    }

    await setDoc(userRef, updateObj, { merge: true });

    // Update local memory copy
    currentUserProfile = {
      name: newName,
      preferredLanguage: newLang,
      photoURL: newPhotoURL,
      aesKey: currentUserProfile ? currentUserProfile.aesKey : null
    };

    // Update sidebar UI
    if (sidebarUserName) sidebarUserName.textContent = newName;
    if (sidebarUserPhoto) {
    if (photoURL && photoURL.trim() !== "") {
      sidebarUserPhoto.src = photoURL;
    } else {
      sidebarUserPhoto.src = "";  //
    }
   }
    alert("Profile updated successfully!");
    profilePanel.classList.add("hidden");
  } catch (error) {
    console.error("Profile update error:", error);
    alert("Failed to update profile. Check console for details.");
  }
});
  // ====== CHAT HEADER AVATAR CLICK -> VIEWER ======
  chatHeaderAvatar.addEventListener("click", () => {
    if (activeChatUser && (activeChatUser.photoURL || chatHeaderAvatar.src)) {
      openPhotoViewer(chatHeaderAvatar.src);
    }
  });

  // ====== AUTH STATE LISTENER ======
  onAuthStateChanged(auth, async (user) => {
    currentUser = user;

    if (user) {
      await auth.currentUser.getIdToken(true);
      landingScreen.classList.add("hidden");
      authScreen.classList.add("hidden");
      chatSection.classList.remove("hidden");

      let displayName = user.displayName || user.email;
      let preferredLanguage = "en";
      let photoURL = user.photoURL || "";
      let aesKey = null;

      try {
        const userRef = doc(db, "users", user.uid);
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const data = snap.data();
          if (data.name) displayName = data.name;
          if (data.preferredLanguage) preferredLanguage = data.preferredLanguage;
          if (data.photoURL) photoURL = data.photoURL;

          // --- REPAIR LOGIC START ---
          if (data.aesKey) {
            aesKey = data.aesKey;
          } else {
            console.log("DEBUG: User missing AES Key, repairing now...");
            aesKey = generateUserAESKey();
            await updateDoc(userRef, { aesKey: aesKey });
            console.log("DEBUG: AES Key generated and saved to Firestore.");
          }
          // --- REPAIR LOGIC END ---
        }
      } catch (e) {
        console.warn("Could not fetch user profile:", e);
      }

      // Update the local profile object so the rest of the app sees the key
      currentUserProfile = {
        name: displayName,
        preferredLanguage,
        photoURL,
        aesKey
      };

      profileNameInput.value = displayName || "";
      profileLanguageSelect.value = preferredLanguage || "en";
      profilePhotoPreview.src = photoURL || DEFAULT_AVATAR;

      // Fill sidebar self row
      if (sidebarUserName) {
        sidebarUserName.textContent = displayName || "User";
      }
      if (sidebarUserPhoto) {
        sidebarUserPhoto.src = photoURL || DEFAULT_AVATAR;
      }

      chatTitleEl.textContent = "Select a user to start chatting";
      chatHeaderAvatar.classList.add("hidden");
      chatHeaderAvatar.src = "";
      clearMessages();
      activeChatUser = null;
      setActiveChatListItem("");

      startUsersListener();
      /* ===== GLOBAL UNREAD LISTENER ===== */
      const unreadRef = collection(db, "users", user.uid, "unread");

      onSnapshot(unreadRef, (snap) => {
        snap.forEach((unreadDoc) => {
          const senderId = unreadDoc.id;   // who sent message
          const count = unreadDoc.data().count || 0;

          const badge = document.getElementById(`unread-badge-${senderId}`);
          if (!badge) return;

          if (count > 0) {
            badge.textContent = count;
            badge.classList.remove("unread-hidden");
          } else {
            badge.textContent = "0";
            badge.classList.add("unread-hidden");
          }
        });
      });

    } else {
      chatSection.classList.add("hidden");
      landingScreen.classList.remove("hidden");
      authScreen.classList.add("hidden");

      if (messagesUnsubscribe) {
        messagesUnsubscribe();
        messagesUnsubscribe = null;
      }
      if (usersUnsubscribe) {
        usersUnsubscribe();
        usersUnsubscribe = null;
      }

      loginEmail.value = "";
      loginPassword.value = "";
      signupName.value = "";
      signupEmail.value = "";
      signupPassword.value = "";
      resetEmail.value = "";
      authMessage.textContent = "";
      resetMessage.textContent = "";
      chatTitleEl.textContent = "Welcome to MultiChat";
      chatHeaderAvatar.classList.add("hidden");
      chatHeaderAvatar.src = "";
      chatListEl.innerHTML = "";
      clearMessages();

      profilePanel.classList.add("hidden");
      photoViewer.classList.add("hidden");

      if (sidebarUserName) sidebarUserName.textContent = "Your Name";
      if (sidebarUserPhoto) {
        sidebarUserPhoto.src = DEFAULT_AVATAR;
      }

      loginPanel.classList.remove("hidden");
      signupPanel.classList.add("hidden");
      resetPanel.classList.add("hidden");
    }
  });

  // ====== EDIT MESSAGE ======
  async function editMessage(msgId, newPlainText) {
    if (!currentUser || !activeChatUser) return;
    const convId = getConversationId(currentUser.uid, activeChatUser.uid);
    const msgRef = doc(db, "conversations", convId, "messages", msgId);

    // encrypt new text with conversation key
    const convoKey = deriveConversationKey(currentUser.uid, activeChatUser.uid);
    const encryptedNew = encryptAES(newPlainText, convoKey);

    try {
      // update text and clear translations map
      await updateDoc(msgRef, {
        text: encryptedNew,
        translations: {}
      });
    } catch (e) {
      console.error("Edit message error", e);
      // fallback: set with merge
      await setDoc(msgRef, {
        text: encryptedNew,
        translations: {}
      }, { merge: true });
    }
  }

  // ====== DELETE MESSAGE ======
  async function deleteMessage(msgId) {
    if (!currentUser || !activeChatUser) return;
    const convId = getConversationId(currentUser.uid, activeChatUser.uid);
    const msgRef = doc(db, "conversations", convId, "messages", msgId);
    try {
      await deleteDoc(msgRef);
    } catch (e) {
      console.error("Delete message error", e);
    }
  }

  // ====== END OF MAIN LOGIC BLOCK ======
});
