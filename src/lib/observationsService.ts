import { initializeApp, getApps, FirebaseApp } from "firebase/app";
import {
  getFirestore,
  collection,
  getDocs,
  addDoc,
  Firestore,
  doc,
  updateDoc,
  deleteDoc,
  query,
  where,
} from "firebase/firestore";
import type { StudentObservation } from "./types";

export type NewObservation = Omit<StudentObservation, "id">;

const firebaseConfig = {
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
};

let app: FirebaseApp;
let db: Firestore;

function getDb() {
  if (getApps().length === 0) {
    app = initializeApp(firebaseConfig);
  } else {
    app = getApps()[0];
  }
  db = getFirestore(app);
  return db;
}

const COLLECTION_NAME = "studentObservations";

export async function getAllObservations(): Promise<StudentObservation[]> {
  const db = getDb();
  const obsCollection = collection(db, COLLECTION_NAME);
  const querySnapshot = await getDocs(obsCollection);
  return querySnapshot.docs.map(
    (docSnap) => ({ id: docSnap.id, ...docSnap.data() } as StudentObservation)
  );
}

export async function getObservationsByStudent(studentId: string): Promise<StudentObservation[]> {
  const db = getDb();
  const obsCollection = collection(db, COLLECTION_NAME);
  const q = query(obsCollection, where("studentId", "==", studentId));
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map(
    (docSnap) => ({ id: docSnap.id, ...docSnap.data() } as StudentObservation)
  );
}

export async function addObservation(observationData: NewObservation): Promise<string> {
  const db = getDb();
  const payload = Object.fromEntries(
    Object.entries(observationData).filter(([, v]) => v !== undefined)
  );
  const docRef = await addDoc(collection(db, COLLECTION_NAME), payload);
  return docRef.id;
}

export async function updateObservation(updatedObservation: StudentObservation): Promise<void> {
  const db = getDb();
  const obsRef = doc(db, COLLECTION_NAME, updatedObservation.id);
  const dataToUpdate: Record<string, any> = { ...updatedObservation };
  delete dataToUpdate.id;
  // Clean undefined keys
  Object.keys(dataToUpdate).forEach((key) => {
    if (dataToUpdate[key] === undefined) {
      delete dataToUpdate[key];
    }
  });
  await updateDoc(obsRef, dataToUpdate);
}

export async function deleteObservation(observationId: string): Promise<void> {
  const db = getDb();
  const obsRef = doc(db, COLLECTION_NAME, observationId);
  await deleteDoc(obsRef);
}

export async function deleteObservationsByStudent(studentId: string): Promise<void> {
  const db = getDb();
  const q = query(collection(db, COLLECTION_NAME), where("studentId", "==", studentId));
  const snap = await getDocs(q);
  await Promise.all(snap.docs.map((d) => deleteDoc(doc(db, COLLECTION_NAME, d.id))));
}

export async function deleteObservationsByYear(schoolYear: string): Promise<{ deletedCount: number }> {
  const db = getDb();
  const obsRef = collection(db, COLLECTION_NAME);
  const snap = await getDocs(obsRef);
  const toDelete: string[] = [];
  snap.forEach((docSnap) => {
    const data = docSnap.data();
    if ((data.schoolYear || "") === schoolYear) {
      toDelete.push(docSnap.id);
    }
  });
  await Promise.all(toDelete.map((id) => deleteDoc(doc(db, COLLECTION_NAME, id))));
  return { deletedCount: toDelete.length };
}
