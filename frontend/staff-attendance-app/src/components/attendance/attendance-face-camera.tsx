
"use client";

import { useEffect, useRef, useState } from "react";

import { useVerifyAttendanceFace } from "@/hooks/use-face";
import type { AttendanceFaceChallenge } from "@/services/face";

type Props = {
  qrToken: string;
  eventType: "clock_in" | "clock_out";
  requestId: string;
  challenge: AttendanceFaceChallenge;
  onVerified: (token: string) => void;
  onCancel: () => void;
};

type Phase = "idle" | "neutral" | "movement" | "submitting";

const sleep = (milliseconds: number) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

export function AttendanceFaceCamera({
  qrToken,
  eventType,
  requestId,
  challenge,
  onVerified,
  onCancel,
}: Props) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [videoReady, setVideoReady] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [capturedCount, setCapturedCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const cancelledRef = useRef(false);
  const streamRef = useRef<MediaStream | null>(null);

  const verifyMutation = useVerifyAttendanceFace();

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      window.speechSynthesis?.cancel();
    };
  }, []);

  function stopCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());

    streamRef.current = null;
    setStream(null);
    setVideoReady(false);
  }

  async function startCamera() {
    setError(null);

    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });

      if (cancelledRef.current) {
        mediaStream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = mediaStream;
      setStream(mediaStream);
    } catch {
      setError(
        "Camera access failed. Allow camera permission and try again.",
      );
    }
  }

  function captureFrame(): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const video = videoRef.current;

      if (!video || !video.videoWidth || !video.videoHeight) {
        reject(new Error("Camera is not ready."));
        return;
      }

      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      const context = canvas.getContext("2d");

      if (!context) {
        reject(new Error("Could not process the camera frame."));
        return;
      }

      context.drawImage(video, 0, 0, canvas.width, canvas.height);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error("Could not capture the camera frame."));
            return;
          }

          resolve(blob);
        },
        "image/jpeg",
        0.85,
      );
    });
  }

function speak(message: string): Promise<void> {
  return new Promise((resolve) => {
    if (!("speechSynthesis" in window)) {
      resolve();
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(message);
    let resolved = false;

    const finish = () => {
      if (resolved) return;

      resolved = true;
      window.clearTimeout(timer);
      resolve();
    };

    const timer = window.setTimeout(finish, 4500);

    utterance.onend = finish;
    utterance.onerror = finish;

    window.speechSynthesis.speak(utterance);
  });
}



  async function captureFrames() {
    if (!videoReady || cancelledRef.current || phase !== "idle") {
      return;
    }

    if (!challenge.challenge_id || !challenge.expected_action) {
      setError(
        "The face verification challenge is invalid. Please scan again.",
      );
      return;
    }

    setError(null);
    setCapturedCount(0);
    setPhase("neutral");

    try {
      const frames: Blob[] = [];

      await speak("Keep your face straight and look at the camera.");

      for (let i = 0; i < 2; i++) {
        if (cancelledRef.current) return;

        frames.push(await captureFrame());
        setCapturedCount(frames.length);

        await sleep(500);
      }

      setPhase("movement");

      const instructions: Record<string, string> = {
        turn_left:
          "Slowly turn your head to your left and hold that position.",
        turn_right:
          "Slowly turn your head to your right and hold that position.",
        open_mouth:
          "Open your mouth and hold it open.",
      };

      const instruction = instructions[challenge.expected_action];

      if (!instruction) {
        throw new Error("Invalid face verification instruction.");
      }

      await speak(instruction);
      await sleep(1000);

      for (let i = 0; i < 3; i++) {
        if (cancelledRef.current) return;

        frames.push(await captureFrame());
        setCapturedCount(frames.length);

        await sleep(500);
      }

      if (cancelledRef.current) return;

      setPhase("submitting");

      const formData = new FormData();

      formData.append("qr_token", qrToken);
      formData.append("event_type", eventType);
      formData.append("request_id", requestId);
      formData.append("challenge_id", challenge.challenge_id);

      frames.forEach((frame, index) => {
        formData.append(
          "frames",
          frame,
          `attendance-${index + 1}.jpg`,
        );
      });

      const proof = await verifyMutation.mutateAsync(formData);

      if (!cancelledRef.current) {
        stopCamera();
        onVerified(proof.verification_token);
      }
    } catch (error) {
      if (cancelledRef.current) return;

      setError(
        error instanceof Error
          ? error.message
          : "Face verification failed. Please try again.",
      );

      stopCamera();
      setPhase("idle");
    }
  }

  async function handleStart() {
    cancelledRef.current = false;
    await startCamera();
  }

  function handleCancel() {
    cancelledRef.current = true;

    window.speechSynthesis?.cancel();
    stopCamera();

    onCancel();
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black p-4 text-white">
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">
            Face verification
          </h2>

          <button
            type="button"
            onClick={handleCancel}
            className="rounded-md px-3 py-2 text-sm text-white/80 hover:bg-white/10"
          >
            Cancel
          </button>
        </div>

        <p className="text-sm text-white/70">
          Position your face inside the camera guide and follow the instructions.
        </p>

        <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-neutral-900">
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            onCanPlay={() => setVideoReady(true)}
            className="h-full w-full object-cover"
          />

          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-[75%] w-[55%] rounded-[50%] border-2 border-white/80" />
          </div>
        </div>

        {error && (
          <p role="alert" className="text-sm text-red-400">
            {error}
          </p>
        )}

        <div className="text-center text-sm text-white/80">
          {phase === "idle" && "Ready when you are."}
          {phase === "neutral" && "Keep your face straight."}
          {phase === "movement" &&
            "Follow the spoken movement instruction."}
          {phase === "submitting" && "Verifying your face..."}
        </div>

        <p className="text-center text-xs text-white/60">
          Frames captured: {capturedCount}/5
        </p>

        {error ? (
          <button
            type="button"
            onClick={handleCancel}
            className="w-full rounded-lg bg-white px-4 py-3 font-semibold text-black"
          >
            Scan again
          </button>
        ) : !stream ? (
          <button
            type="button"
            onClick={handleStart}
            className="w-full rounded-lg bg-white px-4 py-3 font-semibold text-black"
          >
            Start camera
          </button>
        ) : phase === "submitting" ? (
          <button
            type="button"
            disabled
            className="w-full rounded-lg bg-white/30 px-4 py-3 font-semibold"
          >
            Verifying...
          </button>
        ) : (
          <button
            type="button"
            onClick={captureFrames}
            disabled={!videoReady || phase !== "idle"}
            className="w-full rounded-lg bg-white px-4 py-3 font-semibold text-black disabled:opacity-50"
          >
            Capture and verify
          </button>
        )}
      </div>
    </div>
  );
}
