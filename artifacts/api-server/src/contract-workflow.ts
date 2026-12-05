export function hasValidContractTerms(
  packageValue: number | string | null | undefined,
  startDate: string | null | undefined,
  endDate: string | null | undefined,
) {
  const amount = typeof packageValue === "string" ? Number(packageValue) : packageValue;
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) return false;
  if (!startDate || !endDate) return false;
  const validDate = (value: string) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  };
  return validDate(startDate) && validDate(endDate) && startDate <= endDate;
}

export function canIssueContractForSignature(
  status: string,
  contractText: string,
  packageValue: number | string | null | undefined,
  startDate: string | null | undefined,
  endDate: string | null | undefined,
) {
  return status === "pending_review"
    && contractText.trim().length >= 50
    && hasValidContractTerms(packageValue, startDate, endDate);
}

export function finalizeContractText(
  contractText: string,
  packageValue: number,
  startDate: string,
  endDate: string,
) {
  const formattedAmount = `${packageValue.toFixed(2)} ريال سعودي`;
  const formattedPeriod = `من ${startDate} إلى ${endDate}`;
  const markers = ["{{PACKAGE_VALUE}}", "{{CONTRACT_START_DATE}}", "{{CONTRACT_END_DATE}}"];
  const hasAllMarkers = markers.every((marker) => contractText.includes(marker));
  const finalized = contractText
    .replaceAll(markers[0], formattedAmount)
    .replaceAll(markers[1], startDate)
    .replaceAll(markers[2], endDate);
  if (hasAllMarkers) return finalized;
  return `${finalized.trim()}\n\nقيمة الباقة المعتمدة: ${formattedAmount}.\nمدة العقد: ${formattedPeriod}.`;
}

export function canApproveContract(status: string, approvalName: string) {
  return status === "client_signed" && approvalName.trim().length >= 2;
}

export function matchesContractRepresentative(representativeName: string, signatureName: string) {
  return representativeName.trim().toLocaleLowerCase() === signatureName.trim().toLocaleLowerCase();
}
