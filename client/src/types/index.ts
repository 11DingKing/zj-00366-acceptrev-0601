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
