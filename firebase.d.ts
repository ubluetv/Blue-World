declare module 'firebase/app' {
  const firebaseApp: any;
  export function initializeApp(...args: any[]): any;
  export function getApps(): any[];
  export function getApp(name?: string): any;
  export default firebaseApp;
}

declare module 'firebase/auth' {
  export function getAuth(...args: any[]): any;
  export class GoogleAuthProvider {
    constructor(...args: any[]);
    setCustomParameters(params: any): void;
  }
  export function onAuthStateChanged(auth: any, cb: (user: any) => void): () => void;
  export function signInWithPopup(...args: any[]): any;
  export function signOut(...args: any[]): any;
  export function onAuthStateChanged(...args: any[]): any;
  export type User = any;
}

declare module 'firebase/firestore' {
  export function getFirestore(...args: any[]): any;
  export function doc(...args: any[]): any;
  export function getDoc(...args: any[]): any;
  export function setDoc(...args: any[]): any;
  export function updateDoc(...args: any[]): any;
  export function getDocFromServer(...args: any[]): any;
  export function collection(...args: any[]): any;
  export function query(...args: any[]): any;
  export function where(...args: any[]): any;
  export function orderBy(...args: any[]): any;
  export function getDocs(...args: any[]): any;
}