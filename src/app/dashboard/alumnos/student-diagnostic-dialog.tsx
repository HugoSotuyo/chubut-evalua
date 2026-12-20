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
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  BarChart2,
  ArrowUpDown,
  BookOpen,
  Award,
  Users,
  Percent,
  Sparkles,
  Lightbulb,
  FileText,
  Check,
  X,
  Target,
  GraduationCap,
  ClipboardList,
} from "lucide-react";
import type { Student, Exam, Result } from "@/lib/types";

interface StudentDiagnosticDialogProps {
  student: Student | null;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  studentResults: Result[];
  allExams: Exam[];
  initialMateria?: string;
  initialResultId?: string;
  approvalThreshold?: number;
  onOpenObservations?: (student: Student) => void;
  observationsCount?: number;
}

export type StudentQuestionStat = {
  index: number;
  questionNumber: number;
  consigna: string;
  respuesta: string;
  maxScore: number;
  studentScore: number;
  rendimiento: number;
  difficulty: "alta" | "media" | "baja";
  status: "Logrado" | "Parcial" | "Requiere Refuerzo";
};

export function StudentDiagnosticDialog({
  student,
  isOpen,
  onOpenChange,
  studentResults,
  allExams,
  initialMateria,
  initialResultId,
  approvalThreshold = 60,
  onOpenObservations,
  observationsCount = 0,
}: StudentDiagnosticDialogProps) {
  const [selectedResultId, setSelectedResultId] = useState<string>("");
  const [sortBy, setSortBy] = useState<"index" | "difficulty-desc" | "difficulty-asc">("difficulty-desc");
  const [difficultyFilter, setDifficultyFilter] = useState<"all" | "alta" | "media" | "baja">("all");

  // Map examId -> Exam
  const examMap = useMemo(() => {
    const map = new Map<string, Exam>();
    allExams.forEach((e) => {
      map.set(e.id, e);
      map.set(e.name, e);
    });
    return map;
  }, [allExams]);

  // Filter student results if initialMateria is specified and not "all"
  const candidateResults = useMemo(() => {
    if (!studentResults || studentResults.length === 0) return [];
    return studentResults;
  }, [studentResults]);

  // Set initial selected result when candidate results change or dialog opens
  useEffect(() => {
    if (!isOpen) return;

    if (candidateResults.length === 0) {
      setSelectedResultId("");
      return;
    }

    if (initialResultId && candidateResults.some((r) => r.id === initialResultId)) {
      setSelectedResultId(initialResultId);
      return;
    }

    // Try to find a result matching the initialMateria if provided
    if (initialMateria && initialMateria !== "all") {
      const match = candidateResults.find((r) => {
        const exam = examMap.get(r.examId) || examMap.get(r.examName);
        return exam?.tema === initialMateria;
      });
      if (match) {
        setSelectedResultId(match.id);
        return;
      }
    }

    // Fallback to first result or keep current if valid
    setSelectedResultId((prev) =>
      candidateResults.some((r) => r.id === prev) ? prev : candidateResults[0].id
    );
  }, [isOpen, candidateResults, initialResultId, initialMateria, examMap]);

  const activeResult = useMemo(() => {
    return candidateResults.find((r) => r.id === selectedResultId) || candidateResults[0] || null;
  }, [candidateResults, selectedResultId]);

  const activeExam = useMemo(() => {
    if (!activeResult) return null;
    return examMap.get(activeResult.examId) || examMap.get(activeResult.examName) || null;
  }, [activeResult, examMap]);

  // Compute question stats for the active student & result
  const questionsStats = useMemo<StudentQuestionStat[]>(() => {
    if (!activeExam || !activeExam.questions || !activeResult) return [];

    return activeExam.questions.map((q, index) => {
      const maxScore = q.puntaje || 0;
      let studentScore = 0;

      if (activeResult.scores) {
        const scoreVal = activeResult.scores[index] ?? (activeResult.scores as any)?.[String(index)];
        if (typeof scoreVal === "number" && !isNaN(scoreVal)) {
          studentScore = scoreVal;
        }
      }

      const rendimiento = maxScore > 0 ? (studentScore / maxScore) * 100 : 0;

      let difficulty: "alta" | "media" | "baja" = "baja";
      let status: "Logrado" | "Parcial" | "Requiere Refuerzo" = "Logrado";

      if (rendimiento < 50) {
        difficulty = "alta";
        status = "Requiere Refuerzo";
      } else if (rendimiento < 75) {
        difficulty = "media";
        status = "Parcial";
      } else {
        difficulty = "baja";
        status = "Logrado";
      }

      return {
        index,
        questionNumber: index + 1,
        consigna: q.consigna,
        respuesta: q.respuesta,
        maxScore,
        studentScore,
        rendimiento,
        difficulty,
        status,
      };
    });
  }, [activeExam, activeResult]);

  const sortedAndFilteredQuestions = useMemo(() => {
    let list = [...questionsStats];

    if (difficultyFilter !== "all") {
      list = list.filter((q) => q.difficulty === difficultyFilter);
    }

    if (sortBy === "difficulty-desc") {
      // Mayor dificultad primero: menor rendimiento primero (prioriza refuerzo)
      list.sort((a, b) => a.rendimiento - b.rendimiento);
    } else if (sortBy === "difficulty-asc") {
      // Menor dificultad primero: mayor rendimiento primero
      list.sort((a, b) => b.rendimiento - a.rendimiento);
    } else {
      // Orden original
      list.sort((a, b) => a.index - b.index);
    }

    return list;
  }, [questionsStats, sortBy, difficultyFilter]);

  const diagnosticSummary = useMemo(() => {
    if (!activeResult || !activeExam) return null;

    const totalMaxExamScore = activeExam.questions.reduce((sum, q) => sum + (q.puntaje || 0), 0);
    const totalScoreObtained =
      typeof activeResult.totalScore === "number"
        ? activeResult.totalScore
        : Object.values(activeResult.scores || {}).reduce((sum, val) => sum + (typeof val === "number" ? val : 0), 0);

    const scorePercent = totalMaxExamScore > 0 ? (totalScoreObtained / totalMaxExamScore) * 100 : activeResult.score || 0;
    const isApproved = scorePercent >= approvalThreshold;

    const highDifficultyQuestions = questionsStats.filter((q) => q.difficulty === "alta");
    const mediumDifficultyQuestions = questionsStats.filter((q) => q.difficulty === "media");
    const lowDifficultyQuestions = questionsStats.filter((q) => q.difficulty === "baja");

    // Worst question (lowest performance)
    const worstQuestion =
      questionsStats.length > 0 ? [...questionsStats].sort((a, b) => a.rendimiento - b.rendimiento)[0] : null;

    // Best question (highest performance)
    const bestQuestion =
      questionsStats.length > 0 ? [...questionsStats].sort((a, b) => b.rendimiento - a.rendimiento)[0] : null;

    return {
      totalMaxExamScore,
      totalScoreObtained,
      scorePercent,
      isApproved,
      highDifficultyQuestions,
      mediumDifficultyQuestions,
      lowDifficultyQuestions,
      worstQuestion,
      bestQuestion,
    };
  }, [activeResult, activeExam, questionsStats, approvalThreshold]);

  if (!student) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col p-0 overflow-hidden">
        {/* Header fijo */}
        <div className="p-6 pr-20 border-b bg-muted/20 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <Badge variant="outline" className="font-semibold">
                  {student.grade} - {student.course}
                </Badge>
                {student.school && <Badge variant="secondary">{student.school}</Badge>}
                <Badge variant="outline" className="text-muted-foreground font-mono">
                  DNI: {student.dni}
                </Badge>
              </div>
              <DialogTitle className="text-2xl font-bold tracking-tight flex items-center gap-2">
                <GraduationCap className="h-6 w-6 text-primary" />
                Diagnóstico Individual: {student.name}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                Análisis pedagógico de desempeño y detección de conceptos prioritarios para refuerzo.
              </DialogDescription>
            </div>

            <div className="flex flex-col sm:items-end gap-2 shrink-0">
              {onOpenObservations && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onOpenObservations(student)}
                  className="w-full sm:w-auto border-primary/40 hover:bg-primary/5 hover:text-primary"
                >
                  <ClipboardList className="mr-1.5 h-4 w-4 text-primary" />
                  <span>Observaciones y Asistencia</span>
                  {observationsCount > 0 && (
                    <Badge variant="secondary" className="ml-2 text-[10px] px-1.5 py-0">
                      {observationsCount}
                    </Badge>
                  )}
                </Button>
              )}

              {/* Selector de Examen si el alumno tiene evaluaciones */}
              {candidateResults.length > 0 && (
                <div className="w-full sm:w-72 shrink-0">
                  <Label htmlFor="select-exam" className="text-xs font-medium text-muted-foreground mb-1 block">
                    Examen Evaluado ({candidateResults.length})
                  </Label>
                  <Select value={selectedResultId} onValueChange={setSelectedResultId}>
                    <SelectTrigger id="select-exam" className="h-9 text-xs">
                      <SelectValue placeholder="Seleccionar evaluación" />
                    </SelectTrigger>
                    <SelectContent>
                      {candidateResults.map((res) => {
                        const ex = examMap.get(res.examId) || examMap.get(res.examName);
                        return (
                          <SelectItem key={res.id} value={res.id} className="text-xs">
                            {res.examName} {ex?.tema ? `(${ex.tema})` : ""} - {res.score.toFixed(0)}%
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Contenido scrolleable */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {candidateResults.length === 0 ? (
            <div className="text-center py-12 space-y-3">
              <BookOpen className="h-12 w-12 text-muted-foreground/50 mx-auto" />
              <h3 className="text-lg font-semibold">Sin Exámenes Calificados</h3>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                {student.name} aún no tiene resultados de evaluaciones cargados en el sistema para este ciclo lectivo.
              </p>
            </div>
          ) : !activeExam ? (
            <div className="text-center py-12 space-y-3">
              <AlertTriangle className="h-10 w-10 text-amber-500 mx-auto" />
              <h3 className="text-lg font-semibold">Examen no encontrado</h3>
              <p className="text-sm text-muted-foreground">
                No se pudo cargar la estructura de preguntas del examen seleccionado.
              </p>
            </div>
          ) : (
            <>
              {/* KPIs de Rendimiento (Mismo formato visual que ViewExamDialog) */}
              {diagnosticSummary && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {/* KPI 1: Calificación */}
                    <Card className="bg-card/50">
                      <CardContent className="p-3.5 space-y-1">
                        <div className="flex items-center justify-between text-muted-foreground">
                          <span className="text-xs font-medium">Puntaje Obtenido</span>
                          <Percent className="h-4 w-4 text-primary" />
                        </div>
                        <div className="text-xl font-bold">
                          {diagnosticSummary.scorePercent.toFixed(1)}%
                        </div>
                        <p className="text-[11px] text-muted-foreground font-medium">
                          {diagnosticSummary.totalScoreObtained.toFixed(1)} de {diagnosticSummary.totalMaxExamScore} pts
                        </p>
                      </CardContent>
                    </Card>

                    {/* KPI 2: Condición */}
                    <Card className={diagnosticSummary.isApproved ? "bg-emerald-500/5 border-emerald-500/20" : "bg-destructive/5 border-destructive/20"}>
                      <CardContent className="p-3.5 space-y-1">
                        <div className="flex items-center justify-between text-muted-foreground">
                          <span className="text-xs font-medium">Condición</span>
                          {diagnosticSummary.isApproved ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <AlertTriangle className="h-4 w-4 text-destructive" />
                          )}
                        </div>
                        <div className={`text-xl font-bold ${diagnosticSummary.isApproved ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>
                          {diagnosticSummary.isApproved ? "Aprobado" : "Desaprobado"}
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          Umbral: {approvalThreshold}%
                        </p>
                      </CardContent>
                    </Card>

                    {/* KPI 3: Mayor Dificultad */}
                    <Card
                      className={
                        diagnosticSummary.worstQuestion && diagnosticSummary.worstQuestion.difficulty === "alta"
                          ? "border-destructive/40 bg-destructive/5"
                          : "bg-card/50"
                      }
                    >
                      <CardContent className="p-3.5 space-y-1">
                        <div className="flex items-center justify-between text-muted-foreground">
                          <span className="text-xs font-medium">Mayor Dificultad</span>
                          <AlertTriangle className="h-4 w-4 text-destructive" />
                        </div>
                        {diagnosticSummary.worstQuestion ? (
                          <>
                            <div className="text-base font-bold text-destructive">
                              Pregunta N° {diagnosticSummary.worstQuestion.questionNumber}
                            </div>
                            <p className="text-[11px] font-semibold text-destructive/90">
                              {diagnosticSummary.worstQuestion.studentScore} de {diagnosticSummary.worstQuestion.maxScore} pts ({diagnosticSummary.worstQuestion.rendimiento.toFixed(0)}%)
                            </p>
                          </>
                        ) : (
                          <div className="text-xs text-muted-foreground pt-1">Sin datos</div>
                        )}
                      </CardContent>
                    </Card>

                    {/* KPI 4: Mayor Dominio */}
                    <Card className="bg-card/50">
                      <CardContent className="p-3.5 space-y-1">
                        <div className="flex items-center justify-between text-muted-foreground">
                          <span className="text-xs font-medium">Mayor Dominio</span>
                          <Award className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        </div>
                        {diagnosticSummary.bestQuestion ? (
                          <>
                            <div className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                              Pregunta N° {diagnosticSummary.bestQuestion.questionNumber}
                            </div>
                            <p className="text-[11px] font-semibold text-emerald-600/90 dark:text-emerald-400">
                              {diagnosticSummary.bestQuestion.studentScore} de {diagnosticSummary.bestQuestion.maxScore} pts ({diagnosticSummary.bestQuestion.rendimiento.toFixed(0)}%)
                            </p>
                          </>
                        ) : (
                          <div className="text-xs text-muted-foreground pt-1">Sin datos</div>
                        )}
                      </CardContent>
                    </Card>
                  </div>

                  {/* Panel Pedagógico: Dónde Reforzar Conceptos */}
                  {diagnosticSummary.highDifficultyQuestions.length > 0 ? (
                    <Card className="border-amber-500/30 bg-amber-50/40 dark:bg-amber-950/20 shadow-sm">
                      <CardContent className="p-4 space-y-3">
                        <div className="flex items-start gap-2.5">
                          <div className="p-1.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
                            <Lightbulb className="h-5 w-5" />
                          </div>
                          <div className="space-y-1 flex-1">
                            <h4 className="text-sm font-bold text-amber-900 dark:text-amber-200 flex items-center gap-2">
                              <span>Conceptos a Reforzar Detectados</span>
                              <Badge variant="destructive" className="text-[10px] px-1.5 py-0">
                                {diagnosticSummary.highDifficultyQuestions.length} contenido(s) prioritario(s)
                              </Badge>
                            </h4>
                            <p className="text-xs text-amber-800 dark:text-amber-300">
                              El alumno obtuvo menos del 50% de puntaje en las siguientes preguntas. Se sugiere enfocar actividades de apoyo en estos temas:
                            </p>
                          </div>
                        </div>

                        <div className="grid gap-2.5 mt-2 pt-2 border-t border-amber-200/70 dark:border-amber-800/40">
                          {diagnosticSummary.highDifficultyQuestions.map((q) => (
                            <div
                              key={q.index}
                              className="text-xs bg-background/90 p-3 rounded-md border border-amber-200 dark:border-amber-900/50 space-y-1.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span className="font-semibold text-foreground">
                                  Pregunta N° {q.questionNumber}: {q.consigna}
                                </span>
                                <Badge variant="destructive" className="shrink-0 text-[10px] font-mono">
                                  {q.studentScore} / {q.maxScore} pts ({q.rendimiento.toFixed(0)}%)
                                </Badge>
                              </div>
                              {q.respuesta && (
                                <div className="text-[11px] text-muted-foreground bg-muted/40 p-2 rounded border border-border/50">
                                  <span className="font-medium text-foreground">Criterio o Respuesta Esperada: </span>
                                  {q.respuesta}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  ) : diagnosticSummary.mediumDifficultyQuestions.length > 0 ? (
                    <Card className="border-blue-500/30 bg-blue-50/40 dark:bg-blue-950/20 shadow-sm">
                      <CardContent className="p-4 flex items-start gap-3">
                        <div className="p-1.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5">
                          <Target className="h-5 w-5" />
                        </div>
                        <div className="space-y-1 text-xs">
                          <h4 className="text-sm font-bold text-blue-900 dark:text-blue-200">
                            Buen Nivel General con Oportunidades de Ajuste
                          </h4>
                          <p className="text-blue-800 dark:text-blue-300">
                            No se detectaron fallos críticos (&lt; 50%), pero se observó rendimiento parcial en {diagnosticSummary.mediumDifficultyQuestions.length} pregunta(s). Repasar detalles conceptuales para consolidar el aprendizaje.
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  ) : (
                    <Card className="border-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-950/20 shadow-sm">
                      <CardContent className="p-4 flex items-start gap-3">
                        <div className="p-1.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5">
                          <Sparkles className="h-5 w-5" />
                        </div>
                        <div className="space-y-1 text-xs">
                          <h4 className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                            ¡Excelente Desempeño y Dominio Consolidado!
                          </h4>
                          <p className="text-emerald-800 dark:text-emerald-300">
                            {student.name} demostró un rendimiento sobresaliente (≥ 75%) en todas las preguntas de esta evaluación.
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
              )}

              {/* Sección de Preguntas Detalladas */}
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold">Desglose Detallado por Pregunta</h3>
                    <p className="text-xs text-muted-foreground">
                      Puntajes obtenidos vs. puntaje máximo en cada consigna del examen.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Filtro de dificultad */}
                    <Select
                      value={difficultyFilter}
                      onValueChange={(val: any) => setDifficultyFilter(val)}
                    >
                      <SelectTrigger className="h-8 text-xs w-[170px]">
                        <SelectValue placeholder="Filtrar por dificultad" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Todas las preguntas</SelectItem>
                        <SelectItem value="alta">🔴 Requiere Refuerzo (&lt; 50%)</SelectItem>
                        <SelectItem value="media">🟡 Parcial (50% - 74%)</SelectItem>
                        <SelectItem value="baja">🟢 Logrado (≥ 75%)</SelectItem>
                      </SelectContent>
                    </Select>

                    {/* Ordenamiento */}
                    <Select
                      value={sortBy}
                      onValueChange={(val: any) => setSortBy(val)}
                    >
                      <SelectTrigger className="h-8 text-xs w-[185px]">
                        <ArrowUpDown className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" />
                        <SelectValue placeholder="Ordenar por" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="difficulty-desc">Mayor Dificultad Primero</SelectItem>
                        <SelectItem value="difficulty-asc">Mayor Dominio Primero</SelectItem>
                        <SelectItem value="index">N° de Pregunta Original</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Lista de tarjetas de preguntas */}
                <div className="space-y-3">
                  {sortedAndFilteredQuestions.length === 0 ? (
                    <div className="text-center py-8 text-xs text-muted-foreground">
                      No hay preguntas que coincidan con el filtro seleccionado.
                    </div>
                  ) : (
                    sortedAndFilteredQuestions.map((q) => {
                      const isHighDifficulty = q.difficulty === "alta";
                      const isMediumDifficulty = q.difficulty === "media";

                      return (
                        <Card
                          key={q.index}
                          className={`transition-all ${
                            isHighDifficulty
                              ? "border-destructive/30 bg-destructive/5"
                              : isMediumDifficulty
                              ? "border-amber-500/20 bg-amber-500/5"
                              : "border-border/60 bg-card/50"
                          }`}
                        >
                          <CardContent className="p-4 space-y-3">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-sm">Pregunta N° {q.questionNumber}</span>
                                {isHighDifficulty && (
                                  <Badge variant="destructive" className="text-[10px]">
                                    Requiere Refuerzo
                                  </Badge>
                                )}
                                {isMediumDifficulty && (
                                  <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30 text-[10px]">
                                    Parcial
                                  </Badge>
                                )}
                                {q.difficulty === "baja" && (
                                  <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-[10px]">
                                    Logrado
                                  </Badge>
                                )}
                              </div>

                              <div className="flex items-center gap-3">
                                <div className="text-right">
                                  <span className="text-sm font-bold">
                                    {q.studentScore} / {q.maxScore} pts
                                  </span>
                                  <span className="text-xs text-muted-foreground ml-1.5">
                                    ({q.rendimiento.toFixed(0)}%)
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Barra de progreso visual */}
                            <div className="space-y-1">
                              <Progress
                                value={q.rendimiento}
                                className={`h-2 ${
                                  isHighDifficulty
                                    ? "[&>div]:bg-destructive"
                                    : isMediumDifficulty
                                    ? "[&>div]:bg-amber-500"
                                    : "[&>div]:bg-emerald-600"
                                }`}
                              />
                            </div>

                            {/* Consigna */}
                            <div className="space-y-1">
                              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                Consigna / Pregunta:
                              </span>
                              <p className="text-sm font-medium text-foreground bg-background/60 p-2.5 rounded border border-border/40">
                                {q.consigna}
                              </p>
                            </div>

                            {/* Respuesta / Criterio esperado */}
                            {q.respuesta && (
                              <div className="space-y-1">
                                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                  Respuesta o Criterio Esperado:
                                </span>
                                <p className="text-xs text-muted-foreground bg-muted/40 p-2 rounded border border-border/40">
                                  {q.respuesta}
                                </p>
                              </div>
                            )}

                            {/* Consejo pedagógico específico si hubo dificultad */}
                            {isHighDifficulty && (
                              <div className="flex items-center gap-2 text-xs text-destructive font-medium pt-1">
                                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                                <span>Concepto prioritario: Proponer actividades de afianzamiento directo para esta temática.</span>
                              </div>
                            )}
                          </CardContent>
                        </Card>
                      );
                    })
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t bg-muted/20 flex items-center justify-between">
          <div className="text-xs text-muted-foreground">
            {activeExam ? `${activeExam.name} • Materia: ${activeExam.tema}` : "Evaluación de Alumno"}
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

