const express = require("express");
const router = express.Router();
const db = require("../db");
const dayjs = require("dayjs");

router.get("/overview", (req, res) => {
  const totalBuildings = db
    .prepare("SELECT COUNT(*) as count FROM buildings")
    .get().count;

  const statusStats = db
    .prepare(
      `
    SELECT status, COUNT(*) as count
    FROM buildings
    GROUP BY status
  `,
    )
    .all();

  const statusMap = {
    pending: "待复核",
    reviewing: "复核中",
    rectifying: "待整改",
    passed: "复核通过",
  };

  const statusDistribution = Object.keys(statusMap).map((status) => ({
    status,
    label: statusMap[status],
    count: statusStats.find((s) => s.status === status)?.count || 0,
  }));

  const usageStats = db
    .prepare(
      `
    SELECT usage_type, COUNT(*) as count
    FROM buildings
    GROUP BY usage_type
  `,
    )
    .all();

  const usageMap = {
    residential: "住宅",
    commercial: "商业",
    industrial: "工业",
    public: "公共建筑",
  };

  const usageDistribution = Object.keys(usageMap).map((usage) => ({
    usage_type: usage,
    label: usageMap[usage],
    count: usageStats.find((u) => u.usage_type === usage)?.count || 0,
  }));

  const totalReviewed = db
    .prepare(
      `
    SELECT COUNT(DISTINCT building_id) as count
    FROM review_records
    WHERE status = 'completed'
  `,
    )
    .get().count;

  const totalChanges = db
    .prepare("SELECT COUNT(*) as count FROM change_logs")
    .get().count;
  const changeRate =
    totalReviewed > 0
      ? ((totalChanges / (totalReviewed * 5)) * 100).toFixed(2)
      : 0;

  const today = dayjs().format("YYYY-MM-DD");
  const rectTotalTasks = db
    .prepare("SELECT COUNT(*) as count FROM rectification_tasks")
    .get().count;
  const rectApprovedTasks = db
    .prepare(
      "SELECT COUNT(*) as count FROM rectification_tasks WHERE status = 'approved'",
    )
    .get().count;
  const rectPendingTasks = rectTotalTasks - rectApprovedTasks;
  const rectOverdueTasks = db
    .prepare(
      `
    SELECT COUNT(*) as count FROM rectification_tasks
    WHERE deadline IS NOT NULL AND deadline < ? AND status != 'approved'
  `,
    )
    .get(today).count;

  res.json({
    totalBuildings,
    totalReviewed,
    totalChanges,
    changeRate: Number(changeRate),
    statusDistribution,
    usageDistribution,
    rectification: {
      totalTasks: rectTotalTasks,
      approvedTasks: rectApprovedTasks,
      pendingTasks: rectPendingTasks,
      overdueTasks: rectOverdueTasks,
    },
  });
});

router.get("/deviation", (req, res) => {
  const { usage_type, start_date, end_date } = req.query;

  let where = ["ri.is_key_check = 1"];
  let params = {};

  if (usage_type) {
    where.push("b.usage_type = @usage_type");
    params.usage_type = usage_type;
  }
  if (start_date) {
    where.push("rr.created_at >= @start_date");
    params.start_date = start_date;
  }
  if (end_date) {
    where.push("rr.created_at <= @end_date");
    params.end_date = end_date;
  }

  const whereSql = "WHERE " + where.join(" AND ");

  const deviationByAttr = db
    .prepare(
      `
    SELECT
      ri.attribute_name,
      ri.attribute_label,
      COUNT(*) as deviation_count,
      COUNT(DISTINCT rr.building_id) as affected_buildings,
      AVG(ABS(ri.deviation_percent)) as avg_deviation_percent
    FROM review_items ri
    INNER JOIN review_records rr ON ri.review_record_id = rr.id
    INNER JOIN buildings b ON rr.building_id = b.id
    ${whereSql}
    GROUP BY ri.attribute_name, ri.attribute_label
    ORDER BY deviation_count DESC
  `,
    )
    .all(params);

  const aptWhere = ["ar.is_key_check = 1"];
  let aptParams = {};

  if (usage_type) {
    aptWhere.push("b.usage_type = @usage_type");
    aptParams.usage_type = usage_type;
  }
  if (start_date) {
    aptWhere.push("rr.created_at >= @start_date");
    aptParams.start_date = start_date;
  }
  if (end_date) {
    aptWhere.push("rr.created_at <= @end_date");
    aptParams.end_date = end_date;
  }

  const aptWhereSql = "WHERE " + aptWhere.join(" AND ");

  const apartmentDeviation = db
    .prepare(
      `
    SELECT
      'apartment_area' as attribute_name,
      '套内面积' as attribute_label,
      COUNT(*) as deviation_count,
      COUNT(DISTINCT rr.building_id) as affected_buildings,
      AVG(ABS(ar.deviation_percent)) as avg_deviation_percent
    FROM apartment_reviews ar
    INNER JOIN review_records rr ON ar.review_record_id = rr.id
    INNER JOIN buildings b ON rr.building_id = b.id
    ${aptWhereSql}
  `,
    )
    .get(aptParams);

  if (apartmentDeviation && apartmentDeviation.deviation_count > 0) {
    deviationByAttr.push(apartmentDeviation);
  }

  const deviationByUsage = db
    .prepare(
      `
    SELECT
      b.usage_type,
      COUNT(*) as deviation_count,
      COUNT(DISTINCT rr.building_id) as affected_buildings
    FROM review_items ri
    INNER JOIN review_records rr ON ri.review_record_id = rr.id
    INNER JOIN buildings b ON rr.building_id = b.id
    ${whereSql}
    GROUP BY b.usage_type
  `,
    )
    .all(params);

  const usageLabelMap = {
    residential: "住宅",
    commercial: "商业",
    industrial: "工业",
    public: "公共建筑",
  };

  const deviationByUsageWithLabel = deviationByUsage.map((item) => ({
    ...item,
    usage_type_label: usageLabelMap[item.usage_type] || item.usage_type,
  }));

  res.json({
    deviationByAttribute: deviationByAttr.sort(
      (a, b) => b.deviation_count - a.deviation_count,
    ),
    deviationByUsage: deviationByUsageWithLabel,
  });
});

router.get("/buildings-with-changes", (req, res) => {
  const { usage_type, page = 1, pageSize = 10 } = req.query;

  let where = ["cl.id IS NOT NULL"];
  let params = {};

  if (usage_type) {
    where.push("b.usage_type = @usage_type");
    params.usage_type = usage_type;
  }

  const whereSql = "WHERE " + where.join(" AND ");

  const countStmt = db.prepare(`
    SELECT COUNT(DISTINCT b.id) as total
    FROM buildings b
    LEFT JOIN change_logs cl ON b.id = cl.building_id
    ${whereSql}
  `);
  const { total } = countStmt.get(params);

  const offset = (page - 1) * pageSize;
  const rows = db
    .prepare(
      `
    SELECT
      b.*,
      COUNT(DISTINCT cl.id) as change_count
    FROM buildings b
    LEFT JOIN change_logs cl ON b.id = cl.building_id
    ${whereSql}
    GROUP BY b.id
    ORDER BY change_count DESC, b.created_at DESC
    LIMIT @limit OFFSET @offset
  `,
    )
    .all({ ...params, limit: Number(pageSize), offset });

  const usageLabelMap = {
    residential: "住宅",
    commercial: "商业",
    industrial: "工业",
    public: "公共建筑",
  };

  const list = rows.map((row) => ({
    ...row,
    usage_type_label: usageLabelMap[row.usage_type] || row.usage_type,
    change_count: row.change_count || 0,
  }));

  res.json({
    list,
    total: Number(total),
    page: Number(page),
    pageSize: Number(pageSize),
  });
});

router.get("/rectification-roundtrips", (req, res) => {
  const today = dayjs().format("YYYY-MM-DD");

  const byProfession = db
    .prepare(
      `
    SELECT
      profession,
      profession_label,
      COUNT(*) as task_count,
      SUM(round) as total_rounds,
      MAX(round) as max_round,
      SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved_count,
      SUM(CASE WHEN status != 'approved' THEN 1 ELSE 0 END) as pending_count,
      SUM(CASE WHEN deadline IS NOT NULL AND deadline < ? AND status != 'approved' THEN 1 ELSE 0 END) as overdue_count,
      SUM(round - 1) as rejected_rounds
    FROM rectification_tasks
    GROUP BY profession, profession_label
    ORDER BY total_rounds DESC, rejected_rounds DESC
  `,
    )
    .all(today);

  const byAttribute = db
    .prepare(
      `
    SELECT
      attribute_name,
      attribute_label,
      COUNT(*) as task_count,
      SUM(round) as total_rounds,
      SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved_count,
      SUM(round - 1) as rejected_rounds
    FROM rectification_tasks
    GROUP BY attribute_name, attribute_label
    ORDER BY total_rounds DESC
  `,
    )
    .all();

  const totals = byProfession.reduce(
    (acc, p) => {
      acc.totalTasks += p.task_count;
      acc.totalRounds += p.total_rounds;
      acc.totalApproved += p.approved_count;
      acc.totalOverdue += p.overdue_count;
      acc.totalRejectedRounds += p.rejected_rounds;
      return acc;
    },
    {
      totalTasks: 0,
      totalRounds: 0,
      totalApproved: 0,
      totalOverdue: 0,
      totalRejectedRounds: 0,
    },
  );

  res.json({
    byProfession: byProfession.map((p) => ({
      ...p,
      avg_round:
        p.task_count > 0
          ? Number((p.total_rounds / p.task_count).toFixed(2))
          : 0,
    })),
    byAttribute,
    totals: {
      ...totals,
      totalPending: totals.totalTasks - totals.totalApproved,
    },
  });
});

module.exports = router;
