import { useState, useEffect } from "react";
import {
  Card,
  Table,
  Row,
  Col,
  Statistic,
  Progress,
  List,
  Tag,
  Select,
  DatePicker,
  Space,
  Button,
  Divider,
  message,
  Typography,
  Empty,
} from "antd";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from "recharts";
import {
  WarningOutlined,
  RiseOutlined,
  ApartmentOutlined,
  CheckCircleOutlined,
  ToolOutlined,
  SyncOutlined,
} from "@ant-design/icons";
import { statsApi, buildingApi, rectificationApi } from "../services/api";
import type {
  StatsOverviewResponse,
  DeviationStatsResponse,
  EnumOptionsResponse,
  RectificationRoundtripsResponse,
  RectificationUnitStat,
  RectificationEfficiencyStat,
} from "../types";
import dayjs from "dayjs";

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;
const { Option } = Select;

const COLORS = [
  "#1890ff",
  "#52c41a",
  "#fa8c16",
  "#eb2f96",
  "#722ed1",
  "#13c2c2",
];

const Statistics = () => {
  const [loading, setLoading] = useState(false);
  const [overview, setOverview] = useState<StatsOverviewResponse | null>(null);
  const [deviationData, setDeviationData] =
    useState<DeviationStatsResponse | null>(null);
  const [enums, setEnums] = useState<EnumOptionsResponse | null>(null);
  const [usageFilter, setUsageFilter] = useState<string | undefined>();
  const [dateRange, setDateRange] = useState<[any, any] | null>(null);
  const [buildingsWithChanges, setBuildingsWithChanges] = useState<any[]>([]);
  const [roundtrips, setRoundtrips] =
    useState<RectificationRoundtripsResponse | null>(null);
  const [unitStats, setUnitStats] = useState<RectificationUnitStat[]>([]);
  const [efficiencyStats, setEfficiencyStats] = useState<
    RectificationEfficiencyStat[]
  >([]);

  const fetchEnums = async () => {
    try {
      const res = (await buildingApi.getEnums()) as EnumOptionsResponse;
      setEnums(res);
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const fetchOverview = async () => {
    try {
      const res = (await statsApi.getOverview()) as StatsOverviewResponse;
      setOverview(res);
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const fetchRoundtrips = async () => {
    try {
      const res =
        (await statsApi.getRectificationRoundtrips()) as RectificationRoundtripsResponse;
      setRoundtrips(res);
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const fetchUnitStats = async () => {
    try {
      const res = await rectificationApi.getUnitStats();
      setUnitStats(res.list || []);
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const fetchEfficiencyStats = async () => {
    try {
      const res = await rectificationApi.getEfficiencyStats();
      setEfficiencyStats(res.byProfession || []);
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const fetchDeviation = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (usageFilter) params.usage_type = usageFilter;
      if (dateRange && dateRange[0]) {
        params.start_date = dateRange[0].format("YYYY-MM-DD");
        params.end_date =
          dateRange[1]?.format("YYYY-MM-DD") || dayjs().format("YYYY-MM-DD");
      }
      const res = (await statsApi.getDeviation(
        params,
      )) as DeviationStatsResponse;
      setDeviationData(res);
    } catch (error: any) {
      message.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchBuildingsWithChanges = async () => {
    try {
      const params: any = {};
      if (usageFilter) params.usage_type = usageFilter;
      const res = (await statsApi.getBuildingsWithChanges(params)) as any;
      setBuildingsWithChanges(res.list || []);
    } catch (error: any) {
      message.error(error.message);
    }
  };

  useEffect(() => {
    fetchEnums();
    fetchOverview();
    fetchRoundtrips();
    fetchUnitStats();
    fetchEfficiencyStats();
  }, []);

  useEffect(() => {
    fetchDeviation();
    fetchBuildingsWithChanges();
  }, [usageFilter, dateRange]);

  const handleReset = () => {
    setUsageFilter(undefined);
    setDateRange(null);
  };

  if (!overview) return <div>加载中...</div>;

  const statusChartData = (overview.statusDistribution || []).map((item) => ({
    name: item.label,
    value: item.count ?? 0,
  }));

  const usageChartData = (overview.usageDistribution || []).map((item) => ({
    name: item.label,
    count: item.count ?? 0,
  }));

  const deviationChartData =
    deviationData?.deviationByAttribute.map((item) => ({
      name: item.attribute_label,
      超偏差项数: item.deviation_count,
      涉及楼栋数: item.affected_buildings,
      平均偏差: Number((item.avg_deviation_percent ?? 0).toFixed(2)),
    })) || [];

  const deviationByUsageData =
    deviationData?.deviationByUsage.map((item) => ({
      name: item.usage_type_label,
      超偏差项数: item.deviation_count,
      涉及楼栋数: item.affected_buildings,
    })) || [];

  const topDeviationAttrs =
    deviationData?.deviationByAttribute
      .sort((a, b) => b.deviation_count - a.deviation_count)
      .slice(0, 5) || [];

  const keyIssueBuildings = buildingsWithChanges
    .filter((b) => b.change_count > 0)
    .sort((a, b) => b.change_count - a.change_count)
    .slice(0, 5);

  const reviewProgress =
    (overview.totalBuildings ?? 0) > 0
      ? Math.round(
          ((overview.totalReviewed ?? 0) / (overview.totalBuildings ?? 1)) *
            100,
        )
      : 0;

  const rectStats = overview.rectification ?? {
    totalTasks: 0,
    approvedTasks: 0,
    pendingTasks: 0,
    overdueTasks: 0,
  };

  const professionRoundtripData = (roundtrips?.byProfession || []).map(
    (item) => ({
      name: item.profession_label,
      往返总次数: item.total_rounds,
      退回整改次数: item.rejected_rounds,
      通过数: item.approved_count,
    }),
  );

  const topRepeatAttrs = (roundtrips?.byAttribute || [])
    .slice()
    .sort((a, b) => b.total_rounds - a.total_rounds)
    .slice(0, 5);

  const professionColumns = [
    {
      title: "专业",
      dataIndex: "profession_label",
      key: "profession",
    },
    {
      title: "整改项数",
      dataIndex: "task_count",
      key: "task_count",
      sorter: (a: any, b: any) => a.task_count - b.task_count,
    },
    {
      title: "往返总次数",
      dataIndex: "total_rounds",
      key: "total_rounds",
      sorter: (a: any, b: any) => a.total_rounds - b.total_rounds,
      render: (v: number) => (
        <Text strong style={{ color: v > 2 ? "#ff4d4f" : undefined }}>
          {v}
        </Text>
      ),
    },
    {
      title: "最大往返",
      dataIndex: "max_round",
      key: "max_round",
    },
    {
      title: "平均往返",
      dataIndex: "avg_round",
      key: "avg_round",
      render: (v: number) => Number(v ?? 0).toFixed(2),
    },
    {
      title: "退回次数",
      dataIndex: "rejected_rounds",
      key: "rejected_rounds",
      render: (v: number) => (v > 0 ? <Tag color="orange">{v}</Tag> : v),
    },
    {
      title: "已通过",
      dataIndex: "approved_count",
      key: "approved_count",
      render: (v: number) => (
        <Tag color={v > 0 ? "success" : "default"}>{v}</Tag>
      ),
    },
    {
      title: "待处理",
      dataIndex: "pending_count",
      key: "pending_count",
    },
    {
      title: "超期",
      dataIndex: "overdue_count",
      key: "overdue_count",
      render: (v: number) =>
        v > 0 ? <Tag color="red">{v}</Tag> : <Tag>0</Tag>,
    },
  ];

  return (
    <div>
      <Card style={{ marginBottom: 16 }}>
        <Space wrap>
          <Select
            placeholder="按用途筛选"
            value={usageFilter}
            onChange={setUsageFilter}
            style={{ width: 160 }}
            allowClear
          >
            {enums?.usage_type.map((item) => (
              <Option key={item.value} value={item.value}>
                {item.label}
              </Option>
            ))}
          </Select>
          <RangePicker
            value={dateRange}
            onChange={(dates) => setDateRange(dates as [any, any])}
            placeholder={["开始日期", "结束日期"]}
          />
          <Button onClick={handleReset}>重置</Button>
        </Space>
      </Card>

      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={6}>
          <Card>
            <Statistic
              title="总楼栋数"
              value={overview.totalBuildings ?? 0}
              prefix={<ApartmentOutlined />}
              styles={{ content: { color: "#1890ff" } }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="已完成复核"
              value={overview.totalReviewed ?? 0}
              prefix={<CheckCircleOutlined />}
              styles={{ content: { color: "#52c41a" } }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="属性变更次数"
              value={overview.totalChanges ?? 0}
              prefix={<WarningOutlined />}
              styles={{ content: { color: "#fa8c16" } }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="属性变更率"
              value={overview.changeRate ?? 0}
              suffix="%"
              prefix={<RiseOutlined />}
              styles={{ content: { color: "#eb2f96" } }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={24}>
          <Card title="复核进度总览">
            <div style={{ padding: "0 20px" }}>
              <div
                style={{
                  marginBottom: 8,
                  display: "flex",
                  justifyContent: "space-between",
                }}
              >
                <Text>整体复核完成进度</Text>
                <Text strong>{reviewProgress}%</Text>
              </div>
              <Progress percent={reviewProgress} size="large" />
              <div style={{ marginTop: 24 }}>
                <Row gutter={16}>
                  {(overview.statusDistribution || []).map((item, index) => (
                    <Col span={6} key={item.status}>
                      <div
                        style={{
                          padding: 16,
                          background:
                            index === 0
                              ? "#f0f5ff"
                              : index === 1
                                ? "#e6fffb"
                                : index === 2
                                  ? "#fff7e6"
                                  : "#f6ffed",
                          borderRadius: 8,
                          textAlign: "center",
                        }}
                      >
                        <Text
                          type="secondary"
                          style={{ display: "block", marginBottom: 8 }}
                        >
                          {item.label}
                        </Text>
                        <Text
                          style={{
                            fontSize: 28,
                            fontWeight: 600,
                            color: COLORS[index],
                          }}
                        >
                          {item.count ?? 0}
                        </Text>
                        <div style={{ marginTop: 8 }}>
                          <Progress
                            percent={
                              (overview.totalBuildings ?? 0) > 0
                                ? Math.round(
                                    ((item.count ?? 0) /
                                      (overview.totalBuildings ?? 1)) *
                                      100,
                                  )
                                : 0
                            }
                            size="small"
                            strokeColor={COLORS[index]}
                            showInfo={false}
                          />
                        </div>
                      </div>
                    </Col>
                  ))}
                </Row>
              </div>
            </div>
          </Card>
        </Col>
      </Row>

      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={12}>
          <Card title="各状态楼栋分布">
            <div style={{ height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusChartData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) =>
                      `${name} ${(percent * 100).toFixed(0)}%`
                    }
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {statusChartData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={COLORS[index % COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </Col>
        <Col span={12}>
          <Card title="各用途楼栋分布">
            <div style={{ height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={usageChartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar
                    dataKey="count"
                    fill="#1890ff"
                    name="楼栋数"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </Col>
      </Row>

      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={24}>
          <Card title="偏差属性统计分析" loading={loading}>
            {deviationChartData.length === 0 ? (
              <Empty description="暂无偏差数据" />
            ) : (
              <>
                <div style={{ height: 350 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={deviationChartData} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis type="number" />
                      <YAxis dataKey="name" type="category" width={100} />
                      <Tooltip />
                      <Legend />
                      <Bar
                        dataKey="超偏差项数"
                        fill="#ff4d4f"
                        name="超偏差项数"
                        radius={[0, 4, 4, 0]}
                      />
                      <Bar
                        dataKey="涉及楼栋数"
                        fill="#fa8c16"
                        name="涉及楼栋数"
                        radius={[0, 4, 4, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <Divider />
                <Title level={5}>超偏差项最多的属性 TOP 5</Title>
                <Row gutter={16}>
                  {topDeviationAttrs.map((item, index) => (
                    <Col
                      span={Math.floor(
                        24 / Math.min(5, topDeviationAttrs.length),
                      )}
                      key={item.attribute_name}
                    >
                      <Card size="small" style={{ textAlign: "center" }}>
                        <Text
                          type="secondary"
                          style={{ display: "block", marginBottom: 8 }}
                        >
                          第{index + 1}位
                        </Text>
                        <Text
                          strong
                          style={{
                            fontSize: 16,
                            display: "block",
                            marginBottom: 8,
                          }}
                        >
                          {item.attribute_label}
                        </Text>
                        <Tag color="red" style={{ fontSize: 14 }}>
                          {item.deviation_count} 项偏差
                        </Tag>
                        <div
                          style={{ marginTop: 8, fontSize: 12, color: "#999" }}
                        >
                          涉及 {item.affected_buildings ?? 0} 栋楼，平均偏差{" "}
                          {(item.avg_deviation_percent ?? 0).toFixed(2)}%
                        </div>
                      </Card>
                    </Col>
                  ))}
                </Row>
              </>
            )}
          </Card>
        </Col>
      </Row>

      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={12}>
          <Card title="按用途统计偏差情况" loading={loading}>
            {deviationByUsageData.length === 0 ? (
              <Empty description="暂无数据" />
            ) : (
              <div style={{ height: 300 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={deviationByUsageData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar
                      dataKey="超偏差项数"
                      fill="#ff4d4f"
                      name="超偏差项数"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="涉及楼栋数"
                      fill="#1890ff"
                      name="涉及楼栋数"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </Col>
        <Col span={12}>
          <Card title="变更最多的楼栋 TOP 5">
            {keyIssueBuildings.length === 0 ? (
              <Empty description="暂无变更数据" />
            ) : (
              <List
                dataSource={keyIssueBuildings}
                renderItem={(item, index) => (
                  <List.Item key={item.id}>
                    <List.Item.Meta
                      avatar={
                        <div
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: "50%",
                            background: index < 3 ? "#ff4d4f" : "#fa8c16",
                            color: "white",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontWeight: "bold",
                          }}
                        >
                          {index + 1}
                        </div>
                      }
                      title={
                        <Space>
                          <Text strong>{item.project_name}</Text>
                          <Text type="secondary">{item.building_no}</Text>
                        </Space>
                      }
                      description={
                        <Space>
                          <Tag>{item.usage_type_label}</Tag>
                          <Tag color="red">{item.change_count} 项属性变更</Tag>
                        </Space>
                      }
                    />
                  </List.Item>
                )}
              />
            )}
          </Card>
        </Col>
      </Row>

      <Card
        title={
          <Space>
            <ToolOutlined />
            <span>整改闭环总览</span>
          </Space>
        }
        style={{ marginBottom: 16 }}
      >
        <Row gutter={16}>
          <Col span={6}>
            <Statistic
              title="整改任务总数"
              value={rectStats.totalTasks}
              prefix={<SyncOutlined />}
              styles={{ content: { color: "#1890ff" } }}
            />
          </Col>
          <Col span={6}>
            <Statistic
              title="已通过"
              value={rectStats.approvedTasks}
              prefix={<CheckCircleOutlined />}
              styles={{ content: { color: "#52c41a" } }}
            />
          </Col>
          <Col span={6}>
            <Statistic
              title="待处理"
              value={rectStats.pendingTasks}
              prefix={<ToolOutlined />}
              styles={{ content: { color: "#fa8c16" } }}
            />
          </Col>
          <Col span={6}>
            <Statistic
              title="超期未整改"
              value={rectStats.overdueTasks}
              prefix={<WarningOutlined />}
              valueStyle={{
                color: rectStats.overdueTasks > 0 ? "#ff4d4f" : undefined,
              }}
              styles={{ content: { color: "#ff4d4f" } }}
            />
          </Col>
        </Row>
      </Card>

      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={24}>
          <Card title="各专业整改往返次数（看哪个环节反复最多）">
            {professionRoundtripData.length === 0 ? (
              <Empty description="暂无整改往返数据" />
            ) : (
              <>
                <div style={{ height: 300, marginBottom: 16 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={professionRoundtripData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar
                        dataKey="往返总次数"
                        fill="#1890ff"
                        name="往返总次数"
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar
                        dataKey="退回整改次数"
                        fill="#ff4d4f"
                        name="退回整改次数"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <Table
                  size="small"
                  rowKey="profession"
                  dataSource={roundtrips?.byProfession || []}
                  columns={professionColumns as any}
                  pagination={false}
                />
              </>
            )}
          </Card>
        </Col>
      </Row>

      {topRepeatAttrs.length > 0 && (
        <Card title="反复最多的整改属性 TOP 5" style={{ marginBottom: 16 }}>
          <Row gutter={16}>
            {topRepeatAttrs.map((item, index) => (
              <Col
                span={Math.floor(24 / Math.min(5, topRepeatAttrs.length))}
                key={item.attribute_name}
              >
                <Card size="small" style={{ textAlign: "center" }}>
                  <Text
                    type="secondary"
                    style={{ display: "block", marginBottom: 8 }}
                  >
                    第{index + 1}位
                  </Text>
                  <Text
                    strong
                    style={{
                      fontSize: 16,
                      display: "block",
                      marginBottom: 8,
                    }}
                  >
                    {item.attribute_label}
                  </Text>
                  <Tag color="orange" style={{ fontSize: 14 }}>
                    {item.total_rounds} 次往返
                  </Tag>
                  <div style={{ marginTop: 8, fontSize: 12, color: "#999" }}>
                    任务 {item.task_count} 项 · 退回 {item.rejected_rounds} 次 ·
                    通过 {item.approved_count} 项
                  </div>
                </Card>
              </Col>
            ))}
          </Row>
        </Card>
      )}

      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={12}>
          <Card title="各责任单位整改情况">
            {unitStats.length === 0 ? (
              <Empty description="暂无责任单位数据" />
            ) : (
              <List
                dataSource={unitStats.slice(0, 5)}
                renderItem={(item, index) => (
                  <List.Item key={item.responsible_unit}>
                    <List.Item.Meta
                      avatar={
                        <div
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: "50%",
                            background: index < 3 ? "#fa8c16" : "#bfbfbf",
                            color: "white",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontWeight: "bold",
                          }}
                        >
                          {index + 1}
                        </div>
                      }
                      title={
                        <Space>
                          <Text strong>{item.responsible_unit}</Text>
                          <Tag color="blue">{item.task_count} 项任务</Tag>
                        </Space>
                      }
                      description={
                        <Space>
                          <Tag color="green">通过 {item.approved_count}</Tag>
                          <Tag color="orange">待处理 {item.pending_count}</Tag>
                          {item.overdue_count > 0 && (
                            <Tag color="red">超期 {item.overdue_count}</Tag>
                          )}
                          <Text type="secondary">
                            平均往返 {Number(item.avg_rounds || 0).toFixed(1)}{" "}
                            次
                          </Text>
                        </Space>
                      }
                    />
                  </List.Item>
                )}
              />
            )}
          </Card>
        </Col>
        <Col span={12}>
          <Card title="各专业整改时效分析">
            {efficiencyStats.length === 0 ? (
              <Empty description="暂无效能数据" />
            ) : (
              <>
                <div style={{ height: 250, marginBottom: 16 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={efficiencyStats.map((s) => ({
                        name: s.profession_label,
                        平均整改天数: Number(
                          (s.avg_rectify_days || 0).toFixed(1),
                        ),
                        平均总周期: Number((s.avg_total_days || 0).toFixed(1)),
                      }))}
                    >
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar
                        dataKey="平均整改天数"
                        fill="#52c41a"
                        name="平均整改天数"
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar
                        dataKey="平均总周期"
                        fill="#1890ff"
                        name="平均总周期(天)"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <List size="small">
                  {efficiencyStats.map((item) => (
                    <List.Item key={item.profession}>
                      <List.Item.Meta
                        title={item.profession_label}
                        description={
                          <Space>
                            <Text type="secondary">
                              整改 {item.task_count} 项
                            </Text>
                            <Text type="secondary">
                              通过 {item.approved_count} 项
                            </Text>
                            <Text type="secondary">
                              平均整改{" "}
                              {Number(item.avg_rectify_days || 0).toFixed(1)} 天
                            </Text>
                          </Space>
                        }
                      />
                    </List.Item>
                  ))}
                </List>
              </>
            )}
          </Card>
        </Col>
      </Row>

      <Card title="属性变更率趋势">
        <div style={{ height: 300 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={[
                { month: "1月", 变更率: 25, 复核栋数: 12 },
                { month: "2月", 变更率: 32, 复核栋数: 18 },
                { month: "3月", 变更率: 28, 复核栋数: 25 },
                { month: "4月", 变更率: 35, 复核栋数: 32 },
                { month: "5月", 变更率: 30, 复核栋数: 45 },
                {
                  month: "6月",
                  变更率: overview.changeRate ?? 0,
                  复核栋数: overview.totalReviewed ?? 0,
                },
              ]}
            >
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis yAxisId="left" />
              <YAxis yAxisId="right" orientation="right" />
              <Tooltip />
              <Legend />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="变更率"
                stroke="#eb2f96"
                strokeWidth={2}
                name="变更率(%)"
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="复核栋数"
                stroke="#1890ff"
                strokeWidth={2}
                name="复核栋数"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
};

export default Statistics;
