const express = require("express");
const router = express.Router();
const db = require("../db");
const { v4: uuidv4 } = require("uuid");
const dayjs = require("dayjs");

const PROFESSIONS = [
  { key: "architecture", label: "建筑" },
  { key: "structure", label: "结构" },
  { key: "fire", label: "消防" },
];

const ATTRIBUTE_CONFIG = [
  { name: "structure_type", label: "结构类型", unit: "" },
  { name: "area", label: "建筑面积", unit: "㎡" },
  { name: "height", label: "建筑高度", unit: "m" },
  { name: "floors", label: "地上层数", unit: "层" },
  { name: "usage_type", label: "建筑用途", unit: "" },
];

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

function buildTaskRow(
  now,
  reviewRecordId,
  buildingId,
  sourceType,
  sourceId,
  attr,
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

router.post("/start/:buildingId", (req, res) => {
  const { buildingId } = req.params;
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");

  const building = db
    .prepare("SELECT * FROM buildings WHERE id = ?")
    .get(buildingId);
  if (!building) {
    return res.status(404).json({ error: "楼栋不存在" });
  }

  const existingReview = db
    .prepare(
      `
    SELECT * FROM review_records
    WHERE building_id = ? AND status IN ('in_progress')
  `,
    )
    .get(buildingId);

  if (existingReview) {
    return res.status(400).json({ error: "该楼栋已有正在进行的复核" });
  }

  const tx = db.transaction(() => {
    const reviewRecordId = uuidv4();
    db.prepare(
      `
      INSERT INTO review_records (
        id, building_id, status, start_date, created_at, updated_at
      ) VALUES (?, ?, 'in_progress', ?, ?, ?)
    `,
    ).run(reviewRecordId, buildingId, dayjs().format("YYYY-MM-DD"), now, now);

    const settings = db.prepare("SELECT * FROM review_settings").all();

    const declaredValues = {
      structure_type: building.structure_type,
      area: building.area,
      height: building.height,
      floors: building.floors_above,
      usage_type: building.usage_type,
    };

    ATTRIBUTE_CONFIG.forEach((attr) => {
      const id = uuidv4();
      db.prepare(
        `
        INSERT INTO review_items (
          id, review_record_id, attribute_name, attribute_label,
          declared_value, measured_value, unit, deviation, deviation_percent,
          is_key_check, remark, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, 0, NULL, 'pending', ?, ?)
      `,
      ).run(
        id,
        reviewRecordId,
        attr.name,
        attr.label,
        String(declaredValues[attr.name]),
        null,
        attr.unit,
        now,
        now,
      );
    });

    PROFESSIONS.forEach((prof) => {
      const id = uuidv4();
      db.prepare(
        `
        INSERT INTO professional_signatures (
          id, review_record_id, profession, profession_label,
          signer, opinion, signed_at, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, NULL, NULL, NULL, 'pending', ?, ?)
      `,
      ).run(id, reviewRecordId, prof.key, prof.label, now, now);
    });

    if (building.usage_type === "residential" && building.apartment_count > 0) {
      const apartmentStmt = db.prepare(`
        INSERT INTO apartment_reviews (
          id, review_record_id, apartment_no, floor, declared_area,
          measured_area, deviation, deviation_percent, is_key_check,
          remark, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, NULL, 0, 0, 0, NULL, 'pending', ?, ?)
      `);

      for (let i = 1; i <= building.apartment_count; i++) {
        const id = uuidv4();
        const floor = Math.ceil(i / 4);
        const unit = i % 4 || 4;
        const aptNo = `${floor}0${unit}`;
        const baseArea = 100 + (i % 3) * 20;
        apartmentStmt.run(
          id,
          reviewRecordId,
          aptNo,
          floor,
          baseArea.toFixed(2),
          now,
          now,
        );
      }
    }

    db.prepare("UPDATE buildings SET status = ? WHERE id = ?").run(
      "reviewing",
      buildingId,
    );

    return reviewRecordId;
  });

  const reviewRecordId = tx();
  res.json({ id: reviewRecordId, buildingId });
});

router.get("/:reviewId", (req, res) => {
  const { reviewId } = req.params;

  const record = db
    .prepare(
      `
    SELECT r.*, b.project_name, b.building_no, b.usage_type, b.apartment_count
    FROM review_records r
    LEFT JOIN buildings b ON r.building_id = b.id
    WHERE r.id = ?
  `,
    )
    .get(reviewId);

  if (!record) {
    return res.status(404).json({ error: "复核记录不存在" });
  }

  const items = db
    .prepare("SELECT * FROM review_items WHERE review_record_id = ?")
    .all(reviewId);
  const signatures = db
    .prepare("SELECT * FROM professional_signatures WHERE review_record_id = ?")
    .all(reviewId);
  const apartments = db
    .prepare("SELECT * FROM apartment_reviews WHERE review_record_id = ?")
    .all(reviewId);
  const changeLogs = db
    .prepare(
      "SELECT * FROM change_logs WHERE review_record_id = ? ORDER BY changed_at DESC",
    )
    .all(reviewId);

  const rectificationTasks = db
    .prepare(
      "SELECT * FROM rectification_tasks WHERE review_record_id = ? ORDER BY round DESC, created_at ASC",
    )
    .all(reviewId);

  const hasKeyIssues =
    items.some((i) => i.is_key_check === 1 && i.status !== "approved") ||
    apartments.some((a) => a.is_key_check === 1 && a.status !== "approved");

  res.json({
    record,
    items,
    signatures,
    apartments,
    changeLogs,
    rectificationTasks,
    hasKeyIssues,
  });
});

router.get("/building/:buildingId/latest", (req, res) => {
  const { buildingId } = req.params;

  const record = db
    .prepare(
      `
    SELECT r.*, b.project_name, b.building_no, b.usage_type, b.apartment_count
    FROM review_records r
    LEFT JOIN buildings b ON r.building_id = b.id
    WHERE r.building_id = ?
    ORDER BY r.created_at DESC
    LIMIT 1
  `,
    )
    .get(buildingId);

  if (!record) {
    return res.json({
      record: null,
      items: [],
      signatures: [],
      apartments: [],
      changeLogs: [],
      rectificationTasks: [],
      hasKeyIssues: false,
    });
  }

  const items = db
    .prepare("SELECT * FROM review_items WHERE review_record_id = ?")
    .all(record.id);
  const signatures = db
    .prepare("SELECT * FROM professional_signatures WHERE review_record_id = ?")
    .all(record.id);
  const apartments = db
    .prepare("SELECT * FROM apartment_reviews WHERE review_record_id = ?")
    .all(record.id);
  const changeLogs = db
    .prepare(
      "SELECT * FROM change_logs WHERE review_record_id = ? ORDER BY changed_at DESC",
    )
    .all(record.id);

  const rectificationTasks = db
    .prepare(
      "SELECT * FROM rectification_tasks WHERE review_record_id = ? ORDER BY round DESC, created_at ASC",
    )
    .all(record.id);

  const hasKeyIssues =
    items.some((i) => i.is_key_check === 1 && i.status !== "approved") ||
    apartments.some((a) => a.is_key_check === 1 && a.status !== "approved");

  res.json({
    record,
    items,
    signatures,
    apartments,
    changeLogs,
    rectificationTasks,
    hasKeyIssues,
  });
});

router.put("/item/:itemId", (req, res) => {
  const { itemId } = req.params;
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");
  const { measured_value, remark } = req.body;

  const item = db
    .prepare("SELECT * FROM review_items WHERE id = ?")
    .get(itemId);
  if (!item) {
    return res.status(404).json({ error: "复核项不存在" });
  }

  const settings = db.prepare("SELECT * FROM review_settings").all();
  const { deviation, deviationPercent, isKeyCheck } = calculateDeviation(
    item.attribute_name,
    item.declared_value,
    measured_value,
    settings,
  );

  if (isKeyCheck && (!remark || remark.trim() === "")) {
    return res.status(400).json({ error: "存在重点核查项，必须填写说明" });
  }

  const status = measured_value
    ? isKeyCheck
      ? "rejected"
      : "approved"
    : "pending";

  db.prepare(
    `
    UPDATE review_items SET
      measured_value = ?,
      deviation = ?,
      deviation_percent = ?,
      is_key_check = ?,
      remark = ?,
      status = ?,
      updated_at = ?
    WHERE id = ?
  `,
  ).run(
    measured_value,
    deviation,
    deviationPercent,
    isKeyCheck ? 1 : 0,
    remark,
    status,
    now,
    itemId,
  );

  const updated = db
    .prepare("SELECT * FROM review_items WHERE id = ?")
    .get(itemId);
  res.json(updated);
});

router.put("/apartment/:aptId", (req, res) => {
  const { aptId } = req.params;
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");
  const { measured_area, remark } = req.body;

  const apt = db
    .prepare("SELECT * FROM apartment_reviews WHERE id = ?")
    .get(aptId);
  if (!apt) {
    return res.status(404).json({ error: "套型复核项不存在" });
  }

  const settings = db.prepare("SELECT * FROM review_settings").all();
  const { deviation, deviationPercent, isKeyCheck } = calculateDeviation(
    "apartment_area",
    apt.declared_area,
    measured_area,
    settings,
  );

  if (isKeyCheck && (!remark || remark.trim() === "")) {
    return res.status(400).json({ error: "存在重点核查项，必须填写说明" });
  }

  const status = measured_area
    ? isKeyCheck
      ? "rejected"
      : "approved"
    : "pending";

  db.prepare(
    `
    UPDATE apartment_reviews SET
      measured_area = ?,
      deviation = ?,
      deviation_percent = ?,
      is_key_check = ?,
      remark = ?,
      status = ?,
      updated_at = ?
    WHERE id = ?
  `,
  ).run(
    measured_area,
    deviation,
    deviationPercent,
    isKeyCheck ? 1 : 0,
    remark,
    status,
    now,
    aptId,
  );

  const updated = db
    .prepare("SELECT * FROM apartment_reviews WHERE id = ?")
    .get(aptId);
  res.json(updated);
});

router.post("/signature/:signatureId", (req, res) => {
  const { signatureId } = req.params;
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");
  const { signer, opinion, status } = req.body;

  const signature = db
    .prepare("SELECT * FROM professional_signatures WHERE id = ?")
    .get(signatureId);
  if (!signature) {
    return res.status(404).json({ error: "签署记录不存在" });
  }

  if (status === "signed" && (!signer || !opinion)) {
    return res.status(400).json({ error: "签署时必须填写签署人和意见" });
  }

  db.prepare(
    `
    UPDATE professional_signatures SET
      signer = ?,
      opinion = ?,
      signed_at = ?,
      status = ?,
      updated_at = ?
    WHERE id = ?
  `,
  ).run(
    signer,
    opinion,
    status === "signed" ? now : null,
    status,
    now,
    signatureId,
  );

  const updated = db
    .prepare("SELECT * FROM professional_signatures WHERE id = ?")
    .get(signatureId);
  res.json(updated);
});

router.post("/submit/:reviewId", (req, res) => {
  const { reviewId } = req.params;
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");

  const record = db
    .prepare("SELECT * FROM review_records WHERE id = ?")
    .get(reviewId);
  if (!record) {
    return res.status(404).json({ error: "复核记录不存在" });
  }

  const items = db
    .prepare("SELECT * FROM review_items WHERE review_record_id = ?")
    .all(reviewId);
  const signatures = db
    .prepare("SELECT * FROM professional_signatures WHERE review_record_id = ?")
    .all(reviewId);
  const apartments = db
    .prepare("SELECT * FROM apartment_reviews WHERE review_record_id = ?")
    .all(reviewId);
  const building = db
    .prepare("SELECT * FROM buildings WHERE id = ?")
    .get(record.building_id);

  const unmeasuredItems = items.filter(
    (i) => !i.measured_value || i.measured_value === "",
  );
  if (unmeasuredItems.length > 0) {
    return res.status(400).json({ error: "请填写所有属性的实测值" });
  }

  const keyIssues = items.filter(
    (i) => i.is_key_check === 1 && i.status !== "approved",
  );
  if (keyIssues.length > 0) {
    return res.status(400).json({ error: "存在未处理的重点核查项，无法提交" });
  }

  if (building.usage_type === "residential") {
    const unmeasuredApts = apartments.filter((a) => !a.measured_area);
    if (unmeasuredApts.length > 0) {
      return res
        .status(400)
        .json({ error: "住宅项目请填写所有套型的实测面积" });
    }

    const aptKeyIssues = apartments.filter(
      (a) => a.is_key_check === 1 && a.status !== "approved",
    );
    if (aptKeyIssues.length > 0) {
      return res
        .status(400)
        .json({ error: "存在未处理的套型重点核查项，无法提交" });
    }
  }

  const unsignedSigs = signatures.filter((s) => s.status !== "signed");
  if (unsignedSigs.length > 0) {
    return res.status(400).json({ error: "请完成所有专业签署意见" });
  }

  const rectTasks = db
    .prepare("SELECT * FROM rectification_tasks WHERE review_record_id = ?")
    .all(reviewId);
  const pendingRect = rectTasks.filter((t) => t.status !== "approved");
  if (pendingRect.length > 0) {
    return res
      .status(400)
      .json({ error: `存在 ${pendingRect.length} 项整改未通过，无法提交复核` });
  }

  const tx = db.transaction(() => {
    const declaredValues = {
      structure_type: building.structure_type,
      area: building.area,
      height: building.height,
      floors_above: building.floors_above,
      usage_type: building.usage_type,
    };

    const measuredValues = {
      structure_type: items.find((i) => i.attribute_name === "structure_type")
        ?.measured_value,
      area: parseFloat(
        items.find((i) => i.attribute_name === "area")?.measured_value || 0,
      ),
      height: parseFloat(
        items.find((i) => i.attribute_name === "height")?.measured_value || 0,
      ),
      floors_above: parseInt(
        items.find((i) => i.attribute_name === "floors")?.measured_value || 0,
      ),
      usage_type: items.find((i) => i.attribute_name === "usage_type")
        ?.measured_value,
    };

    const attrMap = {
      structure_type: "结构类型",
      area: "建筑面积",
      height: "建筑高度",
      floors_above: "地上层数",
      usage_type: "建筑用途",
    };

    const changeLogStmt = db.prepare(`
      INSERT INTO change_logs (
        id, building_id, review_record_id, attribute_name,
        old_value, new_value, changed_at, reason
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    Object.keys(attrMap).forEach((key) => {
      if (String(declaredValues[key]) !== String(measuredValues[key])) {
        changeLogStmt.run(
          uuidv4(),
          record.building_id,
          reviewId,
          key,
          String(declaredValues[key]),
          String(measuredValues[key]),
          now,
          "竣工验收复核更新",
        );
      }
    });

    db.prepare(
      `
      UPDATE buildings SET
        structure_type = ?,
        area = ?,
        height = ?,
        floors_above = ?,
        usage_type = ?,
        status = 'passed',
        updated_at = ?
      WHERE id = ?
    `,
    ).run(
      measuredValues.structure_type,
      measuredValues.area,
      measuredValues.height,
      measuredValues.floors_above,
      measuredValues.usage_type,
      now,
      record.building_id,
    );

    db.prepare(
      `
      UPDATE review_records SET
        status = 'completed',
        has_key_issues = ?,
        end_date = ?,
        updated_at = ?
      WHERE id = ?
    `,
    ).run(0, dayjs().format("YYYY-MM-DD"), now, reviewId);
  });

  tx();
  res.json({ success: true, message: "复核完成，属性已更新" });
});

router.post("/rectify/:reviewId", (req, res) => {
  const { reviewId } = req.params;
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");

  const record = db
    .prepare("SELECT * FROM review_records WHERE id = ?")
    .get(reviewId);
  if (!record) {
    return res.status(404).json({ error: "复核记录不存在" });
  }

  const items = db
    .prepare(
      "SELECT * FROM review_items WHERE review_record_id = ? AND is_key_check = 1 AND status = 'rejected'",
    )
    .all(reviewId);
  const apartments = db
    .prepare(
      "SELECT * FROM apartment_reviews WHERE review_record_id = ? AND is_key_check = 1 AND status = 'rejected'",
    )
    .all(reviewId);

  const tx = db.transaction(() => {
    db.prepare(
      `
      UPDATE review_records SET
        status = 'rectifying',
        updated_at = ?
      WHERE id = ?
    `,
    ).run(now, reviewId);

    db.prepare("UPDATE buildings SET status = ? WHERE id = ?").run(
      "rectifying",
      record.building_id,
    );

    const existing = db
      .prepare(
        "SELECT COUNT(*) as count FROM rectification_tasks WHERE review_record_id = ?",
      )
      .get(reviewId).count;
    if (existing === 0) {
      const insertTask = db.prepare(`
        INSERT INTO rectification_tasks VALUES (
          @id, @review_record_id, @building_id, @source_type, @source_id,
          @attribute_name, @attribute_label, @declared_value, @measured_value,
          @deviation_percent, @profession, @profession_label, @responsible_unit,
          @deadline, @round, @status, @rectification_result, @rectified_at,
          @verify_opinion, @verifier, @verified_at, @created_at, @updated_at
        )
      `);
      items.forEach((item) => {
        insertTask.run(
          buildTaskRow(
            now,
            reviewId,
            record.building_id,
            "item",
            item.id,
            item,
          ),
        );
      });
      apartments.forEach((apt) => {
        const attr = {
          attribute_name: "apartment_area",
          attribute_label: "套内面积",
          declared_value: apt.declared_area,
          measured_value: apt.measured_area,
          deviation_percent: apt.deviation_percent,
        };
        insertTask.run(
          buildTaskRow(
            now,
            reviewId,
            record.building_id,
            "apartment",
            apt.id,
            attr,
          ),
        );
      });
    }
  });

  tx();
  res.json({
    success: true,
    message: `已进入待整改状态，生成 ${items.length + apartments.length} 项整改任务`,
  });
});

router.post("/restart/:reviewId", (req, res) => {
  const { reviewId } = req.params;
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");
  const { operator } = req.body;

  const record = db
    .prepare("SELECT * FROM review_records WHERE id = ?")
    .get(reviewId);
  if (!record) {
    return res.status(404).json({ error: "复核记录不存在" });
  }

  const tasks = db
    .prepare("SELECT * FROM rectification_tasks WHERE review_record_id = ?")
    .all(reviewId);
  if (tasks.length > 0) {
    const pending = tasks.filter((t) => t.status !== "approved");
    if (pending.length > 0) {
      return res.status(400).json({
        error: `仍有 ${pending.length} 项整改未通过，无法放行继续会签`,
      });
    }
  }

  const tx = db.transaction(() => {
    db.prepare(
      `
      UPDATE review_records SET
        status = 'in_progress',
        updated_at = ?
      WHERE id = ?
    `,
    ).run(now, reviewId);

    db.prepare("UPDATE buildings SET status = ? WHERE id = ?").run(
      "reviewing",
      record.building_id,
    );

    db.prepare(
      `
      UPDATE professional_signatures SET
        status = 'pending',
        signer = NULL,
        opinion = NULL,
        signed_at = NULL,
        updated_at = ?
      WHERE review_record_id = ?
    `,
    ).run(now, reviewId);

    const logStmt = db.prepare(`
      INSERT INTO rectification_logs (
        id, task_id, review_record_id, building_id,
        action_type, action_label, operator, remark,
        old_status, new_status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    tasks.forEach((task) => {
      if (task.status === "approved") {
        const { v4: uuidv4 } = require("uuid");
        logStmt.run(
          uuidv4(),
          task.id,
          task.review_record_id,
          task.building_id,
          "release",
          "放行会签",
          operator || null,
          "整改通过，放行继续多专业会签，专业签署已重置",
          "approved",
          "approved",
          now,
        );
      }
    });
  });

  tx();

  res.json({
    success: true,
    message: "整改全部通过，已放行继续多专业会签，专业签署已重置",
  });
});

module.exports = router;
