import { Layout, Menu, theme, Badge } from 'antd';
import { useState, useEffect } from 'react';
import {
  HomeOutlined,
  BarChartOutlined,
  SettingOutlined,
  ToolOutlined,
  WarningOutlined
} from '@ant-design/icons';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { rectificationApi } from '../services/api';

const { Header, Sider, Content } = Layout;

const MainLayout = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [overdueCount, setOverdueCount] = useState(0);
  const navigate = useNavigate();
  const location = useLocation();
  const {
    token: { colorBgContainer, borderRadiusLG }
  } = theme.useToken();

  const fetchOverdueCount = async () => {
    try {
      const res = await rectificationApi.getOverdue();
      setOverdueCount(res.total || 0);
    } catch (e) {
      setOverdueCount(0);
    }
  };

  useEffect(() => {
    fetchOverdueCount();
    const timer = setInterval(fetchOverdueCount, 60000);
    return () => clearInterval(timer);
  }, []);

  const menuItems = [
    {
      key: '/buildings',
      icon: <HomeOutlined />,
      label: '楼栋管理'
    },
    {
      key: '/rectification',
      icon: <ToolOutlined />,
      label: overdueCount > 0 ? (
        <Badge count={overdueCount} size="small" offset={[10, 0]}>
          <span>整改管理</span>
        </Badge>
      ) : '整改管理'
    },
    {
      key: '/statistics',
      icon: <BarChartOutlined />,
      label: '统计报表'
    }
  ];

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        style={{ background: '#001529' }}
      >
        <div style={{
          height: 64,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'white',
          fontSize: collapsed ? 14 : 18,
          fontWeight: 'bold'
        }}>
          {collapsed ? '验收' : '竣工验收复核系统'}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>
      <Layout>
        <Header style={{
          padding: '0 24px',
          background: colorBgContainer,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid #f0f0f0'
        }}>
          <div style={{ fontSize: 18, fontWeight: 600 }}>
            {location.pathname === '/buildings' && '楼栋列表'}
            {location.pathname.startsWith('/review/') && '复核详情'}
            {location.pathname === '/rectification' && '整改管理'}
            {location.pathname === '/statistics' && '统计报表'}
          </div>
          <div style={{ color: '#666', display: 'flex', alignItems: 'center', gap: 16 }}>
            {overdueCount > 0 && (
              <Badge count={overdueCount} size="small" offset={[0, 0]}>
                <WarningOutlined style={{ color: '#ff4d4f', fontSize: 18, cursor: 'pointer' }} onClick={() => navigate('/rectification')} />
              </Badge>
            )}
            <SettingOutlined style={{ marginRight: 8 }} />
            系统设置
          </div>
        </Header>
        <Content style={{
          margin: '24px',
          padding: 24,
          background: colorBgContainer,
          borderRadius: borderRadiusLG,
          minHeight: 280
        }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
};

export default MainLayout;
