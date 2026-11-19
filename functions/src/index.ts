
import { setGlobalOptions } from "firebase-functions";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import {
    getFirestore,
    FieldValue,
} from "firebase-admin/firestore";

initializeApp();

setGlobalOptions({ maxInstances: 10 });

const auth = getAuth();
const db = getFirestore();

export const createVerifiedUserProfile = onCall(
    async (request) => {
        // 1. Require an authenticated account.
        if (!request.auth) {
            throw new HttpsError(
                "unauthenticated",
                "You must sign in before creating a profile.",
            );
        }

        const uid = request.auth.uid;

        // 2. Require a verified university email.
        if (request.auth.token.email_verified !== true) {
            throw new HttpsError(
                "permission-denied",
                "Verify your university email address before creating your Fixi profile.",
            );
        }

        // 3. Verify the account directly with Firebase Authentication.
        const firebaseUser = await auth.getUser(uid);

        if (!firebaseUser.emailVerified) {
            throw new HttpsError(
                "permission-denied",
                "Your university email address has not been verified.",
            );
        }

        if (!firebaseUser.email || !firebaseUser.displayName) {
            throw new HttpsError(
                "failed-precondition",
                "Your account must have a university email address and full name.",
            );
        }

        const universityEmail = firebaseUser.email
            .trim()
            .toLowerCase();

        // 4. Validate the mandatory student number.
        const rawStudentNumber = request.data?.studentNumber;

        if (
            typeof rawStudentNumber !== "string" ||
            rawStudentNumber.trim().length === 0 ||
            rawStudentNumber.trim().length > 32
        ) {
            throw new HttpsError(
                "invalid-argument",
                "A valid student number is required.",
            );
        }

        const studentNumber = rawStudentNumber.trim();

        // 5. Validate the alternative personal email.
        const rawPersonalEmail = request.data?.personalEmail;

        if (
            typeof rawPersonalEmail !== "string" ||
            rawPersonalEmail.trim().length === 0 ||
            rawPersonalEmail.trim().length > 254
        ) {
            throw new HttpsError(
                "invalid-argument",
                "A valid personal email address is required.",
            );
        }

        const personalEmail = rawPersonalEmail
            .trim()
            .toLowerCase();

        const emailPattern =
            /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(personalEmail)) {
            throw new HttpsError(
                "invalid-argument",
                "Please provide a valid personal email address.",
            );
        }

        if (personalEmail === universityEmail) {
            throw new HttpsError(
                "invalid-argument",
                "Your personal email must be different from your university email.",
            );
        }

        // 6. Create the profile or safely handle an existing one.
        const userRef = db.collection("users").doc(uid);

        const profileAlreadyExists = await db.runTransaction(
            async (transaction) => {
                const existingProfile =
                    await transaction.get(userRef);

                if (existingProfile.exists) {
                    const existingData = existingProfile.data();

                    const sameDetails =
                        existingData?.studentNumber === studentNumber &&
                        existingData?.personalEmail === personalEmail &&
                        existingData?.email === universityEmail;

                    if (sameDetails) {
                        return true;
                    }

                    throw new HttpsError(
                        "already-exists",
                        "A Fixi profile already exists with different details. Please contact support if you need assistance.",
                    );
                }

                transaction.create(userRef, {
                    fullName: firebaseUser.displayName!.trim(),
                    email: universityEmail,
                    personalEmail,
                    emailVerified: true,
                    studentNumber,
                    accountStatus: "ACTIVE",
                    createdAt: FieldValue.serverTimestamp(),
                    updatedAt: FieldValue.serverTimestamp(),
                });

                return false;
            },
        );

        return {
            success: true,
            message: profileAlreadyExists
                ? "Your Fixi profile already exists."
                : "Your verified Fixi profile has been created.",
        };
    },
);
