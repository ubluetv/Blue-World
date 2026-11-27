import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  getDocFromServer,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { NEW_CITIZEN_START_BC, NEW_CITIZEN_START_REPUTATION, NEW_CITIZEN_START_MT } from './config/economy';

// Initialize Firebase App
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

// Initialize Auth & Firestore with specific Database ID
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const db = firebaseConfig.firestoreDatabaseId
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : getFirestore(app);

// Deterministic unique Blue World cidadão ID generator
export function generateCitizenId(email: string, uid: string): string {
  let hash = 0;
  const seed = `${email.toLowerCase()}:${uid}`;
  for (let i = 0; i < seed.length; i++) {
    const char = seed.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  const positive = Math.abs(hash).toString(36).toUpperCase().padStart(6, '0');
  const code = positive.substring(0, 4);
  const suffix = positive.substring(4, 6);
  return `BW-${code}-${suffix}`;
}

export interface CitizenData {
  id: string;
  citizenId: string;
  email: string;
  displayName: string;
  photoURL: string;
  corporateBrand?: string;
  title?: string;
  blueCoins: number;
  reputation: number;
  totalEarned: number;
  totalTaxesPaid: number;
  productsSold: number;
  isFounder?: boolean;
  lastLoginAt: string;
  createdAt: string;
}

// Check if user is the official Admin / Founder Genesis Wine of Bluewhite Corporation
export function isFounderAccount(email?: string | null): boolean {
  if (!email) return false;
  const clean = email.toLowerCase().trim();
  return clean === 'ocerebro936@gmail.com' || clean.startsWith('ocerebro936');
}

// Load existing account by unique ID or create brand new cidadão
export async function loadOrCreateCitizen(user: FirebaseUser): Promise<CitizenData> {
  const userRef = doc(db, 'users', user.uid);
  const userSnap = await getDoc(userRef);

  const now = new Date().toISOString();
  const isFounder = isFounderAccount(user.email);

  if (userSnap.exists()) {
    const existing = userSnap.data() as CitizenData;

    // If user is founder, ensure corporate brand and perks are always active
    if (isFounder) {
      const founderUpdates: Partial<CitizenData> = {
        lastLoginAt: now,
        isFounder: true,
        displayName: 'Genesis Wine',
        corporateBrand: 'Bluewhite Corporation',
        title: 'Fundador Supremo • Bluewhite Corp',
        citizenId: 'BW-FOUNDER-GENESIS',
        blueCoins: Math.max(existing.blueCoins || 0, 10000000),
        reputation: 100,
      };
      await updateDoc(userRef, founderUpdates);
      return {
        ...existing,
        ...founderUpdates,
      };
    }

    // Update last login for regular cidadão
    await updateDoc(userRef, { lastLoginAt: now });
    return {
      ...existing,
      lastLoginAt: now,
    };
  } else {
    // Generate unique cidadão ID tied to their verified Google email
    const citizenId = isFounder
      ? 'BW-FOUNDER-GENESIS'
      : generateCitizenId(user.email || 'cidadão', user.uid);

    const newCitizen: CitizenData = {
      id: user.uid,
      citizenId,
      email: user.email || (isFounder ? 'ocerebro936@gmail.com' : 'cidadao@blueworld.com'),
      displayName: isFounder ? 'Genesis Wine' : user.displayName || 'Cidadão Blue World',
      photoURL:
        user.photoURL ||
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
      corporateBrand: isFounder ? 'Bluewhite Corporation' : 'Blue Horizon Co.',
      title: isFounder ? 'Fundador Supremo • Bluewhite Corp' : 'Empreendedor Cidadão',
      blueCoins: isFounder ? 10000000 : NEW_CITIZEN_START_BC,
      reputation: isFounder ? 100 : NEW_CITIZEN_START_REPUTATION,
      totalEarned: isFounder ? 10000000 : NEW_CITIZEN_START_BC,
      totalTaxesPaid: 0,
      productsSold: isFounder ? 9999 : 0,
      isFounder,
      lastLoginAt: now,
      createdAt: now,
    };

    await setDoc(userRef, newCitizen);
    return newCitizen;
  }
}

// Persist user wallet and state to Firestore
export async function syncCitizenData(userId: string, updates: Partial<CitizenData>): Promise<void> {
  try {
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, updates);
  } catch (err) {
    console.warn('Sync to cloud deferred:', err);
  }
}

// ---- Transactions (deposit/withdrawal/marketplace) ----
export interface FirestoreTransaction {
  id: string;
  userId: string;
  type: 'deposit' | 'withdrawal' | 'purchase' | 'sale' | 'buy_land' | 'buy_shop' | 'buy_product' | 'sell_product' | 'sell_land' | 'exchange';
  amountMT?: number;
  amountBC: number;
  fee: number;
  status: 'pending' | 'completed' | 'failed';
  paymentMethod?: 'mpesa' | 'emola' | 'bank' | 'bluecoin';
  reference?: string;
  createdAt: string;
}

export async function saveTransaction(tx: FirestoreTransaction): Promise<void> {
  try {
    const txRef = doc(db, 'transactions', tx.id);
    await setDoc(txRef, tx);
  } catch (err) {
    console.warn('Transaction save deferred:', err);
  }
}

export async function loadUserTransactions(userId: string): Promise<FirestoreTransaction[]> {
  try {
    const { collection, query, where, orderBy, getDocs } = await import('firebase/firestore');
    const q = query(collection(db, 'transactions'), where('userId', '==', userId), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d: any) => d.data() as FirestoreTransaction);
  } catch (err) {
    console.warn('Transaction load deferred:', err);
    return [];
  }
}

// ---- Marketplace products (persisted) ----
export async function saveProduct(product: any): Promise<void> {
  try {
    const ref = doc(db, 'marketplace_products', product.id);
    await setDoc(ref, product);
  } catch (err) {
    console.warn('Product save deferred:', err);
  }
}

export async function loadMarketplaceProducts(): Promise<any[]> {
  try {
    const { collection, getDocs } = await import('firebase/firestore');
    const snap = await getDocs(collection(db, 'marketplace_products'));
    return snap.docs.map((d: any) => d.data());
  } catch (err) {
    console.warn('Product load deferred:', err);
    return [];
  }
}

// ---- Exchange orders ----
export async function saveExchangeOrder(order: any): Promise<void> {
  try {
    const ref = doc(db, 'exchange_orders', order.id);
    await setDoc(ref, order);
  } catch (err) {
    console.warn('Exchange order save deferred:', err);
  }
}

// Google Sign-In
export async function loginWithGoogle(): Promise<FirebaseUser | null> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error) {
    console.error('Google Auth Error:', error);
    throw error;
  }
}

// Sign-Out
export async function logoutUser(): Promise<void> {
  await firebaseSignOut(auth);
}

// Connection test on boot (as mandated by skill)
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firebase connection check: offline mode active.');
    }
  }
}
testConnection();
