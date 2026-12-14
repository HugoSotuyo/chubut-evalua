
"use client"

import { useState, useMemo, useEffect } from 'react';
import { format, parseISO } from "date-fns"
import { useForm, useFieldArray } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useExams } from "@/context/exams-context";
import { useAuth } from "@/context/auth-context";
import { useSearch } from "@/context/search-context";
import { PlusCircle, Trash2, Save, Filter, Paperclip, CalendarIcon, Eye } from "lucide-react";
import Link from "next/link";
import { ExamActionsClient } from "./exam-actions-client";
import { ViewExamDialog } from "./view-exam-dialog";

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from "@/components/ui/dialog"
import { useToast } from "@/hooks/use-toast";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Calendar } from "@/components/ui/calendar"
import { Textarea } from "@/components/ui/textarea"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"
import type { Exam, Result } from "@/lib/types"
import { useSettings } from '@/context/settings-context';
import { useResults } from '@/context/results-context';
import { useSchools } from '@/context/schools-context';
import { canUserSeeExam } from '@/lib/examsService';


const questionSchema = z.object({
  consigna: z.string().min(1, "La consigna es requerida."),
  respuesta: z.string().min(1, "La respuesta es requerida."),
  puntaje: z.coerce.number().min(0, "El puntaje no puede ser negativo.").default(0),
  allowedScores: z.string().optional(),
})

const examSchema = z.object({
  tema: z.string().min(1, "El tema es requerido."),
  titulo: z.string().min(1, "El título es requerido."),
  grade: z.string().min(1, "El grado es requerido."),
  fechaCarga: z.date({
    required_error: "La fecha de carga es requerida.",
  }),
  questions: z.array(questionSchema).min(1, "Debes agregar al menos una pregunta."),
  file: z.instanceof(FileList).optional(),
})

type ExamFormValues = z.infer<typeof examSchema>

const fileToDataUrl = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
};

const parseDate = (dateString: string | undefined): Date => {
    if (!dateString) return new Date();
    // Handles ISO strings like "2024-05-10" by parsing them as UTC
    return parseISO(dateString);
}


export default function ExamenesPage() {
  const { user } = useAuth();
  const { exams: allExams, updateExam } = useExams();
  const { results: allResults } = useResults();
  const { schools } = useSchools();
  const { toast } = useToast();
  const { settings } = useSettings();
  const { searchTerm } = useSearch();

  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [viewingExam, setViewingExam] = useState<Exam | null>(null);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);

  const handleOpenViewDialog = (exam: Exam) => {
    setViewingExam(exam);
    setIsViewDialogOpen(true);
  };

  const userRegion = useMemo(() => {
    if (user?.role === 'Referente') {
      return (user as any).region || null;
    }
    return null;
  }, [user]);

  const regionSchoolNames = useMemo(() => {
    if (!userRegion) return new Set<string>();
    return new Set(
      schools.filter(s => s.region === userRegion).map(s => s.name)
    );
  }, [schools, userRegion]);

  const getScopedResultsForExam = (examId: string): Result[] => {
    let examResults = allResults.filter(r => r.examId === examId);
    if (user?.role === 'Docente') {
      examResults = examResults.filter(
        r => r.school === user.school && r.grade === user.grade && r.course === user.course
      );
    } else if (user?.role === 'Director') {
      examResults = examResults.filter(r => r.school === user.school);
      if (schoolYearFilter !== 'all') {
        examResults = examResults.filter(r => r.schoolYear === schoolYearFilter);
      }
    } else if (user?.role === 'Referente') {
      examResults = examResults.filter(r => regionSchoolNames.has(r.school));
    }
    return examResults;
  };
  
  const [schoolYearFilter, setSchoolYearFilter] = useState(settings.currentSchoolYear || "all");

  const getExamYear = (e: Exam) => e.schoolYear || e.created?.slice(0, 4) || "2024";

  const availableSchoolYears = useMemo(() => {
    const fromResults = allResults.map(r => r.schoolYear).filter(Boolean);
    const fromExams = allExams.map(e => getExamYear(e)).filter(Boolean);
    const fromSettings = settings.schoolYears || [];
    const current = settings.currentSchoolYear ? [settings.currentSchoolYear] : [];
    return [...new Set([...fromSettings, ...current, ...fromResults, ...fromExams])].sort((a,b) => b.localeCompare(a));
  }, [allResults, allExams, settings.schoolYears, settings.currentSchoolYear]);

  const filteredExams = useMemo(() => {
    if (!user) return [];
    let exams = allExams.filter(exam => canUserSeeExam(exam, user, schools));
    
    // Filtrar por ciclo lectivo
    if (schoolYearFilter !== "all") {
        if (user.role === 'Director') {
            const resultsInYear = allResults.filter(r => r.schoolYear === schoolYearFilter && r.school === user.school);
            const examIdsInYear = new Set(resultsInYear.map(r => r.examId));
            exams = exams.filter(exam => examIdsInYear.has(exam.id) || getExamYear(exam) === schoolYearFilter);
        } else {
            exams = exams.filter(exam => getExamYear(exam) === schoolYearFilter);
        }
    }

    if (user.role === 'Docente') {
        exams = exams.filter(exam => exam.grade === user.grade);
    }
    if (user.role === 'Director') {
        exams = exams.filter(exam =>
            exam.status === 'Cerrado' ||
            (exam.createdByRole === 'Docente' && exam.school === user.school)
        );
    }
    
    if (searchTerm) {
        exams = exams.filter(exam => exam.name.toLowerCase().includes(searchTerm.toLowerCase()));
    }

    return exams.sort((a, b) => b.created.localeCompare(a.created));
  }, [allExams, user, schools, searchTerm, schoolYearFilter, allResults]);

  const handleOpenEditDialog = (exam: Exam) => {
    setEditingExam(exam);
    setIsEditDialogOpen(true);
  };
  
  const handleCloseEditDialog = () => {
    setEditingExam(null);
    setIsEditDialogOpen(false);
  }

  const form = useForm<ExamFormValues>({
    resolver: zodResolver(examSchema),
    defaultValues: {
      titulo: "",
      tema: "",
      grade: "",
      fechaCarga: new Date(),
      questions: [{ consigna: "", respuesta: "", puntaje: settings.defaultScore, allowedScores: "" }],
    },
  })

  useEffect(() => {
    if (editingExam) {
      form.reset({
        titulo: editingExam.name,
        tema: editingExam.tema,
        grade: editingExam.grade,
        fechaCarga: parseDate(editingExam.created),
        questions: (editingExam.questions && editingExam.questions.length > 0)
          ? editingExam.questions.map(q => ({
              ...q,
              allowedScores: q.allowedScores?.join(', ') || ''
            }))
          : [{ consigna: "", respuesta: "", puntaje: settings.defaultScore, allowedScores: "" }],
      })
    }
  }, [editingExam, form, settings.defaultScore])


  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "questions",
  })

  const onSubmit = async (data: ExamFormValues) => {
    if (!editingExam || isSubmitting) return;
    setIsSubmitting(true);

    try {
      let fileDataUrl: string | undefined = editingExam.fileDataUrl;
      let fileName: string | undefined = editingExam.fileName;

      if (data.file && data.file.length > 0) {
          const file = data.file[0];
          fileDataUrl = await fileToDataUrl(file);
          fileName = file.name;
      }

      const questionsWithParsedScores = data.questions.map(q => {
          const { allowedScores, ...rest } = q;
          const scores = allowedScores
              ? allowedScores.split(',').map(s => parseFloat(s.trim())).filter(s => !isNaN(s))
              : [];
          return {
              ...rest,
              ...(scores.length > 0 && { allowedScores: scores }),
          };
      });

      await updateExam({
          id: editingExam.id,
          name: data.titulo,
          tema: data.tema,
          grade: data.grade,
          created: format(data.fechaCarga, "yyyy-MM-dd"),
          questions: questionsWithParsedScores,
          fileDataUrl,
          fileName,
      });

      toast({
        title: "Examen Actualizado",
        description: "Los cambios se han guardado correctamente.",
      })
      handleCloseEditDialog();
    } catch (error) {
       toast({ title: "Error", description: "No se pudo actualizar el examen.", variant: "destructive"});
    } finally {
        setIsSubmitting(false);
    }
  }


  if (!user) {
    return <div>Cargando...</div>;
  }

  const userCanCreateExams = user.role === 'Evaluador' || user.role === 'Referente' || user.role === 'Docente';

  return (
    <>
      <div className="flex flex-col gap-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight font-headline">Gestión de Exámenes</h1>
            <p className="text-muted-foreground">Crea, edita y administra las evaluaciones del sistema.</p>
          </div>
          {userCanCreateExams && (
            <Button asChild>
              <Link href="/dashboard/examenes/crear">
                <PlusCircle className="mr-2 h-4 w-4" />
                Crear Examen
              </Link>
            </Button>
          )}
        </div>
        
        <Card>
          <CardHeader>
              <div className="flex items-center gap-2">
                  <Filter className="h-5 w-5" />
                  <CardTitle>Filtros</CardTitle>
              </div>
          </CardHeader>
          <CardContent>
              <div className="grid md:grid-cols-4 gap-4">
                  <div className="grid gap-2">
                      <Label htmlFor="school-year-filter">Ciclo Lectivo</Label>
                      <Select onValueChange={setSchoolYearFilter} value={schoolYearFilter}>
                          <SelectTrigger id="school-year-filter">
                              <SelectValue placeholder="Seleccionar ciclo" />
                          </SelectTrigger>
                          <SelectContent>
                              <SelectItem value="all">Todos los Ciclos</SelectItem>
                              {availableSchoolYears.map((year) => (
                                  <SelectItem key={year} value={year}>{year}</SelectItem>
                              ))}
                          </SelectContent>
                      </Select>
                  </div>
              </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Exámenes Existentes</CardTitle>
            <CardDescription>Lista de todos los exámenes cargados en el sistema.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Título del Examen</TableHead>
                  <TableHead>Tema/Materia</TableHead>
                  <TableHead>Grado</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Fecha de Creación</TableHead>
                  <TableHead>
                    <span className="sr-only">Acciones</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredExams.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      No se encontraron exámenes para el ciclo lectivo seleccionado.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredExams.map((exam) => (
                    <TableRow key={exam.id}>
                    <TableCell className="font-medium">
                      <div className="flex flex-col gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenViewDialog(exam)}
                          className="group inline-flex items-center gap-1.5 font-medium hover:text-primary transition-colors text-left"
                          title="Ver consignas y dificultad de las preguntas"
                        >
                          <span className="group-hover:underline">{exam.name}</span>
                          <Eye className="h-3.5 w-3.5 text-muted-foreground opacity-60 group-hover:opacity-100 group-hover:text-primary shrink-0" />
                        </button>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {exam.createdByRole === 'Docente' ? (
                            user.role === 'Docente' && exam.createdById === user.id ? (
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-primary/40 text-primary">
                                Propio
                              </Badge>
                            ) : (
                              <Badge variant="secondary" className="text-[10px] px-1.5 py-0 font-normal">
                                Docente: {exam.createdByName || 'Docente'}{exam.school ? ` · ${exam.school}` : ''}
                              </Badge>
                            )
                          ) : exam.createdByRole ? (
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-muted-foreground font-normal">
                              Institucional ({exam.createdByRole})
                            </Badge>
                          ) : null}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{exam.tema}</TableCell>
                    <TableCell>{exam.grade}</TableCell>
                    <TableCell>
                      <Badge variant={exam.status === "Cerrado" ? "default" : "destructive"}>{exam.status}</Badge>
                    </TableCell>
                    <TableCell>{format(parseISO(exam.created), "dd/MM/yyyy")}</TableCell>
                    <TableCell>
                      <ExamActionsClient
                        exam={exam}
                        userRole={user.role}
                        onEdit={handleOpenEditDialog}
                        onViewExam={handleOpenViewDialog}
                      />
                    </TableCell>
                  </TableRow>
                ))
              )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="sm:max-w-4xl">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8 group-data-[maximized=true]/dialog:flex group-data-[maximized=true]/dialog:flex-col group-data-[maximized=true]/dialog:flex-1 group-data-[maximized=true]/dialog:min-h-0">
              <DialogHeader>
                  <DialogTitle>Editar Examen</DialogTitle>
                  <DialogDescription>Modifica los detalles de la evaluación.</DialogDescription>
              </DialogHeader>

              <div className="max-h-[60vh] group-data-[maximized=true]/dialog:flex-1 group-data-[maximized=true]/dialog:max-h-none overflow-y-auto pr-4 space-y-8">
                <Card>
                  <CardHeader>
                    <CardTitle>Información General</CardTitle>
                    <CardDescription>Datos principales del examen y archivo adjunto.</CardDescription>
                  </CardHeader>
                  <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    <FormField
                      control={form.control}
                      name="tema"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Tema / Materia</FormLabel>
                          <FormControl>
                            <Input placeholder="Ej: Matemática" {...field} disabled={isSubmitting}/>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="titulo"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Título del Examen</FormLabel>
                          <FormControl>
                            <Input placeholder="Ej: Diagnóstico de 1er Trimestre" {...field} disabled={isSubmitting}/>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="grade"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Grado</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value} disabled={isSubmitting}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Selecciona un grado" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                                <SelectItem value="1er Grado">1er Grado</SelectItem>
                                <SelectItem value="2do Grado">2do Grado</SelectItem>
                                <SelectItem value="3er Grado">3er Grado</SelectItem>
                                <SelectItem value="4to Grado">4to Grado</SelectItem>
                                <SelectItem value="5to Grado">5to Grado</SelectItem>
                                <SelectItem value="6to Grado">6to Grado</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="fechaCarga"
                      render={({ field }) => (
                        <FormItem className="flex flex-col pt-2.5">
                          <FormLabel>Fecha de Carga</FormLabel>
                          <Popover>
                            <PopoverTrigger asChild>
                              <FormControl>
                                <Button
                                  variant={"outline"}
                                  className={cn(
                                    "w-full pl-3 text-left font-normal",
                                    !field.value && "text-muted-foreground"
                                  )}
                                  disabled={isSubmitting}
                                >
                                  {field.value ? (
                                    format(field.value, "PPP")
                                  ) : (
                                    <span>Selecciona una fecha</span>
                                  )}
                                  <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                </Button>
                              </FormControl>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="start">
                              <Calendar
                                mode="single"
                                selected={field.value}
                                onSelect={field.onChange}
                                initialFocus
                                disabled={isSubmitting}
                              />
                            </PopoverContent>
                          </Popover>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                     <FormField
                        control={form.control}
                        name="file"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Adjuntar Archivo Nuevo</FormLabel>
                                 <FormControl>
                                    <Input type="file" {...form.register("file")} disabled={isSubmitting}/>
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                        />
                    {editingExam?.fileName && (
                        <div className="flex items-center space-x-2 text-sm col-span-full">
                            <Paperclip className="h-4 w-4" />
                            <span>Archivo actual: {editingExam.fileName}</span>
                        </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Consignas y Preguntas</CardTitle>
                        <CardDescription>Define las preguntas, sus respuestas correctas y el puntaje asignado.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        {fields.map((field, index) => (
                            <div key={field.id} className="p-4 border rounded-lg space-y-4 relative">
                                <Label className="font-bold text-lg">Pregunta {index + 1}</Label>
                                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                                     <FormField
                                        control={form.control}
                                        name={`questions.${index}.consigna`}
                                        render={({ field }) => (
                                            <FormItem className="md:col-span-12">
                                            <FormLabel>Consigna</FormLabel>
                                            <FormControl>
                                                <Textarea placeholder="Escribe el enunciado de la pregunta..." {...field} disabled={isSubmitting}/>
                                            </FormControl>
                                            <FormMessage />
                                            </FormItem>
                                        )}
                                        />
                                     <FormField
                                        control={form.control}
                                        name={`questions.${index}.respuesta`}
                                        render={({ field }) => (
                                            <FormItem className="md:col-span-5">
                                            <FormLabel>Respuesta Correcta</FormLabel>
                                            <FormControl>
                                                <Input placeholder="Ej: 42" {...field} disabled={isSubmitting}/>
                                            </FormControl>
                                            <FormMessage />
                                            </FormItem>
                                        )}
                                        />
                                    <FormField
                                        control={form.control}
                                        name={`questions.${index}.puntaje`}
                                        render={({ field }) => (
                                            <FormItem className="md:col-span-2">
                                            <FormLabel>Puntaje Máx.</FormLabel>
                                            <FormControl>
                                                <Input
                                                  type="number"
                                                  step={settings.scoreStep}
                                                  {...field}
                                                  onChange={event => field.onChange(Number(event.target.value))}
                                                  disabled={isSubmitting}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={form.control}
                                        name={`questions.${index}.allowedScores`}
                                        render={({ field }) => (
                                            <FormItem className="md:col-span-5">
                                                <FormLabel>Calificaciones Posibles</FormLabel>
                                                <FormControl>
                                                    <Input placeholder="Ej: 0, 0.5, 1" {...field} disabled={isSubmitting}/>
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                </div>
                                {fields.length > 1 && (
                                    <Button
                                        type="button"
                                        variant="destructive"
                                        size="icon"
                                        className="absolute top-2 right-2"
                                        onClick={() => remove(index)}
                                        disabled={isSubmitting}
                                        >
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                )}
                                 {index < fields.length - 1 && <Separator />}
                            </div>
                        ))}
                         <Button
                            type="button"
                            variant="outline"
                            onClick={() => append({ consigna: "", respuesta: "", puntaje: settings.defaultScore, allowedScores: "" })}
                            disabled={isSubmitting}
                            >
                            <PlusCircle className="mr-2 h-4 w-4" />
                            Agregar otra Consigna
                        </Button>
                    </CardContent>
                </Card>
              </div>

              <DialogFooter>
                <DialogClose asChild>
                  <Button type="button" variant="secondary" onClick={handleCloseEditDialog} disabled={isSubmitting}>
                    Cancelar
                  </Button>
                </DialogClose>
                <Button type="submit" disabled={isSubmitting}>
                  <Save className="mr-2 h-4 w-4" />
                  {isSubmitting ? "Guardando..." : "Guardar Cambios"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <ViewExamDialog
        exam={viewingExam}
        isOpen={isViewDialogOpen}
        onOpenChange={setIsViewDialogOpen}
        results={viewingExam ? getScopedResultsForExam(viewingExam.id) : []}
      />
    </>
  );
}
