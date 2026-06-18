const express = require('express');
const router = express.Router();
const db = require('../db');
const { v4: uuidv4 } = require('uuid');
const dayjs = require('dayjs');

const STATUS_MAP = {
  pending: { label: '待复核', color: 'default' },
  reviewing: { label: '复核中', color: 'processing' },
  rectifying: { label: '待整改', color: 'warning' },
  passed: { label: '复核通过', color: 'success' }
};

const USAGE_MAP = {
  residential: '住宅',
  commercial: '商业',
  industrial: '工业',
  public: '公共建筑'
};

const STRUCTURE_MAP = {
  frame: '框架结构',
  shear_wall: '剪力墙结构',
  frame_shear: '框剪结构',
  steel: '钢结构',
  masonry: '砌体结构'
};

router.get('/', (req, res) => {
  const { status, usage_type, keyword, page = 1, pageSize = 10 } = req.query;

  let where = [];
  let params = {};

  if (status) {
    where.push('status = @status');
    params.status = status;
  }
  if (usage_type) {
    where.push('usage_type = @usage_type');
    params.usage_type = usage_type;
  }
  if (keyword) {
    where.push('(project_name LIKE @keyword OR building_no LIKE @keyword OR assign_code LIKE @keyword)');
    params.keyword = `%${keyword}%`;
  }

  const whereSql = where.length > 0 ? 'WHERE ' + where.join(' AND ') : '';

  const countStmt = db.prepare(`SELECT COUNT(*) as total FROM buildings ${whereSql}`);
  const { total } = countStmt.get(params);

  const offset = (page - 1) * pageSize;
  const rows = db.prepare(`
    SELECT * FROM buildings ${whereSql}
    ORDER BY created_at DESC
    LIMIT @limit OFFSET @offset
  `).all({ ...params, limit: Number(pageSize), offset });

  const list = rows.map(row => ({
    ...row,
    status_label: STATUS_MAP[row.status]?.label || row.status,
    status_color: STATUS_MAP[row.status]?.color || 'default',
    usage_type_label: USAGE_MAP[row.usage_type] || row.usage_type,
    structure_type_label: STRUCTURE_MAP[row.structure_type] || row.structure_type
  }));

  res.json({ list, total: Number(total), page: Number(page), pageSize: Number(pageSize) });
});

router.get('/:id', (req, res) => {
  const { id } = req.params;
  const row = db.prepare('SELECT * FROM buildings WHERE id = ?').get(id);
  if (!row) {
    return res.status(404).json({ error: '楼栋不存在' });
  }

  const building = {
    ...row,
    status_label: STATUS_MAP[row.status]?.label || row.status,
    status_color: STATUS_MAP[row.status]?.color || 'default',
    usage_type_label: USAGE_MAP[row.usage_type] || row.usage_type,
    structure_type_label: STRUCTURE_MAP[row.structure_type] || row.structure_type
  };

  const latestReview = db.prepare(`
    SELECT * FROM review_records
    WHERE building_id = ?
    ORDER BY created_at DESC
    LIMIT 1
  `).get(id);

  res.json({ ...building, latestReview });
});

router.post('/', (req, res) => {
  const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
  const data = {
    id: uuidv4(),
    ...req.body,
    status: 'pending',
    created_at: now,
    updated_at: now
  };

  db.prepare(`
    INSERT INTO buildings (
      id, project_name, building_no, address, usage_type, structure_type,
      area, height, floors_above, floors_below, apartment_count,
      assign_code, assign_date, status, created_at, updated_at
    ) VALUES (
      @id, @project_name, @building_no, @address, @usage_type, @structure_type,
      @area, @height, @floors_above, @floors_below, @apartment_count,
      @assign_code, @assign_date, @status, @created_at, @updated_at
    )
  `).run(data);

  res.json({ id: data.id });
});

router.put('/:id', (req, res) => {
  const { id } = req.params;
  const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
  const existing = db.prepare('SELECT * FROM buildings WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: '楼栋不存在' });
  }

  db.prepare(`
    UPDATE buildings SET
      project_name = @project_name,
      building_no = @building_no,
      address = @address,
      usage_type = @usage_type,
      structure_type = @structure_type,
      area = @area,
      height = @height,
      floors_above = @floors_above,
      floors_below = @floors_below,
      apartment_count = @apartment_count,
      assign_code = @assign_code,
      assign_date = @assign_date,
      updated_at = @updated_at
    WHERE id = @id
  `).run({ ...req.body, id, updated_at: now });

  res.json({ success: true });
});

router.delete('/:id', (req, res) => {
  const { id } = req.params;
  const existing = db.prepare('SELECT * FROM buildings WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: '楼栋不存在' });
  }
  db.prepare('DELETE FROM buildings WHERE id = ?').run(id);
  res.json({ success: true });
});

router.get('/options/enums', (req, res) => {
  res.json({
    status: Object.entries(STATUS_MAP).map(([value, { label, color }]) => ({ value, label, color })),
    usage_type: Object.entries(USAGE_MAP).map(([value, label]) => ({ value, label })),
    structure_type: Object.entries(STRUCTURE_MAP).map(([value, label]) => ({ value, label }))
  });
});

module.exports = router;
