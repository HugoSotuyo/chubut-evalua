"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ClipboardList,
  Sparkles,
  UserX,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Exam, Result, Student } from "@/lib/types";

interface FailedStudentsCardProps {
  students: Student[];
  results: Result[];
  exams: Exam[];
  approvalThreshold: number;
  schoolYear: string;
  onOpenDiagnostic: (student: Student, resultId?: string) => void;
  onOpenObservations: (student: Student) => void;
}

type FailedExamEntry = {
  result: Result;
  tema: string;
  scorePercent: number;
  grade10: number;
  criticalQuestionsCount: number;
  isCritical: boolean; // < 50%
};

type GroupedFailedStudent = {
  student: Student;
  failedExams: FailedExamEntry[];
  lowestScore: number;
};

export function FailedStudentsCard({
  students,
  results,
  exams,
  approvalThreshold,
  schoolYear,
  onOpenDiagnostic,
  onOpenObservations,
}: FailedStudentsCardProps) {
  const [selectedExamFilter, setSelectedExamFilter] = useState<string>("all");

  const examMap = useMemo(() => {
    const map = new Map<string, Exam>();
    exams.forEach((e) => {
      map.set(e.id, e);
      map.set(e.name, e);
    });
    return map;
  }, [exams]);

  const studentMap = useMemo(() => {
    const map = new Map<string, Student>();
    students.forEach((s) => map.set(s.id, s));
    return map;
  }, [students]);

  // Todos los resultados desaprobados en el curso
  const allFailedResults = useMemo(() => {
    return results.filter(
      (r) => r.status === "Desaprobado" || r.score < approvalThreshold
    );
  }, [results, approvalThreshold]);

  // Exámenes que tienen al menos un alumno desaprobado (para el filtro rápido)
  const examsWithFailures = useMemo(() => {
    const map = new Map<string, { id: string; name: string; tema: string }>();
    allFailedResults.forEach((r) => {
      const ex = examMap.get(r.examId) || examMap.get(r.examName);
      const id = ex?.id || r.examId;
      if (!map.has(id)) {
        map.set(id, {
          id,
          name: r.examName,
          tema: ex?.tema || "",
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [allFailedResults, examMap]);

  // Agrupar desaprobados por alumno y ordenar por urgencia (menor nota primero)
  const groupedFailedStudents = useMemo<GroupedFailedStudent[]>(() => {
    const filteredResults =
      selectedExamFilter === "all"
        ? allFailedResults
        : allFailedResults.filter((r) => r.examId === selectedExamFilter);

    const grouped = new Map<string, GroupedFailedStudent>();

    filteredResults.forEach((r) => {
      const examObj = examMap.get(r.examId) || examMap.get(r.examName);
      let criticalQuestionsCount = 0;

      if (examObj?.questions && r.scores) {
        examObj.questions.forEach((q, idx) => {
          const maxPts = q.puntaje || 0;
          if (maxPts > 0) {
            const obtained = r.scores[idx] ?? (r.scores as any)?.[String(idx)];
            if (typeof obtained === "number" && (obtained / maxPts) * 100 < 50) {
              criticalQuestionsCount += 1;
            }
          }
        });
      }

      const studentObj: Student = studentMap.get(r.studentId) || {
        id: r.studentId,
        name: r.studentName,
        dni: "",
        grade: r.grade,
        course: r.course,
        school: r.school,
        schoolYear: r.schoolYear,
      };

      const entry: FailedExamEntry = {
        result: r,
        tema: examObj?.tema || "",
        scorePercent: r.score,
        grade10: r.score / 10,
        criticalQuestionsCount,
        isCritical: r.score < 50,
      };

      const existing = grouped.get(r.studentId);
      if (existing) {
        existing.failedExams.push(entry);
        if (r.score < existing.lowestScore) {
          existing.lowestScore = r.score;
        }
      } else {
        grouped.set(r.studentId, {
          student: studentObj,
          failedExams: [entry],
          lowestScore: r.score,
        });
      }
    });

    const list = Array.from(grouped.values());
    list.forEach((item) => {
      item.failedExams.sort((a, b) => a.scorePercent - b.scorePercent);
    });
    list.sort(
      (a, b) =>
        a.lowestScore - b.lowestScore ||
        b.failedExams.length - a.failedExams.length ||
        a.student.name.localeCompare(b.student.name)
    );

    return list;
  }, [allFailedResults, selectedExamFilter, examMap, studentMap]);

  const totalFailedEvaluations = useMemo(() => {
    return groupedFailedStudents.reduce((sum, g) => sum + g.failedExams.length, 0);
  }, [groupedFailedStudents]);

  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-3 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <CardTitle className="text-base font-bold flex items-center gap-1.5">
                <UserX className="h-4 w-4 text-destructive" />
                <span>Alumnos Desaprobados</span>
              </CardTitle>
              {groupedFailedStudents.length > 0 && (
                <Badge variant="destructive" className="text-[10px] font-semibold">
                  {groupedFailedStudents.length} al. · {totalFailedEvaluations} eval.
                </Badge>
              )}
            </div>
            <CardDescription className="text-xs">
              Desaprobados del ciclo {schoolYear} (umbral &lt;{approvalThreshold}%). Haz clic en un examen para ver las consignas a reforzar.
            </CardDescription>
          </div>

          <Button
            asChild
            variant="ghost"
            size="sm"
            className="h-8 gap-1 text-xs text-muted-foreground hover:text-foreground shrink-0"
          >
            <Link href="/dashboard/alumnos" title="Ir a Gestión de Alumnos">
              Ver todos
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>

        {/* Selector rápido por examen si hay desaprobados */}
        {examsWithFailures.length > 1 && (
          <Select value={selectedExamFilter} onValueChange={setSelectedExamFilter}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="Filtrar por examen" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="text-xs">
                Todos los exámenes desaprobados ({allFailedResults.length})
              </SelectItem>
              {examsWithFailures.map((ex) => (
                <SelectItem key={ex.id} value={ex.id} className="text-xs">
                  {ex.tema ? `${ex.tema}: ` : ""}
                  {ex.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </CardHeader>

      <CardContent className="flex-1 overflow-y-auto max-h-[460px] space-y-3 pr-2">
        {groupedFailedStudents.length > 0 ? (
          groupedFailedStudents.map(({ student, failedExams }) => (
            <div
              key={student.id}
              className="rounded-lg border bg-card p-3 space-y-2.5 transition-all hover:border-destructive/40"
            >
              {/* Cabecera del alumno */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 flex-wrap">
                  <button
                    type="button"
                    onClick={() => onOpenDiagnostic(student, failedExams[0]?.result.id)}
                    className="font-bold text-sm text-foreground hover:text-primary hover:underline flex items-center gap-1 text-left truncate cursor-pointer"
                    title="Ver diagnóstico y consignas a reforzar"
                  >
                    <span className="truncate">{student.name}</span>
                    <Sparkles className="h-3.5 w-3.5 text-primary shrink-0 opacity-75" />
                  </button>
                  {failedExams.length > 1 && (
                    <Badge
                      variant="outline"
                      className="text-[10px] py-0 px-1.5 border-destructive/40 text-destructive font-semibold"
                    >
                      {failedExams.length} desaprobados
                    </Badge>
                  )}
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 shrink-0 text-muted-foreground hover:text-primary"
                  onClick={() => onOpenObservations(student)}
                  title="Ver ficha de observaciones y asistencia"
                >
                  <ClipboardList className="h-3.5 w-3.5" />
                  <span className="sr-only">Observaciones</span>
                </Button>
              </div>

              {/* Lista de exámenes desaprobados de este alumno */}
              <div className="space-y-1.5">
                {failedExams.map((entry) => {
                  const { result, tema, scorePercent, grade10, criticalQuestionsCount, isCritical } =
                    entry;
                  return (
                    <button
                      key={result.id}
                      type="button"
                      onClick={() => onOpenDiagnostic(student, result.id)}
                      className={`w-full text-left rounded-md border p-2 transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                        isCritical
                          ? "bg-destructive/5 border-destructive/25 hover:bg-destructive/10"
                          : "bg-amber-500/5 border-amber-500/25 hover:bg-amber-500/10"
                      }`}
                      title="Clic para abrir el diagnóstico pregunta por pregunta de este examen"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {tema && (
                            <Badge
                              variant="secondary"
                              className="text-[10px] py-0 px-1.5 font-semibold shrink-0"
                            >
                              {tema}
                            </Badge>
                          )}
                          <span className="text-xs font-semibold text-foreground truncate">
                            {result.examName}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-muted-foreground flex-wrap">
                          <span>
                            {result.totalScore}/{result.maxScore} pts
                          </span>
                          {criticalQuestionsCount > 0 && (
                            <>
                              <span>·</span>
                              <span className="text-destructive font-medium inline-flex items-center gap-1">
                                <AlertTriangle className="h-3 w-3" />
                                {criticalQuestionsCount} consigna{criticalQuestionsCount !== 1 ? "s" : ""} &lt;50%
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="text-right shrink-0 flex flex-col items-end gap-0.5">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-sm font-bold font-mono ${
                              isCritical
                                ? "text-destructive"
                                : "text-amber-600 dark:text-amber-400"
                            }`}
                          >
                            {grade10.toFixed(1)}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            ({scorePercent.toFixed(0)}%)
                          </span>
                        </div>
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0 rounded ${
                            isCritical
                              ? "bg-destructive/15 text-destructive"
                              : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          }`}
                        >
                          {isCritical ? "Crítico" : "Cerca del umbral"}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        ) : (
          <div className="flex flex-col items-center justify-center py-10 text-center space-y-2">
            <CheckCircle2 className="h-10 w-10 text-emerald-500/70" />
            <p className="text-sm font-semibold text-foreground">
              ¡Sin alumnos desaprobados!
            </p>
            <p className="text-xs text-muted-foreground max-w-xs">
              {results.length === 0
                ? "Aún no hay evaluaciones cargadas para tu curso en este ciclo."
                : "Todos los alumnos evaluados alcanzaron el umbral de aprobación."}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
