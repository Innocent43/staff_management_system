
"use client";

import { useState } from "react";

import { useMe } from "@/hooks/use-me";
import {
  useFaceConsent,
  useMyFaceEnrollment,
  useWithdrawFaceEnrollment,
} from "@/hooks/use-face";

import { FaceEnrollmentCamera } from "@/components/settings/face-enrollment-camera";

export function FaceVerificationSettings() {
  const { data: me } = useMe();
  const consentQuery = useFaceConsent();
  const enrollmentQuery = useMyFaceEnrollment();
  const withdrawMutation = useWithdrawFaceEnrollment();

  const [consentGiven, setConsentGiven] = useState(false);
  const [confirmWithdrawal, setConfirmWithdrawal] = useState(false);

  // Face enrollment is only available to employees.
  if (me?.role !== "employee") {
    return null;
  }

  const enrollment = enrollmentQuery.data;
  const isEnrolled = enrollment?.status === "active";

  return (
    <section className="space-y-5 rounded-xl border border-navy-200 bg-white p-6">
      <div>
        <h2 className="text-lg font-semibold text-navy-900">
          Face verification
        </h2>

        <p className="mt-1 text-sm text-navy-500">
          Manage the face profile used to verify your identity when
          clocking in or out at workplaces that require face verification.
        </p>
      </div>

      {/* Enrollment status */}
      {enrollmentQuery.isLoading ? (
        <p className="text-sm text-navy-500">
          Checking your enrollment status...
        </p>
      ) : enrollmentQuery.isError ? (
        <div className="space-y-2">
          <p className="text-sm text-red-600">
            Could not load your face enrollment status.
          </p>

          <button
            type="button"
            onClick={() => enrollmentQuery.refetch()}
            className="text-sm font-medium text-navy-900 underline"
          >
            Try again
          </button>
        </div>
      ) : isEnrolled ? (
        <div className="space-y-4">
          <div className="rounded-lg bg-green-50 p-4">
            <p className="font-medium text-green-800">
              Face profile enrolled
            </p>

            <p className="mt-1 text-sm text-green-700">
              Your face profile is active and ready for workplaces that
              require face verification.
            </p>
          </div>

          {!confirmWithdrawal ? (
            <button
              type="button"
              onClick={() => setConfirmWithdrawal(true)}
              className="text-sm font-medium text-red-600 underline"
            >
              Withdraw face enrollment
            </button>
          ) : (
            <div className="space-y-3 rounded-lg border border-red-200 p-4">
              <p className="text-sm text-navy-700">
                Are you sure you want to withdraw your face enrollment?
                Workplaces requiring face verification will no longer
                be able to verify your attendance until you enroll again.
              </p>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={withdrawMutation.isPending}
                  onClick={() => withdrawMutation.mutate()}
                  className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  {withdrawMutation.isPending
                    ? "Withdrawing..."
                    : "Confirm withdrawal"}
                </button>

                <button
                  type="button"
                  disabled={withdrawMutation.isPending}
                  onClick={() => setConfirmWithdrawal(false)}
                  className="rounded-lg border border-navy-200 px-4 py-2 text-sm font-medium text-navy-700 disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>

              {withdrawMutation.isError && (
                <p className="text-sm text-red-600">
                  Withdrawal failed. Please try again.
                </p>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-lg bg-navy-50 p-4">
          <p className="font-medium text-navy-800">
            No active face profile
          </p>

          <p className="mt-1 text-sm text-navy-600">
            Enroll your face to use face verification at workplaces
            that require it.
          </p>
        </div>
      )}

      {/* Consent and enrollment */}
      {!enrollmentQuery.isLoading &&
        !enrollmentQuery.isError &&
        !isEnrolled && (
          <>
            {consentQuery.isLoading && (
              <p className="text-sm text-navy-500">
                Loading face data consent information...
              </p>
            )}

            {consentQuery.isError && (
              <div className="space-y-2">
                <p className="text-sm text-red-600">
                  Could not load the face verification consent information.
                </p>

                <button
                  type="button"
                  onClick={() => consentQuery.refetch()}
                  className="text-sm font-medium text-navy-900 underline"
                >
                  Try again
                </button>
              </div>
            )}

            {consentQuery.data && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-navy-900">
                    Face data consent
                  </h3>

                  <p className="mt-1 text-sm leading-6 text-navy-600">
                    {consentQuery.data.text}
                  </p>

                  <p className="mt-2 text-xs text-navy-500">
                    Consent version: {consentQuery.data.version}
                  </p>
                </div>

                <label className="flex items-start gap-3 text-sm text-navy-700">
                  <input
                    type="checkbox"
                    checked={consentGiven}
                    onChange={(event) =>
                      setConsentGiven(event.target.checked)
                    }
                    className="mt-1"
                  />

                  <span>
                    I have read and agree to the face data consent above.
                  </span>
                </label>

                {consentGiven && <FaceEnrollmentCamera />}
              </div>
            )}
          </>
        )}
    </section>
  );
}
