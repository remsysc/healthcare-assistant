"use client";

import { useState } from "react";
import { ProfessionalSlotsAndAppointments } from "@/components/appointments/professional-slots-and-appointments";
import { ProfessionalConsultationPanel } from "@/components/consultations/professional-consultation-panel";

export interface ProfessionalPatientSummary {
  id: string;
  patientCode: string;
  fullName: string;
  allergies: string[];
  chronicConditions: string[];
}

export function ProfessionalWorkspaceClient({
  patients,
}: {
  patients: ProfessionalPatientSummary[];
}) {
  const [slotsRefreshKey, setSlotsRefreshKey] = useState(0);
  const [consultationsRefreshKey, setConsultationsRefreshKey] = useState(0);

  return (
    <>
      <ProfessionalSlotsAndAppointments
        refreshKey={slotsRefreshKey}
        onAppointmentsChanged={() =>
          setConsultationsRefreshKey((prev) => prev + 1)
        }
      />

      <ProfessionalConsultationPanel
        patients={patients}
        refreshKey={consultationsRefreshKey}
        onConsultationSaved={() => setSlotsRefreshKey((prev) => prev + 1)}
      />
    </>
  );
}
