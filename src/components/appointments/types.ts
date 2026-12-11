import type { QueuePriority } from "@/core/appointments/queue";
import type { AppointmentStatus } from "@/core/appointments/state-machine";

export interface SlotDto {
  id: string;
  startTime: string;
  endTime: string;
  capacity: number;
  bookedCount: number;
  remainingCapacity: number;
  allowWalkIns: boolean;
  label: string | null;
  isBooked?: boolean;
  professional: {
    id: string;
    fullName: string;
  };
}

export interface AppointmentDto {
  id: string;
  status: AppointmentStatus;
  priority: QueuePriority;
  queueNumber: number | null;
  arrivedAt: string | null;
  isWalkIn: boolean;
  reason: string;
  notes: string | null;
  scheduledAt: string;
  slotId: string | null;
  patient: {
    id: string;
    patientCode: string;
    fullName: string;
  };
  professional: {
    id: string;
    fullName: string;
  };
}

export interface PatientOptionDto {
  id: string;
  patientCode: string;
  fullName: string;
}

export interface ProfessionalOptionDto {
  id: string;
  fullName: string;
}
