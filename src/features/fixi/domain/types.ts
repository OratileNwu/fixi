
import type { Timestamp } from "firebase/firestore";

// Account and platform
export type AccountStatus = "ACTIVE" | "SUSPENDED" | "DISABLED";
export type AdminStatus = "ACTIVE" | "DISABLED";

// Verification and residence
export type ApplicationStatus =
    | "PENDING"
    | "UNDER_REVIEW"
    | "APPROVED"
    | "REJECTED";

export type ResidenceStatus = "PENDING" | "ACTIVE" | "SUSPENDED";
export type BlockStatus = "ACTIVE" | "INACTIVE";

// Membership
export type MemberRole = "HOUSE_COMMUNITY" | "BLOCK_LEADER";
export type HCMemberType = "OFFICE_BEARER" | "SUBCOMMITTEE";

export type MembershipStatus =
    | "ACTIVE"
    | "REVOKED"
    | "SUSPENDED";

// Invitations
export type InvitationStatus =
    | "PENDING_ACCEPTANCE"
    | "PENDING_ADMIN_APPROVAL"
    | "APPROVED"
    | "REJECTED"
    | "EXPIRED"
    | "REVOKED";

// Reports
export type ReportStatus =
    | "SUBMITTED"
    | "ACKNOWLEDGED"
    | "IN_PROGRESS"
    | "AWAITING_VERIFICATION"
    | "RESOLVED"
    | "REOPENED";

export type ReportPriority = "NORMAL" | "URGENT";

export type ReportCategory =
    | "PLUMBING"
    | "ELECTRICAL"
    | "FURNITURE"
    | "STRUCTURAL"
    | "CLEANING"
    | "SECURITY"
    | "OTHER";

// User profile

export interface User {
    fullName: string;

    // Verified university email used for Firebase Authentication.
    email: string;
    emailVerified: boolean;

    // Alternative contact email. Verification is optional.
    personalEmail: string;

    studentNumber: string;
    phoneNumber?: string;

    accountStatus: AccountStatus;

    createdAt: Timestamp;
    updatedAt: Timestamp;
}


// Platform administrator
export interface PlatformAdmin {
    fullName: string;
    email: string;
    adminStatus: AdminStatus;
    createdAt: Timestamp;
}

// Initial residence application
export interface VerificationApplication {
    applicantId: string;
    residenceName: string;
    university: string;
    campus: string;
    location: string;
    applicantPosition: string;
    evidencePaths: string[];
    status: ApplicationStatus;
    reviewedBy?: string;
    reviewedAt?: Timestamp;
    rejectionReason?: string;
    createdAt: Timestamp;
}

// Residence
export interface Residence {
    name: string;
    university: string;
    campus: string;
    location: string;
    status: ResidenceStatus;
    createdAt: Timestamp;
    verifiedAt?: Timestamp;
    verifiedBy?: string;
}

// Residence block
export interface ResidenceBlock {
    name: string;
    description?: string;
    status: BlockStatus;
    createdAt: Timestamp;
    createdBy: string;
}

// Residence membership
export interface ResidenceMember {
    userId: string;
    role: MemberRole;
    memberType?: HCMemberType;
    position?: string;
    blockId?: string;
    membershipStatus: MembershipStatus;
    invitedBy?: string;
    approvedBy?: string;
    verifiedAt: Timestamp;
    createdAt: Timestamp;
}

// Residence invitation
export interface ResidenceInvitation {
    invitedEmail: string;
    invitedRole: MemberRole;
    requestedMemberType?: HCMemberType;
    position?: string;
    blockId?: string;
    invitedBy: string;
    tokenHash: string;
    status: InvitationStatus;
    expiresAt: Timestamp;
    acceptedAt?: Timestamp;
    approvedBy?: string;
    approvedAt?: Timestamp;
    createdAt: Timestamp;
}

// Maintenance report
export interface MaintenanceReport {
    title: string;
    description: string;
    category: ReportCategory;
    blockId: string;
    locationDescription: string;
    imagePaths: string[];
    submittedBy: string;
    submitterRole: MemberRole;
    status: ReportStatus;
    priority: ReportPriority;

    acknowledgedBy?: string;
    acknowledgedAt?: Timestamp;

    lastUpdatedAt: Timestamp;

    acknowledgementReminderSentAt?: Timestamp;
    nextUnresolvedReminderAt?: Timestamp;
    lastUnresolvedReminderAt?: Timestamp;
    unresolvedReminderCount: number;

    closedBy?: string;
    closedAt?: Timestamp;
    reopenedAt?: Timestamp;

    createdAt: Timestamp;
}

// Append-only report activity
export type ReportAction =
    | "REPORT_SUBMITTED"
    | "ACKNOWLEDGED"
    | "PROGRESS_UPDATED"
    | "AWAITING_VERIFICATION"
    | "RESOLVED"
    | "REOPENED"
    | "RECURRENCE_FLAGGED"
    | "REMINDER_SENT";

export interface ReportUpdate {
    action: ReportAction;
    message: string;
    previousStatus?: ReportStatus;
    newStatus?: ReportStatus;
    updatedBy: string;
    actorRole: MemberRole;
    createdAt: Timestamp;
    attachmentPaths: string[];
}

// Notifications
export interface FixiNotification {
    recipientUserId: string;
    residenceId: string;
    reportId?: string;
    type: string;
    title: string;
    message: string;
    isRead: boolean;
    createdAt: Timestamp;
    readAt?: Timestamp;
}
