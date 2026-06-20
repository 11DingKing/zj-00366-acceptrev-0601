import { useState, useEffect } from "react";
import {
  Card,
  Table,
  Button,
  Input,
  InputNumber,
  Tag,
  Space,
  Modal,
  Form,
  Select,
  message,
  Descriptions,
  Row,
  Col,
  Statistic,
  Steps,
  Alert,
  Tabs,
  Popconfirm,
  Divider,
  List,
  Typography,
  DatePicker,
  Radio,
  Badge,
  Tooltip,
  Drawer,
  Empty,
} from "antd";
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  ClockCircleOutlined,
  WarningOutlined,
  SaveOutlined,
  SendOutlined,
  RollbackOutlined,
  RedoOutlined,
  ToolOutlined,
  SafetyCertificateOutlined,
  ThunderboltOutlined,
  FileTextOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { useNavigate, useParams } from "react-router-dom";
import {
  reviewApi,
  settingsApi,
  buildingApi,
  rectificationApi,
} from "../services/api";
import type {
  ReviewDetailResponse,
  ReviewItem,
  ApartmentReview,
  ProfessionalSignature,
  ReviewSetting,
  ChangeLog,
  RectificationTask,
  RectificationReleaseCheckResponse,
  RectificationLog,
} from "../types";
const { Title, Text } = Typography;
const { TextArea } = Input;

const ReviewDetail = () => {
  const navigate = useNavigate();
  const { reviewId } = useParams<{ reviewId: string }>();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<ReviewDetailResponse | null>(null);
  const [thresholds, setThresholds] = useState<ReviewSetting[]>([]);
  const [signModalVisible, setSignModalVisible] = useState(false);
  const [currentSignature, setCurrentSignature] =
    useState<ProfessionalSignature | null>(null);
  const [signForm] = Form.useForm();
  const [remarkMap, setRemarkMap] = useState<Record<string, string>>({});
  const [changeLogs, setChangeLogs] = useState<ChangeLog[]>([]);
  const [releaseCheck, setReleaseCheck] =
    useState<RectificationReleaseCheckResponse | null>(null);
  const [dispatchModalVisible, setDispatchModalVisible] = useState(false);
  const [backfillModalVisible, setBackfillModalVisible] = useState(false);
  const [verifyModalVisible, setVerifyModalVisible] = useState(false);
  const [dispatchAllModalVisible, setDispatchAllModalVisible] = useState(false);
  const [currentTask, setCurrentTask] = useState<RectificationTask | null>(
    null,
  );
  const [logDrawerVisible, setLogDrawerVisible] = useState(false);
  const [rectLogs, setRectLogs] = useState<RectificationLog[]>([]);
  const [logLoading, setLogLoading] = useState(false);
  const [dispatchForm] = Form.useForm();
  const [backfillForm] = Form.useForm();
  const [verifyForm] = Form.useForm();
  const [dispatchAllForm] = Form.useForm();

  const fetchData = async () => {
    if (!reviewId) return;
    setLoading(true);
    try {
      const res = (await reviewApi.getDetail(reviewId)) as ReviewDetailResponse;
      setData(res);

      if (res.record.building_id) {
        const logs = (await settingsApi.getChangeLog(
          res.record.building_id,
        )) as ChangeLog[];
        setChangeLogs(logs);
      }

      if (
        res.record.status === "rectifying" ||
        res.rectificationTasks?.length
      ) {
        try {
          const rc = await rectificationApi.releaseCheck(reviewId);
          setReleaseCheck(rc);
        } catch {
          setReleaseCheck(null);
        }
      } else {
        setReleaseCheck(null);
      }
    } catch (error: any) {
      message.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchThresholds = async () => {
    try {
      const res = (await settingsApi.getThresholds()) as ReviewSetting[];
      setThresholds(res);
    } catch (error: any) {
      message.error(error.message);
    }
  };

  useEffect(() => {
    fetchData();
    fetchThresholds();
  }, [reviewId]);

  const isEditable = data?.record.status === "in_progress";

  const getThreshold = (attrName: string) => {
    const setting = thresholds.find((t) => t.attribute_name === attrName);
    return setting?.deviation_threshold ?? 3;
  };

  const handleItemChange = async (item: ReviewItem, measuredValue: string) => {
    if (!isEditable) return;

    try {
      const remark = remarkMap[item.id] || item.remark || "";
      const threshold = getThreshold(item.attribute_name);

      let isKeyCheck = false;
      if (measuredValue && measuredValue !== "") {
        if (
          isNaN(Number(measuredValue)) ||
          isNaN(Number(item.declared_value))
        ) {
          isKeyCheck = threshold === 0 && measuredValue !== item.declared_value;
        } else {
          const devPercent = Math.abs(
            ((Number(measuredValue) - Number(item.declared_value)) /
              Number(item.declared_value)) *
              100,
          );
          isKeyCheck = devPercent > threshold;
        }
      }

      if (isKeyCheck && (!remark || remark.trim() === "")) {
        message.warning("该偏差超过阈值，请填写说明后再保存");
        return;
      }

      await reviewApi.updateItem(item.id, {
        measured_value: measuredValue,
        remark: remark || undefined,
      });
      message.success("保存成功");
      fetchData();
      setRemarkMap((prev) => {
        const newMap = { ...prev };
        delete newMap[item.id];
        return newMap;
      });
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const handleApartmentChange = async (
    apt: ApartmentReview,
    measuredValue: string,
  ) => {
    if (!isEditable) return;

    try {
      const remark = remarkMap[apt.id] || apt.remark || "";
      const threshold = getThreshold("apartment_area");

      let isKeyCheck = false;
      if (measuredValue && measuredValue !== "") {
        const devPercent = Math.abs(
          ((Number(measuredValue) - Number(apt.declared_area)) /
            Number(apt.declared_area)) *
            100,
        );
        isKeyCheck = devPercent > threshold;
      }

      if (isKeyCheck && (!remark || remark.trim() === "")) {
        message.warning("该套型面积偏差超过阈值，请填写说明后再保存");
        return;
      }

      await reviewApi.updateApartment(apt.id, {
        measured_area: measuredValue,
        remark: remark || undefined,
      });
      message.success("保存成功");
      fetchData();
      setRemarkMap((prev) => {
        const newMap = { ...prev };
        delete newMap[apt.id];
        return newMap;
      });
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const handleSign = (sig: ProfessionalSignature) => {
    setCurrentSignature(sig);
    signForm.setFieldsValue({
      signer: sig.signer || "",
      opinion: sig.opinion || "",
    });
    setSignModalVisible(true);
  };

  const handleSignSubmit = async (values: {
    signer: string;
    opinion: string;
  }) => {
    if (!currentSignature) return;

    try {
      await reviewApi.sign(currentSignature.id, {
        ...values,
        status: "signed",
      });
      message.success("签署成功");
      setSignModalVisible(false);
      fetchData();
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const handleRejectSignature = async (sig: ProfessionalSignature) => {
    try {
      await reviewApi.sign(sig.id, {
        signer: sig.signer || "",
        opinion: sig.opinion || "",
        status: "rejected",
      });
      message.success("已驳回");
      fetchData();
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const handleSubmit = async () => {
    if (!reviewId) return;

    try {
      await reviewApi.submit(reviewId);
      message.success("复核提交成功，属性已更新");
      fetchData();
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const handleRectify = async () => {
    if (!reviewId) return;
    try {
      await reviewApi.rectify(reviewId);
      message.success("已进入待整改状态");
      fetchData();
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const handleRestart = async () => {
    if (!reviewId) return;
    try {
      await reviewApi.restart(reviewId);
      message.success("整改全部通过，已放行继续多专业会签");
      fetchData();
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const rectTasks = data?.rectificationTasks || [];
  const overdueTasks = rectTasks.filter(
    (t) => t.overdue === 1 && t.status !== "approved",
  );
  const approvedTaskCount = rectTasks.filter(
    (t) => t.status === "approved",
  ).length;

  const PROFESSION_OPTIONS = [
    { value: "architecture", label: "建筑专业" },
    { value: "structure", label: "结构专业" },
    { value: "fire", label: "消防专业" },
  ];

  const openDispatch = (task: RectificationTask) => {
    setCurrentTask(task);
    dispatchForm.setFieldsValue({
      responsible_unit: task.responsible_unit || "",
      profession: task.profession || "architecture",
      deadline: task.deadline ? dayjs(task.deadline) : undefined,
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

  const openTaskLogs = async (task: RectificationTask) => {
    setCurrentTask(task);
    setLogDrawerVisible(true);
    setLogLoading(true);
    try {
      const res = await rectificationApi.getTaskLogs(task.id);
      setRectLogs(res.list || []);
    } catch (e: any) {
      message.error(e.message);
    } finally {
      setLogLoading(false);
    }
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
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const handleDispatchAllSubmit = async (values: {
    responsible_unit: string;
    deadline: dayjs.Dayjs;
  }) => {
    if (!reviewId) return;
    try {
      const res = await rectificationApi.dispatchAll(reviewId, {
        responsible_unit: values.responsible_unit,
        deadline: values.deadline.format("YYYY-MM-DD"),
      });
      message.success(`已批量派单 ${res.count} 项`);
      setDispatchAllModalVisible(false);
      dispatchAllForm.resetFields();
      fetchData();
    } catch (error: any) {
      message.error(error.message);
    }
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
            超期·{task.status}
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

  const rectificationColumns = [
    {
      title: "属性 / 专业",
      key: "attr",
      width: 150,
      render: (_: any, t: RectificationTask) => (
        <div>
          <div style={{ fontWeight: 500 }}>{t.attribute_label}</div>
          <Tag color="purple" style={{ marginTop: 2 }}>
            {t.profession_label}
          </Tag>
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
      title: "整改后实测值",
      key: "measured",
      width: 120,
      render: (_: any, t: RectificationTask) => t.measured_value || "-",
    },
    {
      title: "偏差%",
      key: "dev",
      width: 90,
      render: (_: any, t: RectificationTask) =>
        t.deviation_percent != null
          ? `${Number(t.deviation_percent).toFixed(2)}%`
          : "-",
    },
    {
      title: "责任单位",
      key: "unit",
      width: 130,
      render: (_: any, t: RectificationTask) => t.responsible_unit || "-",
    },
    {
      title: "整改期限",
      key: "deadline",
      width: 120,
      render: (_: any, t: RectificationTask) => t.deadline || "-",
    },
    {
      title: "往返",
      key: "round",
      width: 70,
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
      width: 110,
      render: (_: any, t: RectificationTask) => getRectStatusTag(t),
    },
    {
      title: "整改情况 / 核验意见",
      key: "result",
      width: 220,
      render: (_: any, t: RectificationTask) => (
        <div style={{ fontSize: 12 }}>
          {t.rectification_result && (
            <div>
              <Text type="secondary">整改：</Text>
              {t.rectification_result}
            </div>
          )}
          {t.verify_opinion && (
            <div>
              <Text type="secondary">核验：</Text>
              {t.verify_opinion}
            </div>
          )}
          {!t.rectification_result && !t.verify_opinion && "-"}
        </div>
      ),
    },
    {
      title: "操作",
      key: "action",
      width: 160,
      fixed: "right" as const,
      render: (_: any, t: RectificationTask) => (
        <Space size={4}>
          {t.status !== "approved" && t.status === "pending" && (
            <Button
              size="small"
              icon={<ToolOutlined />}
              onClick={() => openDispatch(t)}
            >
              派单
            </Button>
          )}
          {t.status !== "approved" && t.status === "assigned" && (
            <Button
              size="small"
              type="primary"
              ghost
              onClick={() => openBackfill(t)}
            >
              回填
            </Button>
          )}
          {t.status !== "approved" && t.status === "rectified" && (
            <Button
              size="small"
              type="primary"
              icon={<SafetyCertificateOutlined />}
              onClick={() => openVerify(t)}
            >
              核验
            </Button>
          )}
          <Tooltip title="操作日志">
            <Button
              size="small"
              icon={<FileTextOutlined />}
              onClick={() => openTaskLogs(t)}
            />
          </Tooltip>
        </Space>
      ),
    },
  ];

  const getStatusSteps = () => {
    const status = data?.record.status;
    const current =
      status === "in_progress"
        ? 1
        : status === "rectifying"
          ? 2
          : status === "completed"
            ? 3
            : 0;

    return [
      { title: "待复核", status: current >= 0 ? "finish" : "wait" },
      {
        title: "复核中",
        status: current >= 1 ? (current === 1 ? "process" : "finish") : "wait",
      },
      {
        title: "待整改",
        status: current >= 2 ? (current === 2 ? "process" : "finish") : "wait",
      },
      { title: "复核通过", status: current >= 3 ? "finish" : "wait" },
    ];
  };

  const getKeyCheckTag = (isKeyCheck: number, status: string) => {
    if (isKeyCheck === 1) {
      if (status === "approved") {
        return <Tag color="green">已处理</Tag>;
      }
      return (
        <Tag color="red" icon={<WarningOutlined />}>
          重点核查
        </Tag>
      );
    }
    return <Tag color="green">正常</Tag>;
  };

  const attributeColumns = [
    {
      title: "属性名称",
      dataIndex: "attribute_label",
      key: "attribute_label",
      width: 120,
    },
    {
      title: "申报值(赋码时)",
      dataIndex: "declared_value",
      key: "declared_value",
      width: 150,
      render: (v: string, record: ReviewItem) => (
        <span style={{ fontWeight: 500 }}>
          {v} {record.unit}
        </span>
      ),
    },
    {
      title: "实测值(验收时)",
      key: "measured_value",
      width: 200,
      render: (_: any, record: ReviewItem) => {
        if (
          record.attribute_name === "structure_type" ||
          record.attribute_name === "usage_type"
        ) {
          const options =
            record.attribute_name === "structure_type"
              ? [
                  { value: "frame", label: "框架结构" },
                  { value: "shear_wall", label: "剪力墙结构" },
                  { value: "frame_shear", label: "框剪结构" },
                  { value: "steel", label: "钢结构" },
                  { value: "masonry", label: "砌体结构" },
                ]
              : [
                  { value: "residential", label: "住宅" },
                  { value: "commercial", label: "商业" },
                  { value: "industrial", label: "工业" },
                  { value: "public", label: "公共建筑" },
                ];
          return isEditable ? (
            <Select
              defaultValue={record.measured_value || undefined}
              onChange={(v) => handleItemChange(record, v)}
              style={{ width: "100%" }}
              placeholder="请选择实测值"
            >
              {options.map((opt) => (
                <Option key={opt.value} value={opt.value}>
                  {opt.label}
                </Option>
              ))}
            </Select>
          ) : (
            <span>
              {options.find((o) => o.value === record.measured_value)?.label ||
                record.measured_value ||
                "-"}
            </span>
          );
        }
        return isEditable ? (
          <InputNumber
            defaultValue={
              record.measured_value ? Number(record.measured_value) : undefined
            }
            onBlur={(e) => handleItemChange(record, e.target.value)}
            style={{ width: "100%" }}
            placeholder="请输入实测值"
            step={0.01}
          />
        ) : (
          <span>
            {record.measured_value || "-"} {record.unit}
          </span>
        );
      },
    },
    {
      title: "偏差值",
      key: "deviation",
      width: 120,
      render: (_: any, record: ReviewItem) => {
        if (!record.measured_value) return "-";
        const color = record.is_key_check === 1 ? "#ff4d4f" : "#52c41a";
        return (
          <span style={{ color, fontWeight: 500 }}>
            {(record.deviation ?? 0) > 0 ? "+" : ""}
            {(record.deviation ?? 0).toFixed(2)}
            {record.unit && (record.deviation_percent ?? 0) > 0
              ? ` (${(record.deviation_percent ?? 0).toFixed(2)}%)`
              : ""}
          </span>
        );
      },
    },
    {
      title: "阈值",
      key: "threshold",
      width: 100,
      render: (_: any, record: ReviewItem) => {
        const threshold = getThreshold(record.attribute_name);
        return threshold === 0 ? "不允许偏差" : `±${threshold}%`;
      },
    },
    {
      title: "状态",
      key: "status",
      width: 100,
      render: (_: any, record: ReviewItem) =>
        getKeyCheckTag(record.is_key_check, record.status),
    },
    {
      title: "说明",
      key: "remark",
      width: 200,
      render: (_: any, record: ReviewItem) => {
        if (!isEditable && !record.remark) return "-";
        if (!isEditable) return record.remark;

        return (
          <Input
            defaultValue={record.remark || undefined}
            placeholder={
              record.is_key_check === 1 ? "必填：请说明偏差原因" : "可填写说明"
            }
            onChange={(e) =>
              setRemarkMap((prev) => ({ ...prev, [record.id]: e.target.value }))
            }
          />
        );
      },
    },
  ];

  const apartmentColumns = [
    {
      title: "房号",
      dataIndex: "apartment_no",
      key: "apartment_no",
      width: 100,
    },
    {
      title: "楼层",
      dataIndex: "floor",
      key: "floor",
      width: 80,
    },
    {
      title: "申报套内面积(㎡)",
      dataIndex: "declared_area",
      key: "declared_area",
      width: 140,
      render: (v: number) => (
        <span style={{ fontWeight: 500 }}>{(v ?? 0).toFixed(2)}</span>
      ),
    },
    {
      title: "实测套内面积(㎡)",
      key: "measured_area",
      width: 160,
      render: (_: any, record: ApartmentReview) =>
        isEditable ? (
          <InputNumber
            defaultValue={record.measured_area ?? undefined}
            onBlur={(e) => handleApartmentChange(record, e.target.value)}
            style={{ width: "100%" }}
            placeholder="请输入实测面积"
            step={0.01}
            min={0}
          />
        ) : (
          <span>
            {record.measured_area != null
              ? (record.measured_area ?? 0).toFixed(2)
              : "-"}
          </span>
        ),
    },
    {
      title: "偏差",
      key: "deviation",
      width: 120,
      render: (_: any, record: ApartmentReview) => {
        if (!record.measured_area) return "-";
        const color = record.is_key_check === 1 ? "#ff4d4f" : "#52c41a";
        return (
          <span style={{ color, fontWeight: 500 }}>
            {(record.deviation ?? 0) > 0 ? "+" : ""}
            {(record.deviation ?? 0).toFixed(2)} (
            {(record.deviation_percent ?? 0).toFixed(2)}
            %)
          </span>
        );
      },
    },
    {
      title: "状态",
      key: "status",
      width: 100,
      render: (_: any, record: ApartmentReview) =>
        getKeyCheckTag(record.is_key_check, record.status),
    },
    {
      title: "说明",
      key: "remark",
      width: 180,
      render: (_: any, record: ApartmentReview) => {
        if (!isEditable && !record.remark) return "-";
        if (!isEditable) return record.remark;

        return (
          <Input
            defaultValue={record.remark || undefined}
            placeholder={
              record.is_key_check === 1 ? "必填：请说明偏差原因" : "可填写说明"
            }
            onChange={(e) =>
              setRemarkMap((prev) => ({ ...prev, [record.id]: e.target.value }))
            }
          />
        );
      },
    },
  ];

  if (!data) return <div>加载中...</div>;

  const keyIssueCount =
    (data.items || []).filter(
      (i) => i.is_key_check === 1 && i.status !== "approved",
    ).length +
    (data.apartments || []).filter(
      (a) => a.is_key_check === 1 && a.status !== "approved",
    ).length;
  const signedCount = (data.signatures || []).filter(
    (s) => s.status === "signed",
  ).length;
  const completedItems = (data.items || []).filter(
    (i) => i.measured_value,
  ).length;

  const tabItems = [
    {
      key: "attributes",
      label: "属性比对",
      children: (
        <>
          {keyIssueCount > 0 && isEditable && (
            <Alert
              message={`存在 ${keyIssueCount} 项重点核查项未处理，完成处理后才能提交复核`}
              type="warning"
              showIcon
              style={{ marginBottom: 16 }}
            />
          )}
          <Table
            columns={attributeColumns}
            dataSource={data.items || []}
            rowKey="id"
            pagination={false}
          />
        </>
      ),
    },
    data.record?.usage_type === "residential"
      ? {
          key: "apartments",
          label: `套型核对 (${(data.apartments || []).length}套)`,
          children: (
            <Table
              columns={apartmentColumns}
              dataSource={data.apartments || []}
              rowKey="id"
              pagination={{
                pageSize: 10,
                showSizeChanger: true,
                showTotal: (t) => `共 ${t} 套`,
              }}
            />
          ),
        }
      : null,
    {
      key: "signatures",
      label: `专业签署 (${signedCount}/${(data.signatures || []).length})`,
      children: (
        <Row gutter={16}>
          {(data.signatures || []).map((sig) => (
            <Col span={8} key={sig.id}>
              <Card
                title={`${sig.profession_label}专业`}
                size="small"
                extra={
                  sig.status === "signed" ? (
                    <Tag color="green" icon={<CheckCircleOutlined />}>
                      已签署
                    </Tag>
                  ) : sig.status === "rejected" ? (
                    <Tag color="red" icon={<ExclamationCircleOutlined />}>
                      需整改
                    </Tag>
                  ) : (
                    <Tag color="default" icon={<ClockCircleOutlined />}>
                      待签署
                    </Tag>
                  )
                }
              >
                <Descriptions column={1} size="small">
                  <Descriptions.Item label="签署人">
                    {sig.signer || "-"}
                  </Descriptions.Item>
                  <Descriptions.Item label="签署时间">
                    {sig.signed_at || "-"}
                  </Descriptions.Item>
                  <Descriptions.Item label="意见">
                    {sig.opinion || "-"}
                  </Descriptions.Item>
                </Descriptions>
                {isEditable && sig.status !== "signed" && (
                  <div style={{ marginTop: 12, textAlign: "right" }}>
                    <Space>
                      {sig.status === "rejected" && (
                        <Popconfirm
                          title="确定重新提交审查？"
                          onConfirm={() => handleRestart(reviewId!)}
                          okText="确定"
                          cancelText="取消"
                        >
                          <Button size="small" icon={<RedoOutlined />}>
                            重新审查
                          </Button>
                        </Popconfirm>
                      )}
                      <Button size="small" onClick={() => handleSign(sig)}>
                        签署意见
                      </Button>
                      {sig.status === "pending" && (
                        <Popconfirm
                          title="确定驳回？需要填写整改意见"
                          onConfirm={() => handleRejectSignature(sig)}
                          okText="确定"
                          cancelText="取消"
                        >
                          <Button size="small" danger>
                            驳回
                          </Button>
                        </Popconfirm>
                      )}
                    </Space>
                  </div>
                )}
              </Card>
            </Col>
          ))}
        </Row>
      ),
    },
    data.record.status === "rectifying" || rectTasks.length > 0
      ? {
          key: "rectification",
          label: (
            <span>
              <SafetyCertificateOutlined /> 整改闭环 ({rectTasks.length})
            </span>
          ),
          children: (
            <div>
              {releaseCheck && (
                <Alert
                  showIcon
                  type={releaseCheck.canRelease ? "success" : "warning"}
                  message={
                    releaseCheck.canRelease
                      ? "所有整改项均已通过，可放行继续多专业会签"
                      : releaseCheck.message
                  }
                  description={
                    releaseCheck.total > 0
                      ? `整改项 ${releaseCheck.total} 项，已通过 ${approvedTaskCount} 项，待处理 ${releaseCheck.pending} 项`
                      : undefined
                  }
                  style={{ marginBottom: 12 }}
                />
              )}

              {overdueTasks.length > 0 && (
                <Alert
                  showIcon
                  type="error"
                  icon={<WarningOutlined />}
                  message={`超期预警：有 ${overdueTasks.length} 项整改已超过整改期限未通过`}
                  description={overdueTasks
                    .map(
                      (t) =>
                        `${t.attribute_label}（${t.profession_label}）超期 ${t.days_overdue} 天`,
                    )
                    .join("；")}
                  style={{ marginBottom: 12 }}
                />
              )}

              <div
                style={{
                  marginBottom: 12,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Text type="secondary">
                  派单 → 整改方回填 → 核验（重新比对偏差）→ 通过则放行会签
                </Text>
                <Space>
                  <Button
                    icon={<ThunderboltOutlined />}
                    onClick={() => {
                      dispatchAllForm.resetFields();
                      setDispatchAllModalVisible(true);
                    }}
                    disabled={rectTasks.every((t) => t.status !== "pending")}
                  >
                    批量派单
                  </Button>
                  {data.record.status === "rectifying" && (
                    <Popconfirm
                      title="确定放行继续多专业会签？"
                      description="仅当所有整改项均通过核验后才可放行"
                      onConfirm={handleRestart}
                      okText="放行"
                      cancelText="取消"
                      disabled={!releaseCheck?.canRelease}
                    >
                      <Button
                        type="primary"
                        icon={<RedoOutlined />}
                        disabled={!releaseCheck?.canRelease}
                      >
                        放行会签
                      </Button>
                    </Popconfirm>
                  )}
                </Space>
              </div>

              <Table
                columns={rectificationColumns}
                dataSource={rectTasks}
                rowKey="id"
                pagination={false}
                scroll={{ x: 1200 }}
                size="small"
                rowClassName={(t) =>
                  t.overdue === 1 && t.status !== "approved"
                    ? "rect-overdue-row"
                    : ""
                }
              />
            </div>
          ),
        }
      : null,
    {
      key: "changelog",
      label: "变更记录",
      children: (
        <div>
          {changeLogs.length === 0 ? (
            <div
              style={{ textAlign: "center", padding: "40px 0", color: "#999" }}
            >
              暂无变更记录
            </div>
          ) : (
            <List
              dataSource={changeLogs}
              renderItem={(log) => (
                <List.Item key={log.id}>
                  <List.Item.Meta
                    title={
                      <Space>
                        <Text strong>{log.attribute_name_label}</Text>
                        <Tag color="orange">变更</Tag>
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          {log.changed_at}
                        </Text>
                      </Space>
                    }
                    description={
                      <div>
                        <div style={{ marginBottom: 4 }}>
                          <Text delete type="danger">
                            {log.old_value}
                          </Text>
                          <span style={{ margin: "0 8px" }}>→</span>
                          <Text strong type="success">
                            {log.new_value}
                          </Text>
                        </div>
                        {log.reason && (
                          <Text type="secondary">原因：{log.reason}</Text>
                        )}
                      </div>
                    }
                  />
                </List.Item>
              )}
            />
          )}
        </div>
      ),
    },
  ].filter(Boolean) as any[];

  return (
    <div>
      <div
        style={{
          marginBottom: 16,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <Space>
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate("/buildings")}
          >
            返回列表
          </Button>
          <Title level={4} style={{ margin: 0 }}>
            {data.record.project_name} - {data.record.building_no}
          </Title>
        </Space>
        <Space>
          {isEditable && (
            <>
              <Popconfirm
                title="确定标记为待整改？"
                description="标记后专业签署需重新进行"
                onConfirm={handleRectify}
                okText="确定"
                cancelText="取消"
              >
                <Button icon={<RollbackOutlined />}>待整改</Button>
              </Popconfirm>
              <Button
                type="primary"
                icon={<SendOutlined />}
                onClick={handleSubmit}
                disabled={
                  keyIssueCount > 0 ||
                  signedCount < (data.signatures || []).length ||
                  completedItems < (data.items || []).length
                }
              >
                提交复核
              </Button>
            </>
          )}
          {data.record.status === "rectifying" && (
            <Tooltip
              title={
                releaseCheck?.canRelease
                  ? "所有整改项已通过，可放行继续会签"
                  : "仍有整改项未通过，无法放行"
              }
            >
              <Button
                type="primary"
                icon={<RedoOutlined />}
                onClick={handleRestart}
                disabled={!releaseCheck?.canRelease}
              >
                放行会签
              </Button>
            </Tooltip>
          )}
          {data.record.status === "completed" && (
            <Tag
              color="success"
              icon={<CheckCircleOutlined />}
              style={{ fontSize: 14, padding: "4px 12px" }}
            >
              复核已通过，属性已更新
            </Tag>
          )}
        </Space>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <Steps items={getStatusSteps()} />
      </Card>

      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={6}>
          <Card size="small">
            <Statistic
              title="需复核属性"
              value={`${completedItems}/${(data.items || []).length}`}
              styles={{
                content: {
                  color:
                    completedItems === (data.items || []).length
                      ? "#52c41a"
                      : "#1890ff",
                },
              }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small">
            <Statistic
              title="重点核查项"
              value={keyIssueCount}
              styles={{
                content: { color: keyIssueCount > 0 ? "#ff4d4f" : "#52c41a" },
              }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small">
            <Statistic
              title="专业签署"
              value={`${signedCount}/${(data.signatures || []).length}`}
              styles={{
                content: {
                  color:
                    signedCount === (data.signatures || []).length
                      ? "#52c41a"
                      : "#fa8c16",
                },
              }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small">
            <Statistic
              title="开始日期"
              value={data.record.start_date || "-"}
              styles={{ content: { fontSize: 16 } }}
            />
          </Card>
        </Col>
      </Row>

      <Card>
        <Tabs items={tabItems} defaultActiveKey="attributes" />
      </Card>

      <Modal
        title={`${currentSignature?.profession_label}专业签署意见`}
        open={signModalVisible}
        onCancel={() => setSignModalVisible(false)}
        footer={null}
        width={500}
      >
        <Form form={signForm} layout="vertical" onFinish={handleSignSubmit}>
          <Form.Item
            name="signer"
            label="签署人"
            rules={[{ required: true, message: "请输入签署人姓名" }]}
          >
            <Input placeholder="请输入签署人姓名" />
          </Form.Item>
          <Form.Item
            name="opinion"
            label="签署意见"
            rules={[{ required: true, message: "请输入签署意见" }]}
          >
            <TextArea
              rows={4}
              placeholder="请填写本专业验收意见，如是否符合设计及规范要求等"
            />
          </Form.Item>
          <Form.Item style={{ marginBottom: 0, textAlign: "right" }}>
            <Space>
              <Button onClick={() => setSignModalVisible(false)}>取消</Button>
              <Button type="primary" htmlType="submit">
                确认签署
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <style>{`.rect-overdue-row td { background: #fff1f0 !important; }`}</style>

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
              <Button onClick={() => setDispatchModalVisible(false)}>
                取消
              </Button>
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
              <Button onClick={() => setBackfillModalVisible(false)}>
                取消
              </Button>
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

      <Modal
        title="批量派单"
        open={dispatchAllModalVisible}
        onCancel={() => setDispatchAllModalVisible(false)}
        footer={null}
        width={480}
      >
        <Alert
          type="info"
          showIcon
          message="将统一派单给同一责任单位，仅对待派单状态的任务生效"
          style={{ marginBottom: 12 }}
        />
        <Form
          form={dispatchAllForm}
          layout="vertical"
          onFinish={handleDispatchAllSubmit}
        >
          <Form.Item
            name="responsible_unit"
            label="责任单位"
            rules={[{ required: true, message: "请输入责任单位" }]}
          >
            <Input placeholder="如：总承包项目部" />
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
              <Button onClick={() => setDispatchAllModalVisible(false)}>
                取消
              </Button>
              <Button type="primary" htmlType="submit">
                确认批量派单
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Drawer
        title={
          <Space>
            <FileTextOutlined />
            <span>整改操作日志 - {currentTask?.attribute_label || ""}</span>
          </Space>
        }
        open={logDrawerVisible}
        onClose={() => setLogDrawerVisible(false)}
        width={520}
      >
        {currentTask && (
          <Descriptions size="small" column={1} style={{ marginBottom: 16 }}>
            <Descriptions.Item label="所属楼栋">
              {data?.building?.building_name || "-"}
            </Descriptions.Item>
            <Descriptions.Item label="所属专业">
              {currentTask.profession_label}
            </Descriptions.Item>
            <Descriptions.Item label="属性名称">
              {currentTask.attribute_label}
            </Descriptions.Item>
            <Descriptions.Item label="当前状态">
              {getRectStatusTag(currentTask)}
            </Descriptions.Item>
            <Descriptions.Item label="当前轮次">
              第 {currentTask.round} 轮
            </Descriptions.Item>
          </Descriptions>
        )}
        <Divider style={{ margin: "8px 0 16px" }} />
        {rectLogs.length === 0 ? (
          <Empty description="暂无操作日志" />
        ) : (
          <List
            loading={logLoading}
            dataSource={rectLogs}
            renderItem={(log) => (
              <List.Item key={log.id}>
                <List.Item.Meta
                  avatar={
                    <div
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: "50%",
                        background: "#1890ff",
                        marginTop: 8,
                      }}
                    />
                  }
                  title={
                    <Space>
                      <Tag color="blue">{log.action_label}</Tag>
                      {log.operator && (
                        <Text type="secondary">{log.operator}</Text>
                      )}
                    </Space>
                  }
                  description={
                    <div>
                      <div style={{ marginBottom: 4 }}>
                        {log.remark && (
                          <Text type="secondary">备注：{log.remark}</Text>
                        )}
                        {log.old_status && log.new_status && (
                          <Text type="secondary">
                            状态变更：{log.old_status} → {log.new_status}
                          </Text>
                        )}
                      </div>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {dayjs(log.created_at).format("YYYY-MM-DD HH:mm:ss")}
                      </Text>
                    </div>
                  }
                />
              </List.Item>
            )}
          />
        )}
      </Drawer>
    </div>
  );
};

export default ReviewDetail;
