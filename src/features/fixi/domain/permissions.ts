
import type {
    ResidenceMember,
} from "./types";

export type MemberContext = Pick<
    ResidenceMember,
    "role" | "memberType" | "blockId" | "membershipStatus"
>;

export type FixiPermission =
    | "VIEW_RESIDENCE_REPORTS"
    | "VIEW_ASSIGNED_BLOCK_REPORTS"
    | "SUBMIT_REPORT"
    | "ACKNOWLEDGE_REPORT"
    | "UPDATE_REPORT_PROGRESS"
    | "MARK_AWAITING_VERIFICATION"
    | "FLAG_RECURRENCE"
    | "CLOSE_REPORT"
    | "REOPEN_REPORT"
    | "INVITE_HC_MEMBER"
    | "INVITE_BLOCK_LEADER"
    | "MANAGE_BLOCKS"
    | "MANAGE_HC_MEMBERS";

const HC_PERMISSIONS: FixiPermission[] = [
    "VIEW_RESIDENCE_REPORTS",
    "SUBMIT_REPORT",
    "ACKNOWLEDGE_REPORT",
    "UPDATE_REPORT_PROGRESS",
    "MARK_AWAITING_VERIFICATION",
    "FLAG_RECURRENCE",
    "INVITE_BLOCK_LEADER",
];

const OFFICE_BEARER_PERMISSIONS: FixiPermission[] = [
    ...HC_PERMISSIONS,
    "CLOSE_REPORT",
    "REOPEN_REPORT",
    "INVITE_HC_MEMBER",
    "MANAGE_BLOCKS",
    "MANAGE_HC_MEMBERS",
];

const SUBCOMMITTEE_PERMISSIONS: FixiPermission[] = [
    ...HC_PERMISSIONS,
];

const BLOCK_LEADER_PERMISSIONS: FixiPermission[] = [
    "VIEW_ASSIGNED_BLOCK_REPORTS",
    "SUBMIT_REPORT",
    "UPDATE_REPORT_PROGRESS",
    "MARK_AWAITING_VERIFICATION",
    "FLAG_RECURRENCE",
];

export function isActiveMember(
    member: MemberContext,
): boolean {
    return member.membershipStatus === "ACTIVE";
}

export function isValidMemberStructure(
    member: MemberContext,
): boolean {
    if (member.role === "HOUSE_COMMUNITY") {
        return (
            (member.memberType === "OFFICE_BEARER" ||
                member.memberType === "SUBCOMMITTEE") &&
            !member.blockId
        );
    }

    return (
        member.role === "BLOCK_LEADER" &&
        !member.memberType &&
        typeof member.blockId === "string" &&
        member.blockId.length > 0
    );
}

export function getMemberPermissions(
    member: MemberContext,
): FixiPermission[] {
    if (
        !isActiveMember(member) ||
        !isValidMemberStructure(member)
    ) {
        return [];
    }

    if (member.role === "BLOCK_LEADER") {
        return BLOCK_LEADER_PERMISSIONS;
    }

    if (member.memberType === "OFFICE_BEARER") {
        return OFFICE_BEARER_PERMISSIONS;
    }

    return SUBCOMMITTEE_PERMISSIONS;
}

export function hasPermission(
    member: MemberContext,
    permission: FixiPermission,
): boolean {
    return getMemberPermissions(member).includes(permission);
}

export function canAccessReport(
    member: MemberContext,
    reportBlockId: string,
): boolean {
    if (
        !isActiveMember(member) ||
        !isValidMemberStructure(member)
    ) {
        return false;
    }

    if (member.role === "HOUSE_COMMUNITY") {
        return true;
    }

    return member.blockId === reportBlockId;
}

// Useful for validating trusted backend inputs.
export function isOfficeBearer(
    member: MemberContext,
): boolean {
    return (
        isActiveMember(member) &&
        member.role === "HOUSE_COMMUNITY" &&
        member.memberType === "OFFICE_BEARER" &&
        isValidMemberStructure(member)
    );
}

export function isSubcommitteeMember(
    member: MemberContext,
): boolean {
    return (
        isActiveMember(member) &&
        member.role === "HOUSE_COMMUNITY" &&
        member.memberType === "SUBCOMMITTEE" &&
        isValidMemberStructure(member)
    );
}

export function isAssignedBlockLeader(
    member: MemberContext,
    reportBlockId: string,
): boolean {
    return (
        isActiveMember(member) &&
        member.role === "BLOCK_LEADER" &&
        member.blockId === reportBlockId &&
        isValidMemberStructure(member)
    );
}
