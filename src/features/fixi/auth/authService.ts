
import {
    createUserWithEmailAndPassword,
    sendEmailVerification,
    signInWithEmailAndPassword,
    signOut,
    updateProfile,
    reload,
    type User,
} from "firebase/auth";

import {
    doc,
    getDoc,
} from "firebase/firestore";

import { httpsCallable } from "firebase/functions";

import {
    auth,
    db,
    functions,
} from "../../../lib/firebase/firebase";

import type { User as FixiUser } from "../domain/types";
interface CreateProfileRequest {
    studentNumber: string;
    personalEmail: string;
}

interface CreateProfileResponse {
    success: boolean;
    message: string;
}

export async function registerAccount(
    fullName: string,
    universityEmail: string,
    password: string,
): Promise<User> {
    const credential = await createUserWithEmailAndPassword(
        auth,
        universityEmail.trim().toLowerCase(),
        password,
    );

    await updateProfile(credential.user, {
        displayName: fullName.trim(),
    });

    await sendEmailVerification(credential.user);

    return credential.user;
}

export async function loginAccount(
    universityEmail: string,
    password: string,
): Promise<User> {
    const credential = await signInWithEmailAndPassword(
        auth,
        universityEmail.trim().toLowerCase(),
        password,
    );

    return credential.user;
}

export async function createFixiProfile(
    studentNumber: string,
    personalEmail: string,
): Promise<CreateProfileResponse> {
    const createProfile = httpsCallable<
        CreateProfileRequest,
        CreateProfileResponse
    >(functions, "createVerifiedUserProfile");

    const result = await createProfile({
        studentNumber: studentNumber.trim(),
        personalEmail: personalEmail.trim().toLowerCase(),
    });

    return result.data;
}

export async function getFixiProfile(
    uid: string,
): Promise<FixiUser | null> {
    const profileRef = doc(db, "users", uid);
    const profileSnapshot = await getDoc(profileRef);

    if (!profileSnapshot.exists()) {
        return null;
    }

    return profileSnapshot.data() as FixiUser;
}

export async function resendVerificationEmail(
    user: User,
): Promise<void> {
    await sendEmailVerification(user);
}

export async function refreshUser(
    user: User,
): Promise<User | null> {
    await reload(user);

    const refreshedUser = auth.currentUser;

    if (refreshedUser?.emailVerified) {
        await refreshedUser.getIdToken(true);
    }

    return refreshedUser;
}

export async function logoutAccount(): Promise<void> {
    await signOut(auth);
}
