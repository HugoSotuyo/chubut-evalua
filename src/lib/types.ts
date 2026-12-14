
export type UserRole = "Evaluador" | "Referente" | "Administrador" | "Director" | "Docente";

export type User = {
  id: string;
  name: string;
  email: string;
  password?: string;
  role: UserRole;
  school: string;
  status: "Activo" | "Pendiente" | "Inactivo" | "Bloqueado";
  grade?: string;
  course?: string;
  dni?: string;
  schoolYear: string;
  fcmTokens?: string[];
  region?: string;
};

export type Question = {
  consigna: string;
  respuesta: string;
  puntaje: number;
  allowedScores?: number[];
};

export type Exam = {
    id: string;
    name: string;
    tema: string;
    grade: string;
    created: string;
    status: "Abierto" | "Cerrado";
    questions: Question[];
    fileDataUrl?: string;
    fileName?: string;
    schoolYear?: string;
    createdById?: string;
    createdByName?: string;
    createdByRole?: UserRole;
    school?: string;
    region?: string;
};

export type Student = {
  id: string;
  name: string;
  dni: string;
  grade: string;
  course: string;
  school: string;
  schoolYear: string;
  results?: Result[];
};

export type Result = {
  id: string;
  studentId: string;
  studentName: string;
  examId: string;
  examName: string;
  school: string;
  grade: string;
  course: string;
  schoolYear: string;
  status: "Aprobado" | "Desaprobado";
  score: number; // Percentage score
  scores: Record<number, number>; // Score per question
  totalScore: number;
  maxScore: number;
};

export type School = {
  id: string;
  name: string;
  region: string;
  regionId: string;
  status: "Activa" | "Inactiva";
};

export type Region = {
    id: string;
    name: string;
};

export type AuditAction = 
  | "CREAR_EXAMEN"
  | "EDITAR_EXAMEN"
  | "ELIMINAR_EXAMEN"
  | "CAMBIAR_ESTADO_EXAMEN"
  | "ALTA_USUARIO_PENDIENTE"
  | "HABILITAR_USUARIO"
  | "EDITAR_USUARIO"
  | "ELIMINAR_USUARIO"
  | "CAMBIAR_CONTRASENA"
  | "CREAR_ESCUELA"
  | "EDITAR_ESCUELA"
  | "ELIMINAR_ESCUELA"
  | "CAMBIAR_ESTADO_ESCUELA"
  | "CREAR_REGION"
  | "ELIMINAR_REGION"
  | "ACTUALIZAR_PARAMETROS"
  | "CREAR_CICLO_LECTIVO"
  | "DEPURAR_DATOS";

export type AuditLog = {
    id: string;
    user: string;
    action: AuditAction;
    details: string;
    timestamp: string; // ISO 8601 string
};

export type SystemSettings = {
    approvalThreshold: number;
    currentSchoolYear: string;
    correctScore: number;
    partialScore: number;
    incorrectScore: number;
    defaultScore: number;
    scoreStep: number;
    schoolYears?: string[];
};

export type ObservationType =
  | "Inasistencia"
  | "Tardanza"
  | "Acta"
  | "Observación Pedagógica"
  | "Convivencia"
  | "Felicitación"
  | "Reunión con Padres";

export type ObservationStatus =
  | "Pendiente de conversar"
  | "Tratado con familia"
  | "Informativo";

export type StudentObservation = {
  id: string;
  studentId: string;
  studentName: string;
  school: string;
  grade: string;
  course: string;
  schoolYear: string;
  type: ObservationType;
  date: string; // YYYY-MM-DD
  title?: string; // ej. N° de Acta, Tutor presente, o asunto breve
  description: string;
  justified?: boolean; // Para Inasistencia / Tardanza
  halfDay?: boolean; // Media falta para Inasistencia
  followUpStatus: ObservationStatus;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  createdAt: string; // ISO string
  updatedAt?: string;
};
