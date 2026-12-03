"use client";

import React, { createContext, useContext, useState, ReactNode, useEffect, useCallback } from "react";
import {
  getAllObservations,
  addObservation as addObservationDb,
  updateObservation as updateObservationDb,
  deleteObservation as deleteObservationDb,
  type NewObservation,
} from "@/lib/observationsService";
import type { StudentObservation } from "@/lib/types";
import { useAuth } from "./auth-context";
import { useSettings } from "./settings-context";

interface ObservationsContextType {
  observations: StudentObservation[];
  addObservation: (observation: Omit<NewObservation, "schoolYear" | "createdAt"> & { schoolYear?: string }) => Promise<void>;
  updateObservation: (observation: StudentObservation) => Promise<void>;
  deleteObservation: (observationId: string) => Promise<void>;
  refreshObservations: () => Promise<void>;
  loading: boolean;
}

const ObservationsContext = createContext<ObservationsContextType | undefined>(undefined);

export function ObservationsProvider({ children }: { children: ReactNode }) {
  const [observations, setObservations] = useState<StudentObservation[]>([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const { settings, loading: settingsLoading } = useSettings();

  const refreshObservations = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      let allObs = await getAllObservations();
      if (user.role === "Docente" && settings.currentSchoolYear) {
        allObs = allObs.filter((o) => o.schoolYear === settings.currentSchoolYear);
      }
      setObservations(allObs);
    } catch (error) {
      console.error("Failed to fetch observations:", error);
    } finally {
      setLoading(false);
    }
  }, [user, settings.currentSchoolYear]);

  useEffect(() => {
    if (!settingsLoading) {
      refreshObservations();
    }
  }, [refreshObservations, settingsLoading]);

  const addObservation = async (
    observationData: Omit<NewObservation, "schoolYear" | "createdAt"> & { schoolYear?: string }
  ) => {
    const newObs: NewObservation = {
      ...observationData,
      schoolYear: observationData.schoolYear || settings.currentSchoolYear,
      createdAt: new Date().toISOString(),
    };
    await addObservationDb(newObs);
    await refreshObservations();
  };

  const updateObservation = async (updatedObservation: StudentObservation) => {
    await updateObservationDb({
      ...updatedObservation,
      updatedAt: new Date().toISOString(),
    });
    await refreshObservations();
  };

  const deleteObservation = async (observationId: string) => {
    await deleteObservationDb(observationId);
    await refreshObservations();
  };

  return (
    <ObservationsContext.Provider
      value={{
        observations,
        addObservation,
        updateObservation,
        deleteObservation,
        refreshObservations,
        loading,
      }}
    >
      {children}
    </ObservationsContext.Provider>
  );
}

export function useObservations() {
  const context = useContext(ObservationsContext);
  if (context === undefined) {
    throw new Error("useObservations must be used within an ObservationsProvider");
  }
  return context;
}
