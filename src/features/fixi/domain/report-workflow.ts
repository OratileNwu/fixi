import type { ReportStatus } from "./types";

import {
    isActiveMember,
    isValidMemberStructure,
    type MemberContext,
} from "./permissions";

export interface ReportActor extends MemberContext {
    userId: string;
}

export interface ReportTransitionContext {
    actor: ReportActor;
    reportBlockId: string;
    currentStatus: ReportStatus;
    nextStatus: ReportStatus;
}

const allowedTransitions: Record<
    ReportStatus,
    ReportStatus[]
> = {
    SUBMITTED: ["ACKNOWLEDGED"],

    ACKNOWLEDGED: ["IN_PROGRESS"],

    IN_PROGRESS: ["AWAITING_VERIFICATION"],

    AWAITING_VERIFICATION: [
        "IN_PROGRESS",
        "RESOLVED",
    ],

    RESOLVED: ["REOPENED"],

    REOPENED: [
        "IN_PROGRESS",
        "AWAITING_VERIFICATION",
    ],
};

export function canTransitionReport(
    context: ReportTransitionContext,
): boolean {
    const {
        actor,
        reportBlockId,
        currentStatus,
        nextStatus,
    } = context;

    if (
        !isActiveMember(actor) ||
        !isValidMemberStructure(actor)
    ) {
        return false;
    }

    if (
        !allowedTransitions[currentStatus].includes(nextStatus)
    ) {
        return false;
    }

    const isHC = actor.role === "HOUSE_COMMUNITY";

    const isOfficeBearer =
        isHC && actor.memberType === "OFFICE_BEARER";

    const isAssignedBlockLeader =
        actor.role === "BLOCK_LEADER" &&
        actor.blockId === reportBlockId;

    switch (nextStatus) {
        case "ACKNOWLEDGED":
            return isHC;

        case "IN_PROGRESS":
            return isHC;

        case "AWAITING_VERIFICATION":
            return isHC || isAssignedBlockLeader;

        case "RESOLVED":
        case "REOPENED":
            return isOfficeBearer;

        default:
            return false;
    }
}

export function getAllowedNextStatuses(
    actor: ReportActor,
    reportBlockId: string,
    currentStatus: ReportStatus,
): ReportStatus[] {
    return allowedTransitions[currentStatus].filter(
        (nextStatus) =>
            canTransitionReport({
                actor,
                reportBlockId,
                currentStatus,
                nextStatus,
            }),
    );
}
