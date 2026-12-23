// motor/veri.js bunun derlenmiş halidir: ortak kayıt için gereken Firebase işlevleri.
export { initializeApp } from 'firebase/app';
export { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, onAuthStateChanged, signInWithEmailAndPassword, sendPasswordResetEmail, signOut, connectAuthEmulator } from 'firebase/auth';
export { getFirestore, connectFirestoreEmulator, collection, doc, query, where, orderBy, limit, onSnapshot, writeBatch, deleteDoc, getDoc, updateDoc, serverTimestamp, Timestamp } from 'firebase/firestore';
