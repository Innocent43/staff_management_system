
import { api } from "@/lib/api";

export type FaceConsent = {
  version: string;
  text: string;
};

export type FaceEnrollment = {
  id: number;
  status: "active" | "revoked";
  consented_at: string;
  consent_version: string;
  revoked_at: string | null;
};

export type FaceChallenge = {
  challenge_id: string;
  expected_action: "turn_left" | "turn_right" | "open_mouth";
  expires_in: number;
};


export type AttendanceFaceChallenge = {
  require_face_verification: boolean;
  require_location_verification: boolean;
  challenge_id: string | null;
  expected_action: "turn_left" | "turn_right" | "open_mouth" | null;
  expires_in: number | null;
};

export function getFaceConsent() {
  return api<FaceConsent>("/face/consent");
}

export function getMyFaceEnrollment() {
  return api<FaceEnrollment | null>("/face/enrollment/me");
}

export function requestEnrollmentChallenge() {
  return api<FaceChallenge>("/face/enrollment/challenge", {
    method: "POST",
  });
}

export function enrollFace(formData: FormData) {
  return api<FaceEnrollment>("/face/enrollment", {
    method: "POST",
    body: formData,
  });
}

export function withdrawFaceEnrollment() {
  return api<void>("/face/enrollment/me", {
    method: "DELETE",
  });
}


export type FaceAttendanceProof = {
  verification_token: string;
  expires_in: number;
};

export function requestAttendanceChallenge(input: {
  qr_token: string;
  event_type: "clock_in" | "clock_out";
  request_id: string;
}) {
  return api<AttendanceFaceChallenge>("/face/attendance/challenge", {
    method: "POST",
    body: input,
  });
}

export function verifyAttendanceFace(formData: FormData) {
  return api<FaceAttendanceProof>("/face/attendance/verify", {
    method: "POST",
    body: formData,
  });
}