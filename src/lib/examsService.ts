
import { initializeApp, getApps, FirebaseApp } from "firebase/app";
import { getFirestore, collection, getDocs, addDoc, getCountFromServer, Firestore, doc, updateDoc, deleteDoc, query, where } from "firebase/firestore";
import type { Exam, School, User } from "./types";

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

const initialExams: Omit<Exam, 'id'>[] = [
    { name: 'Diagnóstico Matemática 2024', tema: 'Matemática', grade: '3er Grado', created: '2024-05-10', status: 'Cerrado', questions: [{ consigna: '2+2', respuesta: '4', puntaje: 10 }, { consigna: '5*5', respuesta: '25', puntaje: 15 }] },
    { name: 'Prácticas del Lenguaje - 1er Trimestre', tema: 'Lengua', grade: '3er Grado', created: '2024-04-22', status: 'Cerrado', questions: [{ consigna: 'Capital de Argentina', respuesta: 'Buenos Aires', puntaje: 10 }] },
    { name: 'Ciencias Naturales - Seres Vivos', tema: 'Naturales', grade: '5to Grado', created: '2024-06-01', status: 'Abierto', questions: [{ consigna: 'Planeta Tierra es el...', respuesta: '3ro', puntaje: 10 }] },
];

async function seedInitialExams() {
    const db = getDb();
    const examsCollection = collection(db, "exams");
    const snapshot = await getCountFromServer(examsCollection);
    
    if (snapshot.data().count === 0) {
        console.log("Seeding initial exams...");
        for (const examData of initialExams) {
            await addDoc(examsCollection, examData);
        }
    }
}

export async function getAllExams(): Promise<Exam[]> {
    const db = getDb();
    // await seedInitialExams(); // This was causing the issue
    const examsCollection = collection(db, "exams");
    const querySnapshot = await getDocs(examsCollection);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Exam));
}

export async function addExam(examData: Omit<Exam, 'id' | 'status'>) {
  const db = getDb();
  const newExam = {
    ...examData,
    status: "Abierto" as const,
  };
  await addDoc(collection(db, "exams"), newExam);
}

export async function updateExam(updatedExamData: Omit<Exam, 'status'>) {
    const db = getDb();
    const examRef = doc(db, "exams", updatedExamData.id);
    const dataToUpdate = { ...updatedExamData };
    delete (dataToUpdate as any).id;
    await updateDoc(examRef, dataToUpdate);
}

export async function deleteExam(examId: string) {
    const db = getDb();
    const examRef = doc(db, "exams", examId);
    await deleteDoc(examRef);
}

export async function toggleExamStatus(examId: string) {
    const db = getDb();
    const examRef = doc(db, "exams", examId);
    const exams = await getAllExams();
    const exam = exams.find(e => e.id === examId);
    if (exam) {
        const newStatus = exam.status === "Abierto" ? "Cerrado" : "Abierto";
        await updateDoc(examRef, { status: newStatus });
    }
}

export async function deleteExamsByYear(schoolYear: string): Promise<{ deletedCount: number }> {
    const db = getDb();
    const examsRef = collection(db, "exams");
    const querySnapshot = await getDocs(examsRef);
    const examsToDelete: string[] = [];

    querySnapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const examYear = data.schoolYear || data.created?.slice(0, 4) || "2024";
        if (examYear === schoolYear) {
            examsToDelete.push(docSnap.id);
        }
    });

    const deletePromises = examsToDelete.map((id) => deleteDoc(doc(db, "exams", id)));
    await Promise.all(deletePromises);

    return { deletedCount: examsToDelete.length };
}

export function getUserRegionName(user: User | null | undefined, schools: School[] = []): string | undefined {
    if (!user) return undefined;
    return (
        user.region ||
        (user.school?.startsWith("Región")
            ? user.school
            : schools.find((s) => s.name === user.school)?.region)
    );
}

/**
 * Regla centralizada de visibilidad de exámenes:
 * - Evaluador / Administrador: ven todos los exámenes.
 * - Si el examen fue creado por un Docente:
 *   - Docente: solo ve los propios (createdById === user.id), nunca los de colegas.
 *   - Director: solo ve los creados por docentes de su misma escuela.
 *   - Referente: solo ve los de escuelas pertenecientes a su región.
 * - Si el examen fue creado por un cargo superior (o legado sin autor):
 *   - Docente: ve los de su grado (y región si fue creado por Referente).
 *   - Director / Referente: mantienen alcance según región/escuela.
 */
export function canUserSeeExam(
    exam: Exam,
    user: User | null | undefined,
    schools: School[] = []
): boolean {
    if (!user) return false;

    if (user.role === "Evaluador" || user.role === "Administrador") {
        return true;
    }

    const createdByDocente = exam.createdByRole === "Docente";

    if (user.role === "Docente") {
        if (createdByDocente) {
            return !!exam.createdById && exam.createdById === user.id;
        }
        if (exam.createdByRole === "Referente" && exam.region) {
            const docenteRegion = getUserRegionName(user, schools);
            if (docenteRegion && exam.region !== docenteRegion) {
                return false;
            }
        }
        return exam.grade === user.grade;
    }

    if (user.role === "Director") {
        if (createdByDocente) {
            return !!user.school && exam.school === user.school;
        }
        if (exam.createdByRole === "Referente" && exam.region) {
            const directorRegion = getUserRegionName(user, schools);
            if (directorRegion && exam.region !== directorRegion) {
                return false;
            }
        }
        return true;
    }

    if (user.role === "Referente") {
        const userRegion = getUserRegionName(user, schools);
        if (!userRegion) return true;
        const regionSchoolNames = new Set(
            schools.filter((s) => s.region === userRegion).map((s) => s.name)
        );
        if (createdByDocente) {
            if (exam.region) return exam.region === userRegion;
            if (exam.school) return regionSchoolNames.has(exam.school);
            return false;
        }
        if (exam.createdByRole === "Referente" && exam.region) {
            return exam.region === userRegion;
        }
        return true;
    }

    return true;
}

export function canUserManageExam(exam: Exam, user: User | null | undefined): boolean {
    if (!user) return false;
    if (user.role === "Evaluador" || user.role === "Administrador" || user.role === "Referente") {
        return true;
    }
    if (user.role === "Docente") {
        return exam.createdByRole === "Docente" && !!exam.createdById && exam.createdById === user.id;
    }
    return false;
}
