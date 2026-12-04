
"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { CheckCircle2, MapPin } from "lucide-react";
import { useRouter } from "next/navigation";

import { Alert } from "../ui/alert";
import { Button } from "../ui/button";
import { ErrorState } from "../ui/error-state";
import { Skeleton } from "../ui/skeleton";
import { AttendanceFaceCamera } from "./attendance-face-camera";

import { useMyStatus } from "@/hooks/use-attendance";
import { useClock } from "@/hooks/use-attendance-mutations";
import { useAttendanceChallenge } from "@/hooks/use-face";
import { useBusinessTimezone } from "@/hooks/use-business-timezone";

import type { AttendanceFaceChallenge } from "@/services/face";

import { getDeviceLocation } from "@/lib/geolocation";
import { getErrorMessage } from "@/lib/errors";
import { formatTime } from "@/lib/format";

const Scanner = dynamic(
  () => import("@yudiel/react-qr-scanner").then((module) => module.Scanner),
  {
    ssr: false,
    loading: () => <Skeleton className="aspect-square w-full" />,
  },
);

type PendingAttendance = {
  qrToken: string;
  eventType: "clock_in" | "clock_out";
  requestId: string;
  location: Awaited<ReturnType<typeof getDeviceLocation>> | null;
  challenge: AttendanceFaceChallenge;
};

export function QrClock() {
  const router = useRouter();
  const timeZone = useBusinessTimezone();
  const status = useMyStatus();
  const clock = useClock();
  const challengeMutation = useAttendanceChallenge();

  const scanLock = useRef(false);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [pendingAttendance, setPendingAttendance] =
    useState<PendingAttendance | null>(null);

  if (status.error) {
    return (
      <ErrorState
        message={status.error.message}
        onRetry={() => status.refetch()}
      />
    );
  }

  if (status.isPending) {
    return <Skeleton className="h-72 w-full" />;
  }

  const eventType = status.data.clocked_in ? "clock_out" : "clock_in";





  async function handleScan(text: string | undefined) {
  if (
    !text ||
    scanLock.current ||
    gettingLocation ||
    challengeMutation.isPending ||
    clock.isPending ||
    clock.isSuccess ||
    clock.isError
  ) {
    return;
  }

  scanLock.current = true;
  setLocationError(null);
  setCameraError(null);

  try {
    const requestId = crypto.randomUUID();

    // First, check which verification methods this workplace requires.
    const challenge = await challengeMutation.mutateAsync({
      qr_token: text,
      event_type: eventType,
      request_id: requestId,
    });

    // Request GPS only when the workplace requires it.
    let location: Awaited<ReturnType<typeof getDeviceLocation>> | null = null;

    if (challenge.require_location_verification) {
      setGettingLocation(true);
      location = await getDeviceLocation();
    }

    // If face verification is not required, submit attendance directly.
    if (!challenge.require_face_verification) {
      clock.mutate({
        qr_token: text,
        event_type: eventType,
        request_id: requestId,
        ...(location ?? {}),
      });

      return;
    }

    if (!challenge.challenge_id || !challenge.expected_action) {
      throw new Error(
        "The face verification challenge is incomplete. Please scan again.",
      );
    }

    // Face camera opens only when face verification is required.
    setPendingAttendance({
      qrToken: text,
      eventType,
      requestId,
      location: location,
      challenge,
    });
  } catch (error) {
    setLocationError(getErrorMessage(error));
    scanLock.current = false;
  } finally {
    setGettingLocation(false);
  }
}
  function handleFaceVerified(token: string) {
    if (!pendingAttendance) return;

    clock.mutate({
      qr_token: pendingAttendance.qrToken,
      event_type: pendingAttendance.eventType,
      request_id: pendingAttendance.requestId,
      ...pendingAttendance.location,
      face_verification_token: token,
    });

    setPendingAttendance(null);
  }

  function handleFaceCancel() {
    setPendingAttendance(null);
    scanLock.current = false;
    setLocationError(null);
    challengeMutation.reset();
  }

  function handleReset() {
    scanLock.current = false;
    setLocationError(null);
    setCameraError(null);
    setPendingAttendance(null);
    challengeMutation.reset();
    clock.reset();
  }

  if (clock.isSuccess) {
    return (
      <div className="space-y-4 rounded-xl border border-line bg-white p-6 text-center sm:p-8">
        <CheckCircle2 className="mx-auto size-12 text-success-600" />

        <p className="text-lg font-semibold text-ink">
          {clock.data.event_type === "clock_in" ? "Clocked in" : "Clocked out"}
        </p>

        <p className="text-ink-secondary">
          {formatTime(clock.data.occurred_at, timeZone)}
        </p>

        <Button onClick={() => router.push("/dashboard")}>Done</Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {pendingAttendance && (
        <AttendanceFaceCamera
          qrToken={pendingAttendance.qrToken}
          eventType={pendingAttendance.eventType}
          requestId={pendingAttendance.requestId}
          challenge={pendingAttendance.challenge}
          onVerified={handleFaceVerified}
          onCancel={handleFaceCancel}
        />
      )}

      <p className="text-base text-ink-secondary">
        You are about to clock{" "}
        <b>{eventType === "clock_in" ? "in" : "out"}</b>. Point your camera at
        the workplace QR code.
      </p>

      {clock.error && <Alert>{getErrorMessage(clock.error)}</Alert>}

      {challengeMutation.error && !locationError && (
        <Alert>{getErrorMessage(challengeMutation.error)}</Alert>
      )}

      {cameraError && <Alert>{cameraError}</Alert>}

      {locationError && <Alert>{locationError}</Alert>}

      <div className="overflow-hidden rounded-xl border border-line">
        <Scanner
          formats={["qr_code"]}
          paused={
            gettingLocation ||
            challengeMutation.isPending ||
            !!pendingAttendance ||
            clock.isPending ||
            clock.isError
          }
          onScan={(codes) => handleScan(codes[0]?.rawValue)}
          onError={() =>
            setCameraError(
              "Cannot open the camera. Allow camera access in your browser.",
            )
          }
        />
      </div>

      {gettingLocation && (
        <div className="flex items-center gap-2 rounded-lg bg-brand-50 p-3 text-sm text-brand-800">
          <MapPin className="size-5 shrink-0" />
          Getting your location and checking verification requirements...
        </div>
      )}

      {clock.isPending && (
        <p className="text-sm text-ink-secondary">
          Verifying attendance...
        </p>
      )}

      {clock.isError && (
        <Button onClick={handleReset}>Scan again</Button>
      )}

      {locationError && (
        <Button onClick={handleReset}>Try again</Button>
      )}

      {challengeMutation.isError && !locationError && (
        <Button onClick={handleReset}>Scan again</Button>
      )}
    </div>
  );
}







// "use client";

// import { useRef, useState } from "react";
// import dynamic from "next/dynamic";
// import { CheckCircle2, MapPin } from "lucide-react";
// import { useRouter } from "next/navigation";

// import { Alert } from "../ui/alert";
// import { Button } from "../ui/button";
// import { ErrorState } from "../ui/error-state";
// import { Skeleton } from "../ui/skeleton";
// import { useMyStatus } from "@/hooks/use-attendance";
// import { useClock } from "@/hooks/use-attendance-mutations";
// import { useBusinessTimezone } from "@/hooks/use-business-timezone";
// import { getDeviceLocation } from "@/lib/geolocation";
// import { getErrorMessage } from "@/lib/errors";
// import { formatTime } from "@/lib/format";

// const Scanner = dynamic(
//   () => import("@yudiel/react-qr-scanner").then((module) => module.Scanner),
//   { ssr: false, loading: () => <Skeleton className="aspect-square w-full" /> },
// );

// export function QrClock() {
//   const router = useRouter();
//   const timeZone = useBusinessTimezone();
//   const status = useMyStatus();
//   const clock = useClock();

//   const scanLock = useRef(false);

//   const [cameraError, setCameraError] = useState<string | null>(null);
//   const [locationError, setLocationError] = useState<string | null>(null);
//   const [gettingLocation, setGettingLocation] = useState(false);

//   if (status.error) {
//     return (
//       <ErrorState
//         message={status.error.message}
//         onRetry={() => status.refetch()}
//       />
//     );
//   }

//   if (status.isPending) {
//     return <Skeleton className="h-72 w-full" />;
//   }

//   const eventType = status.data.clocked_in ? "clock_out" : "clock_in";

//   async function handleScan(text: string | undefined) {
//     if (
//       !text ||
//       scanLock.current ||
//       clock.isPending ||
//       clock.isSuccess ||
//       clock.isError
//     ) {
//       return;
//     }

//     scanLock.current = true;
//     setGettingLocation(true);
//     setLocationError(null);

//     try {
//       const location = await getDeviceLocation();

//       clock.mutate({
//         qr_token: text,
//         event_type: eventType,
//         request_id: crypto.randomUUID(),
//         ...location,
//       });
//     } catch (error) {
//       setLocationError(
//         error instanceof Error
//           ? error.message
//           : "Unable to get your location. Please try again.",
//       );

//       scanLock.current = false;
//     } finally {
//       setGettingLocation(false);
//     }
//   }

//   function handleReset() {
//     scanLock.current = false;
//     setLocationError(null);
//     setCameraError(null);
//     clock.reset();
//   }

//   if (clock.isSuccess) {
//     return (
//       <div className="space-y-4 rounded-xl border border-line bg-white p-6 text-center sm:p-8">
//         <CheckCircle2 className="mx-auto size-12 text-success-600" />

//         <p className="text-lg font-semibold text-ink">
//           {clock.data.event_type === "clock_in" ? "Clocked in" : "Clocked out"}
//         </p>

//         <p className="text-ink-secondary">
//           {formatTime(clock.data.occurred_at, timeZone)}
//         </p>

//         <Button onClick={() => router.push("/dashboard")}>Done</Button>
//       </div>
//     );
//   }

//   return (
//     <div className="space-y-4">
//       <p className="text-base text-ink-secondary">
//         You are about to clock{" "}
//         <b>{eventType === "clock_in" ? "in" : "out"}</b>. Point your camera at
//         the workplace QR code.
//       </p>

//       {clock.error && <Alert>{getErrorMessage(clock.error)}</Alert>}

//       {cameraError && <Alert>{cameraError}</Alert>}

//       {locationError && <Alert>{locationError}</Alert>}

//       <div className="overflow-hidden rounded-xl border border-line">
//         <Scanner
//           formats={["qr_code"]}
//           paused={gettingLocation || clock.isPending || clock.isError}
//           onScan={(codes) => handleScan(codes[0]?.rawValue)}
//           onError={() =>
//             setCameraError(
//               "Cannot open the camera. Allow camera access in your browser.",
//             )
//           }
//         />
//       </div>

//       {gettingLocation && (
//         <div className="flex items-center gap-2 rounded-lg bg-brand-50 p-3 text-sm text-brand-800">
//           <MapPin className="size-5 shrink-0" />
//           Getting your location...
//         </div>
//       )}

//       {clock.isPending && (
//         <p className="text-sm text-ink-secondary">Verifying attendance...</p>
//       )}

//       {clock.isError && (
//         <Button onClick={handleReset}>Scan again</Button>
//       )}

//       {locationError && (
//         <Button onClick={handleReset}>Try again</Button>
//       )}
//     </div>
//   );
// }