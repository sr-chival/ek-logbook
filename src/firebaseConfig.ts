// Firebase web config. These values are public by design: access is protected by firestore.rules
// (each signed-in user can only read and write users/{their uid}/...).
// From Firebase console > Project settings > Your apps > Web app.
export const firebaseConfig: Record<string, string> | null = {
  apiKey: 'AIzaSyAeS1xhI8gMrdFQA71qn8SVU0qLnzQjhsI',
  authDomain: 'logbook-plus.firebaseapp.com',
  projectId: 'logbook-plus',
  storageBucket: 'logbook-plus.firebasestorage.app',
  messagingSenderId: '825908441320',
  appId: '1:825908441320:web:1d8611d5dc8af7485b595d',
};
