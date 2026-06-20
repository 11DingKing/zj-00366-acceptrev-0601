import { useState, useEffect } from "react";
import {
  Card,
  Table,
  Button,
  Input,
  Select,
  Tag,
  Space,
  Modal,
  Form,
  DatePicker,
  message,
  Row,
  Col,
  Statistic,
  Badge,
  Tooltip,
  Typography,
  Drawer,
  List,
  Descriptions,
  Divider,
  Alert,
  Radio,
} from "antd";
import {
  WarningOutlined,
  ToolOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  SafetyCertificateOutlined,
  EyeOutlined,
  ApartmentOutlined,
  HistoryOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { useNavigate } from "react-router-dom";
import { rectificationApi, buildingApi } from "../services/api";
import type {
  RectificationTask,
  RectificationLog,
  EnumOptionsResponse,
} from "../types";

const { Title, Text } = Typography;
const { Option } = Select;
const { TextArea } = Input;

const RectificationList = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [tasks, setTasks] = useState<RectificationTask[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [professionFilter, setProfessionFilter] = useState<string | undefined>();
  const [keyword, setKeyword] = useState("");
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [enums, setEnums] = useState<EnumOptionsResponse | null>(null);
  const [overdueCount, setOverdueCount] = useState(0);

  const [dispatchModalVisible, setDispatchModalVisible] = useState(false);
  const [backfillModalVisible, setBackfillModalVisible] = useState(false);
  const [verifyModalVisible, setVerifyModalVisible] = useState(false);
  const [logDrawerVisible, setLogDrawerVisible] = useState(false);
  const [currentTask, setCurrentTask] = useState<RectificationTask | null>(null);
  const [taskLogs, setTaskLogs] = useState<RectificationLog[]>([]);
  const [dispatchForm] = Form.useForm();
  const [backfillForm] = Form.useForm();
  const [verifyForm] = Form.useForm();

  const fetchData = async () => {
    setLoading(true);
    try {
      const params: any = {
        page,
        pageSize,
      };
      if (statusFilter) params.status = statusFilter;
      if (professionFilter) params.profession = professionFilter;
      if (keyword) params.responsible_unit = keyword;
      if (onlyOverdue) params.overdue = "1";

      const res = await rectificationApi.getTaskList(params);
      setTasks(res.list);
      setTotal(res.total);
    } catch (error: any) {
      message.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchEnums = async () => {
    try {
      const res = (await buildingApi.getEnums()) as EnumOptionsResponse;
      setEnums(res);
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const fetchOverdueCount = async () => {
    try {
      const res = await rectificationApi.getOverdue();
      setOverdueCount(res.total || 0);
    } catch (error: any) {
      message.error(error.message);
    }
  };

  useEffect(() => {
    fetchEnums();
    fetchOverdueCount();
  }, []);

  useEffect(() => {
    fetchData();
  }, [page, pageSize, statusFilter, professionFilter, onlyOverdue, keyword]);

  const handleSearch = () => {
    setPage(1);
    fetchData();
  };

  const handleReset = () => {
    setStatusFilter(undefined);
    setProfessionFilter(undefined);
    setKeyword("");
    setOnlyOverdue(false);
    setPage(1);
  };

  const getRectStatusTag = (task: RectificationTask) => {
    if (task.status === "approved")
      return (
        <Tag color="green" icon={<CheckCircleOutlined />}>
          整改通过
        </Tag>
      );
    if (task.overdue === 1)
      return (
        <Tooltip title={`已超期 ${task.days_overdue} 天`}>
          <Tag color="red" icon={<WarningOutlined />}>
            超期
          </Tag>
        </Tooltip>
      );
    const map: Record<string, { color: string; text: string }> = {
      pending: { color: "default", text: "待派单" },
      assigned: { color: "blue", text: "待整改" },
      rectified: { color: "orange", text: "待核验" },
    };
    const cfg = map[task.status] || { color: "default", text: task.status };
    return <Tag color={cfg.color}>{cfg.text}</Tag>;
  };

  const openDispatch = (task: RectificationTask) => {
    setCurrentTask(task);
    dispatchForm.setFieldsValue({
      responsible_unit: task.responsible_unit || "",
      profession: task.profession || "architecture",
      deadline: task.deadline ? dayjs(task.deadline) : dayjs().add(7, "day"),
    });
    setDispatchModalVisible(true);
  };

  const handleDispatchSubmit = async (values: {
    responsible_unit: string;
    profession: string;
    deadline: dayjs.Dayjs;
  }) => {
    if (!currentTask) return;
    try {
      await rectificationApi.dispatch(currentTask.id, {
        responsible_unit: values.responsible_unit,
        profession: values.profession,
        deadline: values.deadline.format("YYYY-MM-DD"),
      });
      message.success("已派单给责任单位");
      setDispatchModalVisible(false);
      fetchData();
      fetchOverdueCount();
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const openBackfill = (task: RectificationTask) => {
    setCurrentTask(task);
    backfillForm.setFieldsValue({
      rectification_result: task.rectification_result || "",
    });
    setBackfillModalVisible(true);
  };

  const handleBackfillSubmit = async (values: {
    rectification_result: string;
  }) => {
    if (!currentTask) return;
    try {
      await rectificationApi.backfill(currentTask.id, {
        rectification_result: values.rectification_result,
      });
      message.success("整改情况已回填，待核验");
      setBackfillModalVisible(false);
      fetchData();
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const openVerify = (task: RectificationTask) => {
    setCurrentTask(task);
    verifyForm.setFieldsValue({
      remeasured_value: task.measured_value || task.declared_value,
      decision: "approved",
      verify_opinion: "",
      verifier: "",
    });
    setVerifyModalVisible(true);
  };

  const handleVerifySubmit = async (values: {
    remeasured_value: string;
    decision: "approved" | "rejected";
    verify_opinion?: string;
    verifier?: string;
  }) => {
    if (!currentTask) return;
    try {
      const res = await rectificationApi.verify(currentTask.id, values);
      if (res.finalApproved) {
        message.success("复测通过，整改项已核准");
      } else if (res.recompare) {
        message.warning(
          `复测仍超偏差（${res.recompare.deviationPercent.toFixed(
            2,
          )}%），已退回整改（第 ${res.task.round} 轮）`,
        );
      } else {
        message.info("已退回整改");
      }
      setVerifyModalVisible(false);
      fetchData();
      fetchOverdueCount();
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const openLogs = async (task: RectificationTask) => {
    setCurrentTask(task);
    try {
      const res = await rectificationApi.getTaskLogs(task.id);
      setTaskLogs(res.logs);
    } catch (error: any) {
      message.error(error.message);
    }
    setLogDrawerVisible(true);
  };

  const goToReview = (task: RectificationTask) => {
    navigate(`/review/${task.review_record_id}`);
  };

  const PROFESSION_OPTIONS = [
    { value: "architecture", label: "建筑专业" },
    { value: "structure", label: "结构专业" },
    { value: "fire", label: "消防专业" },
  ];

  const STATUS_OPTIONS = [
    { value: "pending", label: "待派单" },
    { value: "assigned", label: "待整改" },
    { value: "rectified", label: "待核验" },
    { value: "approved", label: "已通过" },
  ];

  const columns = [
    {
      title: "项目/楼栋",
      key: "building",
      width: 200,
      render: (_: any, t: RectificationTask) => (
        <div>
          <div style={{ fontWeight: 500 }}>{t.project_name}</div>
          <div style={{ color: "#999", fontSize: 12 }}>{t.building_no}</div>
          <Tag color="purple" style={{ marginTop: 4 }}>
            {t.profession_label}
          </Tag>
        </div>
      ),
    },
    {
      title: "整改属性",
      key: "attr",
      width: 120,
      render: (_: any, t: RectificationTask) => (
        <div>
          <div style={{ fontWeight: 500 }}>{t.attribute_label}</div>
          <div style={{ color: "#999", fontSize: 12 }}>
            偏差 {Number(t.deviation_percent || 0).toFixed(2)}%
          </div>
        </div>
      ),
    },
    {
      title: "申报值",
      dataIndex: "declared_value",
      key: "declared_value",
      width: 100,
    },
    {
      title: "当前实测值",
      key: "measured",
      width: 110,
      render: (_: any, t: RectificationTask) => t.measured_value || "-",
    },
    {
      title: "责任单位",
      key: "unit",
      width: 150,
      render: (_: any, t: RectificationTask) => t.responsible_unit || "-",
    },
    {
      title: "整改期限",
      key: "deadline",
      width: 120,
      render: (_: any, t: RectificationTask) => {
        if (!t.deadline) return "-";
        const isOverdue = t.overdue === 1 && t.status !== "approved";
        return (
          <span style={{ color: isOverdue ? "#ff4d4f" : undefined }}>
            {t.deadline}
            {isOverdue && (
              <Text type="danger" style={{ fontSize: 12, display: "block" }}>
                超期 {t.days_overdue} 天
              </Text>
            )}
          </span>
        );
      },
    },
    {
      title: "往返轮次",
      key: "round",
      width: 90,
      render: (_: any, t: RectificationTask) => (
        <Badge
          count={t.round}
          style={{
            backgroundColor: t.round > 1 ? "#ff4d4f" : "#bfbfbf",
          }}
        />
      ),
    },
    {
      title: "状态",
      key: "status",
      width: 100,
      render: (_: any, t: RectificationTask) => getRectStatusTag(t),
    },
    {
      title: "操作",
      key: "action",
      width: 200,
      fixed: "right" as const,
      render: (_: any, t: RectificationTask) => (
        <Space size="small">
          <Button
            size="small"
            icon={<EyeOutlined />}
            onClick={() => goToReview(t)}
          >
            详情
          </Button>
          <Button
            size="small"
            icon={<HistoryOutlined />}
            onClick={() => openLogs(t)}
          >
            日志
          </Button>
          {t.status === "pending" && (
            <Button
              size="small"
              type="primary"
              icon={<ToolOutlined />}
              onClick={() => openDispatch(t)}
            >
              派单
            </Button>
          )}
          {t.status === "assigned" && (
            <Button
              size="small"
              type="primary"
              ghost
              onClick={() => openBackfill(t)}
            >
              回填
            </Button>
          )}
          {t.status === "rectified" && (
            <Button
              size="small"
              type="primary"
              icon={<SafetyCertificateOutlined />}
              onClick={() => openVerify(t)}
            >
              核验
            </Button>
          )}
        </Space>
      ),
    },
  ];

  const pendingCount = tasks.filter((t) => t.status !== "approved").length;
  const approvedCount = tasks.filter((t) => t.status === "approved").length;

  return (
    <div>
      <Card style={{ marginBottom: 16 }}>
        <Row gutter={16}>
          <Col span={6}>
            <Statistic
              title="整改任务总数"
              value={total}
              prefix={<ToolOutlined />}
              styles={{ content: { color: "#1890ff" } }}
            />
          </Col>
          <Col span={6}>
            <Statistic
              title="待处理"
              value={total - approvedCount > 0 ? total - approvedCount : 0}
              prefix={<ClockCircleOutlined />}
              styles={{ content: { color: "#fa8c16" } }}
            />
          </Col>
          <Col span={6}>
            <Statistic
              title="已通过"
              value={approvedCount}
              prefix={<CheckCircleOutlined />}
              styles={{ content: { color: "#52c41a" } }}
            />
          </Col>
          <Col span={6}>
            <Statistic
              title="超期未整改"
              value={overdueCount}
              prefix={<WarningOutlined />}
              valueStyle={{ color: overdueCount > 0 ? "#ff4d4f" : undefined }}
              styles={{ content: { color: "#ff4d4f" } }}
            />
          </Col>
        </Row>
      </Card>

      <Card style={{ marginBottom: 16 }}>
        <Space wrap>
          <Input
            placeholder="搜索责任单位"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            style={{ width: 200 }}
            onPressEnter={handleSearch}
            allowClear
          />
          <Select
            placeholder="按状态筛选"
            value={statusFilter}
            onChange={setStatusFilter}
            style={{ width: 140 }}
            allowClear
          >
            {STATUS_OPTIONS.map((opt) => (
              <Option key={opt.value} value={opt.value}>
                {opt.label}
              </Option>
            ))}
          </Select>
          <Select
            placeholder="按专业筛选"
            value={professionFilter}
            onChange={setProfessionFilter}
            style={{ width: 140 }}
            allowClear
          >
            {PROFESSION_OPTIONS.map((opt) => (
              <Option key={opt.value} value={opt.value}>
                {opt.label}
              </Option>
            ))}
          </Select>
          <Button
            type={onlyOverdue ? "primary" : "default"}
            danger={onlyOverdue}
            icon={<WarningOutlined />}
            onClick={() => setOnlyOverdue(!onlyOverdue)}
          >
            {onlyOverdue ? "取消只看超期" : "只看超期"}
          </Button>
          <Button type="primary" onClick={handleSearch}>
            查询
          </Button>
          <Button onClick={handleReset}>重置</Button>
        </Space>
      </Card>

      {overdueCount > 0 && (
        <Alert
          showIcon
          type="error"
          icon={<WarningOutlined />}
          message={`超期预警：当前共有 ${overdueCount} 项整改已超过整改期限未通过，请及时处理`}
          style={{ marginBottom: 16 }}
          action={
            <Button size="small" danger type="primary" onClick={() => { setOnlyOverdue(true); setPage(1); }}>
              查看全部
            </Button>
          }
        />
      )}

      <Card>
        <Table
          loading={loading}
          columns={columns}
          dataSource={tasks}
          rowKey="id"
          scroll={{ x: 1300 }}
          rowClassName={(t) =>
            t.overdue === 1 && t.status !== "approved"
              ? "rect-overdue-row"
              : ""
          }
          pagination={{
            current: page,
            pageSize,
            total,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (t) => `共 ${t} 条`,
            onChange: (p, ps) => {
              setPage(p);
              setPageSize(ps);
            },
          }}
        />
      </Card>

      <Modal
        title={`派单 - ${currentTask?.attribute_label || ""}`}
        open={dispatchModalVisible}
        onCancel={() => setDispatchModalVisible(false)}
        footer={null}
        width={480}
      >
        <Form
          form={dispatchForm}
          layout="vertical"
          onFinish={handleDispatchSubmit}
        >
          <Form.Item
            name="responsible_unit"
            label="责任单位"
            rules={[{ required: true, message: "请输入责任单位" }]}
          >
            <Input placeholder="如：总承包项目部、机电分包单位" />
          </Form.Item>
          <Form.Item
            name="profession"
            label="归口专业"
            rules={[{ required: true, message: "请选择归口专业" }]}
          >
            <Select options={PROFESSION_OPTIONS} />
          </Form.Item>
          <Form.Item
            name="deadline"
            label="整改期限"
            rules={[{ required: true, message: "请选择整改期限" }]}
          >
            <DatePicker style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item style={{ marginBottom: 0, textAlign: "right" }}>
            <Space>
              <Button onClick={() => setDispatchModalVisible(false)}>取消</Button>
              <Button type="primary" htmlType="submit">
                确认派单
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`回填整改情况 - ${currentTask?.attribute_label || ""}`}
        open={backfillModalVisible}
        onCancel={() => setBackfillModalVisible(false)}
        footer={null}
        width={520}
      >
        <Descriptions column={1} size="small" style={{ marginBottom: 12 }}>
          <Descriptions.Item label="责任单位">
            {currentTask?.responsible_unit || "-"}
          </Descriptions.Item>
          <Descriptions.Item label="整改期限">
            {currentTask?.deadline || "-"}
          </Descriptions.Item>
        </Descriptions>
        <Form
          form={backfillForm}
          layout="vertical"
          onFinish={handleBackfillSubmit}
        >
          <Form.Item
            name="rectification_result"
            label="整改情况说明"
            rules={[{ required: true, message: "请填写整改情况" }]}
          >
            <TextArea rows={4} placeholder="请描述整改措施、整改后实测情况等" />
          </Form.Item>
          <Form.Item style={{ marginBottom: 0, textAlign: "right" }}>
            <Space>
              <Button onClick={() => setBackfillModalVisible(false)}>取消</Button>
              <Button type="primary" htmlType="submit">
                提交核验
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`核验（重新比对）- ${currentTask?.attribute_label || ""}`}
        open={verifyModalVisible}
        onCancel={() => setVerifyModalVisible(false)}
        footer={null}
        width={520}
      >
        <Descriptions column={1} size="small" style={{ marginBottom: 12 }}>
          <Descriptions.Item label="申报值">
            {currentTask?.declared_value || "-"}
          </Descriptions.Item>
          <Descriptions.Item label="整改情况">
            {currentTask?.rectification_result || "-"}
          </Descriptions.Item>
        </Descriptions>
        <Form form={verifyForm} layout="vertical" onFinish={handleVerifySubmit}>
          <Form.Item
            name="remeasured_value"
            label="复测值"
            rules={[{ required: true, message: "请填写复测值以重新比对" }]}
          >
            <Input placeholder="整改后重新实测的数值" />
          </Form.Item>
          <Form.Item
            name="decision"
            label="核查结论"
            rules={[{ required: true, message: "请选择核查结论" }]}
          >
            <Radio.Group>
              <Radio value="approved">通过</Radio>
              <Radio value="rejected">不通过（退回整改）</Radio>
            </Radio.Group>
          </Form.Item>
          <Form.Item name="verifier" label="核验人">
            <Input placeholder="请输入核验人姓名" />
          </Form.Item>
          <Form.Item name="verify_opinion" label="核验意见">
            <TextArea rows={3} placeholder="复测比对说明" />
          </Form.Item>
          <Form.Item style={{ marginBottom: 0, textAlign: "right" }}>
            <Space>
              <Button onClick={() => setVerifyModalVisible(false)}>取消</Button>
              <Button type="primary" htmlType="submit">
                提交核验
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Drawer
        title="整改操作日志"
        placement="right"
        width={500}
        open={logDrawerVisible}
        onClose={() => setLogDrawerVisible(false)}
      >
        {currentTask && (
          <>
            <Descriptions column={1} size="small" style={{ marginBottom: 16 }}>
              <Descriptions.Item label="整改属性">
                {currentTask.attribute_label}
              </Descriptions.Item>
              <Descriptions.Item label="专业">
                {currentTask.profession_label}
              </Descriptions.Item>
              <Descriptions.Item label="责任单位">
                {currentTask.responsible_unit || "-"}
              </Descriptions.Item>
            </Descriptions>
            <Divider style={{ margin: "12px 0" }} />
            <Title level={5}>操作记录</Title>
            {taskLogs.length === 0 ? (
              <div style={{ textAlign: "center", padding: "40px 0", color: "#999" }}>
                暂无操作日志
              </div>
            ) : (
              <List
                dataSource={taskLogs}
                renderItem={(log) => (
                  <List.Item key={log.id}>
                    <List.Item.Meta
                      avatar={
                        <div
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: "50%",
                            background: "#1890ff",
                            color: "white",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: 12,
                          }}
                        >
                          {log.action_label?.charAt(0) || "操"}
                        </div>
                      }
                      title={
                        <Space>
                          <Text strong>{log.action_label}</Text>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {log.created_at}
                          </Text>
                        </Space>
                      }
                      description={
                        <div>
                          {log.operator && (
                            <div>操作人：{log.operator}</div>
                          )}
                          {log.remark && <div>{log.remark}</div>}
                          {log.old_status && log.new_status && (
                            <div style={{ marginTop: 4 }}>
                              <Tag color="default">{log.old_status}</Tag>
                              <span style={{ margin: "0 4px" }}>→</span>
                              <Tag color="blue">{log.new_status}</Tag>
                            </div>
                          )}
                        </div>
                      }
                    />
                  </List.Item>
                )}
              />
            )}
          </>
        )}
      </Drawer>

      <style>{`.rect-overdue-row td { background: #fff1f0 !important; }`}</style>
    </div>
  );
};

export default RectificationList;
