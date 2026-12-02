import {
    signInWithEmailAndPassword,
    signOut,
    type User,
} from "firebase/auth";
import {
    addDoc,
    collection,
    doc,
    getDoc,
    getDocs,
    onSnapshot,
    query,
    serverTimestamp,
    updateDoc,
    where,
    type Unsubscribe,
} from "firebase/firestore";
import { auth, db } from "../../../lib/firebase/firebase";

export interface FixiProfile {
    fullName: string;
    email: string;
    studentNumber: string;
    residenceId: string;
    accountStatus: "ACTIVE" | "SUSPENDED" | "DISABLED";
}

export interface Membership {
    userId: string;
    role: "HOUSE_COMMUNITY" | "BLOCK_LEADER";
    memberType?: "OFFICE_BEARER" | "SUBCOMMITTEE";
    blockId?: string;
    membershipStatus: "ACTIVE" | "REVOKED" | "SUSPENDED";
}

export interface Report {
    id: string;
    title: string;
    description: string;
    category: string;
    blockId: string;
    locationDescription: string;
    submittedBy: string;
    submitterName: string;
    submitterRole: "HOUSE_COMMUNITY" | "BLOCK_LEADER";
    status: "SUBMITTED" | "ACKNOWLEDGED" | "IN_PROGRESS" | "AWAITING_VERIFICATION" | "RESOLVED" | "REOPENED";
    priority: "NORMAL" | "URGENT";
    blockLeaderVerification?: "PENDING" | "CONFIRMED" | "RECURRENCE_FLAGGED";
    createdAt?: { toMillis: () => number };
    lastUpdatedAt?: unknown;
}

export async function loginAccount(email: string, password: string): Promise<User> {
    const result = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
    return result.user;
}

export async function logoutAccount(): Promise<void> {
    await signOut(auth);
}

export async function loadAccess(user: User): Promise<{
    profile: FixiProfile;
    membership: Membership;
    residenceName: string;
}> {
    if (!user.emailVerified) {
        throw new Error("EMAIL_NOT_VERIFIED");
    }

    const profileSnapshot = await getDoc(doc(db, "users", user.uid));
    if (!profileSnapshot.exists()) {
        throw new Error("PROFILE_NOT_PROVISIONED");
    }

    const profile = profileSnapshot.data() as FixiProfile;
    if (profile.accountStatus !== "ACTIVE" || !profile.residenceId) {
        throw new Error("ACCOUNT_NOT_ACTIVE");
    }

    const memberSnapshot = await getDoc(
        doc(db, "residences", profile.residenceId, "members", user.uid),
    );
    if (!memberSnapshot.exists()) {
        throw new Error("MEMBERSHIP_NOT_FOUND");
    }

    const membership = memberSnapshot.data() as Membership;
    if (membership.membershipStatus !== "ACTIVE") {
        throw new Error("MEMBERSHIP_NOT_ACTIVE");
    }

    const residenceSnapshot = await getDoc(doc(db, "residences", profile.residenceId));
    if (!residenceSnapshot.exists() || residenceSnapshot.data().status !== "ACTIVE") {
        throw new Error("RESIDENCE_NOT_ACTIVE");
    }

    return {
        profile,
        membership,
        residenceName: String(residenceSnapshot.data().name ?? "Your residence"),
    };
}

export function subscribeToReports(
    residenceId: string,
    membership: Membership,
    onReports: (reports: Report[]) => void,
    onError: (error: Error) => void,
): Unsubscribe {
    const reportsRef = collection(db, "residences", residenceId, "reports");
    const reportsQuery =
        membership.role === "BLOCK_LEADER" && membership.blockId
            ? query(reportsRef, where("blockId", "==", membership.blockId))
            : query(reportsRef);

    return onSnapshot(
        reportsQuery,
        (snapshot) => {
            const reports = snapshot.docs.map((item) => ({
                id: item.id,
                ...item.data(),
            })) as Report[];

            reports.sort(
                (a, b) =>
                    (b.createdAt?.toMillis() ?? 0) -
                    (a.createdAt?.toMillis() ?? 0),
            );
            onReports(reports);
        },
        (error) => onError(error),
    );
}

export async function loadBlocks(residenceId: string): Promise<Array<{ id: string; name: string }>> {
    const snapshot = await getDocs(collection(db, "residences", residenceId, "blocks"));
    return snapshot.docs
        .map((item) => ({ id: item.id, name: String(item.data().name ?? item.id) }))
        .sort((a, b) => a.name.localeCompare(b.name));
}

export async function createReport(
    residenceId: string,
    user: User,
    profile: FixiProfile,
    membership: Membership,
    report: {
        title: string;
        description: string;
        category: string;
        blockId: string;
        locationDescription: string;
        priority: "NORMAL" | "URGENT";
    },
): Promise<void> {
    if (membership.role !== "BLOCK_LEADER" || !membership.blockId) {
        throw new Error("ONLY_BLOCK_LEADERS_CAN_SUBMIT");
    }

    await addDoc(collection(db, "residences", residenceId, "reports"), {
        ...report,
        submittedBy: user.uid,
        submitterName: profile.fullName,
        submitterRole: membership.role,
        status: "SUBMITTED",
        blockLeaderVerification: "PENDING",
        createdAt: serverTimestamp(),
        lastUpdatedAt: serverTimestamp(),
    });
}

export async function updateReportStatus(
    residenceId: string,
    reportId: string,
    status: Report["status"],
    uid: string,
): Promise<void> {
    await updateDoc(doc(db, "residences", residenceId, "reports", reportId), {
        status,
        lastUpdatedAt: serverTimestamp(),
        ...(status === "ACKNOWLEDGED" ? { acknowledgedBy: uid, acknowledgedAt: serverTimestamp() } : {}),
        ...(status === "RESOLVED" ? { closedBy: uid, closedAt: serverTimestamp() } : {}),
        ...(status === "REOPENED" ? { reopenedAt: serverTimestamp() } : {}),
    });
}

export async function verifyReport(
    residenceId: string,
    reportId: string,
    verification: "CONFIRMED" | "RECURRENCE_FLAGGED",
): Promise<void> {
    await updateDoc(doc(db, "residences", residenceId, "reports", reportId), {
        blockLeaderVerification: verification,
        blockLeaderVerifiedAt: serverTimestamp(),
        lastUpdatedAt: serverTimestamp(),
    });
}
