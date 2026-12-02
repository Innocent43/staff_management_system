
"use client";

import { useEffect, useRef, useState } from "react";

import {
  useEnrollmentChallenge,
  useEnrollFace,
} from "@/hooks/use-face";

import type { FaceChallenge } from "@/services/face";

type EnrollmentPhase =
  | "idle"
  | "neutral"
  | "movement"
  | "submitting";

const sleep = (milliseconds: number) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

export function FaceEnrollmentCamera() {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [challenge, setChallenge] = useState<FaceChallenge | null>(null);
  const [phase, setPhase] = useState<EnrollmentPhase>("idle");
  const [countdown, setCountdown] = useState<number | null>(null);
  const [capturedCount, setCapturedCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const cancelledRef = useRef(false);

  const challengeMutation = useEnrollmentChallenge();
  const enrollMutation = useEnrollFace();

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  useEffect(() => {
    return () => {
      stream?.getTracks().forEach((track) => track.stop());

      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [stream]);

  // Speak an instruction, but never wait indefinitely for browser audio.
  function speakInstruction(message: string): Promise<void> {
    return new Promise((resolve) => {
      if (!("speechSynthesis" in window)) {
        resolve();
        return;
      }

      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(message);

      utterance.lang = "en-US";
      utterance.rate = 0.9;
      utterance.pitch = 1;
      utterance.volume = 1;

      let resolved = false;

      const finish = () => {
        if (resolved) return;

        resolved = true;
        clearTimeout(timer);
        resolve();
      };

      const timer = setTimeout(finish, 4500);

      utterance.onend = finish;
      utterance.onerror = finish;

      window.speechSynthesis.speak(utterance);
    });
  }

  async function startCamera() {
    try {
      setError(null);
      setSuccess(false);
      cancelledRef.current = false;

      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });

      setStream(mediaStream);
      setIsOpen(true);
    } catch {
      setError(
        "Could not access your camera. Check your browser permissions and try again."
      );
    }
  }

  function closeCamera() {
    cancelledRef.current = true;

    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    stream?.getTracks().forEach((track) => track.stop());

    setStream(null);
    setIsOpen(false);
    setVideoReady(false);
    setChallenge(null);
    setPhase("idle");
    setCountdown(null);
    setCapturedCount(0);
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
        reject(new Error("Could not prepare the camera image."));
        return;
      }

      // Keep captured images unmirrored for backend face analysis.
      context.drawImage(video, 0, 0, canvas.width, canvas.height);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error("Could not capture the camera image."));
            return;
          }

          resolve(blob);
        },
        "image/jpeg",
        0.85
      );
    });
  }

  async function runCountdown(seconds: number) {
    for (let remaining = seconds; remaining > 0; remaining -= 1) {
      if (cancelledRef.current) return false;

      setCountdown(remaining);
      await sleep(1000);
    }

    setCountdown(null);

    return !cancelledRef.current;
  }

  async function captureSequence(count: number): Promise<Blob[]> {
    const captured: Blob[] = [];

    for (let index = 0; index < count; index += 1) {
      if (cancelledRef.current) {
        throw new Error("Enrollment cancelled.");
      }

      captured.push(await captureFrame());

      setCapturedCount((current) => current + 1);

      if (index < count - 1) {
        await sleep(500);
      }
    }

    return captured;
  }

  const actionInstructions: Record<
    FaceChallenge["expected_action"],
    string
  > = {
    turn_left: "Slowly turn your head to your left and hold that position.",
    turn_right: "Slowly turn your head to your right and hold that position.",
    open_mouth: "Open your mouth and hold it open.",
  };

  async function beginEnrollment() {
    try {
      cancelledRef.current = false;

      setError(null);
      setSuccess(false);
      setCapturedCount(0);

      // Get a fresh one-time backend challenge.
      const result = await challengeMutation.mutateAsync();

      if (cancelledRef.current) return;

      setChallenge(result);

      // STEP 1: Capture two neutral frames.
      setPhase("neutral");

      await speakInstruction(
        "First, look straight at the camera. Keep your mouth closed and hold still."
      );

      if (cancelledRef.current) return;

      const neutralCountdownFinished = await runCountdown(3);

      if (!neutralCountdownFinished) return;

      const neutralFrames = await captureSequence(2);

      // STEP 2: Capture three movement frames.
      setPhase("movement");

      await speakInstruction(
        actionInstructions[result.expected_action]
      );

      if (cancelledRef.current) return;

      const movementCountdownFinished = await runCountdown(3);

      if (!movementCountdownFinished) return;

      const movementFrames = await captureSequence(3);

      if (cancelledRef.current) return;

      // STEP 3: Submit immediately. Do not wait for the final speech.
      setPhase("submitting");

      void speakInstruction(
        "Face capture is complete. Verifying your enrollment. Please wait."
      );

      const formData = new FormData();

      formData.append("consent_given", "true");
      formData.append("challenge_id", result.challenge_id);

      [...neutralFrames, ...movementFrames].forEach((frame, index) => {
        formData.append("frames", frame, `face-frame-${index + 1}.jpg`);
      });

      await enrollMutation.mutateAsync(formData);

      if (cancelledRef.current) return;

      // Stop the physical camera but keep the success screen visible.
      stream?.getTracks().forEach((track) => track.stop());

      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }

      setSuccess(true);
      setPhase("idle");
   } catch (cause) {
  if (cancelledRef.current) return;

  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }

  const message =
    cause instanceof Error
      ? cause.message
      : "An unexpected enrollment error occurred.";

  setError(message);

  setChallenge(null);
  setPhase("idle");
  setCountdown(null);
  setCapturedCount(0);

  void speakInstruction("Enrollment failed. Please try again.");
}
  }

  const isProcessing =
    phase !== "idle" || challengeMutation.isPending;

  const instruction =
    phase === "neutral"
      ? "Look straight at the camera. Keep your mouth closed."
      : phase === "movement" && challenge
        ? actionInstructions[challenge.expected_action]
        : phase === "submitting"
          ? "Verifying your face. Please wait..."
          : "Position your whole face inside the guide.";

  return (
    <section className="space-y-4">
      <div>
        <h3 className="font-semibold text-navy-900">
          Face enrollment
        </h3>

        <p className="mt-1 text-sm text-navy-500">
          Follow the spoken and on-screen instructions. Your camera
          will capture the required images automatically.
        </p>
      </div>

      {success && !isOpen && (
        <div className="rounded-lg bg-green-50 p-4 text-sm text-green-800">
          Your face profile has been enrolled successfully.
        </div>
      )}

      {!isOpen && !success && (
        <button
          type="button"
          onClick={startCamera}
          className="rounded-lg bg-navy-900 px-4 py-3 text-sm font-medium text-white hover:bg-navy-800"
        >
          Start face enrollment
        </button>
      )}

      {isOpen && (
        <div className="fixed inset-0 z-[100] h-dvh w-screen overflow-hidden bg-black">

          {!success && (
            <>
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                onLoadedMetadata={() => setVideoReady(true)}
                className="absolute inset-0 h-full w-full -scale-x-100 object-contain"
              />

              <div className="absolute inset-0 bg-black/20" />

              <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4 pt-[max(1rem,env(safe-area-inset-top))] text-white">
                <div>
                  <p className="font-semibold">Face enrollment</p>
                  <p className="text-xs text-white/75">
                    Keep your whole face inside the guide
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeCamera}
                  className="rounded-full bg-black/60 px-4 py-2 text-sm text-white"
                >
                  Cancel
                </button>
              </div>

              <div className="absolute inset-0 flex items-center justify-center pb-32">
                <div className="relative h-[min(65vh,500px)] w-[min(82vw,380px)] rounded-[50%] border-[3px] border-white shadow-[0_0_0_999px_rgba(0,0,0,0.22)]">
                  <span className="absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap text-xs font-medium text-white">
                    POSITION YOUR WHOLE FACE HERE
                  </span>
                </div>
              </div>

              <div
                aria-live="polite"
                className="absolute inset-x-0 bottom-0 space-y-4 bg-gradient-to-t from-black via-black/90 to-transparent px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-16 text-center text-white"
              >
                <div className="mx-auto max-w-md space-y-3">

                  <p className="text-lg font-semibold">
                    {!videoReady
                      ? "Starting camera..."
                      : phase === "idle"
                        ? "Ready to begin?"
                        : phase === "neutral"
                          ? "Look straight ahead"
                          : phase === "movement"
                            ? "Follow the spoken instruction"
                            : "Submitting enrollment"}
                  </p>

                  <p className="min-h-12 text-base text-white/90">
                    {instruction}
                  </p>

                  {countdown !== null && (
                    <p className="text-5xl font-bold tabular-nums">
                      {countdown}
                    </p>
                  )}

                  {phase !== "idle" && (
                    <div className="space-y-2">
                      <div className="h-2 overflow-hidden rounded-full bg-white/25">
                        <div
                          className="h-full rounded-full bg-green-400 transition-all duration-300"
                          style={{
                            width: `${(capturedCount / 5) * 100}%`,
                          }}
                        />
                      </div>

                      <p className="text-xs text-white/75">
                        {phase === "neutral"
                          ? "Capturing neutral frames"
                          : phase === "movement"
                            ? "Capturing movement frames"
                            : "Finishing enrollment"}
                        {" "}· {capturedCount} of 5 images
                      </p>
                    </div>
                  )}

                  {phase === "idle" && videoReady && (
                    <button
                      type="button"
                      onClick={beginEnrollment}
                      disabled={isProcessing}
                      className="w-full rounded-xl bg-white px-5 py-4 font-semibold text-black disabled:opacity-50"
                    >
                      {error ? "Try enrollment again" : "Begin automatic capture"}
                    </button>
                  )}

                  {phase === "submitting" && (
                    <p className="text-sm text-green-300">
                      Please wait while your face profile is verified.
                    </p>
                  )}

                  {error && (
                    <p className="rounded-lg bg-red-950/80 p-3 text-sm text-red-200">
                      {error}
                    </p>
                  )}
                </div>
              </div>
            </>
          )}

          {success && (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center text-white">
              <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-green-500/20">
                <span className="text-6xl text-green-400">✓</span>
              </div>

              <h2 className="text-2xl font-bold">
                Enrollment successful!
              </h2>

              <p className="mt-3 max-w-sm text-sm leading-6 text-white/75">
                Your face profile has been saved successfully. You can
                now use face verification at workplaces that require it.
              </p>

              <button
                type="button"
                onClick={closeCamera}
                className="mt-8 w-full max-w-sm rounded-xl bg-white px-6 py-4 font-semibold text-black"
              >
                Done — return to Settings
              </button>
            </div>
          )}
        </div>
      )}

      {error && !isOpen && (
        <p className="text-sm text-red-600">{error}</p>
      )}
    </section>
  );
}
