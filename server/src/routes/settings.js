const express = require('express');
const router = express.Router();
const db = require('../db');
const { v4: uuidv4 } = require('uuid');
const dayjs = require('dayjs');

router.get('/deviation-thresholds', (req, res) => {
  const settings = db.prepare('SELECT * FROM review_settings').all();
  res.json(settings);
});

router.put('/deviation-thresholds/:id', (req, res) => {
  const { id } = req.params;
  const { deviation_threshold, description } = req.body;

  const existing = db.prepare('SELECT * FROM review_settings WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: '设置项不存在' });
  }

  db.prepare(`
    UPDATE review_settings SET
      deviation_threshold = ?,
      description = ?
    WHERE id = ?
  `).run(deviation_threshold, description, id);

  const updated = db.prepare('SELECT * FROM review_settings WHERE id = ?').get(id);
  res.json(updated);
});

router.post('/deviation-thresholds', (req, res) => {
  const { attribute_name, deviation_threshold, unit, description } = req.body;

  const existing = db.prepare('SELECT * FROM review_settings WHERE attribute_name = ?').get(attribute_name);
  if (existing) {
    return res.status(400).json({ error: '该属性的阈值设置已存在' });
  }

  const id = uuidv4();
  db.prepare(`
    INSERT INTO review_settings (id, attribute_name, deviation_threshold, unit, description)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, attribute_name, deviation_threshold, unit, description);

  const created = db.prepare('SELECT * FROM review_settings WHERE id = ?').get(id);
  res.json(created);
});

router.get('/professions', (req, res) => {
  res.json([
    { key: 'architecture', label: '建筑' },
    { key: 'structure', label: '结构' },
    { key: 'fire', label: '消防' }
  ]);
});

router.get('/change-log/:buildingId', (req, res) => {
  const { buildingId } = req.params;
  const logs = db.prepare(`
    SELECT cl.*, b.project_name, b.building_no
    FROM change_logs cl
    INNER JOIN buildings b ON cl.building_id = b.id
    WHERE cl.building_id = ?
    ORDER BY cl.changed_at DESC
  `).all(buildingId);

  const attrLabelMap = {
    structure_type: '结构类型',
    area: '建筑面积',
    height: '建筑高度',
    floors_above: '地上层数',
    usage_type: '建筑用途'
  };

  const list = logs.map(log => ({
    ...log,
    attribute_name_label: attrLabelMap[log.attribute_name] || log.attribute_name
  }));

  res.json(list);
});

module.exports = router;
