const db = require('./db');
const { v4: uuidv4 } = require('uuid');
const dayjs = require('dayjs');

function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS buildings (
      id TEXT PRIMARY KEY,
      project_name TEXT NOT NULL,
      building_no TEXT NOT NULL,
      address TEXT,
      usage_type TEXT NOT NULL,
      structure_type TEXT NOT NULL,
      area DECIMAL(12,2) NOT NULL,
      height DECIMAL(8,2) NOT NULL,
      floors_above INTEGER NOT NULL,
      floors_below INTEGER NOT NULL,
      apartment_count INTEGER DEFAULT 0,
      assign_code TEXT NOT NULL,
      assign_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS review_records (
      id TEXT PRIMARY KEY,
      building_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'reviewing',
      reviewer TEXT,
      start_date TEXT,
      end_date TEXT,
      has_key_issues INTEGER DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS review_items (
      id TEXT PRIMARY KEY,
      review_record_id TEXT NOT NULL,
      attribute_name TEXT NOT NULL,
      attribute_label TEXT NOT NULL,
      declared_value TEXT NOT NULL,
      measured_value TEXT,
      unit TEXT,
      deviation DECIMAL(10,4),
      deviation_percent DECIMAL(10,4),
      is_key_check INTEGER DEFAULT 0,
      remark TEXT,
      status TEXT DEFAULT 'pending',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (review_record_id) REFERENCES review_records(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS professional_signatures (
      id TEXT PRIMARY KEY,
      review_record_id TEXT NOT NULL,
      profession TEXT NOT NULL,
      profession_label TEXT NOT NULL,
      signer TEXT,
      opinion TEXT,
      signed_at TEXT,
      status TEXT DEFAULT 'pending',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (review_record_id) REFERENCES review_records(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS apartment_reviews (
      id TEXT PRIMARY KEY,
      review_record_id TEXT NOT NULL,
      apartment_no TEXT NOT NULL,
      floor INTEGER,
      declared_area DECIMAL(10,2) NOT NULL,
      measured_area DECIMAL(10,2),
      deviation DECIMAL(10,4),
      deviation_percent DECIMAL(10,4),
      is_key_check INTEGER DEFAULT 0,
      remark TEXT,
      status TEXT DEFAULT 'pending',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (review_record_id) REFERENCES review_records(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS change_logs (
      id TEXT PRIMARY KEY,
      building_id TEXT NOT NULL,
      review_record_id TEXT,
      attribute_name TEXT NOT NULL,
      old_value TEXT,
      new_value TEXT,
      changed_at TEXT NOT NULL,
      changed_by TEXT,
      reason TEXT,
      FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS review_settings (
      id TEXT PRIMARY KEY,
      attribute_name TEXT NOT NULL,
      deviation_threshold DECIMAL(10,4) NOT NULL,
      unit TEXT,
      description TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_buildings_status ON buildings(status);
    CREATE INDEX IF NOT EXISTS idx_review_records_building ON review_records(building_id);
    CREATE INDEX IF NOT EXISTS idx_review_items_record ON review_items(review_record_id);
    CREATE INDEX IF NOT EXISTS idx_signatures_record ON professional_signatures(review_record_id);
    CREATE INDEX IF NOT EXISTS idx_apartments_record ON apartment_reviews(review_record_id);
  `);

  const settingsStmt = db.prepare('SELECT COUNT(*) as count FROM review_settings');
  if (settingsStmt.get().count === 0) {
    const settings = [
      { id: uuidv4(), attribute_name: 'structure_type', deviation_threshold: 0, unit: '', description: '结构类型不允许偏差' },
      { id: uuidv4(), attribute_name: 'area', deviation_threshold: 3, unit: '%', description: '面积偏差阈值' },
      { id: uuidv4(), attribute_name: 'height', deviation_threshold: 2, unit: '%', description: '高度偏差阈值' },
      { id: uuidv4(), attribute_name: 'floors', deviation_threshold: 0, unit: '层', description: '层数不允许偏差' },
      { id: uuidv4(), attribute_name: 'usage_type', deviation_threshold: 0, unit: '', description: '用途不允许偏差' },
      { id: uuidv4(), attribute_name: 'apartment_area', deviation_threshold: 3, unit: '%', description: '套内面积偏差阈值' },
    ];
    const insertSetting = db.prepare('INSERT INTO review_settings VALUES (@id, @attribute_name, @deviation_threshold, @unit, @description)');
    settings.forEach(s => insertSetting.run(s));
  }

  console.log('数据库表结构初始化完成');
}

function initSampleData() {
  const buildingStmt = db.prepare('SELECT COUNT(*) as count FROM buildings');
  if (buildingStmt.get().count > 0) {
    console.log('已存在测试数据，跳过初始化');
    return;
  }

  const now = dayjs().format('YYYY-MM-DD HH:mm:ss');

  const buildings = [
    {
      id: uuidv4(),
      project_name: '阳光花园小区',
      building_no: '1号楼',
      address: '朝阳区阳光路88号',
      usage_type: 'residential',
      structure_type: 'shear_wall',
      area: 12500.50,
      height: 54.60,
      floors_above: 18,
      floors_below: 2,
      apartment_count: 72,
      assign_code: 'FU2024001001',
      assign_date: '2024-03-15',
      status: 'pending',
      created_at: now,
      updated_at: now
    },
    {
      id: uuidv4(),
      project_name: '阳光花园小区',
      building_no: '2号楼',
      address: '朝阳区阳光路88号',
      usage_type: 'residential',
      structure_type: 'shear_wall',
      area: 12800.00,
      height: 54.60,
      floors_above: 18,
      floors_below: 2,
      apartment_count: 72,
      assign_code: 'FU2024001002',
      assign_date: '2024-03-15',
      status: 'reviewing',
      created_at: now,
      updated_at: now
    },
    {
      id: uuidv4(),
      project_name: '创新科技园',
      building_no: 'A栋研发楼',
      address: '海淀区科技大道168号',
      usage_type: 'commercial',
      structure_type: 'frame',
      area: 25600.80,
      height: 72.50,
      floors_above: 16,
      floors_below: 3,
      apartment_count: 0,
      assign_code: 'FU2024002001',
      assign_date: '2024-05-20',
      status: 'rectifying',
      created_at: now,
      updated_at: now
    },
    {
      id: uuidv4(),
      project_name: '创新科技园',
      building_no: 'B栋宿舍楼',
      address: '海淀区科技大道168号',
      usage_type: 'residential',
      structure_type: 'frame_shear',
      area: 18900.25,
      height: 48.00,
      floors_above: 15,
      floors_below: 1,
      apartment_count: 120,
      assign_code: 'FU2024002002',
      assign_date: '2024-05-20',
      status: 'passed',
      created_at: now,
      updated_at: now
    },
    {
      id: uuidv4(),
      project_name: '城市商业综合体',
      building_no: '购物中心',
      address: '西城区金融街50号',
      usage_type: 'commercial',
      structure_type: 'steel',
      area: 58000.00,
      height: 36.00,
      floors_above: 6,
      floors_below: 4,
      apartment_count: 0,
      assign_code: 'FU2024003001',
      assign_date: '2024-06-10',
      status: 'pending',
      created_at: now,
      updated_at: now
    }
  ];

  const insertBuilding = db.prepare(`
    INSERT INTO buildings VALUES (
      @id, @project_name, @building_no, @address, @usage_type, @structure_type,
      @area, @height, @floors_above, @floors_below, @apartment_count,
      @assign_code, @assign_date, @status, @created_at, @updated_at
    )
  `);

  buildings.forEach(b => insertBuilding.run(b));
  console.log('插入楼栋数据:', buildings.length, '条');

  const professions = [
    { key: 'architecture', label: '建筑' },
    { key: 'structure', label: '结构' },
    { key: 'fire', label: '消防' }
  ];

  buildings.forEach(building => {
    if (building.status === 'pending') return;

    const reviewRecordId = uuidv4();
    const record = {
      id: reviewRecordId,
      building_id: building.id,
      status: building.status === 'passed' ? 'completed' : 'in_progress',
      reviewer: '张工',
      start_date: '2026-06-15',
      end_date: building.status === 'passed' ? '2026-06-17' : null,
      has_key_issues: building.status === 'rectifying' ? 1 : 0,
      created_at: now,
      updated_at: now
    };

    db.prepare(`
      INSERT INTO review_records VALUES (
        @id, @building_id, @status, @reviewer, @start_date, @end_date,
        @has_key_issues, @created_at, @updated_at
      )
    `).run(record);

    const reviewItems = [
      {
        id: uuidv4(),
        review_record_id: reviewRecordId,
        attribute_name: 'structure_type',
        attribute_label: '结构类型',
        declared_value: building.structure_type,
        measured_value: building.status === 'rectifying' ? 'frame' : building.structure_type,
        unit: '',
        deviation: building.status === 'rectifying' ? 1 : 0,
        deviation_percent: building.status === 'rectifying' ? 100 : 0,
        is_key_check: building.status === 'rectifying' ? 1 : 0,
        remark: building.status === 'rectifying' ? '现场实际为框架结构，与申报不符' : null,
        status: building.status === 'passed' ? 'approved' : (building.status === 'rectifying' ? 'rejected' : 'pending'),
        created_at: now,
        updated_at: now
      },
      {
        id: uuidv4(),
        review_record_id: reviewRecordId,
        attribute_name: 'area',
        attribute_label: '建筑面积',
        declared_value: building.area.toString(),
        measured_value: building.status === 'reviewing' ? null : (building.status === 'rectifying' ? (building.area * 1.035).toFixed(2) : (building.area * 0.99).toFixed(2)),
        unit: '㎡',
        deviation: building.status === 'passed' ? building.area * 0.99 - building.area : (building.status === 'rectifying' ? building.area * 0.035 : 0),
        deviation_percent: building.status === 'passed' ? -1 : (building.status === 'rectifying' ? 3.5 : 0),
        is_key_check: building.status === 'rectifying' ? 1 : 0,
        remark: building.status === 'rectifying' ? '实测面积超出申报值3.5%，需说明' : (building.status === 'passed' ? '误差在允许范围内' : null),
        status: building.status === 'passed' ? 'approved' : (building.status === 'rectifying' ? 'rejected' : 'pending'),
        created_at: now,
        updated_at: now
      },
      {
        id: uuidv4(),
        review_record_id: reviewRecordId,
        attribute_name: 'height',
        attribute_label: '建筑高度',
        declared_value: building.height.toString(),
        measured_value: building.status === 'reviewing' ? null : (building.area * 0.0038).toFixed(2),
        unit: 'm',
        deviation: building.status === 'reviewing' ? 0 : (building.area * 0.0038 - building.height),
        deviation_percent: building.status === 'reviewing' ? 0 : 0.8,
        is_key_check: 0,
        remark: building.status === 'passed' ? '误差在允许范围内' : null,
        status: building.status === 'passed' ? 'approved' : (building.status === 'rectifying' ? 'approved' : 'pending'),
        created_at: now,
        updated_at: now
      },
      {
        id: uuidv4(),
        review_record_id: reviewRecordId,
        attribute_name: 'floors',
        attribute_label: '地上层数',
        declared_value: building.floors_above.toString(),
        measured_value: building.floors_above.toString(),
        unit: '层',
        deviation: 0,
        deviation_percent: 0,
        is_key_check: 0,
        remark: null,
        status: building.status === 'passed' ? 'approved' : (building.status === 'rectifying' ? 'approved' : 'pending'),
        created_at: now,
        updated_at: now
      },
      {
        id: uuidv4(),
        review_record_id: reviewRecordId,
        attribute_name: 'usage_type',
        attribute_label: '建筑用途',
        declared_value: building.usage_type,
        measured_value: building.usage_type,
        unit: '',
        deviation: 0,
        deviation_percent: 0,
        is_key_check: 0,
        remark: null,
        status: building.status === 'passed' ? 'approved' : (building.status === 'rectifying' ? 'approved' : 'pending'),
        created_at: now,
        updated_at: now
      }
    ];

    const insertItem = db.prepare(`
      INSERT INTO review_items VALUES (
        @id, @review_record_id, @attribute_name, @attribute_label,
        @declared_value, @measured_value, @unit, @deviation, @deviation_percent,
        @is_key_check, @remark, @status, @created_at, @updated_at
      )
    `);
    reviewItems.forEach(item => insertItem.run(item));

    professions.forEach(prof => {
      const sig = {
        id: uuidv4(),
        review_record_id: reviewRecordId,
        profession: prof.key,
        profession_label: prof.label,
        signer: building.status === 'passed' ? `${prof.label}工程师` : null,
        opinion: building.status === 'passed' ? `符合${prof.label}专业设计及规范要求` : null,
        signed_at: building.status === 'passed' ? now : null,
        status: building.status === 'passed' ? 'signed' : (building.status === 'rectifying' && prof.key === 'structure' ? 'rejected' : 'pending'),
        created_at: now,
        updated_at: now
      };
      db.prepare(`
        INSERT INTO professional_signatures VALUES (
          @id, @review_record_id, @profession, @profession_label,
          @signer, @opinion, @signed_at, @status, @created_at, @updated_at
        )
      `).run(sig);
    });

    if (building.usage_type === 'residential' && building.status !== 'pending') {
      for (let i = 1; i <= Math.min(5, building.apartment_count); i++) {
        const declared = 120.5 + i * 8.5;
        const measured = building.status === 'passed' ? declared * 0.995 : declared;
        const apt = {
          id: uuidv4(),
          review_record_id: reviewRecordId,
          apartment_no: `${Math.ceil(i / 4) * 2}0${i % 4 || 4}`,
          floor: Math.ceil(i / 4) * 2,
          declared_area: declared.toFixed(2),
          measured_area: building.status === 'reviewing' ? null : measured.toFixed(2),
          deviation: building.status === 'reviewing' ? 0 : (measured - declared),
          deviation_percent: building.status === 'reviewing' ? 0 : -0.5,
          is_key_check: 0,
          remark: building.status === 'passed' ? '实测套内面积与申报基本一致' : null,
          status: building.status === 'passed' ? 'approved' : 'pending',
          created_at: now,
          updated_at: now
        };
        db.prepare(`
          INSERT INTO apartment_reviews VALUES (
            @id, @review_record_id, @apartment_no, @floor, @declared_area,
            @measured_area, @deviation, @deviation_percent, @is_key_check,
            @remark, @status, @created_at, @updated_at
          )
        `).run(apt);
      }
    }
  });

  console.log('测试数据初始化完成');
}

if (require.main === module) {
  initDatabase();
  initSampleData();
  console.log('初始化完成');
  db.close();
}

module.exports = { initDatabase, initSampleData };
