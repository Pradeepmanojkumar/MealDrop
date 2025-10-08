# MealDrop - Flash-Drop Food Sharing (Hackathon Starter)

## Overview
MealDrop is a flash-drop, notification-first food sharing platform for college campuses.
This repo skeleton includes:
- Firebase Cloud Functions (backend)
- Firestore security rules and indexes
- Storage rules
- Simple web demo (React) that connects to Firebase (replace firebaseConfig)

## How to use
1. Create a Firebase project (https://console.firebase.google.com) named MealDrop.
2. Add a Web App in Firebase and copy the firebaseConfig object into `web/src/firebaseConfig.js`.
3. Enable Firestore, Storage, Authentication (Email/Google) and Cloud Messaging.
4. Set Firestore location to your region (e.g., asia-south1).
5. Enable Google Maps API and add your API key in `web/public/index.html` (replace YOUR_GOOGLE_MAPS_API_KEY).
6. Deploy functions: `cd functions && npm install && firebase deploy --only functions` (or use emulators)
7. Run web demo: `cd web && npm install && npm start`

## Notes
- Replace placeholders for Firebase config and Google Maps key before running.
- Scheduled Cloud Functions (cron) may require Blaze billing for Cloud Scheduler; alternatives and notes are in functions/README.md.
