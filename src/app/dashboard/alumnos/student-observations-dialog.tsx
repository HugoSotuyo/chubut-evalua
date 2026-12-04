"use client";

import { useState, useMemo, useEffect } from "react";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CalendarX2,
  Clock,
  FileWarning,
  BookOpen,
  Users,
  Award,
  MessageSquare,
  Plus,
  Printer,
  Pencil,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Search,
  ClipboardList,
  GraduationCap,
  X,
  ArrowLeft,
  Handshake,
} from "lucide-react";
import { useAuth } from "@/context/auth-context";
import { useObservations } from "@/context/observations-context";
import { useToast } from "@/hooks/use-toast";
import type {
  Student,
  Result,
  StudentObservation,
  ObservationType,
  ObservationStatus,
} from "@/lib/types";

interface StudentObservationsDialogProps {
  student: Student | null;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  studentResults?: Result[];
  approvalThreshold?: number;
  onBackToDiagnostic?: () => void;
}

const OBSERVATION_TYPES: ObservationType[] = [
  "Inasistencia",
  "Tardanza",
  "Acta",
  "Observación Pedagógica",
  "Convivencia",
  "Felicitación",
  "Reunión con Padres",
];

const FOLLOW_UP_STATUSES: ObservationStatus[] = [
  "Pendiente de conversar",
  "Tratado con familia",
  "Informativo",
];

function getTypeMeta(type: ObservationType) {
  switch (type) {
    case "Inasistencia":
      return {
        icon: CalendarX2,
        badgeClass: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
        cardBorder: "border-l-4 border-l-rose-500",
        label: "Inasistencia",
      };
    case "Tardanza":
      return {
        icon: Clock,
        badgeClass: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
        cardBorder: "border-l-4 border-l-amber-500",
        label: "Tardanza",
      };
    case "Acta":
      return {
        icon: FileWarning,
        badgeClass: "bg-red-600/15 text-red-700 dark:text-red-300 border-red-600/30",
        cardBorder: "border-l-4 border-l-red-600",
        label: "Acta",
      };
    case "Observación Pedagógica":
      return {
        icon: BookOpen,
        badgeClass: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
        cardBorder: "border-l-4 border-l-sky-500",
        label: "Observación Pedagógica",
      };
    case "Convivencia":
      return {
        icon: MessageSquare,
        badgeClass: "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30",
        cardBorder: "border-l-4 border-l-orange-500",
        label: "Convivencia",
      };
    case "Felicitación":
      return {
        icon: Award,
        badgeClass: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
        cardBorder: "border-l-4 border-l-emerald-500",
        label: "Felicitación",
      };
    case "Reunión con Padres":
      return {
        icon: Handshake,
        badgeClass: "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30",
        cardBorder: "border-l-4 border-l-violet-500",
        label: "Reunión con Padres",
      };
  }
}

function formatDisplayDate(dateStr: string) {
  if (!dateStr) return "-";
  try {
    return format(parseISO(dateStr), "dd/MM/yyyy", { locale: es });
  } catch {
    return dateStr;
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function StudentObservationsDialog({
  student,
  isOpen,
  onOpenChange,
  studentResults = [],
  approvalThreshold = 60,
  onBackToDiagnostic,
}: StudentObservationsDialogProps) {
  const { user } = useAuth();
  const { observations: allObservations, addObservation, updateObservation, deleteObservation } =
    useObservations();
  const { toast } = useToast();

  // Form visibility & editing state
  const [isFormVisible, setIsFormVisible] = useState(false);
  const [editingObs, setEditingObs] = useState<StudentObservation | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form fields
  const [type, setType] = useState<ObservationType>("Observación Pedagógica");
  const [date, setDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [justified, setJustified] = useState(false);
  const [halfDay, setHalfDay] = useState(false);
  const [followUpStatus, setFollowUpStatus] = useState<ObservationStatus>("Pendiente de conversar");

  // Filters
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const canModify = user?.role !== "Referente";

  // Reset filters/form when student changes
  useEffect(() => {
    if (isOpen) {
      setIsFormVisible(false);
      setEditingObs(null);
      setTypeFilter("all");
      setStatusFilter("all");
      setSearchQuery("");
    }
  }, [isOpen, student?.id]);

  // Filter observations for this student
  const studentObservations = useMemo(() => {
    if (!student) return [];
    return allObservations
      .filter((o) => o.studentId === student.id)
      .sort((a, b) => {
        const dateCmp = (b.date || "").localeCompare(a.date || "");
        if (dateCmp !== 0) return dateCmp;
        return (b.createdAt || "").localeCompare(a.createdAt || "");
      });
  }, [allObservations, student]);

  // Academic summary & attendance KPIs
  const summary = useMemo(() => {
    const absences = studentObservations.filter((o) => o.type === "Inasistencia");
    const totalAbsenceDays = absences.reduce((sum, o) => sum + (o.halfDay ? 0.5 : 1), 0);
    const justifiedDays = absences
      .filter((o) => o.justified)
      .reduce((sum, o) => sum + (o.halfDay ? 0.5 : 1), 0);
    const unjustifiedDays = totalAbsenceDays - justifiedDays;
    const tardanzasCount = studentObservations.filter((o) => o.type === "Tardanza").length;

    const actasCount = studentObservations.filter((o) => o.type === "Acta").length;
    const meetingsCount = studentObservations.filter((o) => o.type === "Reunión con Padres").length;
    const pendingFamilyCount = studentObservations.filter(
      (o) => o.followUpStatus === "Pendiente de conversar"
    ).length;

    const pedagogicalAndBehaviorCount = studentObservations.filter(
      (o) =>
        o.type === "Observación Pedagógica" ||
        o.type === "Convivencia" ||
        o.type === "Felicitación"
    ).length;
    const felicitacionesCount = studentObservations.filter((o) => o.type === "Felicitación").length;

    const examsCount = studentResults.length;
    const avgScorePercent =
      examsCount > 0
        ? studentResults.reduce((sum, r) => sum + (r.score || 0), 0) / examsCount
        : null;
    const isApproved = avgScorePercent !== null ? avgScorePercent >= approvalThreshold : null;

    return {
      totalAbsenceDays,
      justifiedDays,
      unjustifiedDays,
      tardanzasCount,
      actasCount,
      meetingsCount,
      pendingFamilyCount,
      pedagogicalAndBehaviorCount,
      felicitacionesCount,
      examsCount,
      avgScorePercent,
      isApproved,
    };
  }, [studentObservations, studentResults, approvalThreshold]);

  // Timeline filtered list
  const filteredObservations = useMemo(() => {
    return studentObservations.filter((obs) => {
      if (typeFilter !== "all" && obs.type !== typeFilter) return false;
      if (statusFilter !== "all" && obs.followUpStatus !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = (obs.title || "").toLowerCase().includes(q);
        const matchesDesc = (obs.description || "").toLowerCase().includes(q);
        const matchesAuthor = (obs.authorName || "").toLowerCase().includes(q);
        if (!matchesTitle && !matchesDesc && !matchesAuthor) return false;
      }
      return true;
    });
  }, [studentObservations, typeFilter, statusFilter, searchQuery]);

  const resetForm = () => {
    setEditingObs(null);
    setType("Observación Pedagógica");
    setDate(new Date().toISOString().slice(0, 10));
    setTitle("");
    setDescription("");
    setJustified(false);
    setHalfDay(false);
    setFollowUpStatus("Pendiente de conversar");
  };

  const handleOpenNewForm = () => {
    resetForm();
    setIsFormVisible(true);
  };

  const handleEditObservation = (obs: StudentObservation) => {
    setEditingObs(obs);
    setType(obs.type);
    setDate(obs.date || new Date().toISOString().slice(0, 10));
    setTitle(obs.title || "");
    setDescription(obs.description || "");
    setJustified(!!obs.justified);
    setHalfDay(!!obs.halfDay);
    setFollowUpStatus(obs.followUpStatus || "Informativo");
    setIsFormVisible(true);
  };

  const handleSaveObservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!student || !user || isSubmitting) return;

    const trimmedDesc = description.trim();
    if (!trimmedDesc && type !== "Inasistencia" && type !== "Tardanza") {
      toast({
        variant: "destructive",
        title: "Falta descripción",
        description: "Por favor, ingresa el detalle de la observación, acta o reunión.",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const isAttendanceType = type === "Inasistencia" || type === "Tardanza";
      const finalDescription =
        trimmedDesc ||
        (type === "Inasistencia"
          ? justified
            ? "Inasistencia justificada."
            : "Inasistencia injustificada."
          : justified
          ? "Llegada tarde justificada."
          : "Llegada tarde sin justificar.");

      if (editingObs) {
        await updateObservation({
          ...editingObs,
          type,
          date,
          title: title.trim() || undefined,
          description: finalDescription,
          justified: isAttendanceType ? justified : undefined,
          halfDay: type === "Inasistencia" ? halfDay : undefined,
          followUpStatus,
        });
        toast({
          title: "Registro Actualizado",
          description: "La observación fue actualizada correctamente.",
        });
      } else {
        await addObservation({
          studentId: student.id,
          studentName: student.name,
          school: student.school,
          grade: student.grade,
          course: student.course,
          schoolYear: student.schoolYear,
          type,
          date,
          title: title.trim() || undefined,
          description: finalDescription,
          justified: isAttendanceType ? justified : undefined,
          halfDay: type === "Inasistencia" ? halfDay : undefined,
          followUpStatus,
          authorId: user.id,
          authorName: user.name,
          authorRole: user.role,
        });
        toast({
          title: "Registro Guardado",
          description: `Se agregó el registro de ${type} al legajo de ${student.name}.`,
        });
      }

      resetForm();
      setIsFormVisible(false);
    } catch (error) {
      console.error("Error saving observation:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "No se pudo guardar el registro. Intenta nuevamente.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteObservation = async (obsId: string) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await deleteObservation(obsId);
      toast({
        title: "Registro Eliminado",
        description: "El registro fue eliminado del legajo del alumno.",
      });
    } catch {
      toast({
        variant: "destructive",
        title: "Error",
        description: "No se pudo eliminar el registro.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleFollowUpStatus = async (obs: StudentObservation) => {
    if (!canModify || isSubmitting) return;
    const nextStatus: ObservationStatus =
      obs.followUpStatus === "Pendiente de conversar"
        ? "Tratado con familia"
        : obs.followUpStatus === "Tratado con familia"
        ? "Informativo"
        : "Pendiente de conversar";

    setIsSubmitting(true);
    try {
      await updateObservation({
        ...obs,
        followUpStatus: nextStatus,
      });
      toast({
        title: "Estado actualizado",
        description: `Marcado como "${nextStatus}".`,
      });
    } catch {
      toast({
        variant: "destructive",
        title: "Error",
        description: "No se pudo cambiar el estado.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePrintSheet = () => {
    if (!student) return;
    const printWindow = window.open("", "_blank", "width=900,height=700");
    if (!printWindow) {
      toast({
        variant: "destructive",
        title: "Ventana bloqueada",
        description: "Permite las ventanas emergentes para imprimir la ficha del alumno.",
      });
      return;
    }

    const todayFormatted = format(new Date(), "dd/MM/yyyy HH:mm", { locale: es });
    const examsRows =
      studentResults.length > 0
        ? studentResults
            .map(
              (r) => `
          <tr>
            <td>${escapeHtml(r.examName)}</td>
            <td style="text-align:center;">${r.score.toFixed(1)}% (${(r.score / 10).toFixed(1)}/10)</td>
            <td style="text-align:center;">${escapeHtml(r.status)}</td>
          </tr>`
            )
            .join("")
        : `<tr><td colspan="3" style="text-align:center;color:#64748b;">Sin exámenes calificados</td></tr>`;

    const obsRows =
      studentObservations.length > 0
        ? studentObservations
            .map((o) => {
              const extraDetails: string[] = [];
              if (o.type === "Inasistencia" || o.type === "Tardanza") {
                extraDetails.push(o.justified ? "Justificada" : "Injustificada");
                if (o.halfDay) extraDetails.push("Media falta");
              }
              if (o.title) extraDetails.push(escapeHtml(o.title));

              return `
          <tr>
            <td style="white-space:nowrap;">${escapeHtml(formatDisplayDate(o.date))}</td>
            <td><strong>${escapeHtml(o.type)}</strong>${
                extraDetails.length > 0
                  ? `<div style="font-size:11px;color:#475569;">${extraDetails.join(" • ")}</div>`
                  : ""
              }</td>
            <td>${escapeHtml(o.description)}</td>
            <td style="font-size:11px;">${escapeHtml(o.followUpStatus)}</td>
            <td style="font-size:11px;">${escapeHtml(o.authorName)}<br/><span style="color:#64748b;">(${escapeHtml(o.authorRole)})</span></td>
          </tr>`;
            })
            .join("")
        : `<tr><td colspan="5" style="text-align:center;color:#64748b;">No hay observaciones ni inasistencias registradas.</td></tr>`;

    const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Ficha del Alumno - ${escapeHtml(student.name)}</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 28px; font-size: 13px; line-height: 1.45; }
    .header { border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: flex-end; }
    .header h1 { margin: 0 0 4px 0; font-size: 20px; }
    .header .meta { font-size: 12px; color: #475569; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 20px; }
    .kpi { border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px; background: #f8fafc; }
    .kpi-label { font-size: 11px; color: #475569; text-transform: uppercase; font-weight: bold; }
    .kpi-val { font-size: 18px; font-weight: bold; margin: 4px 0 2px 0; }
    .kpi-sub { font-size: 11px; color: #64748b; }
    h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; margin: 18px 0 10px 0; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 7px 8px; text-align: left; vertical-align: top; }
    th { background: #f1f5f9; font-weight: bold; }
    .signatures { display: grid; grid-template-columns: repeat(3, 1fr); gap: 28px; margin-top: 48px; page-break-inside: avoid; }
    .sig-box { border-top: 1px solid #334155; padding-top: 6px; text-align: center; font-size: 11px; color: #475569; }
    @media print { body { margin: 15px; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>Ficha Integral de Seguimiento Escolar</h1>
      <div class="meta">
        <strong>Alumno/a:</strong> ${escapeHtml(student.name)} &nbsp;|&nbsp;
        <strong>DNI:</strong> ${escapeHtml(student.dni)} &nbsp;|&nbsp;
        <strong>Curso:</strong> ${escapeHtml(student.grade)} "${escapeHtml(student.course)}"
      </div>
      <div class="meta">
        <strong>Establecimiento:</strong> ${escapeHtml(student.school)} &nbsp;|&nbsp;
        <strong>Ciclo Lectivo:</strong> ${escapeHtml(student.schoolYear)}
      </div>
    </div>
    <div class="meta" style="text-align:right;">
      Emitido el ${escapeHtml(todayFormatted)}
    </div>
  </div>

  <div class="kpis">
    <div class="kpi">
      <div class="kpi-label">Promedio Académico</div>
      <div class="kpi-val">${summary.avgScorePercent !== null ? `${summary.avgScorePercent.toFixed(1)}%` : "-"}</div>
      <div class="kpi-sub">${summary.examsCount} examen(es) • ${summary.isApproved === null ? "Sin evaluar" : summary.isApproved ? "Aprobado" : "Desaprobado"}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Inasistencias</div>
      <div class="kpi-val">${summary.totalAbsenceDays}</div>
      <div class="kpi-sub">Just.: ${summary.justifiedDays} • Injust.: ${summary.unjustifiedDays} • Tard.: ${summary.tardanzasCount}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Actas y Reuniones</div>
      <div class="kpi-val">${summary.actasCount} / ${summary.meetingsCount}</div>
      <div class="kpi-sub">${summary.pendingFamilyCount} pendiente(s) con familia</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Observaciones</div>
      <div class="kpi-val">${summary.pedagogicalAndBehaviorCount}</div>
      <div class="kpi-sub">${summary.felicitacionesCount} felicitación(es)</div>
    </div>
  </div>

  <h2>1. Rendimiento en Evaluaciones</h2>
  <table>
    <thead>
      <tr>
        <th>Evaluación</th>
        <th style="width:160px;text-align:center;">Calificación</th>
        <th style="width:120px;text-align:center;">Condición</th>
      </tr>
    </thead>
    <tbody>${examsRows}</tbody>
  </table>

  <h2>2. Registro de Asistencia, Actas y Observaciones</h2>
  <table>
    <thead>
      <tr>
        <th style="width:85px;">Fecha</th>
        <th style="width:145px;">Tipo / Categoría</th>
        <th>Detalle / Acuerdos</th>
        <th style="width:110px;">Estado</th>
        <th style="width:125px;">Docente / Autor</th>
      </tr>
    </thead>
    <tbody>${obsRows}</tbody>
  </table>

  <div class="signatures">
    <div class="sig-box">Firma del Docente</div>
    <div class="sig-box">Firma del Padre / Madre / Tutor</div>
    <div class="sig-box">Sello y Firma Directivo</div>
  </div>
</body>
</html>`;

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 250);
  };

  if (!student) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[92vh] flex flex-col p-0 overflow-hidden">
        {/* Header fijo */}
        <div className="p-6 pr-20 border-b bg-muted/20 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <Badge variant="outline" className="font-semibold">
                  {student.grade} - {student.course}
                </Badge>
                {student.school && <Badge variant="secondary">{student.school}</Badge>}
                <Badge variant="outline" className="text-muted-foreground font-mono">
                  DNI: {student.dni}
                </Badge>
                <Badge variant="outline" className="text-muted-foreground">
                  Ciclo {student.schoolYear}
                </Badge>
              </div>
              <DialogTitle className="text-2xl font-bold tracking-tight flex items-center gap-2">
                <ClipboardList className="h-6 w-6 text-primary shrink-0" />
                <span>Ficha de Observaciones: {student.name}</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                Historial integral de asistencia, actas, comportamiento académico y entrevistas con familias.
              </DialogDescription>
            </div>

            <div className="flex items-center gap-2 flex-wrap shrink-0">
              {onBackToDiagnostic && (
                <Button variant="outline" size="sm" onClick={onBackToDiagnostic}>
                  <ArrowLeft className="mr-1.5 h-4 w-4" />
                  Ver Diagnóstico
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={handlePrintSheet}>
                <Printer className="mr-1.5 h-4 w-4" />
                Imprimir Ficha
              </Button>
              {canModify && !isFormVisible && (
                <Button size="sm" onClick={handleOpenNewForm}>
                  <Plus className="mr-1.5 h-4 w-4" />
                  Nuevo Registro
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Contenido scrolleable */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Panel de 4 KPIs resumen para reunión con padres */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Card
              className={
                summary.unjustifiedDays >= 5
                  ? "border-destructive/40 bg-destructive/5"
                  : "bg-card/50"
              }
            >
              <CardContent className="p-3.5 space-y-1">
                <div className="flex items-center justify-between text-muted-foreground">
                  <span className="text-xs font-medium">Inasistencias</span>
                  <CalendarX2
                    className={`h-4 w-4 ${
                      summary.unjustifiedDays >= 5 ? "text-destructive" : "text-rose-500"
                    }`}
                  />
                </div>
                <div className="text-xl font-bold">{summary.totalAbsenceDays}</div>
                <p className="text-[11px] text-muted-foreground">
                  {summary.justifiedDays} just. • {summary.unjustifiedDays} injust. •{" "}
                  {summary.tardanzasCount} tard.
                </p>
              </CardContent>
            </Card>

            <Card
              className={
                summary.pendingFamilyCount > 0
                  ? "border-amber-500/40 bg-amber-500/5"
                  : "bg-card/50"
              }
            >
              <CardContent className="p-3.5 space-y-1">
                <div className="flex items-center justify-between text-muted-foreground">
                  <span className="text-xs font-medium">Actas y Reuniones</span>
                  <FileWarning className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                </div>
                <div className="text-xl font-bold">
                  {summary.actasCount} <span className="text-sm font-normal text-muted-foreground">actas</span>{" "}
                  / {summary.meetingsCount} <span className="text-sm font-normal text-muted-foreground">reun.</span>
                </div>
                <p className="text-[11px] text-muted-foreground font-medium">
                  {summary.pendingFamilyCount > 0
                    ? `${summary.pendingFamilyCount} pendiente(s) de conversar`
                    : "Sin temas pendientes con familia"}
                </p>
              </CardContent>
            </Card>

            <Card className="bg-card/50">
              <CardContent className="p-3.5 space-y-1">
                <div className="flex items-center justify-between text-muted-foreground">
                  <span className="text-xs font-medium">Seguimiento Docente</span>
                  <BookOpen className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                </div>
                <div className="text-xl font-bold">{summary.pedagogicalAndBehaviorCount}</div>
                <p className="text-[11px] text-muted-foreground">
                  {summary.felicitacionesCount > 0
                    ? `Incluye ${summary.felicitacionesCount} felicitación(es)`
                    : "Notas pedagógicas y convivencia"}
                </p>
              </CardContent>
            </Card>

            <Card className="bg-card/50">
              <CardContent className="p-3.5 space-y-1">
                <div className="flex items-center justify-between text-muted-foreground">
                  <span className="text-xs font-medium">Promedio Exámenes</span>
                  <GraduationCap className="h-4 w-4 text-primary" />
                </div>
                <div className="text-xl font-bold">
                  {summary.avgScorePercent !== null ? `${summary.avgScorePercent.toFixed(1)}%` : "-"}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {summary.avgScorePercent !== null
                    ? `${(summary.avgScorePercent / 10).toFixed(1)}/10 (${summary.examsCount} eval.) • ${
                        summary.isApproved ? "Aprobado" : "Desaprobado"
                      }`
                    : "Sin evaluaciones cargadas"}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Formulario de Alta / Edición */}
          {canModify && isFormVisible && (
            <Card className="border-primary/40 bg-muted/10 shadow-sm">
              <CardContent className="p-4">
                <form onSubmit={handleSaveObservation} className="space-y-4">
                  <div className="flex items-center justify-between border-b pb-2.5">
                    <h4 className="text-sm font-bold flex items-center gap-2">
                      {editingObs ? (
                        <>
                          <Pencil className="h-4 w-4 text-primary" />
                          Editar Registro
                        </>
                      ) : (
                        <>
                          <Plus className="h-4 w-4 text-primary" />
                          Agregar Registro al Legajo
                        </>
                      )}
                    </h4>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => {
                        resetForm();
                        setIsFormVisible(false);
                      }}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="obs-type" className="text-xs font-medium">
                        Categoría / Tipo
                      </Label>
                      <Select
                        value={type}
                        onValueChange={(val: ObservationType) => {
                          setType(val);
                          if (val === "Reunión con Padres") {
                            setFollowUpStatus("Tratado con familia");
                          } else if (val === "Felicitación") {
                            setFollowUpStatus("Informativo");
                          }
                        }}
                      >
                        <SelectTrigger id="obs-type" className="h-9 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {OBSERVATION_TYPES.map((t) => (
                            <SelectItem key={t} value={t} className="text-xs">
                              {t}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="obs-date" className="text-xs font-medium">
                        Fecha
                      </Label>
                      <Input
                        id="obs-date"
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="h-9 text-xs"
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="obs-followup" className="text-xs font-medium">
                        Estado frente a la Familia
                      </Label>
                      <Select
                        value={followUpStatus}
                        onValueChange={(val: ObservationStatus) => setFollowUpStatus(val)}
                      >
                        <SelectTrigger id="obs-followup" className="h-9 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {FOLLOW_UP_STATUSES.map((s) => (
                            <SelectItem key={s} value={s} className="text-xs">
                              {s}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* Campos condicionales según tipo */}
                  {(type === "Inasistencia" || type === "Tardanza") && (
                    <div className="flex flex-wrap items-center gap-6 bg-background/70 p-2.5 rounded border">
                      <div className="flex items-center space-x-2">
                        <Checkbox
                          id="obs-justified"
                          checked={justified}
                          onCheckedChange={(checked) => setJustified(checked === true)}
                        />
                        <Label htmlFor="obs-justified" className="text-xs cursor-pointer">
                          {type === "Inasistencia"
                            ? "Inasistencia Justificada (presentó certificado/nota)"
                            : "Tardanza Justificada"}
                        </Label>
                      </div>
                      {type === "Inasistencia" && (
                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id="obs-halfday"
                            checked={halfDay}
                            onCheckedChange={(checked) => setHalfDay(checked === true)}
                          />
                          <Label htmlFor="obs-halfday" className="text-xs cursor-pointer">
                            Media falta (0.5)
                          </Label>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="obs-title" className="text-xs font-medium">
                      {type === "Acta"
                        ? "N° de Acta / Asunto"
                        : type === "Reunión con Padres"
                        ? "Tutor / Familiar Asistente"
                        : "Asunto o Título breve (opcional)"}
                    </Label>
                    <Input
                      id="obs-title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder={
                        type === "Acta"
                          ? "Ej: Acta N° 12 - Acuerdo de convivencia"
                          : type === "Reunión con Padres"
                          ? "Ej: Asistió Laura Gómez (Madre)"
                          : "Ej: Participación en clase / Entrega de trabajos"
                      }
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="obs-desc" className="text-xs font-medium">
                      Detalle / Descripción{" "}
                      {type !== "Inasistencia" && type !== "Tardanza" && (
                        <span className="text-destructive">*</span>
                      )}
                    </Label>
                    <Textarea
                      id="obs-desc"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      rows={3}
                      placeholder={
                        type === "Reunión con Padres"
                          ? "Resume los temas tratados, observaciones compartidas y compromisos asumidos..."
                          : type === "Inasistencia"
                          ? "Motivo de la falta o aclaración (opcional)..."
                          : "Describe la situación, comportamiento académico, seguimiento o sugerencia..."
                      }
                      className="text-xs"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        resetForm();
                        setIsFormVisible(false);
                      }}
                      disabled={isSubmitting}
                    >
                      Cancelar
                    </Button>
                    <Button type="submit" size="sm" disabled={isSubmitting}>
                      {isSubmitting
                        ? "Guardando..."
                        : editingObs
                        ? "Guardar Cambios"
                        : "Guardar Registro"}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Filtros e Historial */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold">
                  Historial y Línea de Tiempo ({filteredObservations.length})
                </h3>
                <p className="text-xs text-muted-foreground">
                  Haz clic en el estado de seguimiento para alternar entre pendiente y tratado con la familia.
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative w-full sm:w-44">
                  <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar detalle..."
                    className="h-8 text-xs pl-8"
                  />
                </div>

                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger className="h-8 text-xs w-[165px]">
                    <SelectValue placeholder="Todas las categorías" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas las categorías</SelectItem>
                    {OBSERVATION_TYPES.map((t) => (
                      <SelectItem key={t} value={t} className="text-xs">
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="h-8 text-xs w-[170px]">
                    <SelectValue placeholder="Estado familiar" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos los estados</SelectItem>
                    {FOLLOW_UP_STATUSES.map((s) => (
                      <SelectItem key={s} value={s} className="text-xs">
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Lista de registros */}
            {filteredObservations.length === 0 ? (
              <div className="text-center py-10 border rounded-lg bg-muted/10 space-y-2.5">
                <Users className="h-10 w-10 text-muted-foreground/40 mx-auto" />
                <h4 className="text-sm font-semibold">
                  {studentObservations.length === 0
                    ? "Legajo sin observaciones aún"
                    : "Sin resultados para los filtros aplicados"}
                </h4>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  {studentObservations.length === 0
                    ? "Registra inasistencias, actas, felicitaciones, observaciones docentes o acuerdos de reunión con padres."
                    : "Prueba limpiando los filtros o la búsqueda."}
                </p>
                {canModify && studentObservations.length === 0 && !isFormVisible && (
                  <Button size="sm" variant="outline" onClick={handleOpenNewForm} className="mt-2">
                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                    Cargar primer registro
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {filteredObservations.map((obs) => {
                  const meta = getTypeMeta(obs.type);
                  const IconComponent = meta.icon;
                  const canEditItem =
                    canModify &&
                    (user?.id === obs.authorId ||
                      user?.role === "Director" ||
                      user?.role === "Administrador" ||
                      user?.role === "Evaluador");

                  return (
                    <Card key={obs.id} className={`bg-card/60 ${meta.cardBorder}`}>
                      <CardContent className="p-4 space-y-2">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge variant="outline" className={`${meta.badgeClass} text-xs gap-1 font-semibold`}>
                              <IconComponent className="h-3.5 w-3.5" />
                              {meta.label}
                            </Badge>
                            <span className="text-xs font-mono text-muted-foreground">
                              {formatDisplayDate(obs.date)}
                            </span>
                            {(obs.type === "Inasistencia" || obs.type === "Tardanza") && (
                              <Badge
                                variant="outline"
                                className={
                                  obs.justified
                                    ? "text-[10px] border-emerald-500/40 text-emerald-700 dark:text-emerald-400"
                                    : "text-[10px] border-rose-500/40 text-rose-700 dark:text-rose-400"
                                }
                              >
                                {obs.justified ? "Justificada" : "Injustificada"}
                              </Badge>
                            )}
                            {obs.type === "Inasistencia" && obs.halfDay && (
                              <Badge variant="secondary" className="text-[10px]">
                                Media falta (0.5)
                              </Badge>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 self-start sm:self-center">
                            <button
                              type="button"
                              onClick={() => handleToggleFollowUpStatus(obs)}
                              disabled={!canModify || isSubmitting}
                              title={
                                canModify
                                  ? "Clic para cambiar estado de seguimiento con familia"
                                  : undefined
                              }
                              className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border transition-colors ${
                                obs.followUpStatus === "Pendiente de conversar"
                                  ? "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/25"
                                  : obs.followUpStatus === "Tratado con familia"
                                  ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25"
                                  : "bg-muted text-muted-foreground border-border hover:bg-muted/80"
                              } ${canModify ? "cursor-pointer" : "cursor-default"}`}
                            >
                              {obs.followUpStatus === "Pendiente de conversar" && (
                                <AlertCircle className="h-3 w-3" />
                              )}
                              {obs.followUpStatus === "Tratado con familia" && (
                                <CheckCircle2 className="h-3 w-3" />
                              )}
                              <span>{obs.followUpStatus}</span>
                            </button>

                            {canEditItem && (
                              <>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                  onClick={() => handleEditObservation(obs)}
                                  title="Editar registro"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-muted-foreground hover:text-destructive"
                                  onClick={() => handleDeleteObservation(obs.id)}
                                  disabled={isSubmitting}
                                  title="Eliminar registro"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </>
                            )}
                          </div>
                        </div>

                        {obs.title && (
                          <div className="text-sm font-semibold text-foreground">{obs.title}</div>
                        )}

                        <p className="text-xs sm:text-sm text-foreground/90 whitespace-pre-line">
                          {obs.description}
                        </p>

                        <div className="text-[11px] text-muted-foreground pt-1 border-t border-border/40 flex items-center justify-between">
                          <span>
                            Cargado por: <strong className="font-medium">{obs.authorName}</strong> (
                            {obs.authorRole})
                          </span>
                          {obs.updatedAt && <span>Editado</span>}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t bg-muted/20 flex items-center justify-between">
          <div className="text-xs text-muted-foreground">
            {studentObservations.length} registro(s) en el legajo del ciclo {student.schoolYear}
          </div>
          <DialogClose asChild>
            <Button variant="outline" size="sm">
              Cerrar
            </Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
