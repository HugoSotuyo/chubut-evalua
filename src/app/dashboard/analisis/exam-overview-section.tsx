"use client";

import { useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ArrowLeft, ArrowUpDown, BarChart3, Eye, Printer, Sparkles, X } from "lucide-react";
import type { Exam, UserRole } from "@/lib/types";

export type ExamBreakdownDetail = {
  count: number;
  rendimiento: number;
  aprobados: number;
  desaprobados: number;
  aprobadosPct: number;
  desaprobadosPct: number;
};

export type ExamSummaryItem = {
  examId: string;
  examName: string;
  tema: string;
  grade: string;
  rendimiento: number;
  aprobadosPct: number;
  desaprobadosPct: number;
  aprobadosCount: number;
  desaprobadosCount: number;
  totalStudents: number;
  totalScore: number;
  totalMaxScore: number;
  byCourse: Record<string, ExamBreakdownDetail>;
  bySchool: Record<string, ExamBreakdownDetail>;
  examObj?: Exam;
};

interface ExamOverviewSectionProps {
  items: ExamSummaryItem[];
  allItemsCount?: number;
  approvalThreshold: number;
  userRole: UserRole;
  selectedExamName: string;
  onSelectExam: (examName: string) => void;
  onInspectExam: (exam: Exam) => void;
  onPrint: (cardId: string) => void;
}

type SortMode = "asc" | "desc" | "grade";

function getPerformanceStyle(rendimiento: number) {
  if (rendimiento < 50) {
    return {
      barClass: "bg-red-600 dark:bg-red-500",
      textClass: "text-red-600 dark:text-red-400",
      label: "Bajo rendimiento",
    };
  }
  if (rendimiento <= 75) {
    return {
      barClass: "bg-amber-600 dark:bg-amber-500",
      textClass: "text-amber-600 dark:text-amber-400",
      label: "A observar",
    };
  }
  return {
    barClass: "bg-emerald-600 dark:bg-emerald-500",
    textClass: "text-emerald-600 dark:text-emerald-400",
    label: "Buen rendimiento",
  };
}

function getGradeOrder(grade: string): number {
  const match = grade.match(/^(\d+)/);
  return match ? parseInt(match[1], 10) : 99;
}

export function ExamOverviewSection({
  items,
  approvalThreshold,
  userRole,
  selectedExamName,
  onSelectExam,
  onInspectExam,
  onPrint,
}: ExamOverviewSectionProps) {
  const [sortMode, setSortMode] = useState<SortMode>("asc");

  const isReferente = userRole === "Referente";

  const sortedItems = useMemo(() => {
    const list = [...items];
    if (sortMode === "asc") {
      list.sort((a, b) => a.rendimiento - b.rendimiento || a.examName.localeCompare(b.examName));
    } else if (sortMode === "desc") {
      list.sort((a, b) => b.rendimiento - a.rendimiento || a.examName.localeCompare(b.examName));
    } else {
      list.sort(
        (a, b) =>
          getGradeOrder(a.grade) - getGradeOrder(b.grade) ||
          a.rendimiento - b.rendimiento
      );
    }
    return list;
  }, [items, sortMode]);

  const kpis = useMemo(() => {
    if (items.length === 0) return null;

    const byScoreAsc = [...items].sort((a, b) => a.rendimiento - b.rendimiento);
    const criticalExam = byScoreAsc[0];
    const bestExam = byScoreAsc[byScoreAsc.length - 1];
    const gap = Math.max(0, bestExam.rendimiento - criticalExam.rendimiento);
    const belowThresholdCount = items.filter((i) => i.rendimiento < approvalThreshold).length;

    const totalWeightedScore = items.reduce((sum, i) => sum + i.rendimiento * i.totalStudents, 0);
    const totalStudentsSum = items.reduce((sum, i) => sum + i.totalStudents, 0);
    const institutionalAvg =
      totalStudentsSum > 0
        ? totalWeightedScore / totalStudentsSum
        : items.reduce((sum, i) => sum + i.rendimiento, 0) / items.length;

    return {
      criticalExam,
      bestExam,
      gap,
      belowThresholdCount,
      totalExams: items.length,
      institutionalAvg,
    };
  }, [items, approvalThreshold]);

  const sortLabelText =
    sortMode === "asc"
      ? "ordenado de menor a mayor"
      : sortMode === "desc"
      ? "ordenado de mayor a menor"
      : "ordenado por grado";

  const clampedThreshold = Math.min(100, Math.max(0, approvalThreshold));

  return (
    <div className="space-y-6">
      {/* Subtítulo institucional dinámico */}
      {kpis && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground -mt-4">
          <p className="flex items-center gap-1.5 flex-wrap">
            <span>Rendimiento comparado por examen</span>
            <span>·</span>
            <span>detección de evaluaciones con bajo desempeño</span>
            <span>·</span>
            <span className="font-semibold text-foreground">
              promedio {kpis.institutionalAvg.toFixed(1)}%
            </span>
          </p>
          {selectedExamName !== "all" && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onSelectExam("all")}
              className="h-7 text-xs gap-1 text-primary hover:text-primary no-print"
            >
              <X className="h-3.5 w-3.5" />
              Quitar selección ({selectedExamName})
            </Button>
          )}
        </div>
      )}

      {/* 4 Tarjetas KPI */}
      {kpis && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* KPI 1: Examen Crítico */}
          <Card
            className="cursor-pointer transition-colors hover:border-red-500/40"
            onClick={() => onSelectExam(kpis.criticalExam.examName)}
            title="Clic para analizar las preguntas de este examen"
          >
            <CardContent className="p-5 space-y-1">
              <div className="text-3xl font-bold tracking-tight text-red-600 dark:text-red-400">
                {kpis.criticalExam.rendimiento.toFixed(1)}%
              </div>
              <div className="text-sm font-semibold text-foreground">Examen Crítico</div>
              <p className="text-xs text-muted-foreground truncate" title={`${kpis.criticalExam.tema}: ${kpis.criticalExam.examName}`}>
                {kpis.criticalExam.tema ? `${kpis.criticalExam.tema}: ` : ""}
                {kpis.criticalExam.examName}
              </p>
            </CardContent>
          </Card>

          {/* KPI 2: Mejor Rendimiento */}
          <Card
            className="cursor-pointer transition-colors hover:border-emerald-500/40"
            onClick={() => onSelectExam(kpis.bestExam.examName)}
            title="Clic para analizar las preguntas de este examen"
          >
            <CardContent className="p-5 space-y-1">
              <div className="text-3xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
                {kpis.bestExam.rendimiento.toFixed(1)}%
              </div>
              <div className="text-sm font-semibold text-foreground">Mejor Rendimiento</div>
              <p className="text-xs text-muted-foreground truncate" title={`${kpis.bestExam.tema}: ${kpis.bestExam.examName}`}>
                {kpis.bestExam.tema ? `${kpis.bestExam.tema}: ` : ""}
                {kpis.bestExam.examName}
              </p>
            </CardContent>
          </Card>

          {/* KPI 3: Brecha entre Exámenes */}
          <Card>
            <CardContent className="p-5 space-y-1">
              <div className="text-3xl font-bold tracking-tight text-foreground">
                {kpis.gap.toFixed(1)} pts
              </div>
              <div className="text-sm font-semibold text-foreground">Brecha entre Exámenes</div>
              <p className="text-xs text-muted-foreground">diferencia mejor vs. crítico</p>
            </CardContent>
          </Card>

          {/* KPI 4: Debajo del Umbral */}
          <Card>
            <CardContent className="p-5 space-y-1">
              <div className="text-3xl font-bold tracking-tight text-foreground">
                {kpis.belowThresholdCount} de {kpis.totalExams}
              </div>
              <div className="text-sm font-semibold text-foreground">Debajo del Umbral</div>
              <p className="text-xs text-muted-foreground">
                exámenes con rendimiento &lt;{approvalThreshold}%
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Bloque Principal: Análisis por Examen + Datos Detallados */}
      <Card id="analisis-examen-card" className="shadow-sm">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <CardTitle className="text-lg font-bold">Análisis por Examen</CardTitle>
              <span className="text-xs text-muted-foreground">· rendimiento promedio ({sortLabelText})</span>
            </div>
            <CardDescription className="text-xs">
              Haz clic en un examen para inspeccionar su rendimiento pregunta por pregunta en el gráfico inferior.
            </CardDescription>
          </div>

          <div className="flex items-center gap-2 no-print self-start sm:self-center">
            <Select value={sortMode} onValueChange={(val: SortMode) => setSortMode(val)}>
              <SelectTrigger className="h-8 text-xs w-[175px]">
                <ArrowUpDown className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" />
                <SelectValue placeholder="Ordenar por" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="asc">Menor a mayor</SelectItem>
                <SelectItem value="desc">Mayor a menor</SelectItem>
                <SelectItem value="grade">Por Grado</SelectItem>
              </SelectContent>
            </Select>

            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => onPrint("analisis-examen-card")}
              title="Imprimir Análisis por Examen"
            >
              <Printer className="h-4 w-4" />
              <span className="sr-only">Imprimir</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {sortedItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground space-y-2 border rounded-lg bg-muted/10">
              <BarChart3 className="h-10 w-10 text-muted-foreground/40" />
              <p className="text-sm font-medium">No hay exámenes evaluados para los filtros seleccionados.</p>
            </div>
          ) : (
            <>
              {/* Gráfico de barras horizontales */}
              <TooltipProvider delayDuration={120}>
                <div className="rounded-xl border bg-card/50 p-4 sm:p-5 pt-7 relative space-y-3">
                  {/* Línea vertical continua de Umbral en escritorio (md+) */}
                  <div className="hidden md:flex absolute inset-x-4 sm:inset-x-5 top-7 bottom-4 pointer-events-none gap-4 z-10">
                    <div className="md:w-[300px] lg:w-[340px] shrink-0" />
                    <div className="flex-1 relative">
                      <div
                        className="absolute top-0 bottom-0 border-l-2 border-dashed border-muted-foreground/50"
                        style={{ left: `${clampedThreshold}%` }}
                      >
                        <span className="absolute -top-5 -translate-x-1/2 text-[11px] font-medium text-muted-foreground whitespace-nowrap bg-card/90 px-1 rounded">
                          Umbral {approvalThreshold}%
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Filas de exámenes */}
                  <div className="space-y-3 relative z-0">
                    {sortedItems.map((item) => {
                      const style = getPerformanceStyle(item.rendimiento);
                      const isSelected = selectedExamName === item.examName;
                      const breakdownDict = isReferente ? item.bySchool : item.byCourse;
                      const breakdownItems = Object.entries(breakdownDict).sort(([a], [b]) =>
                        a.localeCompare(b)
                      );
                      const barWidth = Math.min(100, Math.max(0, item.rendimiento));
                      const labelInsideBar = barWidth >= 14;

                      return (
                        <Tooltip key={item.examId || item.examName}>
                          <TooltipTrigger asChild>
                            <div
                              role="button"
                              tabIndex={0}
                              onClick={() =>
                                onSelectExam(isSelected ? "all" : item.examName)
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  onSelectExam(isSelected ? "all" : item.examName);
                                }
                              }}
                              className={`flex flex-col md:flex-row md:items-center gap-2 md:gap-4 p-1.5 -mx-1.5 rounded-lg transition-colors cursor-pointer group ${
                                isSelected
                                  ? "bg-primary/10 ring-1 ring-primary/40"
                                  : "hover:bg-muted/40"
                              }`}
                            >
                              {/* Etiqueta izquierda: Materia + Nombre + Grado */}
                              <div className="w-full md:w-[300px] lg:w-[340px] shrink-0 flex items-center gap-1.5 flex-wrap text-xs sm:text-sm">
                                {item.tema && (
                                  <Badge
                                    variant="secondary"
                                    className="bg-primary/15 text-primary hover:bg-primary/20 border-primary/20 font-semibold text-[11px] px-2 py-0.5 shrink-0"
                                  >
                                    {item.tema}
                                  </Badge>
                                )}
                                <span
                                  className="font-medium text-foreground group-hover:text-primary transition-colors leading-snug"
                                  title={item.examName}
                                >
                                  {item.examName}
                                </span>
                                {item.grade && (
                                  <Badge
                                    variant="outline"
                                    className="text-[10px] font-medium text-muted-foreground px-1.5 py-0 shrink-0"
                                  >
                                    {item.grade}
                                  </Badge>
                                )}
                              </div>

                              {/* Barra horizontal */}
                              <div className="flex-1 flex items-center gap-2">
                                <div className="flex-1 h-7 rounded-full bg-muted/70 overflow-hidden relative flex items-center">
                                  {/* Línea de umbral en móvil */}
                                  <div
                                    className="md:hidden absolute top-0 bottom-0 border-l-2 border-dashed border-muted-foreground/50 z-10 pointer-events-none"
                                    style={{ left: `${clampedThreshold}%` }}
                                  />
                                  <div
                                    className={`h-full rounded-full transition-all duration-500 flex items-center justify-end pr-2.5 ${style.barClass}`}
                                    style={{ width: `${barWidth}%` }}
                                  >
                                    {labelInsideBar && (
                                      <span className="text-xs font-bold text-white drop-shadow-sm whitespace-nowrap">
                                        {item.rendimiento.toFixed(1)}%
                                      </span>
                                    )}
                                  </div>
                                  {!labelInsideBar && (
                                    <span className={`ml-2 text-xs font-bold whitespace-nowrap ${style.textClass}`}>
                                      {item.rendimiento.toFixed(1)}%
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </TooltipTrigger>

                          {/* Tooltip enriquecido con desglose por Escuela (Referente) o Curso */}
                          <TooltipContent
                            side="top"
                            className="p-0 border-0 bg-transparent shadow-none"
                          >
                            <div className="p-3 bg-background/95 backdrop-blur-md border rounded-lg shadow-xl text-xs min-w-[270px] max-w-[360px] space-y-2.5">
                              <div className="border-b pb-1.5 flex items-center justify-between gap-3">
                                <div>
                                  <span className="font-bold text-sm text-foreground block">
                                    {item.examName}
                                  </span>
                                  <span className="text-[11px] text-muted-foreground">
                                    {item.tema ? `${item.tema} · ` : ""}
                                    {item.grade} · {item.totalStudents} alumno(s)
                                  </span>
                                </div>
                                <span className={`font-bold text-sm shrink-0 ${style.textClass}`}>
                                  {item.rendimiento.toFixed(1)}%
                                </span>
                              </div>

                              <div className="grid grid-cols-2 gap-2 bg-muted/40 rounded p-2">
                                <div>
                                  <span className="text-muted-foreground block text-[10px]">
                                    Aprobados:
                                  </span>
                                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                    {item.aprobadosCount} ({item.aprobadosPct.toFixed(1)}%)
                                  </span>
                                </div>
                                <div>
                                  <span className="text-muted-foreground block text-[10px]">
                                    Desaprobados:
                                  </span>
                                  <span className="font-bold text-destructive">
                                    {item.desaprobadosCount} ({item.desaprobadosPct.toFixed(1)}%)
                                  </span>
                                </div>
                              </div>

                              {breakdownItems.length > 0 && (
                                <div className="space-y-1">
                                  <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                                    {isReferente ? "Detalle por Escuela:" : "Detalle por Curso:"}
                                  </div>
                                  <div className="space-y-1 max-h-44 overflow-y-auto pr-1">
                                    {breakdownItems.map(([name, det]) => (
                                      <div
                                        key={name}
                                        className="flex items-center justify-between gap-2 bg-muted/30 px-2 py-1 rounded text-[11px]"
                                      >
                                        <span className="font-medium truncate max-w-[170px]" title={name}>
                                          {name} ({det.count})
                                        </span>
                                        <span className="font-bold text-primary shrink-0">
                                          {det.rendimiento.toFixed(1)}%
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </TooltipContent>
                        </Tooltip>
                      );
                    })}
                  </div>

                  {/* Leyenda semáforo */}
                  <div className="flex items-center justify-center gap-4 sm:gap-6 flex-wrap text-xs text-muted-foreground pt-3 border-t">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-600 dark:bg-emerald-500 inline-block" />
                      <span>Buen rendimiento (&gt;75%)</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-600 dark:bg-amber-500 inline-block" />
                      <span>A observar (50–75%)</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-red-600 dark:bg-red-500 inline-block" />
                      <span>Bajo rendimiento (&lt;50%)</span>
                    </div>
                  </div>
                </div>
              </TooltipProvider>

              {/* Resumen narrativo automático */}
              {kpis && (
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  {kpis.totalExams === 1 ? (
                    <>
                      El examen de{" "}
                      <strong className="text-foreground">
                        {kpis.criticalExam.tema ? `${kpis.criticalExam.tema}: ` : ""}
                        {kpis.criticalExam.examName}
                      </strong>{" "}
                      ({kpis.criticalExam.grade}) registra un rendimiento promedio de{" "}
                      <strong className="text-foreground">
                        {kpis.criticalExam.rendimiento.toFixed(1)}%
                      </strong>{" "}
                      sobre {kpis.criticalExam.totalStudents} alumno(s) evaluados.
                    </>
                  ) : (
                    <>
                      El examen de{" "}
                      <strong className="text-foreground">
                        {kpis.criticalExam.tema ? `${kpis.criticalExam.tema}: ` : ""}
                        {kpis.criticalExam.examName}
                      </strong>{" "}
                      ({kpis.criticalExam.grade}) es el de menor rendimiento (
                      {kpis.criticalExam.rendimiento.toFixed(1)}%),{" "}
                      {kpis.gap >= 15 ? "muy por debajo del mejor" : "por debajo del mejor"},{" "}
                      <strong className="text-foreground">
                        {kpis.bestExam.tema ? `${kpis.bestExam.tema}: ` : ""}
                        {kpis.bestExam.examName}
                      </strong>{" "}
                      ({kpis.bestExam.rendimiento.toFixed(1)}%). Haz clic sobre cualquier examen para
                      bajar al detalle por pregunta.
                    </>
                  )}
                </p>
              )}

              {/* Tabla: Datos detallados por examen */}
              <div className="space-y-3 pt-2">
                <h3 className="text-base font-bold tracking-tight">Datos detallados por examen</h3>
                <div className="overflow-x-auto rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/30">
                        <TableHead className="font-semibold">Examen</TableHead>
                        <TableHead className="font-semibold">Grado</TableHead>
                        <TableHead className="font-semibold text-right">Rendimiento</TableHead>
                        <TableHead className="font-semibold text-right">% Aprob.</TableHead>
                        <TableHead className="font-semibold text-right">% Desaprob.</TableHead>
                        <TableHead className="font-semibold text-right">Alumnos</TableHead>
                        <TableHead className="w-[70px] text-center no-print">
                          <span className="sr-only">Detalle</span>
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sortedItems.map((item) => {
                        const style = getPerformanceStyle(item.rendimiento);
                        const isSelected = selectedExamName === item.examName;

                        return (
                          <TableRow
                            key={`row-${item.examId || item.examName}`}
                            onClick={() => onSelectExam(isSelected ? "all" : item.examName)}
                            className={`cursor-pointer transition-colors ${
                              isSelected ? "bg-primary/10 hover:bg-primary/15" : "hover:bg-muted/40"
                            }`}
                          >
                            <TableCell className="font-medium">
                              <div className="flex items-center gap-2 flex-wrap">
                                {item.tema && (
                                  <Badge
                                    variant="secondary"
                                    className="bg-primary/15 text-primary border-primary/20 font-semibold text-[11px] px-2 py-0"
                                  >
                                    {item.tema}
                                  </Badge>
                                )}
                                <span>{item.examName}</span>
                              </div>
                            </TableCell>
                            <TableCell className="text-muted-foreground whitespace-nowrap">
                              {item.grade}
                            </TableCell>
                            <TableCell className={`text-right font-bold ${style.textClass}`}>
                              {item.rendimiento.toFixed(1)}%
                            </TableCell>
                            <TableCell className="text-right font-medium">
                              {item.aprobadosPct.toFixed(0)}%
                            </TableCell>
                            <TableCell className="text-right font-medium">
                              {item.desaprobadosPct.toFixed(0)}%
                            </TableCell>
                            <TableCell className="text-right font-mono">
                              {item.totalStudents}
                            </TableCell>
                            <TableCell
                              className="text-center no-print"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {item.examObj && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-muted-foreground hover:text-primary"
                                  onClick={() => onInspectExam(item.examObj!)}
                                  title="Ver consignas y dificultad por pregunta"
                                >
                                  <Eye className="h-4 w-4" />
                                </Button>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export type SingleExamQuestionMetric = {
  name: string;
  Rendimiento: number;
};

interface SingleExamSummarySectionProps {
  examName: string;
  examObj?: Exam;
  summaryItem?: ExamSummaryItem;
  questionStats: SingleExamQuestionMetric[];
  approvalThreshold: number;
  onClearExam: () => void;
  onInspectExam: (exam: Exam) => void;
}

export function SingleExamSummarySection({
  examName,
  examObj,
  summaryItem,
  questionStats,
  approvalThreshold,
  onClearExam,
  onInspectExam,
}: SingleExamSummarySectionProps) {
  const { worstQuestion, bestQuestion, worstConsigna, bestConsigna } = useMemo(() => {
    if (!questionStats || questionStats.length === 0) {
      return { worstQuestion: null, bestQuestion: null, worstConsigna: "", bestConsigna: "" };
    }
    const sorted = [...questionStats].sort((a, b) => a.Rendimiento - b.Rendimiento);
    const worst = sorted[0];
    const best = sorted[sorted.length - 1];

    const getConsigna = (qLabel: string) => {
      const match = qLabel.match(/(\d+)/);
      if (!match || !examObj?.questions) return "";
      const idx = parseInt(match[1], 10) - 1;
      return examObj.questions[idx]?.consigna || "";
    };

    return {
      worstQuestion: worst,
      bestQuestion: best,
      worstConsigna: getConsigna(worst.name),
      bestConsigna: getConsigna(best.name),
    };
  }, [questionStats, examObj]);

  const tema = summaryItem?.tema || examObj?.tema || "";
  const grade = summaryItem?.grade || examObj?.grade || "";
  const totalStudents = summaryItem?.totalStudents ?? 0;
  const rendimiento = summaryItem?.rendimiento ?? 0;
  const aprobadosPct = summaryItem?.aprobadosPct ?? 0;
  const aprobadosCount = summaryItem?.aprobadosCount ?? 0;
  const desaprobadosCount = summaryItem?.desaprobadosCount ?? 0;

  const perfStyle = getPerformanceStyle(rendimiento);

  return (
    <div className="space-y-4">
      {/* Barra de contexto del examen seleccionado */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border bg-card p-4 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            {tema && (
              <Badge
                variant="secondary"
                className="bg-primary/15 text-primary border-primary/20 font-semibold text-xs"
              >
                {tema}
              </Badge>
            )}
            <span className="text-base sm:text-lg font-bold text-foreground">{examName}</span>
            {grade && (
              <Badge variant="outline" className="text-xs font-medium">
                {grade}
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Análisis detallado de un examen particular · {totalStudents} alumno{totalStudents !== 1 ? "s" : ""} evaluado{totalStudents !== 1 ? "s" : ""} según los filtros aplicados.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap no-print shrink-0">
          {examObj && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onInspectExam(examObj)}
              className="h-8 text-xs gap-1.5"
            >
              <Eye className="h-3.5 w-3.5 text-primary" />
              Ver consignas
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClearExam}
            className="h-8 text-xs gap-1.5 text-primary hover:text-primary hover:bg-primary/10"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver a todos los exámenes
          </Button>
        </div>
      </div>

      {/* 4 Tarjetas KPI propias del examen */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Rendimiento Promedio */}
        <Card>
          <CardContent className="p-5 space-y-1">
            <div className={`text-3xl font-bold tracking-tight ${totalStudents > 0 ? perfStyle.textClass : "text-muted-foreground"}`}>
              {totalStudents > 0 ? `${rendimiento.toFixed(1)}%` : "-"}
            </div>
            <div className="text-sm font-semibold text-foreground">Rendimiento Promedio</div>
            <p className="text-xs text-muted-foreground">
              {totalStudents > 0
                ? `${totalStudents} alumno${totalStudents !== 1 ? "s" : ""} evaluado${totalStudents !== 1 ? "s" : ""}`
                : "Sin evaluaciones en este filtro"}
            </p>
          </CardContent>
        </Card>

        {/* KPI 2: Aprobados / Desaprobados */}
        <Card>
          <CardContent className="p-5 space-y-1">
            <div className="text-3xl font-bold tracking-tight text-foreground">
              {totalStudents > 0 ? `${aprobadosPct.toFixed(0)}%` : "-"}
            </div>
            <div className="text-sm font-semibold text-foreground">Tasa de Aprobación</div>
            <p className="text-xs text-muted-foreground">
              {totalStudents > 0
                ? `${aprobadosCount} aprob. · ${desaprobadosCount} desap. (≥${approvalThreshold}%)`
                : `Umbral de aprobación ${approvalThreshold}%`}
            </p>
          </CardContent>
        </Card>

        {/* KPI 3: Pregunta de Mayor Dificultad */}
        <Card className={worstQuestion && worstQuestion.Rendimiento < 50 ? "border-red-500/30 bg-red-500/5" : ""}>
          <CardContent className="p-5 space-y-1">
            <div className={`text-3xl font-bold tracking-tight ${worstQuestion ? (worstQuestion.Rendimiento < 50 ? "text-red-600 dark:text-red-400" : worstQuestion.Rendimiento <= 75 ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400") : "text-muted-foreground"}`}>
              {worstQuestion ? `${worstQuestion.Rendimiento.toFixed(1)}%` : "-"}
            </div>
            <div className="text-sm font-semibold text-foreground">
              Mayor Dificultad{worstQuestion ? ` · ${worstQuestion.name}` : ""}
            </div>
            <p className="text-xs text-muted-foreground truncate" title={worstConsigna || "Pregunta con menor rendimiento"}>
              {worstConsigna || "Pregunta con menor rendimiento"}
            </p>
          </CardContent>
        </Card>

        {/* KPI 4: Pregunta de Mayor Dominio */}
        <Card>
          <CardContent className="p-5 space-y-1">
            <div className="text-3xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
              {bestQuestion ? `${bestQuestion.Rendimiento.toFixed(1)}%` : "-"}
            </div>
            <div className="text-sm font-semibold text-foreground">
              Mayor Dominio{bestQuestion ? ` · ${bestQuestion.name}` : ""}
            </div>
            <p className="text-xs text-muted-foreground truncate" title={bestConsigna || "Pregunta con mejor rendimiento"}>
              {bestConsigna || "Pregunta con mejor rendimiento"}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
