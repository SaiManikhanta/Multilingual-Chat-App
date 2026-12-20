# 🌐 MultiChat – Web-Based Multilingual Chat Application

### Chat Without Language Barriers

MultiChat is a web-based real-time messaging application that enables users to communicate with each other in their preferred languages. It integrates Google Cloud Translation API to automatically translate messages into the receiver's preferred language, making communication easier across different languages.

🔗 **Live Demo:** https://multilingual-chat-app-74866.web.app

---

## 🚀 Features

- **User Authentication:** Secure registration and login using Firebase Authentication.
- **Real-Time Messaging:** One-to-one communication with real-time message updates using Firebase Firestore.
- **Multilingual Translation:** Automatically translates messages into the receiver's preferred language using Google Cloud Translation API.
- **Multiple Language Support:** Supports six languages, with the ability to leverage Google Translation API's broader language support.
- **AES Encryption:** Implements AES encryption using CryptoJS to encrypt messages before storing them in Firestore.
- **Translation Caching:** Stores encrypted translated messages to reduce repeated translation API requests.
- **Profile Management:** Allows users to update their profile information and preferred language.
- **Profile Picture Upload:** Users can upload and view profile pictures.
- **Message Management:** Supports editing and deleting messages.
- **Media and File Sharing:** Allows users to share images and files within conversations.
- **Password Reset:** Provides password recovery functionality.

---

## 🛠️ Technologies Used

| Category | Technologies |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Backend | Firebase Cloud Functions |
| Authentication | Firebase Authentication |
| Database | Firebase Cloud Firestore |
| Translation | Google Cloud Translation API |
| Encryption | CryptoJS (AES) |
| Hosting | Firebase Hosting |

---

## ⚙️ Application Workflow

1. Users register and log in using their email and password.
2. Users select their preferred language during registration.
3. Users can view other registered users and start one-to-one conversations.
4. Messages are encrypted using AES encryption before being stored in Firebase Firestore.
5. Firebase Cloud Functions handle the translation process through Google Cloud Translation API.
6. Translated messages are cached in encrypted form to minimize repeated API calls.
7. The receiver views the message in their preferred language.
8. Firebase Firestore provides real-time updates to the conversation.

---

## 🏗️ System Architecture

```text
        User Interface
        (HTML, CSS, JS)
               |
               v
       Firebase Authentication
               |
               v
        Firebase Firestore
        (Real-time Messaging)
               |
               v
        Firebase Cloud Functions
               |
               v
      Google Cloud Translation API
               |
               v
       Translated Message
               |
               v
       Receiver's Interface
```

---

## 💻 Getting Started

### Prerequisites

- Node.js and npm
- Firebase account
- Google Cloud account
- Firebase CLI
- Google Cloud Translation API enabled

### Installation

**1. Clone the repository**

```bash
git clone https://github.com/SaiManikhanta/Multilingual-Chat-App.git
```

**2. Navigate to the project directory**

```bash
cd Multilingual-Chat-App
```

**3. Install Firebase CLI**

```bash
npm install -g firebase-tools
```

**4. Log in to Firebase**

```bash
firebase login
```

**5. Configure Firebase**

- Create a Firebase project.
- Enable Firebase Authentication.
- Set up Cloud Firestore and Firebase Storage.
- Configure Firebase Hosting.
- Configure Firebase Cloud Functions.
- Enable Google Cloud Translation API.
- Configure the required Google Cloud credentials and permissions.

**6. Deploy the application**

```bash
firebase deploy
```

---

## 🔐 Security

- Uses AES encryption through CryptoJS for message encryption.
- Stores encrypted messages in Firebase Firestore.
- Uses Firebase Authentication for user authentication.
- Uses encrypted translation caching.

**Note:** This implementation uses client-side encryption and should not be described as end-to-end encryption.

---

## 🌍 Live Application

Try the application here:

https://multilingual-chat-app-74866.web.app

---

## 👨‍💻 Project Information

**Project Name:** Web-Based Multilingual Chat Application (MultiChat)

**Project Type:** Final-Year B.Tech Project

**Domain:** Web Development | Cloud Computing | Multilingual Communication

**Developed Using:** HTML, CSS, JavaScript and Firebase

---

### ⭐ Acknowledgement

This project demonstrates the integration of real-time web technologies, cloud services, encryption and language translation to simplify communication between people speaking different languages.
