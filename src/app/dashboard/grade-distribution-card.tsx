"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  BarChart,
  Bar,
  Cell,
  CartesianGrid,
  XAxis,
  YAxis,
  LabelList,
} from "recharts";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltip } from "@/components/ui/chart";
import {
  ArrowUpRight,
  Award,
  AlertTriangle,
  CheckCircle2,
  Users,
  GraduationCap,
  Sparkles,
  BookOpen,
} from "lucide-react";
import type { Student, Result, Exam, User } from "@/lib/types";

interface GradeDistributionCardProps {
  students: Student[];
  results: Result[];
  exams: Exam[];
  user: User;
  approvalThreshold?: number;
}

type StudentGradeInfo = {
  id: string;
  name: string;
  dni: string;
  score: number;
  school?: string;
  grade?: string;
  course?: string;
};

type NoteBarData = {
  nota: number;
  notaLabel: string;
  shortLabel: string;
  cantidad: number;
  percentageOfEvaluated: number;
  students: StudentGradeInfo[];
  fill: string;
  level: string;
  levelColor: string;
};

// Semáforo pedagógico
function getGradeColorAndLevel(nota: number): { fill: string; level: string; levelColor: string } {
  if (nota >= 8) {
    return {
      fill: "#10b981", // Emerald 500
      level: "Sobresaliente",
      levelColor: "text-emerald-600 dark:text-emerald-400 border-emerald-500/40 bg-emerald-500/10",
    };
  }
  if (nota >= 6) {
    return {
      fill: "#0284c7", // Sky 600
      level: "Aprobado",
      levelColor: "text-sky-600 dark:text-sky-400 border-sky-500/40 bg-sky-500/10",
    };
  }
  if (nota === 5) {
    return {
      fill: "#f59e0b", // Amber 500
      level: "En Riesgo",
      levelColor: "text-amber-600 dark:text-amber-400 border-amber-500/40 bg-amber-500/10",
    };
  }
  return {
    fill: "#ef4444", // Red 500
    level: "Requiere Refuerzo",
    levelColor: "text-rose-600 dark:text-rose-400 border-rose-500/40 bg-rose-500/10",
  };
}

// Tooltip interactivo con lista de alumnos
function CustomGradeTooltip({ active, payload }: any) {
  if (!active || !payload || !payload.length) return null;
  const data: NoteBarData = payload[0].payload;

  return (
    <div className="rounded-lg border bg-popover/95 p-3.5 shadow-xl backdrop-blur-md text-popover-foreground max-w-xs space-y-2.5 z-50 animate-in fade-in-0 zoom-in-95">
      {/* Cabecera del Tooltip */}
      <div className="flex items-center justify-between gap-2 border-b pb-2">
        <div className="flex items-center gap-2">
          <div
            className="h-3 w-3 rounded-full shrink-0 shadow-sm"
            style={{ backgroundColor: data.fill }}
          />
          <span className="font-bold text-sm tracking-tight">Nota {data.nota}</span>
        </div>
        <span
          className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${data.levelColor}`}
        >
          {data.level}
        </span>
      </div>

      {/* Métricas del grupo */}
      <div className="space-y-1 text-xs">
        <div className="flex items-baseline justify-between">
          <span className="text-muted-foreground font-medium">Cantidad de alumnos:</span>
          <span className="font-bold text-foreground">
            {data.cantidad} {data.cantidad === 1 ? "alumno" : "alumnos"}
          </span>
        </div>
        <div className="flex items-baseline justify-between text-[11px] text-muted-foreground">
          <span>Proporción del grupo:</span>
          <span className="font-semibold text-foreground">
            {data.percentageOfEvaluated.toFixed(1)}% de evaluados
          </span>
        </div>
      </div>

      {/* Nómina de Alumnos */}
      {data.students && data.students.length > 0 ? (
        <div className="space-y-1.5 pt-1.5 border-t border-border/50">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-muted-foreground">
              Alumnos con esta nota:
            </span>
            <span className="text-[10px] text-muted-foreground font-mono">
              ({data.students.length})
            </span>
          </div>
          <div className="flex flex-wrap gap-1 max-h-36 overflow-y-auto pr-1">
            {data.students.slice(0, 12).map((st) => (
              <span
                key={st.id}
                className="text-[11px] bg-muted/80 hover:bg-muted text-foreground px-2 py-0.5 rounded border border-border/50 truncate max-w-full font-medium"
                title={`${st.name} (Puntaje exacto: ${st.score.toFixed(1)}%)`}
              >
                {st.name}
              </span>
            ))}
            {data.students.length > 12 && (
              <span className="text-[10px] text-muted-foreground italic self-center px-1">
                +{data.students.length - 12} más...
              </span>
            )}
          </div>
        </div>
      ) : (
        <div className="text-[11px] text-muted-foreground italic pt-1 border-t border-border/50">
          Ningún alumno obtuvo esta calificación.
        </div>
      )}
    </div>
  );
}

export function GradeDistributionCard({
  students,
  results,
  exams,
  user,
  approvalThreshold = 60,
}: GradeDistributionCardProps) {
  // Selector de Contexto: "all" (Promedio General) o ID de un examen
  const [selectedExamId, setSelectedExamId] = useState<string>("all");
  // Selector de Grado (para directores/administradores)
  const [selectedGrade, setSelectedGrade] = useState<string>("all");

  // Lista de grados disponibles si no es docente
  const availableGrades = useMemo(() => {
    if (user.role === "Docente") return [];
    return [...new Set(students.map((s) => s.grade).filter(Boolean))].sort();
  }, [students, user.role]);

  // Alumnos en el alcance del filtro seleccionado
  const scopedStudents = useMemo(() => {
    let list = students;
    if (user.role !== "Docente" && selectedGrade !== "all") {
      list = list.filter((s) => s.grade === selectedGrade);
    }
    return list;
  }, [students, user.role, selectedGrade]);

  const scopedStudentIds = useMemo(() => {
    return new Set(scopedStudents.map((s) => s.id));
  }, [scopedStudents]);

  // Resultados en el alcance
  const scopedResults = useMemo(() => {
    return results.filter((r) => scopedStudentIds.has(r.studentId));
  }, [results, scopedStudentIds]);

  // Exámenes relevantes (que tengan resultados o pertenezcan al grado)
  const relevantExams = useMemo(() => {
    const examIdsWithResults = new Set(scopedResults.map((r) => r.examId));
    return exams.filter((e) => {
      if (examIdsWithResults.has(e.id)) return true;
      if (user.role === "Docente" && user.grade) return e.grade === user.grade;
      if (selectedGrade !== "all") return e.grade === selectedGrade;
      return true;
    });
  }, [exams, scopedResults, user, selectedGrade]);

  // Cálculo de distribución de notas del 1 al 10
  const distributionAnalysis = useMemo(() => {
    // 10 notas: 1 a 10
    const buckets: Record<number, StudentGradeInfo[]> = {
      1: [],
      2: [],
      3: [],
      4: [],
      5: [],
      6: [],
      7: [],
      8: [],
      9: [],
      10: [],
    };

    const unratedStudents: Student[] = [];
    const evaluatedStudentScores: number[] = [];

    // Mapeo estudiante -> notas
    scopedStudents.forEach((student) => {
      let studentScore: number | null = null;

      if (selectedExamId === "all") {
        // Promedio general acumulado del alumno
        const studentResults = scopedResults.filter((r) => r.studentId === student.id);
        if (studentResults.length > 0) {
          const totalScoreSum = studentResults.reduce((sum, r) => sum + r.score, 0);
          studentScore = totalScoreSum / studentResults.length;
        }
      } else {
        // Examen específico
        const examResult = scopedResults.find(
          (r) => r.studentId === student.id && (r.examId === selectedExamId || r.examName === selectedExamId)
        );
        if (examResult) {
          studentScore = examResult.score;
        }
      }

      if (studentScore !== null && !isNaN(studentScore)) {
        evaluatedStudentScores.push(studentScore);

        // Convertir porcentaje (0-100) a nota entera (1-10) con coherencia pedagógica con el umbral
        const rawNote = Math.round(studentScore / 10);
        let note = Math.min(10, Math.max(1, rawNote));

        // Coherencia con umbral institucional: si desaprobó (< approvalThreshold), la nota no puede ser >= 6
        if (studentScore < approvalThreshold && note >= 6) {
          note = 5;
        }
        // Si aprobó (>= approvalThreshold), la nota no puede ser < 6
        if (studentScore >= approvalThreshold && note < 6) {
          note = 6;
        }

        buckets[note].push({
          id: student.id,
          name: student.name,
          dni: student.dni,
          score: studentScore,
          school: student.school,
          grade: student.grade,
          course: student.course,
        });
      } else {
        unratedStudents.push(student);
      }
    });

    const totalEvaluated = evaluatedStudentScores.length;

    // Generar dataset para Recharts (notas 1 a 10)
    const chartData: NoteBarData[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => {
      const studentsInNote = buckets[n];
      const count = studentsInNote.length;
      const { fill, level, levelColor } = getGradeColorAndLevel(n);

      return {
        nota: n,
        notaLabel: `Nota ${n}`,
        shortLabel: `${n}`,
        cantidad: count,
        percentageOfEvaluated: totalEvaluated > 0 ? (count / totalEvaluated) * 100 : 0,
        students: studentsInNote,
        fill,
        level,
        levelColor,
      };
    });

    // Indicadores rápidos (KPIs)
    const avgScore =
      totalEvaluated > 0
        ? evaluatedStudentScores.reduce((sum, s) => sum + s, 0) / totalEvaluated
        : 0;

    const approvedCount = chartData
      .filter((d) => d.nota >= 6)
      .reduce((sum, d) => sum + d.cantidad, 0);

    const approvalRate = totalEvaluated > 0 ? (approvedCount / totalEvaluated) * 100 : 0;

    // Nota más frecuente (Moda)
    let modeNote: number | null = null;
    let modeCount = 0;
    chartData.forEach((d) => {
      if (d.cantidad > modeCount) {
        modeCount = d.cantidad;
        modeNote = d.nota;
      }
    });

    return {
      chartData,
      totalStudents: scopedStudents.length,
      totalEvaluated,
      unratedCount: unratedStudents.length,
      avgScore,
      approvedCount,
      failedCount: totalEvaluated - approvedCount,
      approvalRate,
      modeNote,
      modeCount,
    };
  }, [scopedStudents, scopedResults, selectedExamId, approvalThreshold]);

  const chartConfig = {
    cantidad: {
      label: "Alumnos",
      color: "hsl(var(--chart-1))",
    },
  };

  const activeExamName = useMemo(() => {
    if (selectedExamId === "all") return "Promedio General Acumulado";
    const found = exams.find((e) => e.id === selectedExamId);
    return found ? `${found.tema} - ${found.name}` : "Examen Seleccionado";
  }, [selectedExamId, exams]);

  return (
    <Card className="xl:col-span-2 shadow-sm border flex flex-col">
      {/* Cabecera de la Tarjeta con Selectores */}
      <CardHeader className="pb-3 border-b bg-muted/10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <CardTitle className="text-lg font-bold flex items-center gap-2">
                <GraduationCap className="h-5 w-5 text-primary" />
                <span>Distribución de Calificaciones</span>
              </CardTitle>
              <Badge variant="outline" className="text-xs font-semibold">
                Notas del 1 al 10
              </Badge>
            </div>
            <CardDescription className="text-xs">
              {user.role === "Docente"
                ? `Campana de notas de tus alumnos en ${user.grade || "tu grado"} ${user.course || ""}. Pasa el cursor sobre cada barra para ver los nombres.`
                : "Distribución de notas por nivel. Pasa el cursor sobre cada barra para ver la nómina de alumnos."}
            </CardDescription>
          </div>

          {/* Selectores interactivos */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Selector de Grado si no es docente */}
            {user.role !== "Docente" && availableGrades.length > 0 && (
              <Select value={selectedGrade} onValueChange={setSelectedGrade}>
                <SelectTrigger className="h-8 text-xs w-[130px]">
                  <SelectValue placeholder="Grado" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos los Grados</SelectItem>
                  {availableGrades.map((g) => (
                    <SelectItem key={g} value={g}>
                      {g}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {/* Selector de Contexto: Promedio General vs. Examen */}
            <Select value={selectedExamId} onValueChange={setSelectedExamId}>
              <SelectTrigger className="h-8 text-xs w-[210px]">
                <SelectValue placeholder="Seleccionar vista" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Promedio General (Acumulado)</SelectItem>
                {relevantExams.map((exam) => (
                  <SelectItem key={exam.id} value={exam.id}>
                    {exam.tema ? `${exam.tema}: ` : ""}
                    {exam.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Acceso directo a análisis profundo */}
            <Button asChild size="sm" variant="ghost" className="h-8 text-xs gap-1 ml-auto">
              <Link href="/dashboard/analisis" title="Ver análisis y comparativas avanzadas">
                Análisis
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-4 flex-1 flex flex-col space-y-4">
        {/* Mini-cintillo de Indicadores Rápidos (KPIs Rápidos) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {/* KPI 1: Promedio General */}
          <div className="rounded-lg border bg-card/60 p-2.5 space-y-0.5">
            <span className="text-[11px] font-medium text-muted-foreground block">
              Promedio del Grupo
            </span>
            <div className="text-lg font-bold">
              {distributionAnalysis.totalEvaluated > 0
                ? `${(distributionAnalysis.avgScore / 10).toFixed(1)} / 10`
                : "-"}
            </div>
            <p className="text-[10px] text-muted-foreground">
              {distributionAnalysis.totalEvaluated > 0
                ? `${distributionAnalysis.avgScore.toFixed(1)}% de rendimiento`
                : "Sin evaluaciones aún"}
            </p>
          </div>

          {/* KPI 2: Aprobados */}
          <div className="rounded-lg border bg-card/60 p-2.5 space-y-0.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-muted-foreground">
                Tasa de Aprobación
              </span>
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
              {distributionAnalysis.totalEvaluated > 0
                ? `${distributionAnalysis.approvalRate.toFixed(0)}%`
                : "-"}
            </div>
            <p className="text-[10px] text-muted-foreground">
              {distributionAnalysis.approvedCount} de {distributionAnalysis.totalEvaluated} evaluados
            </p>
          </div>

          {/* KPI 3: Nota Más Frecuente (Moda) */}
          <div className="rounded-lg border bg-card/60 p-2.5 space-y-0.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-muted-foreground">
                Nota más Frecuente
              </span>
              <Award className="h-3.5 w-3.5 text-primary" />
            </div>
            <div className="text-lg font-bold text-primary">
              {distributionAnalysis.modeNote !== null && distributionAnalysis.modeCount > 0
                ? `Nota ${distributionAnalysis.modeNote}`
                : "-"}
            </div>
            <p className="text-[10px] text-muted-foreground">
              {distributionAnalysis.modeCount > 0
                ? `${distributionAnalysis.modeCount} alumno(s) coinciden`
                : "Sin datos"}
            </p>
          </div>

          {/* KPI 4: Sin Calificar / En Espera */}
          <div className="rounded-lg border bg-card/60 p-2.5 space-y-0.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-muted-foreground">
                Alumnos sin Nota
              </span>
              <Users className="h-3.5 w-3.5 text-muted-foreground" />
            </div>
            <div className="text-lg font-bold">
              {distributionAnalysis.unratedCount}
            </div>
            <p className="text-[10px] text-muted-foreground">
              {distributionAnalysis.unratedCount === 0
                ? "¡100% evaluados!"
                : "Pendientes de carga"}
            </p>
          </div>
        </div>

        {/* Gráfico de Barras o Estado Vacío */}
        {distributionAnalysis.totalEvaluated === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3 border rounded-lg bg-muted/10 my-4 min-h-[260px]">
            <BookOpen className="h-10 w-10 text-muted-foreground/40" />
            <div className="space-y-1">
              <h4 className="text-sm font-semibold">Sin Calificaciones Registradas</h4>
              <p className="text-xs text-muted-foreground max-w-sm">
                No hay resultados cargados para {activeExamName} en el grupo seleccionado.
              </p>
            </div>
            {user.role === "Docente" && (
              <Button asChild size="sm" variant="outline" className="text-xs">
                <Link href="/dashboard/alumnos">Ir a Cargar Examen</Link>
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-3 flex-1 flex flex-col justify-center">
            <ChartContainer config={chartConfig} className="min-h-[270px] w-full">
              <BarChart
                accessibilityLayer
                data={distributionAnalysis.chartData}
                margin={{ top: 22, right: 10, left: -20, bottom: 5 }}
              >
                <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.3} />
                <XAxis
                  dataKey="shortLabel"
                  tickLine={false}
                  tickMargin={8}
                  axisLine={false}
                  fontSize={12}
                  tickFormatter={(val) => `Nota ${val}`}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  fontSize={11}
                  allowDecimals={false}
                />
                <ChartTooltip
                  content={<CustomGradeTooltip />}
                  cursor={{ fill: "hsl(var(--muted)/0.4)", radius: 6 }}
                />
                <Bar dataKey="cantidad" radius={[6, 6, 0, 0]} maxBarSize={48}>
                  {distributionAnalysis.chartData.map((entry) => (
                    <Cell key={`cell-${entry.nota}`} fill={entry.fill} />
                  ))}
                  <LabelList
                    dataKey="cantidad"
                    position="top"
                    offset={8}
                    className="fill-foreground font-semibold"
                    fontSize={12}
                    formatter={(val: any) => (Number(val) > 0 ? val : "")}
                  />
                </Bar>
              </BarChart>
            </ChartContainer>

            {/* Leyenda del Semáforo Pedagógico */}
            <div className="flex items-center justify-center gap-4 sm:gap-6 flex-wrap text-xs text-muted-foreground pt-2 border-t">
              <div className="flex items-center gap-1.5">
                <div className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                <span>Notas 8 a 10 (Sobresaliente)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="h-2.5 w-2.5 rounded-full bg-sky-600" />
                <span>Notas 6 y 7 (Aprobado)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                <span>Nota 5 (En Riesgo)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                <span>Notas 1 a 4 (Refuerzo)</span>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
