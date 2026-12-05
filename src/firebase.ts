import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getAnalytics } from "firebase/analytics";
// Điền cấu hình Firebase Web App của bạn tại đây.
// Firebase Authentication chỉ dùng cho đăng nhập Google; không cần Firestore/Storage.
const firebaseConfig = {
  apiKey: "AIzaSyATY2y5bRB2dgXiLFOOsSmpxyLXskPHQos",
  authDomain: "quanlyvanbantest-21ea6.firebaseapp.com",
  projectId: "quanlyvanbantest-21ea6",
  storageBucket: "quanlyvanbantest-21ea6.firebasestorage.app",
  messagingSenderId: "261677182468",
  appId: "1:261677182468:web:2c300d561d0d59da150f51",
  measurementId: "G-P73WGVEVQV"
};


const analytics = getAnalytics(app);
export const firebaseReady = !Object.values(firebaseConfig).some(v => v.startsWith('YOUR_'));
export const auth = firebaseReady ? getAuth(initializeApp(firebaseConfig)) : null;
export const googleProvider = new GoogleAuthProvider();
