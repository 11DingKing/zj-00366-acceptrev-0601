import { Layout, Menu, theme } from 'antd';
import { useState } from 'react';
import {
  HomeOutlined,
  BarChartOutlined,
  SettingOutlined
} from '@ant-design/icons';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';

const { Header, Sider, Content } = Layout;

const MainLayout = () => {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const {
    token: { colorBgContainer, borderRadiusLG }
  } = theme.useToken();

  const menuItems = [
    {
      key: '/buildings',
      icon: <HomeOutlined />,
      label: '楼栋管理'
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
            {location.pathname === '/statistics' && '统计报表'}
          </div>
          <div style={{ color: '#666' }}>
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
