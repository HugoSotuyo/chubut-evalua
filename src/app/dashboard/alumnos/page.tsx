"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FileDown, User, Filter, Sparkles, BookOpen, RotateCcw, ClipboardList, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/context/auth-context";
import { useStudents } from "@/context/students-context";
import { useResults } from "@/context/results-context";
import { useExams } from "@/context/exams-context";
import { useObservations } from "@/context/observations-context";
import { StudentActionsClient } from "./student-actions-client";
import { StudentDiagnosticDialog } from "./student-diagnostic-dialog";
import { StudentObservationsDialog } from "./student-observations-dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useSearch } from "@/context/search-context";
import { useSettings } from "@/context/settings-context";
import { useSchools } from "@/context/schools-context";
import { canUserSeeExam } from "@/lib/examsService";
import type { Student, Result, Exam } from "@/lib/types";

export default function AlumnosPage() {
  const { user } = useAuth();
  const { students: allStudents } = useStudents();
  const { results: allResults } = useResults();
  const { exams: allExams } = useExams();
  const { observations: allObservations } = useObservations();
  const { searchTerm } = useSearch();
  const { settings } = useSettings();
  const { schools } = useSchools();

  const [materiaFilter, setMateriaFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [gradeFilter, setGradeFilter] = useState("all");
  const [courseFilter, setCourseFilter] = useState("all");
  const [schoolFilter, setSchoolFilter] = useState("all");
  const [schoolYearFilter, setSchoolYearFilter] = useState(settings.currentSchoolYear || "all");

  const [diagnosticStudent, setDiagnosticStudent] = useState<Student | null>(null);
  const [isDiagnosticOpen, setIsDiagnosticOpen] = useState(false);
  const [observationsStudent, setObservationsStudent] = useState<Student | null>(null);
  const [isObservationsOpen, setIsObservationsOpen] = useState(false);

  const userRegion = useMemo(() => {
    if (!user) return undefined;
    return user.region || (user.school.startsWith("Región") ? user.school : schools.find((s) => s.name === user.school)?.region);
  }, [user, schools]);

  const regionSchoolNames = useMemo(() => {
    if (!userRegion) return new Set();
    return new Set(schools.filter((s) => s.region === userRegion).map((s) => s.name));
  }, [schools, userRegion]);

  const visibleExams = useMemo(() => {
    if (!user) return [];
    return allExams.filter((e) => canUserSeeExam(e, user, schools));
  }, [allExams, user, schools]);

  const visibleExamIds = useMemo(() => {
    return new Set(visibleExams.map((e) => e.id));
  }, [visibleExams]);

  const examMap = useMemo(() => {
    const map = new Map<string, Exam>();
    visibleExams.forEach((e) => {
      map.set(e.id, e);
      map.set(e.name, e);
    });
    return map;
  }, [visibleExams]);

  const studentsWithResults = useMemo(() => {
    return allStudents.map((student) => ({
      ...student,
      results: allResults.filter((r) => r.studentId === student.id && visibleExamIds.has(r.examId)),
    }));
  }, [allStudents, allResults, visibleExamIds]);

  const studentsInScope = useMemo(() => {
    if (!user) return [];
    let baseList = studentsWithResults;

    // Filtrar por ciclo lectivo si no es "todos" y no es docente
    if (schoolYearFilter !== "all" && user.role !== "Docente") {
      baseList = baseList.filter((student) => student.schoolYear === schoolYearFilter);
    }

    if (user.role === "Docente") {
      if (user.school && user.grade && user.course) {
        return baseList.filter(
          (student) =>
            student.school === user.school &&
            student.grade === user.grade &&
            student.course === user.course &&
            student.schoolYear === settings.currentSchoolYear
        );
      }
      return [];
    } else if (user.role === "Director") {
      if (user.school) {
        return baseList.filter((student) => student.school === user.school);
      }
      return [];
    } else if (user.role === "Referente") {
      return baseList.filter((student) => regionSchoolNames.has(student.school));
    }
    return baseList;
  }, [studentsWithResults, user, schoolYearFilter, settings.currentSchoolYear, regionSchoolNames]);

  // Available materias (subjects)
  const availableMaterias = useMemo(() => {
    if (!user) return [];
    const baseExams =
      user.role === "Docente" && user.grade
        ? visibleExams.filter((e) => e.grade === user.grade)
        : visibleExams;
    const fromBase = baseExams.map((e) => e.tema).filter(Boolean);
    const fromAll = visibleExams.map((e) => e.tema).filter(Boolean);
    const list = fromBase.length > 0 ? fromBase : fromAll;
    return [...new Set(list)].sort();
  }, [visibleExams, user]);

  // Helper to compute a student's performance (promedio and status) based on materiaFilter
  const getStudentPerformance = (student: Student & { results?: Result[] }) => {
    let studentResults = student.results || [];

    // Filter by materia if a specific one is selected
    if (materiaFilter !== "all") {
      studentResults = studentResults.filter((r) => {
        const exam = examMap.get(r.examId) || examMap.get(r.examName);
        return exam?.tema === materiaFilter;
      });
    }

    const evaluatedCount = studentResults.length;
    if (evaluatedCount === 0) {
      return {
        evaluatedCount: 0,
        avgScorePercent: null,
        status: "Sin evaluar" as const,
        results: studentResults,
      };
    }

    const totalPercent = studentResults.reduce((sum, r) => sum + (r.score || 0), 0);
    const avgScorePercent = totalPercent / evaluatedCount;
    const threshold = settings.approvalThreshold ?? 60;
    const status = avgScorePercent >= threshold ? ("Aprobado" as const) : ("Desaprobado" as const);

    return {
      evaluatedCount,
      avgScorePercent,
      status,
      results: studentResults,
    };
  };

  const studentList = useMemo(() => {
    if (!user) return [];
    let filtered = studentsInScope;

    if (
      user.role === "Director" ||
      user.role === "Evaluador" ||
      user.role === "Administrador" ||
      user.role === "Referente"
    ) {
      if (gradeFilter !== "all") {
        filtered = filtered.filter((student) => student.grade === gradeFilter);
      }
      if (courseFilter !== "all") {
        filtered = filtered.filter((student) => student.course === courseFilter);
      }
      if (schoolFilter !== "all") {
        filtered = filtered.filter((student) => student.school === schoolFilter);
      }
    }

    if (searchTerm) {
      filtered = filtered.filter((student) =>
        student.name.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Filter by status (Aprobado, Desaprobado, Sin evaluar) in the current materia filter
    if (statusFilter !== "all") {
      filtered = filtered.filter((student) => {
        const perf = getStudentPerformance(student);
        return perf.status === statusFilter;
      });
    }

    const getGradeNumber = (grade: string | undefined): number => {
      if (!grade) return Infinity;
      const match = grade.match(/^(\d+)/);
      return match ? parseInt(match[1], 10) : Infinity;
    };
    filtered.sort((a, b) => getGradeNumber(a.grade) - getGradeNumber(b.grade));

    return filtered;
  }, [studentsInScope, gradeFilter, courseFilter, schoolFilter, user, searchTerm, statusFilter, materiaFilter, examMap, settings.approvalThreshold]);

  const availableSchools = useMemo(() => {
    if (!user) return [];
    if (user.role === "Referente") {
      return schools.filter((s) => s.region === userRegion).map((s) => s.name).sort();
    }
    return [...new Set(studentsInScope.map((s) => s.school).filter(Boolean))].sort();
  }, [user, schools, userRegion, studentsInScope]);

  const availableGrades = useMemo(() => {
    const grades = studentsInScope.map((s) => s.grade);
    return [...new Set(grades)].sort();
  }, [studentsInScope]);

  const availableCourses = useMemo(() => {
    const courses = studentsInScope.map((s) => s.course);
    return [...new Set(courses)].sort();
  }, [studentsInScope]);

  const availableSchoolYears = useMemo(() => {
    const fromStudents = allStudents.map((s) => s.schoolYear).filter(Boolean);
    const fromSettings = settings.schoolYears || [];
    const current = settings.currentSchoolYear ? [settings.currentSchoolYear] : [];
    return [...new Set([...fromSettings, ...current, ...fromStudents])].sort((a, b) => b.localeCompare(a));
  }, [allStudents, settings.schoolYears, settings.currentSchoolYear]);

  // Map observations stats per student
  const observationsStatsMap = useMemo(() => {
    const map = new Map<
      string,
      { total: number; absenceDays: number; unjustifiedDays: number; pendingCount: number }
    >();
    allObservations.forEach((obs) => {
      const current = map.get(obs.studentId) || {
        total: 0,
        absenceDays: 0,
        unjustifiedDays: 0,
        pendingCount: 0,
      };
      current.total += 1;
      if (obs.type === "Inasistencia") {
        const dayVal = obs.halfDay ? 0.5 : 1;
        current.absenceDays += dayVal;
        if (!obs.justified) {
          current.unjustifiedDays += dayVal;
        }
      }
      if (obs.followUpStatus === "Pendiente de conversar") {
        current.pendingCount += 1;
      }
      map.set(obs.studentId, current);
    });
    return map;
  }, [allObservations]);

  const handleOpenDiagnostic = (student: Student) => {
    setIsObservationsOpen(false);
    setDiagnosticStudent(student);
    setIsDiagnosticOpen(true);
  };

  const handleOpenObservations = (student: Student) => {
    setIsDiagnosticOpen(false);
    setObservationsStudent(student);
    setIsObservationsOpen(true);
  };

  const handleBackToDiagnostic = () => {
    if (!observationsStudent) return;
    setIsObservationsOpen(false);
    setDiagnosticStudent(observationsStudent);
    setIsDiagnosticOpen(true);
  };

  const handleResetFilters = () => {
    setMateriaFilter("all");
    setStatusFilter("all");
    setGradeFilter("all");
    setCourseFilter("all");
    setSchoolFilter("all");
    setSchoolYearFilter(settings.currentSchoolYear || "all");
  };

  const hasActiveFilters =
    materiaFilter !== "all" ||
    statusFilter !== "all" ||
    gradeFilter !== "all" ||
    courseFilter !== "all" ||
    schoolFilter !== "all" ||
    (schoolYearFilter !== "all" && schoolYearFilter !== (settings.currentSchoolYear || "all"));

  const getCardTexts = () => {
    if (!user) return { title: "Alumnos", description: "" };
    switch (user.role) {
      case "Docente":
        return {
          title: `Alumnos de ${user.grade || "Grado sin asignar"} ${user.course || "Curso sin asignar"}`,
          description: "Lista de todos los alumnos registrados en tu curso. Haz clic en un alumno para ver su diagnóstico y contenidos a reforzar.",
        };
      case "Director":
        return {
          title: `Alumnos de ${user.school}`,
          description: "Lista de todos los alumnos registrados en tu escuela.",
        };
      case "Referente":
        return {
          title: `Alumnos de ${userRegion || "mi Región"}`,
          description: "Lista de todos los alumnos registrados en las escuelas de tu región.",
        };
      default:
        return {
          title: "Alumnos Registrados",
          description: "Lista de todos los alumnos del sistema.",
        };
    }
  };

  if (!user) {
    return <div className="p-8 text-center text-muted-foreground">Cargando...</div>;
  }

  const { title: cardTitle, description: cardDescription } = getCardTexts();

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight font-headline">Gestión de Alumnos</h1>
          <p className="text-muted-foreground">Administra y evalúa el progreso académico de los alumnos.</p>
        </div>
        <div className="flex items-center gap-2">
          <StudentActionsClient studentList={studentList} />
        </div>
      </div>

      {/* Card de Filtros (Siempre visible para permitir filtro por Materia y Estado) */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Filter className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">Filtros de Búsqueda y Materia</CardTitle>
            </div>
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                className="text-xs h-8 text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                Limpiar Filtros
              </Button>
            )}
          </div>
          <CardDescription>
            {user.role === "Docente"
              ? "Filtra por materia para analizar el promedio y estado (aprobado / desaprobado) de tus alumnos."
              : "Filtra la lista de alumnos por materia, estado, ciclo lectivo, grado y curso."}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid sm:grid-cols-2 md:grid-cols-4 gap-4">
          {/* Filtro por Materia */}
          <div className="grid gap-2">
            <Label htmlFor="materia-filter" className="flex items-center gap-1.5 font-medium">
              <BookOpen className="h-3.5 w-3.5 text-primary" />
              <span>Materia / Asignatura</span>
            </Label>
            <Select onValueChange={setMateriaFilter} value={materiaFilter}>
              <SelectTrigger id="materia-filter">
                <SelectValue placeholder="Todas las materias" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas las Materias</SelectItem>
                {availableMaterias.map((materia) => (
                  <SelectItem key={materia} value={materia}>
                    {materia}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Filtro por Estado */}
          <div className="grid gap-2">
            <Label htmlFor="status-filter" className="font-medium">
              Estado Académico
            </Label>
            <Select onValueChange={setStatusFilter} value={statusFilter}>
              <SelectTrigger id="status-filter">
                <SelectValue placeholder="Todos los estados" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los Estados</SelectItem>
                <SelectItem value="Aprobado">Aprobados</SelectItem>
                <SelectItem value="Desaprobado">Desaprobados</SelectItem>
                <SelectItem value="Sin evaluar">Sin evaluar</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Filtros avanzados para roles con mayor alcance */}
          {user.role !== "Docente" && (
            <>
              <div className="grid gap-2">
                <Label htmlFor="school-year-filter">Ciclo Lectivo</Label>
                <Select onValueChange={setSchoolYearFilter} value={schoolYearFilter}>
                  <SelectTrigger id="school-year-filter">
                    <SelectValue placeholder="Seleccionar ciclo" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos los Ciclos</SelectItem>
                    {availableSchoolYears.map((year) => (
                      <SelectItem key={year} value={year}>
                        {year}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="grade-filter">Grado</Label>
                <Select onValueChange={setGradeFilter} value={gradeFilter}>
                  <SelectTrigger id="grade-filter">
                    <SelectValue placeholder="Seleccionar grado" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos los Grados</SelectItem>
                    {availableGrades.map((grade) => (
                      <SelectItem key={grade} value={grade}>
                        {grade}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="course-filter">Curso</Label>
                <Select onValueChange={setCourseFilter} value={courseFilter}>
                  <SelectTrigger id="course-filter">
                    <SelectValue placeholder="Seleccionar curso" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos los Cursos</SelectItem>
                    {availableCourses.map((course) => (
                      <SelectItem key={course} value={course}>
                        {course}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {(user.role === "Referente" || user.role === "Evaluador" || user.role === "Administrador") && (
                <div className="grid gap-2">
                  <Label htmlFor="school-filter">Escuela</Label>
                  <Select onValueChange={setSchoolFilter} value={schoolFilter}>
                    <SelectTrigger id="school-filter">
                      <SelectValue placeholder="Seleccionar escuela" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todas las Escuelas</SelectItem>
                      {availableSchools.map((school) => (
                        <SelectItem key={school} value={school}>
                          {school}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Tabla de Alumnos */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <User className="h-5 w-5 text-primary" />
            <CardTitle>{cardTitle}</CardTitle>
          </div>
          <CardDescription>{cardDescription}</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre Completo</TableHead>
                <TableHead>DNI</TableHead>
                {(user.role === "Referente" || user.role === "Evaluador" || user.role === "Administrador") && (
                  <TableHead>Escuela</TableHead>
                )}
                <TableHead>Grado</TableHead>
                <TableHead>Curso</TableHead>
                <TableHead>
                  Promedio {materiaFilter !== "all" ? `(${materiaFilter})` : ""}
                </TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Exámenes Cargados</TableHead>
                <TableHead>
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {studentList.length > 0 ? (
                studentList.map((student) => {
                  const perf = getStudentPerformance(student);
                  const obsStats = observationsStatsMap.get(student.id);

                  return (
                    <TableRow key={student.id} className="hover:bg-muted/40 transition-colors">
                      <TableCell className="font-medium">
                        <div className="flex flex-col gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenDiagnostic(student)}
                            className="text-left font-medium hover:text-primary hover:underline flex items-center gap-1.5 group cursor-pointer"
                            title="Clic para ver diagnóstico y conceptos a reforzar"
                          >
                            <span className="text-foreground group-hover:text-primary transition-colors">
                              {student.name}
                            </span>
                            <Sparkles className="h-3.5 w-3.5 text-primary opacity-60 group-hover:opacity-100 transition-opacity shrink-0" />
                          </button>
                          {obsStats && obsStats.total > 0 && (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <button
                                type="button"
                                onClick={() => handleOpenObservations(student)}
                                className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-muted hover:bg-muted/80 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                                title="Ver ficha de observaciones y asistencia"
                              >
                                <ClipboardList className="h-2.5 w-2.5 text-primary" />
                                <span>{obsStats.total} obs.</span>
                              </button>
                              {obsStats.unjustifiedDays >= 5 && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenObservations(student)}
                                  className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-destructive/10 text-destructive font-medium hover:bg-destructive/20 transition-colors cursor-pointer"
                                  title="Alerta de inasistencias injustificadas"
                                >
                                  <AlertCircle className="h-2.5 w-2.5" />
                                  <span>{obsStats.unjustifiedDays} faltas inj.</span>
                                </button>
                              )}
                              {obsStats.pendingCount > 0 && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenObservations(student)}
                                  className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 font-medium hover:bg-amber-500/25 transition-colors cursor-pointer"
                                  title="Temas pendientes de conversar con la familia"
                                >
                                  <span>{obsStats.pendingCount} pend. familia</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs">{student.dni}</TableCell>
                      {(user.role === "Referente" || user.role === "Evaluador" || user.role === "Administrador") && (
                        <TableCell>{student.school}</TableCell>
                      )}
                      <TableCell>{student.grade}</TableCell>
                      <TableCell>{student.course}</TableCell>
                      <TableCell>
                        {perf.evaluatedCount > 0 && perf.avgScorePercent !== null ? (
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm">
                              {perf.avgScorePercent.toFixed(1)}%
                            </span>
                            <span className="text-xs text-muted-foreground font-mono">
                              ({(perf.avgScorePercent / 10).toFixed(1)}/10)
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {perf.status === "Aprobado" && (
                          <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium">
                            Aprobado
                          </Badge>
                        )}
                        {perf.status === "Desaprobado" && (
                          <Badge variant="destructive" className="font-medium">
                            Desaprobado
                          </Badge>
                        )}
                        {perf.status === "Sin evaluar" && (
                          <Badge variant="outline" className="text-muted-foreground">
                            Sin evaluar
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {student.results && student.results.length > 0 ? (
                          <Badge variant="secondary">
                            {materiaFilter !== "all"
                              ? `${perf.evaluatedCount} en ${materiaFilter}`
                              : `${student.results.length} cargado(s)`}
                          </Badge>
                        ) : (
                          <Badge variant="outline">Ninguno</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <StudentActionsClient
                          student={student}
                          onOpenDiagnostic={handleOpenDiagnostic}
                          onOpenObservations={handleOpenObservations}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={
                      user.role === "Referente" || user.role === "Evaluador" || user.role === "Administrador"
                        ? 9
                        : 8
                    }
                    className="text-center py-8 text-muted-foreground"
                  >
                    No se encontraron alumnos que coincidan con los filtros seleccionados.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Modal de Diagnóstico Pedagógico Individual */}
      <StudentDiagnosticDialog
        student={diagnosticStudent}
        isOpen={isDiagnosticOpen}
        onOpenChange={setIsDiagnosticOpen}
        studentResults={
          diagnosticStudent
            ? (diagnosticStudent as any).results || allResults.filter((r) => r.studentId === diagnosticStudent.id)
            : []
        }
        allExams={visibleExams}
        initialMateria={materiaFilter}
        approvalThreshold={settings.approvalThreshold ?? 60}
        onOpenObservations={handleOpenObservations}
        observationsCount={
          diagnosticStudent ? observationsStatsMap.get(diagnosticStudent.id)?.total || 0 : 0
        }
      />

      {/* Modal de Ficha de Observaciones, Asistencia y Seguimiento */}
      <StudentObservationsDialog
        student={observationsStudent}
        isOpen={isObservationsOpen}
        onOpenChange={setIsObservationsOpen}
        studentResults={
          observationsStudent
            ? (observationsStudent as any).results || allResults.filter((r) => r.studentId === observationsStudent.id)
            : []
        }
        approvalThreshold={settings.approvalThreshold ?? 60}
        onBackToDiagnostic={handleBackToDiagnostic}
      />
    </div>
  );
}
