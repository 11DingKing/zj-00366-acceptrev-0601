const express = require("express");
const router = express.Router();
const db = require("../db");
const { v4: uuidv4 } = require("uuid");
const dayjs = require("dayjs");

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

const ACTION_TYPE_LABELS = {
  create: "生成整改任务",
  dispatch: "派单",
  backfill: "回填整改情况",
  verify_pass: "核验通过",
  verify_reject: "核验不通过·退回整改",
  release: "放行会签",
  deadline_change: "变更整改期限",
  remark: "备注",
};

function calculateDeviation(attrName, declared, measured, settings) {
  if (measured === null || measured === undefined || measured === "") {
    return { deviation: 0, deviationPercent: 0, isKeyCheck: false };
  }

  const setting = settings.find((s) => s.attribute_name === attrName);
  const threshold = setting ? setting.deviation_threshold : 3;

  if (isNaN(declared) || isNaN(measured)) {
    const isKeyCheck = threshold === 0 && declared !== measured;
    return {
      deviation: declared !== measured ? 1 : 0,
      deviationPercent: declared !== measured ? 100 : 0,
      isKeyCheck,
    };
  }

  const decNum = parseFloat(declared);
  const measNum = parseFloat(measured);
  const deviation = measNum - decNum;
  const deviationPercent =
    decNum === 0 ? 0 : Math.abs((deviation / decNum) * 100);
  const isKeyCheck = deviationPercent > threshold;

  return { deviation, deviationPercent, isKeyCheck };
}

function decorateTask(task) {
  const overdue =
    task.deadline &&
    task.status !== "approved" &&
    dayjs(task.deadline).isBefore(dayjs().format("YYYY-MM-DD"));
  return {
    ...task,
    overdue: overdue ? 1 : 0,
    days_overdue: overdue ? dayjs().diff(dayjs(task.deadline), "day") : 0,
  };
}

function addRectLog(
  taskId,
  reviewRecordId,
  buildingId,
  actionType,
  operator,
  remark,
  oldStatus,
  newStatus,
) {
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");
  db.prepare(
    `
    INSERT INTO rectification_logs (
      id, task_id, review_record_id, building_id,
      action_type, action_label, operator, remark,
      old_status, new_status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `,
  ).run(
    uuidv4(),
    taskId,
    reviewRecordId,
    buildingId,
    actionType,
    ACTION_TYPE_LABELS[actionType] || actionType,
    operator || null,
    remark || null,
    oldStatus || null,
    newStatus || null,
    now,
  );
}

router.get("/review/:reviewId/tasks", (req, res) => {
  const { reviewId } = req.params;
  const tasks = db
    .prepare(
      `
    SELECT t.*, b.project_name, b.building_no, b.assign_code
    FROM rectification_tasks t
    LEFT JOIN buildings b ON t.building_id = b.id
    WHERE t.review_record_id = ?
    ORDER BY t.round DESC, t.created_at ASC
  `,
    )
    .all(reviewId)
    .map(decorateTask);
  res.json({ tasks });
});

router.get("/building/:buildingId/tasks", (req, res) => {
  const { buildingId } = req.params;
  const tasks = db
    .prepare(
      `
    SELECT t.*, b.project_name, b.building_no, b.assign_code
    FROM rectification_tasks t
    LEFT JOIN buildings b ON t.building_id = b.id
    WHERE t.building_id = ?
    ORDER BY t.round DESC, t.created_at ASC
  `,
    )
    .all(buildingId)
    .map(decorateTask);
  res.json({ tasks });
});

router.put("/task/:taskId/dispatch", (req, res) => {
  const { taskId } = req.params;
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");
  const { responsible_unit, profession, deadline, operator } = req.body;

  const task = db
    .prepare("SELECT * FROM rectification_tasks WHERE id = ?")
    .get(taskId);
  if (!task) {
    return res.status(404).json({ error: "整改任务不存在" });
  }
  if (task.status === "approved") {
    return res.status(400).json({ error: "该任务已通过，无需再派单" });
  }
  if (!responsible_unit || !responsible_unit.trim()) {
    return res.status(400).json({ error: "请填写责任单位" });
  }
  if (!deadline) {
    return res.status(400).json({ error: "请选择整改期限" });
  }

  const prof =
    profession || ATTR_PROFESSION_MAP[task.attribute_name] || "architecture";
  const professionLabel = PROFESSION_LABELS[prof] || prof;
  const oldStatus = task.status;

  const tx = db.transaction(() => {
    db.prepare(
      `
      UPDATE rectification_tasks SET
        responsible_unit = ?,
        profession = ?,
        profession_label = ?,
        deadline = ?,
        status = 'assigned',
        updated_at = ?
      WHERE id = ?
    `,
    ).run(responsible_unit, prof, professionLabel, deadline, now, taskId);

    addRectLog(
      taskId,
      task.review_record_id,
      task.building_id,
      "dispatch",
      operator || null,
      `派单给 ${responsible_unit}，整改期限 ${deadline}`,
      oldStatus,
      "assigned",
    );
  });

  tx();

  const updated = decorateTask(
    db.prepare("SELECT * FROM rectification_tasks WHERE id = ?").get(taskId),
  );
  res.json(updated);
});

router.post("/review/:reviewId/dispatch-all", (req, res) => {
  const { reviewId } = req.params;
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");
  const { responsible_unit, deadline, operator } = req.body;

  if (!responsible_unit || !responsible_unit.trim()) {
    return res.status(400).json({ error: "请填写责任单位" });
  }
  if (!deadline) {
    return res.status(400).json({ error: "请选择整改期限" });
  }

  const tasks = db
    .prepare(
      `
    SELECT * FROM rectification_tasks
    WHERE review_record_id = ? AND status = 'pending'
  `,
    )
    .all(reviewId);

  if (tasks.length === 0) {
    return res.status(400).json({ error: "没有待派单的整改任务" });
  }

  const updateStmt = db.prepare(`
    UPDATE rectification_tasks SET
      responsible_unit = ?,
      deadline = ?,
      status = 'assigned',
      updated_at = ?
    WHERE id = ?
  `);

  const tx = db.transaction(() => {
    tasks.forEach((task) => {
      updateStmt.run(responsible_unit, deadline, now, task.id);
      addRectLog(
        task.id,
        task.review_record_id,
        task.building_id,
        "dispatch",
        operator || null,
        `批量派单给 ${responsible_unit}，整改期限 ${deadline}`,
        "pending",
        "assigned",
      );
    });
  });
  tx();

  res.json({ success: true, count: tasks.length });
});

router.put("/task/:taskId/backfill", (req, res) => {
  const { taskId } = req.params;
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");
  const { rectification_result, operator } = req.body;

  const task = db
    .prepare("SELECT * FROM rectification_tasks WHERE id = ?")
    .get(taskId);
  if (!task) {
    return res.status(404).json({ error: "整改任务不存在" });
  }
  if (task.status !== "assigned") {
    return res
      .status(400)
      .json({ error: "当前状态无法回填整改情况，需先派单" });
  }
  if (!rectification_result || !rectification_result.trim()) {
    return res.status(400).json({ error: "请填写整改情况" });
  }

  const oldStatus = task.status;

  const tx = db.transaction(() => {
    db.prepare(
      `
      UPDATE rectification_tasks SET
        rectification_result = ?,
        rectified_at = ?,
        status = 'rectified',
        updated_at = ?
      WHERE id = ?
    `,
    ).run(rectification_result, now, now, taskId);

    addRectLog(
      taskId,
      task.review_record_id,
      task.building_id,
      "backfill",
      operator || null,
      `整改情况：${rectification_result}`,
      oldStatus,
      "rectified",
    );
  });

  tx();

  const updated = decorateTask(
    db.prepare("SELECT * FROM rectification_tasks WHERE id = ?").get(taskId),
  );
  res.json(updated);
});

router.post("/task/:taskId/verify", (req, res) => {
  const { taskId } = req.params;
  const now = dayjs().format("YYYY-MM-DD HH:mm:ss");
  const { remeasured_value, decision, verify_opinion, verifier } = req.body;

  const task = db
    .prepare("SELECT * FROM rectification_tasks WHERE id = ?")
    .get(taskId);
  if (!task) {
    return res.status(404).json({ error: "整改任务不存在" });
  }
  if (task.status !== "rectified") {
    return res.status(400).json({ error: "当前任务未提交核验，无法核查" });
  }
  if (!["approved", "rejected"].includes(decision)) {
    return res.status(400).json({ error: "请选择核查结论（通过/不通过）" });
  }
  if (
    remeasured_value === undefined ||
    remeasured_value === null ||
    remeasured_value === ""
  ) {
    return res.status(400).json({ error: "请填写复测值以重新比对" });
  }

  const settings = db.prepare("SELECT * FROM review_settings").all();
  let recompare = null;
  let finalApproved = false;

  try {
    const tx = db.transaction(() => {
      if (task.source_type === "item") {
        const item = db
          .prepare("SELECT * FROM review_items WHERE id = ?")
          .get(task.source_id);
        if (item) {
          const { deviation, deviationPercent, isKeyCheck } =
            calculateDeviation(
              item.attribute_name,
              item.declared_value,
              remeasured_value,
              settings,
            );
          const itemStatus = isKeyCheck ? "rejected" : "approved";
          db.prepare(
            `
          UPDATE review_items SET
            measured_value = ?, deviation = ?, deviation_percent = ?,
            is_key_check = ?, status = ?, updated_at = ?
          WHERE id = ?
        `,
          ).run(
            remeasured_value,
            deviation,
            deviationPercent,
            isKeyCheck ? 1 : 0,
            itemStatus,
            now,
            item.id,
          );
          recompare = {
            deviation,
            deviationPercent,
            isKeyCheck,
            status: itemStatus,
          };
        }
      } else if (task.source_type === "apartment") {
        const apt = db
          .prepare("SELECT * FROM apartment_reviews WHERE id = ?")
          .get(task.source_id);
        if (apt) {
          const { deviation, deviationPercent, isKeyCheck } =
            calculateDeviation(
              "apartment_area",
              apt.declared_area,
              remeasured_value,
              settings,
            );
          const aptStatus = isKeyCheck ? "rejected" : "approved";
          db.prepare(
            `
          UPDATE apartment_reviews SET
            measured_area = ?, deviation = ?, deviation_percent = ?,
            is_key_check = ?, status = ?, updated_at = ?
          WHERE id = ?
        `,
          ).run(
            remeasured_value,
            deviation,
            deviationPercent,
            isKeyCheck ? 1 : 0,
            aptStatus,
            now,
            apt.id,
          );
          recompare = {
            deviation,
            deviationPercent,
            isKeyCheck,
            status: aptStatus,
          };
        }
      }

      const passed = recompare ? recompare.status === "approved" : false;
      if (decision === "approved" && !passed) {
        throw new Error("复测值仍超偏差，不可判定通过；请退回整改");
      }
      finalApproved = decision === "rejected" ? false : passed;

      if (finalApproved) {
        db.prepare(
          `
        UPDATE rectification_tasks SET
          measured_value = ?, status = 'approved', verify_opinion = ?,
          verifier = ?, verified_at = ?, updated_at = ?
        WHERE id = ?
      `,
        ).run(
          remeasured_value,
          verify_opinion || null,
          verifier || null,
          now,
          now,
          taskId,
        );
        addRectLog(
          taskId,
          task.review_record_id,
          task.building_id,
          "verify_pass",
          verifier || null,
          `核验通过，复测值：${remeasured_value}，核验意见：${verify_opinion || "无"}`,
          "rectified",
          "approved",
        );
      } else {
        db.prepare(
          `
        UPDATE rectification_tasks SET
          measured_value = ?, status = 'assigned', round = round + 1,
          rectification_result = NULL, rectified_at = NULL,
          verify_opinion = ?, verifier = ?, verified_at = ?, updated_at = ?
        WHERE id = ?
      `,
        ).run(
          remeasured_value,
          verify_opinion || null,
          verifier || null,
          now,
          now,
          taskId,
        );
        addRectLog(
          taskId,
          task.review_record_id,
          task.building_id,
          "verify_reject",
          verifier || null,
          `核验不通过，退回整改。复测值：${remeasured_value}，核验意见：${verify_opinion || "无"}`,
          "rectified",
          "assigned",
        );
      }
    });

    tx();
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }

  const updated = decorateTask(
    db.prepare("SELECT * FROM rectification_tasks WHERE id = ?").get(taskId),
  );
  res.json({ task: updated, recompare, finalApproved });
});

router.get("/review/:reviewId/release-check", (req, res) => {
  const { reviewId } = req.params;
  const tasks = db
    .prepare("SELECT * FROM rectification_tasks WHERE review_record_id = ?")
    .all(reviewId);

  if (tasks.length === 0) {
    return res.json({
      canRelease: true,
      total: 0,
      pending: 0,
      message: "无整改任务，可直接放行",
    });
  }

  const pending = tasks.filter((t) => t.status !== "approved");
  res.json({
    canRelease: pending.length === 0,
    total: tasks.length,
    pending: pending.length,
    message:
      pending.length === 0
        ? "所有整改项均已通过，可放行继续会签"
        : `仍有 ${pending.length} 项整改未通过，无法放行`,
  });
});

router.get("/overdue", (req, res) => {
  const today = dayjs().format("YYYY-MM-DD");
  const tasks = db
    .prepare(
      `
    SELECT t.*, b.project_name, b.building_no, b.assign_code
    FROM rectification_tasks t
    LEFT JOIN buildings b ON t.building_id = b.id
    WHERE t.deadline IS NOT NULL
      AND t.deadline < ?
      AND t.status != 'approved'
    ORDER BY t.deadline ASC
  `,
    )
    .all(today)
    .map(decorateTask);
  res.json({ tasks, total: tasks.length });
});

router.get("/tasks", (req, res) => {
  const {
    status,
    profession,
    responsible_unit,
    building_id,
    overdue,
    page = 1,
    pageSize = 20,
  } = req.query;

  let where = ["1=1"];
  let params = {};

  if (status) {
    where.push("t.status = @status");
    params.status = status;
  }
  if (profession) {
    where.push("t.profession = @profession");
    params.profession = profession;
  }
  if (responsible_unit) {
    where.push("t.responsible_unit LIKE @responsible_unit");
    params.responsible_unit = `%${responsible_unit}%`;
  }
  if (building_id) {
    where.push("t.building_id = @building_id");
    params.building_id = building_id;
  }
  if (overdue === "1") {
    where.push(
      "t.deadline IS NOT NULL AND t.deadline < @today AND t.status != 'approved'",
    );
    params.today = dayjs().format("YYYY-MM-DD");
  }

  const whereSql = where.join(" AND ");

  const countStmt = db.prepare(`
    SELECT COUNT(*) as total
    FROM rectification_tasks t
    WHERE ${whereSql}
  `);
  const { total } = countStmt.get(params);

  const offset = (Number(page) - 1) * Number(pageSize);
  const tasks = db
    .prepare(
      `
    SELECT t.*, b.project_name, b.building_no, b.assign_code, b.usage_type
    FROM rectification_tasks t
    LEFT JOIN buildings b ON t.building_id = b.id
    WHERE ${whereSql}
    ORDER BY t.created_at DESC
    LIMIT @limit OFFSET @offset
  `,
    )
    .all({ ...params, limit: Number(pageSize), offset })
    .map(decorateTask);

  res.json({
    list: tasks,
    total: Number(total),
    page: Number(page),
    pageSize: Number(pageSize),
  });
});

router.get("/task/:taskId/logs", (req, res) => {
  const { taskId } = req.params;
  const logs = db
    .prepare(
      `
    SELECT * FROM rectification_logs
    WHERE task_id = ?
    ORDER BY created_at DESC
  `,
    )
    .all(taskId);
  res.json({ logs });
});

router.get("/review/:reviewId/logs", (req, res) => {
  const { reviewId } = req.params;
  const logs = db
    .prepare(
      `
    SELECT * FROM rectification_logs
    WHERE review_record_id = ?
    ORDER BY created_at DESC
  `,
    )
    .all(reviewId);
  res.json({ logs });
});

router.get("/stats/by-unit", (req, res) => {
  const today = dayjs().format("YYYY-MM-DD");
  const stats = db
    .prepare(
      `
    SELECT
      responsible_unit,
      COUNT(*) as task_count,
      SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved_count,
      SUM(CASE WHEN status != 'approved' THEN 1 ELSE 0 END) as pending_count,
      SUM(CASE WHEN deadline IS NOT NULL AND deadline < ? AND status != 'approved' THEN 1 ELSE 0 END) as overdue_count,
      SUM(round) as total_rounds,
      AVG(round) as avg_rounds
    FROM rectification_tasks
    WHERE responsible_unit IS NOT NULL
    GROUP BY responsible_unit
    ORDER BY task_count DESC
  `,
    )
    .all(today);

  res.json({ list: stats });
});

router.get("/stats/efficiency", (req, res) => {
  const stats = db
    .prepare(
      `
    SELECT
      profession,
      profession_label,
      COUNT(*) as task_count,
      SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved_count,
      AVG(
        CASE WHEN status = 'approved' AND rectified_at IS NOT NULL AND created_at IS NOT NULL
          THEN julianday(verified_at) - julianday(created_at)
          ELSE NULL
        END
      ) as avg_total_days,
      AVG(
        CASE WHEN rectified_at IS NOT NULL AND created_at IS NOT NULL
          THEN julianday(rectified_at) - julianday(created_at)
          ELSE NULL
        END
      ) as avg_rectify_days
    FROM rectification_tasks
    GROUP BY profession, profession_label
    ORDER BY task_count DESC
  `,
    )
    .all();

  res.json({ byProfession: stats });
});

module.exports = router;
