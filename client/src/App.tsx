import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider, App as AntdApp } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import MainLayout from './layouts/MainLayout';
import BuildingList from './pages/BuildingList';
import ReviewDetail from './pages/ReviewDetail';
import Statistics from './pages/Statistics';
import RectificationList from './pages/RectificationList';

function App() {
  return (
    <ConfigProvider locale={zhCN} theme={{
      token: {
        colorPrimary: '#1890ff',
        borderRadius: 6
      }
    }}>
      <AntdApp>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<MainLayout />}>
              <Route index element={<Navigate to="/buildings" replace />} />
              <Route path="buildings" element={<BuildingList />} />
              <Route path="review/:reviewId" element={<ReviewDetail />} />
              <Route path="rectification" element={<RectificationList />} />
              <Route path="statistics" element={<Statistics />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AntdApp>
    </ConfigProvider>
  );
}

export default App;
