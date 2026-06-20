const dayjs = require("dayjs");
const { v4: uuidv4 } = require("uuid");

const PROFESSION_LABELS = {
  architecture: "建筑",
  structure: "结构",
  fire: "消防",
};

const ATTR_PROFESSION_MAP = {
  structure_type: "structure",
  area: "architecture",
  height: "architecture",
  floors: "architecture",
  usage_type: "architecture",
  apartment_area: "architecture",
};

function calculateDeviation(attrName, declared, measured, settings) {
  if (measured === null || measured === undefined || measured === "") {
    return { deviation: 0, deviationPercent: 0, isKeyCheck: false };
  }

  const setting = settings.find((s) => s.attribute_name === attrName);
  const threshold = setting ? setting.deviation_threshold : 3;

  let deviation, deviationPercent;

  if (isNaN(declared) || isNaN(measured)) {
    deviation = declared !== measured ? 1 : 0;
    deviationPercent = declared !== measured ? 100 : 0;
    const isKeyCheck = threshold === 0 && declared !== measured;
    return { deviation, deviationPercent, isKeyCheck };
  }

  const decNum = parseFloat(declared);
  const measNum = parseFloat(measured);

  deviation = measNum - decNum;
  deviationPercent = decNum === 0 ? 0 : Math.abs((deviation / decNum) * 100);

  const isKeyCheck = deviationPercent > threshold;

  return { deviation, deviationPercent, isKeyCheck };
}

function deriveStatus(measuredValue, isKeyCheck) {
  if (!measuredValue || measuredValue === "") {
    return "pending";
  }
  return isKeyCheck ? "rejected" : "approved";
}

function validateKeyCheckRemark(isKeyCheck, remark) {
  if (isKeyCheck && (!remark || remark.trim() === "")) {
    return "存在重点核查项，必须填写说明";
  }
  return null;
}

function hasKeyIssues(items, apartments) {
  return (
    items.some((i) => i.is_key_check === 1 && i.status !== "approved") ||
    apartments.some((a) => a.is_key_check === 1 && a.status !== "approved")
  );
}

function hasUnprocessedKeyIssues(items) {
  return items.filter((i) => i.is_key_check === 1 && i.status !== "approved");
}

function hasUnmeasuredItems(items) {
  return items.filter((i) => !i.measured_value || i.measured_value === "");
}

function hasUnmeasuredApartments(apartments) {
  return apartments.filter((a) => !a.measured_area);
}

function hasApartmentKeyIssues(apartments) {
  return apartments.filter(
    (a) => a.is_key_check === 1 && a.status !== "approved"
  );
}

function hasUnsignedSignatures(signatures) {
  return signatures.filter((s) => s.status !== "signed");
}

function areAllSignaturesSigned(signatures) {
  return signatures.every((s) => s.status === "signed");
}

function buildTaskRow(
  now,
  reviewRecordId,
  buildingId,
  sourceType,
  sourceId,
  attr
) {
  const profKey = ATTR_PROFESSION_MAP[attr.attribute_name] || "architecture";
  return {
    id: uuidv4(),
    review_record_id: reviewRecordId,
    building_id: buildingId,
    source_type: sourceType,
    source_id: sourceId,
    attribute_name: attr.attribute_name,
    attribute_label: attr.attribute_label,
    declared_value: String(attr.declared_value),
    measured_value:
      attr.measured_value != null ? String(attr.measured_value) : null,
    deviation_percent: attr.deviation_percent,
    profession: profKey,
    profession_label: PROFESSION_LABELS[profKey] || profKey,
    responsible_unit: null,
    deadline: dayjs().add(7, "day").format("YYYY-MM-DD"),
    round: 1,
    status: "pending",
    rectification_result: null,
    rectified_at: null,
    verify_opinion: null,
    verifier: null,
    verified_at: null,
    created_at: now,
    updated_at: now,
  };
}

module.exports = {
  PROFESSION_LABELS,
  ATTR_PROFESSION_MAP,
  calculateDeviation,
  deriveStatus,
  validateKeyCheckRemark,
  hasKeyIssues,
  hasUnprocessedKeyIssues,
  hasUnmeasuredItems,
  hasUnmeasuredApartments,
  hasApartmentKeyIssues,
  hasUnsignedSignatures,
  areAllSignaturesSigned,
  buildTaskRow,
};
