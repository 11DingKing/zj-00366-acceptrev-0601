import { useState, useEffect } from "react";
import {
  Table,
  Button,
  Input,
  Select,
  Tag,
  Space,
  Modal,
  Form,
  InputNumber,
  message,
  Popconfirm,
  Card,
  Statistic,
  Row,
  Col,
} from "antd";
import {
  PlusOutlined,
  SearchOutlined,
  EditOutlined,
  DeleteOutlined,
  PlayCircleOutlined,
  EyeOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { buildingApi, statsApi } from "../services/api";
import type {
  Building,
  EnumOptionsResponse,
  StatsOverviewResponse,
} from "../types";

const { Option } = Select;

const BuildingList = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<Building[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [keyword, setKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [usageFilter, setUsageFilter] = useState<string | undefined>();
  const [enums, setEnums] = useState<EnumOptionsResponse | null>(null);
  const [stats, setStats] = useState<StatsOverviewResponse | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingBuilding, setEditingBuilding] = useState<Building | null>(null);
  const [form] = Form.useForm();

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = (await buildingApi.getList({
        status: statusFilter,
        usage_type: usageFilter,
        keyword,
        page,
        pageSize,
      })) as any;
      setData(res.list);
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

  const fetchStats = async () => {
    try {
      const res = (await statsApi.getOverview()) as StatsOverviewResponse;
      setStats(res);
    } catch (error: any) {
      message.error(error.message);
    }
  };

  useEffect(() => {
    fetchEnums();
    fetchStats();
  }, []);

  useEffect(() => {
    fetchData();
  }, [page, pageSize, statusFilter, usageFilter, keyword]);

  const handleSearch = () => {
    setPage(1);
    fetchData();
  };

  const handleReset = () => {
    setKeyword("");
    setStatusFilter(undefined);
    setUsageFilter(undefined);
    setPage(1);
  };

  const handleAdd = () => {
    setEditingBuilding(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (record: Building) => {
    setEditingBuilding(record);
    form.setFieldsValue({
      ...record,
      floors: record.floors_above,
    });
    setModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await buildingApi.delete(id);
      message.success("删除成功");
      fetchData();
      fetchStats();
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const handleSubmit = async (values: any) => {
    try {
      if (editingBuilding) {
        await buildingApi.update(editingBuilding.id, {
          ...values,
          floors_above: values.floors,
        });
        message.success("更新成功");
      } else {
        await buildingApi.create({
          ...values,
          floors_above: values.floors,
        });
        message.success("创建成功");
      }
      setModalVisible(false);
      fetchData();
      fetchStats();
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const handleStartReview = async (record: Building) => {
    try {
      const res = await fetch(`/api/review/start/${record.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json();
      if (res.ok) {
        message.success("复核已开始");
        navigate(`/review/${data.id}`);
      } else {
        message.error(data.error);
      }
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const handleViewReview = async (record: Building) => {
    try {
      const res = (await buildingApi.getDetail(record.id)) as any;
      if (res.latestReview) {
        navigate(`/review/${res.latestReview.id}`);
      } else {
        message.warning("该楼栋暂无复核记录");
      }
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const columns = [
    {
      title: "项目名称",
      dataIndex: "project_name",
      key: "project_name",
      width: 200,
      render: (text: string, record: Building) => (
        <div>
          <div style={{ fontWeight: 500 }}>{text}</div>
          <div style={{ color: "#999", fontSize: 12 }}>
            {record.building_no}
          </div>
        </div>
      ),
    },
    {
      title: "赋码编号",
      dataIndex: "assign_code",
      key: "assign_code",
      width: 140,
    },
    {
      title: "用途",
      dataIndex: "usage_type_label",
      key: "usage_type_label",
      width: 100,
    },
    {
      title: "结构类型",
      dataIndex: "structure_type_label",
      key: "structure_type_label",
      width: 120,
    },
    {
      title: "建筑面积(㎡)",
      dataIndex: "area",
      key: "area",
      width: 120,
      render: (v: number) => v?.toFixed(2),
    },
    {
      title: "高度(m)",
      dataIndex: "height",
      key: "height",
      width: 100,
      render: (v: number) => v?.toFixed(2),
    },
    {
      title: "层数(地上/地下)",
      key: "floors",
      width: 120,
      render: (_: any, record: Building) =>
        `${record.floors_above}/${record.floors_below}`,
    },
    {
      title: "状态",
      dataIndex: "status_label",
      key: "status",
      width: 100,
      render: (text: string, record: Building) => (
        <Tag color={record.status_color}>{text}</Tag>
      ),
    },
    {
      title: "操作",
      key: "action",
      width: 220,
      fixed: "right",
      render: (_: any, record: Building) => (
        <Space size="small">
          {record.status === "pending" && (
            <Button
              type="primary"
              size="small"
              icon={<PlayCircleOutlined />}
              onClick={() => handleStartReview(record)}
            >
              开始复核
            </Button>
          )}
          {(record.status === "reviewing" ||
            record.status === "rectifying" ||
            record.status === "passed") && (
            <Button
              size="small"
              icon={<EyeOutlined />}
              onClick={() => handleViewReview(record)}
            >
              查看复核
            </Button>
          )}
          {record.status !== "passed" && (
            <>
              <Button
                size="small"
                icon={<EditOutlined />}
                onClick={() => handleEdit(record)}
              >
                编辑
              </Button>
              <Popconfirm
                title="确定删除该楼栋？"
                onConfirm={() => handleDelete(record.id)}
                okText="确定"
                cancelText="取消"
              >
                <Button size="small" danger icon={<DeleteOutlined />}>
                  删除
                </Button>
              </Popconfirm>
            </>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div>
      {stats && (
        <Row gutter={16} style={{ marginBottom: 24 }}>
          <Col span={6}>
            <Card>
              <Statistic
                title="楼栋总数"
                value={stats.totalBuildings}
                styles={{ content: { color: "#1890ff" } }}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic
                title="已完成复核"
                value={stats.totalReviewed}
                styles={{ content: { color: "#52c41a" } }}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic
                title="属性变更次数"
                value={stats.totalChanges}
                styles={{ content: { color: "#fa8c16" } }}
              />
            </Card>
          </Col>
          <Col span={6}>
            <Card>
              <Statistic
                title="属性变更率"
                value={stats.changeRate}
                suffix="%"
                styles={{ content: { color: "#eb2f96" } }}
              />
            </Card>
          </Col>
        </Row>
      )}

      {stats && (
        <Row gutter={16} style={{ marginBottom: 24 }}>
          {stats.statusDistribution.map((item) => (
            <Col span={6} key={item.status}>
              <Card size="small">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <span style={{ color: "#666" }}>{item.label}</span>
                  <span style={{ fontSize: 20, fontWeight: 600 }}>
                    {item.count}
                  </span>
                </div>
              </Card>
            </Col>
          ))}
        </Row>
      )}

      <Card style={{ marginBottom: 16 }}>
        <Space wrap>
          <Input
            placeholder="搜索项目名称/楼栋号/赋码"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            style={{ width: 240 }}
            onPressEnter={handleSearch}
            prefix={<SearchOutlined />}
          />
          <Select
            placeholder="按状态筛选"
            value={statusFilter}
            onChange={setStatusFilter}
            style={{ width: 140 }}
            allowClear
          >
            {enums?.status.map((item) => (
              <Option key={item.value} value={item.value}>
                {item.label}
              </Option>
            ))}
          </Select>
          <Select
            placeholder="按用途筛选"
            value={usageFilter}
            onChange={setUsageFilter}
            style={{ width: 140 }}
            allowClear
          >
            {enums?.usage_type.map((item) => (
              <Option key={item.value} value={item.value}>
                {item.label}
              </Option>
            ))}
          </Select>
          <Button type="primary" onClick={handleSearch}>
            查询
          </Button>
          <Button onClick={handleReset}>重置</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            新增楼栋
          </Button>
        </Space>
      </Card>

      <Table
        loading={loading}
        columns={columns}
        dataSource={data}
        rowKey="id"
        scroll={{ x: 1200 }}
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

      <Modal
        title={editingBuilding ? "编辑楼栋" : "新增楼栋"}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={null}
        width={600}
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="project_name"
                label="项目名称"
                rules={[{ required: true, message: "请输入项目名称" }]}
              >
                <Input placeholder="请输入项目名称" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="building_no"
                label="楼栋号"
                rules={[{ required: true, message: "请输入楼栋号" }]}
              >
                <Input placeholder="如：1号楼" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item
            name="address"
            label="地址"
            rules={[{ required: true, message: "请输入地址" }]}
          >
            <Input placeholder="请输入详细地址" />
          </Form.Item>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="usage_type"
                label="建筑用途"
                rules={[{ required: true, message: "请选择用途" }]}
              >
                <Select placeholder="请选择">
                  {enums?.usage_type.map((item) => (
                    <Option key={item.value} value={item.value}>
                      {item.label}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="structure_type"
                label="结构类型"
                rules={[{ required: true, message: "请选择结构类型" }]}
              >
                <Select placeholder="请选择">
                  {enums?.structure_type.map((item) => (
                    <Option key={item.value} value={item.value}>
                      {item.label}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item
                name="area"
                label="建筑面积(㎡)"
                rules={[{ required: true, message: "请输入建筑面积" }]}
              >
                <InputNumber
                  style={{ width: "100%" }}
                  min={0}
                  step={0.01}
                  placeholder="请输入"
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="height"
                label="建筑高度(m)"
                rules={[{ required: true, message: "请输入建筑高度" }]}
              >
                <InputNumber
                  style={{ width: "100%" }}
                  min={0}
                  step={0.01}
                  placeholder="请输入"
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="floors"
                label="地上层数"
                rules={[{ required: true, message: "请输入地上层数" }]}
              >
                <InputNumber
                  style={{ width: "100%" }}
                  min={1}
                  placeholder="请输入"
                />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="floors_below"
                label="地下层数"
                initialValue={0}
                rules={[{ required: true, message: "请输入地下层数" }]}
              >
                <InputNumber
                  style={{ width: "100%" }}
                  min={0}
                  placeholder="请输入"
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="apartment_count"
                label="套数(住宅必填)"
                initialValue={0}
              >
                <InputNumber
                  style={{ width: "100%" }}
                  min={0}
                  placeholder="住宅项目请填写"
                />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="assign_code"
                label="赋码编号"
                rules={[{ required: true, message: "请输入赋码编号" }]}
              >
                <Input placeholder="请输入赋码编号" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="assign_date"
                label="赋码日期"
                rules={[{ required: true, message: "请选择赋码日期" }]}
              >
                <Input type="date" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item style={{ marginBottom: 0, textAlign: "right" }}>
            <Space>
              <Button onClick={() => setModalVisible(false)}>取消</Button>
              <Button type="primary" htmlType="submit">
                保存
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default BuildingList;
