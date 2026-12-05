import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';

// Điền cấu hình Firebase Web App của bạn tại đây.
// Firebase Authentication chỉ dùng cho đăng nhập Google; không cần Firestore/Storage.
const firebaseConfig = {
  apiKey: "YOUR_FIREBASE_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  appId: "YOUR_FIREBASE_APP_ID"
};

export const firebaseReady = !Object.values(firebaseConfig).some(v => v.startsWith('YOUR_'));
export const auth = firebaseReady ? getAuth(initializeApp(firebaseConfig)) : null;
export const googleProvider = new GoogleAuthProvider();