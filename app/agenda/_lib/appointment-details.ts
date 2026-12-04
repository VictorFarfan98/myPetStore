import type { AppData, Appointment, Service } from "@/lib/domain/types";

export function getAppointmentDetails(data: AppData, appointment: Appointment) {
  const branch = data.branches.find((item) => item.id === appointment.branchId);
  const pet = data.pets.find((item) => item.id === appointment.petId);
  const customer = pet ? data.customers.find((item) => item.id === pet.customerId) : undefined;
  const groomer = data.users.find((item) => item.role === "groomer" && item.id === appointment.groomerId);
  const services = appointment.serviceIds
    .map((serviceId) => data.services.find((item) => item.id === serviceId))
    .filter((service): service is Service => Boolean(service));
  const groomingRecord = data.groomingRecords.find((record) => record.appointmentId === appointment.id);

  return { branch, pet, customer, groomer, services, groomingRecord };
}
