export function canUpdatePortalUser(role: string, nextRole?: string, isActive?: boolean) {
  return role !== "ceo" || ((nextRole === undefined || nextRole === "ceo") && isActive !== false);
}

export function canDeletePortalUser(role: string, isActive: boolean) {
  return role !== "ceo" && !isActive;
}

export function canDeleteContract(
  status: string,
  clientSignedAt: Date | null,
  approvedAt: Date | null,
) {
  return ["pending_review", "rejected"].includes(status)
    && clientSignedAt === null
    && approvedAt === null;
}
