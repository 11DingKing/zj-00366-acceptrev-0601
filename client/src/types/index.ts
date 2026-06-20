export interface Building {
  id: string;
  project_name: string;
  building_no: string;
  address: string;
  usage_type: string;
  usage_type_label: string;
  structure_type: string;
  structure_type_label: string;
  area: number;
  height: number;
  floors_above: number;
  floors_below: number;
  apartment_count: number;
  assign_code: string;
  assign_date: string;
  status: string;
  status_label: string;
  status_color: string;
  created_at: string;
  updated_at: string;
  latestReview?: ReviewRecord;
}

export interface ReviewRecord {
  id: string;
  building_id: string;
  status: string;
  reviewer: string | null;
  start_date: string | null;
  end_date: string | null;
  has_key_issues: number;
  created_at: string;
  updated_at: string;
}

export interface ReviewItem {
  id: string;
  review_record_id: string;
  attribute_name: string;
  attribute_label: string;
  declared_value: string;
  measured_value: string | null;
  unit: string;
  deviation: number;
  deviation_percent: number;
  is_key_check: number;
  remark: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface ProfessionalSignature {
  id: string;
  review_record_id: string;
  profession: string;
  profession_label: string;
  signer: string | null;
  opinion: string | null;
  signed_at: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface ApartmentReview {
  id: string;
  review_record_id: string;
  apartment_no: string;
  floor: number;
  declared_area: number;
  measured_area: number | null;
  deviation: number;
  deviation_percent: number;
  is_key_check: number;
  remark: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface ChangeLog {
  id: string;
  building_id: string;
  review_record_id: string | null;
  attribute_name: string;
  attribute_name_label?: string;
  old_value: string;
  new_value: string;
  changed_at: string;
  changed_by: string | null;
  reason: string | null;
}

export interface ReviewDetailResponse {
  record: ReviewRecord & {
    project_name: string;
    building_no: string;
    usage_type: string;
    apartment_count: number;
  };
  items: ReviewItem[];
  signatures: ProfessionalSignature[];
  apartments: ApartmentReview[];
  changeLogs: ChangeLog[];
  rectificationTasks: RectificationTask[];
  hasKeyIssues: boolean;
}

export interface BuildingListResponse {
  list: Building[];
  total: number;
  page: number;
  pageSize: number;
}

export interface EnumOption {
  value: string;
  label: string;
  color?: string;
}

export interface EnumOptionsResponse {
  status: EnumOption[];
  usage_type: EnumOption[];
  structure_type: EnumOption[];
}

export interface StatsOverviewResponse {
  totalBuildings: number;
  totalReviewed: number;
  totalChanges: number;
  changeRate: number;
  statusDistribution: {
    status: string;
    label: string;
    count: number;
  }[];
  usageDistribution: {
    usage_type: string;
    label: string;
    count: number;
  }[];
  rectification: {
    totalTasks: number;
    approvedTasks: number;
    pendingTasks: number;
    overdueTasks: number;
  };
}

export interface DeviationStatsResponse {
  deviationByAttribute: {
    attribute_name: string;
    attribute_label: string;
    deviation_count: number;
    affected_buildings: number;
    avg_deviation_percent: number;
  }[];
  deviationByUsage: {
    usage_type: string;
    usage_type_label: string;
    deviation_count: number;
    affected_buildings: number;
  }[];
}

export interface ReviewSetting {
  id: string;
  attribute_name: string;
  deviation_threshold: number;
  unit: string;
  description: string;
}

export type RectificationSourceType = "item" | "apartment";

export type RectificationTaskStatus =
  | "pending"
  | "assigned"
  | "rectified"
  | "approved";

export interface RectificationTask {
  id: string;
  review_record_id: string;
  building_id: string;
  source_type: RectificationSourceType;
  source_id: string;
  attribute_name: string;
  attribute_label: string;
  declared_value: string;
  measured_value: string | null;
  deviation_percent: number | null;
  profession: string;
  profession_label: string;
  responsible_unit: string | null;
  deadline: string | null;
  round: number;
  status: RectificationTaskStatus;
  rectification_result: string | null;
  rectified_at: string | null;
  verify_opinion: string | null;
  verifier: string | null;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
  project_name?: string;
  building_no?: string;
  assign_code?: string;
  overdue: number;
  days_overdue: number;
}

export interface RectificationTasksResponse {
  tasks: RectificationTask[];
  total?: number;
}

export interface RectificationVerifyResponse {
  task: RectificationTask;
  recompare: {
    deviation: number;
    deviationPercent: number;
    isKeyCheck: boolean;
    status: string;
  } | null;
  finalApproved: boolean;
}

export interface RectificationReleaseCheckResponse {
  canRelease: boolean;
  total: number;
  pending: number;
  message: string;
}

export interface RectificationRoundtripProfession {
  profession: string;
  profession_label: string;
  task_count: number;
  total_rounds: number;
  max_round: number;
  approved_count: number;
  pending_count: number;
  overdue_count: number;
  rejected_rounds: number;
  avg_round: number;
}

export interface RectificationRoundtripAttribute {
  attribute_name: string;
  attribute_label: string;
  task_count: number;
  total_rounds: number;
  approved_count: number;
  rejected_rounds: number;
}

export interface RectificationRoundtripsResponse {
  byProfession: RectificationRoundtripProfession[];
  byAttribute: RectificationRoundtripAttribute[];
  totals: {
    totalTasks: number;
    totalRounds: number;
    totalApproved: number;
    totalOverdue: number;
    totalRejectedRounds: number;
    totalPending: number;
  };
}

export interface RectificationLog {
  id: string;
  task_id: string;
  review_record_id: string;
  building_id: string;
  action_type: string;
  action_label: string;
  operator: string | null;
  remark: string | null;
  old_status: string | null;
  new_status: string | null;
  created_at: string;
}

export interface RectificationLogsResponse {
  logs: RectificationLog[];
}

export interface RectificationTaskListResponse {
  list: RectificationTask[];
  total: number;
  page: number;
  pageSize: number;
}

export interface RectificationUnitStat {
  responsible_unit: string;
  task_count: number;
  approved_count: number;
  pending_count: number;
  overdue_count: number;
  total_rounds: number;
  avg_rounds: number;
}

export interface RectificationUnitStatsResponse {
  list: RectificationUnitStat[];
}

export interface RectificationEfficiencyStat {
  profession: string;
  profession_label: string;
  task_count: number;
  approved_count: number;
  avg_total_days: number | null;
  avg_rectify_days: number | null;
}

export interface RectificationEfficiencyResponse {
  byProfession: RectificationEfficiencyStat[];
}
