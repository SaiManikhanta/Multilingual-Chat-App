// Import Firebase callable function tools
const { onCall, HttpsError } = require("firebase-functions/v2/https");

// Import global config setup
const { setGlobalOptions } = require("firebase-functions/v2");

// Firebase admin SDK
const admin = require("firebase-admin");

// Google Translate client
const { TranslationServiceClient } = require("@google-cloud/translate").v3;

// Initialize Firebase admin
admin.initializeApp();

// Set global settings for cloud functions
setGlobalOptions({
  region: "us-central1", // function region
  enforceAppCheck: false
});

// Create translation client
const translateClient = new TranslationServiceClient();

// Callable cloud function for translation
exports.translateMessage = onCall(async (request) => {

  // Log request data (for debugging)
  console.log("translateMessage CALLED", request.data);

  // Get text and target language
  const { text, target } = request.data || {};

  // Check user login
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "User must be authenticated");
  }

  // Check required data
  if (!text || !target) {
    throw new HttpsError("invalid-argument", "Missing text or target language");
  }

  // Get project ID
  const projectId = process.env.GCLOUD_PROJECT;

   // Translation API path
  const parent = `projects/${projectId}/locations/global`;

  // Call Google Translate API
  const [response] = await translateClient.translateText({
    parent,
    contents: [text],
    mimeType: "text/plain",
    targetLanguageCode: target,
  });

  // Send translated text back
  return {
    translation: response.translations[0].translatedText,
  };
});
