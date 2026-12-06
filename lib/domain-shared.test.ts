import { afterEach, describe, expect, it, vi } from "vitest";
import { canTransitionStatus, hasGroomerConflict, isTerminalStatus } from "./domain/appointment-rules";
import { formatGuatemalaDateTime, minutesBetween } from "./domain/date-time";
import { getCompletedByBranch, getCompletedByGroomer, getPetHistory, getStatusCounts } from "./domain/reports";
import type { AppData, Appointment } from "./domain/types";
import { replacePayments } from "./application/payments";
import { createEmailProvider } from "./email/provider";
import { optionalE164, toE164 } from "./phone";

function appointment(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: 1,
    branchId: 1,
    petId: 1,
    groomerId: 3,
    serviceIds: [2],
    scheduledStart: "2026-06-23T09:00:00-06:00",
    scheduledEnd: "2026-06-23T10:00:00-06:00",
    status: "scheduled",
    source: "walk_in",
    notes: "",
    createdById: 3,
    ...overrides
  };
}

const reportData: AppData = {
  branches: [
    { id: 1, name: "Zona 10", address: "Guatemala", phone: "+50220000001", active: true },
    { id: 2, name: "Zona 15", address: "Guatemala", phone: "+50220000002", active: true }
  ],
  users: [
    { id: 3, name: "Ana", email: "ana@petstore.gt", phone: "+50220000003", role: "groomer", branchIds: [1], active: true },
    { id: 4, name: "Luis", email: "luis@petstore.gt", phone: "+50220000004", role: "groomer", branchIds: [2], active: true }
  ],
  customers: [],
  pets: [],
  services: [],
  appointments: [
    appointment({ id: 1, status: "completed", scheduledStart: "2099-06-23T09:00:00-06:00", scheduledEnd: "2099-06-23T10:50:00-06:00" }),
    appointment({ id: 2, petId: 2, groomerId: 3, status: "completed", scheduledStart: "2099-06-22T09:00:00-06:00", scheduledEnd: "2099-06-22T10:00:00-06:00" }),
    appointment({ id: 3, branchId: 1, status: "confirmed", scheduledStart: "2099-06-24T09:00:00-06:00", scheduledEnd: "2099-06-24T10:00:00-06:00" }),
    appointment({ id: 4, branchId: 2, petId: 2, groomerId: 4, status: "in_progress", scheduledStart: "2099-06-24T09:00:00-06:00", scheduledEnd: "2099-06-24T10:00:00-06:00" }),
    appointment({ id: 5, branchId: 2, petId: 2, groomerId: 4, status: "cancelled", scheduledStart: "2099-06-25T09:00:00-06:00", scheduledEnd: "2099-06-25T10:00:00-06:00" })
  ],
  groomingRecords: [{ id: 1, appointmentId: 1, actualStart: "2099-06-23T09:00:00-06:00", actualEnd: "2099-06-23T10:50:00-06:00", groomerNotes: "", outcome: "", satisfactionNotes: "", intakePhotoUrls: [], completionPhotoUrls: [], intakePhotoPaths: [], completionPhotoPaths: [] }],
  reminderLogs: []
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("appointment domain rules", () => {
  it("keeps lifecycle transitions within their adjacent states", () => {
    expect(canTransitionStatus("scheduled", "confirmed")).toBe(true);
    expect(canTransitionStatus("confirmed", "checked_in")).toBe(true);
    expect(canTransitionStatus("checked_in", "in_progress")).toBe(true);
    expect(canTransitionStatus("in_progress", "completed")).toBe(true);
    expect(canTransitionStatus("scheduled", "checked_in")).toBe(false);
    expect(canTransitionStatus("in_progress", "scheduled")).toBe(false);
  });

  it("treats every terminal status as closed", () => {
    for (const status of ["completed", "cancelled", "no_show"] as const) {
      expect(isTerminalStatus(status)).toBe(true);
      expect(canTransitionStatus(status, "scheduled")).toBe(false);
    }
    expect(isTerminalStatus("scheduled")).toBe(false);
  });

  it("only reports real appointment overlap", () => {
    const existing = appointment();
    expect(hasGroomerConflict([existing], { groomerId: 3, scheduledStart: "2026-06-23T10:00:00-06:00", scheduledEnd: "2026-06-23T11:00:00-06:00" })).toBe(false);
    expect(hasGroomerConflict([existing], { groomerId: 3, scheduledStart: "2026-06-23T08:00:00-06:00", scheduledEnd: "2026-06-23T09:00:00-06:00" })).toBe(false);
    expect(hasGroomerConflict([existing], { groomerId: 3, scheduledStart: "2026-06-23T09:59:00-06:00", scheduledEnd: "2026-06-23T10:01:00-06:00" })).toBe(true);
    expect(hasGroomerConflict([existing], { id: 1, groomerId: 3, scheduledStart: "2026-06-23T09:30:00-06:00", scheduledEnd: "2026-06-23T09:45:00-06:00" })).toBe(false);
    expect(hasGroomerConflict([appointment({ groomerId: 4 })], { groomerId: 3, scheduledStart: "2026-06-23T09:30:00-06:00", scheduledEnd: "2026-06-23T09:45:00-06:00" })).toBe(false);
  });

  it("ignores every terminal appointment during conflict checks", () => {
    for (const status of ["completed", "cancelled", "no_show"] as const) {
      expect(hasGroomerConflict([appointment({ status })], { groomerId: 3, scheduledStart: "2026-06-23T09:30:00-06:00", scheduledEnd: "2026-06-23T09:45:00-06:00" })).toBe(false);
    }
  });
});

describe("Guatemala date and duration helpers", () => {
  it("formats instants in Guatemala time, including the previous local date", () => {
    expect(formatGuatemalaDateTime("2026-06-24T00:30:00Z").replace(/\u00a0/g, " ")).toBe("mar, 23 jun, 06:30 p. m.");
    expect(formatGuatemalaDateTime("2026-06-24T05:30:00Z").replace(/\u00a0/g, " ")).toBe("mar, 23 jun, 11:30 p. m.");
  });

  it("calculates rounded minutes and returns null for missing timestamps", () => {
    expect(minutesBetween("2026-06-23T09:00:00-06:00", "2026-06-23T10:50:00-06:00")).toBe(110);
    expect(minutesBetween("2026-06-23T09:00:00-06:00", "2026-06-23T09:01:30-06:00")).toBe(2);
    expect(minutesBetween(undefined, "2026-06-23T10:00:00-06:00")).toBeNull();
    expect(minutesBetween("2026-06-23T09:00:00-06:00", undefined)).toBeNull();
  });
});

describe("report aggregation", () => {
  it("counts every appointment status", () => {
    expect(getStatusCounts(reportData.appointments)).toEqual({ scheduled: 0, confirmed: 1, checked_in: 0, in_progress: 1, completed: 2, cancelled: 1, no_show: 0 });
  });

  it("aggregates completed work while skipping missing durations", () => {
    expect(getCompletedByGroomer(reportData)).toEqual([
      expect.objectContaining({ groomer: expect.objectContaining({ id: 3 }), completed: 2, averageDuration: 110 }),
      expect.objectContaining({ groomer: expect.objectContaining({ id: 4 }), completed: 0, averageDuration: 0 })
    ]);
    expect(getCompletedByBranch(reportData)).toEqual([
      expect.objectContaining({ branch: expect.objectContaining({ id: 1 }), completed: 2, upcoming: 1 }),
      expect.objectContaining({ branch: expect.objectContaining({ id: 2 }), completed: 0, upcoming: 1 })
    ]);
  });

  it("orders a pet history newest first and excludes other pets", () => {
    expect(getPetHistory(reportData, 1).map(({ id }) => id)).toEqual([3, 1]);
  });
});

describe("shared validation and money behavior", () => {
  it("normalizes Guatemalan and international phone numbers", () => {
    expect(toE164("5555-5555")).toBe("+50255555555");
    expect(toE164("+502 5555 5555")).toBe("+50255555555");
    expect(toE164("+1 (202) 555-0100")).toBe("+12025550100");
    expect(optionalE164("  ")).toBeNull();
    expect(() => toE164("123")).toThrow("Ingresa un teléfono");
  });

  it("rounds payment amounts to cents before replacing them", async () => {
    const gateway = {
      getServiceRecordTotal: vi.fn().mockResolvedValue("10.01"),
      replace: vi.fn().mockResolvedValue(undefined)
    };

    await replacePayments(7, [{ methodId: 1, amount: "10.005" }, { methodId: 2, amount: "0" }], gateway);

    expect(gateway.replace).toHaveBeenCalledWith(7, [{ methodId: 1, amount: "10.005" }]);
  });
});

describe("email provider configuration", () => {
  it("disables delivery when the provider is missing or unsupported", () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.stubEnv("EMAIL_PROVIDER", "");
    expect(createEmailProvider()).toEqual({ provider: null, reason: "email_provider_not_configured" });

    vi.stubEnv("EMAIL_PROVIDER", "smtp");
    expect(createEmailProvider()).toEqual({ provider: null, reason: "email_provider_unsupported" });
  });

  it("rejects incomplete or malformed Gmail configuration", () => {
    vi.stubEnv("EMAIL_PROVIDER", "gmail");
    vi.stubEnv("GMAIL_USER", "not-an-email");
    vi.stubEnv("GMAIL_APP_PASSWORD", "secret");
    vi.stubEnv("EMAIL_FROM_NAME", "MyPetStore");

    expect(createEmailProvider()).toEqual({ provider: null, reason: "email_provider_not_configured" });
  });

  it("creates a Gmail provider from a complete configuration", () => {
    vi.stubEnv("EMAIL_PROVIDER", " Gmail ");
    vi.stubEnv("GMAIL_USER", " grooming@petstore.gt ");
    vi.stubEnv("GMAIL_APP_PASSWORD", "abcd efgh");
    vi.stubEnv("EMAIL_FROM_NAME", " MyPetStore ");

    expect(createEmailProvider().provider).not.toBeNull();
  });
});
