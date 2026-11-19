
import { z } from "zod";

const nonEmptyString = z.string().trim().min(1);
const storagePaths = z.array(nonEmptyString).max(5);

export const verificationApplicationSchema = z.object({
    residenceName: nonEmptyString.max(120),
    university: nonEmptyString.max(120),
    campus: nonEmptyString.max(120),
    location: nonEmptyString.max(250),
    applicantPosition: nonEmptyString.max(100),
    evidencePaths: z.array(nonEmptyString).min(1).max(5),
});

export const createReportSchema = z.object({
    title: nonEmptyString.max(120),
    description: nonEmptyString.max(2000),
    category: z.enum([
        "PLUMBING",
        "ELECTRICAL",
        "FURNITURE",
        "STRUCTURAL",
        "CLEANING",
        "SECURITY",
        "OTHER",
    ]),
    blockId: nonEmptyString,
    locationDescription: nonEmptyString.max(250),
    imagePaths: storagePaths,
    priority: z.enum(["NORMAL", "URGENT"]),
});

export const progressUpdateSchema = z.object({
    reportId: nonEmptyString,
    message: nonEmptyString.max(1500),
    attachmentPaths: storagePaths,
});

export const createInvitationSchema = z.object({
    invitedEmail: z.string().trim().email(),
    invitedRole: z.enum(["HOUSE_COMMUNITY", "BLOCK_LEADER"]),
    requestedMemberType: z
        .enum(["OFFICE_BEARER", "SUBCOMMITTEE"])
        .optional(),
    position: z.string().trim().max(100).optional(),
    blockId: z.string().trim().min(1).optional(),
}).superRefine((data, context) => {
    if (data.invitedRole === "HOUSE_COMMUNITY") {
        if (!data.requestedMemberType) {
            context.addIssue({
                code: "custom",
                path: ["requestedMemberType"],
                message: "Select the requested HC member type.",
            });
        }

        if (data.blockId) {
            context.addIssue({
                code: "custom",
                path: ["blockId"],
                message: "HC members are not assigned to individual blocks.",
            });
        }
    }

    if (data.invitedRole === "BLOCK_LEADER") {
        if (!data.blockId) {
            context.addIssue({
                code: "custom",
                path: ["blockId"],
                message: "A Block Leader must be assigned to a block.",
            });
        }

        if (data.requestedMemberType) {
            context.addIssue({
                code: "custom",
                path: ["requestedMemberType"],
                message: "Block Leaders do not have an HC member type.",
            });
        }
    }
});

export type VerificationApplicationInput =
    z.infer<typeof verificationApplicationSchema>;

export type CreateReportInput =
    z.infer<typeof createReportSchema>;

export type ProgressUpdateInput =
    z.infer<typeof progressUpdateSchema>;

export type CreateInvitationInput =
    z.infer<typeof createInvitationSchema>;
