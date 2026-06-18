import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 10000
});

api.interceptors.response.use(
  response => response.data,
  error => {
    const message = error.response?.data?.error || error.message || '请求失败';
    return Promise.reject(new Error(message));
  }
);

export const buildingApi = {
  getList: (params: {
    status?: string;
    usage_type?: string;
    keyword?: string;
    page?: number;
    pageSize?: number;
  }) => api.get('/buildings', { params }),

  getDetail: (id: string) => api.get(`/buildings/${id}`),

  create: (data: any) => api.post('/buildings', data),

  update: (id: string, data: any) => api.put(`/buildings/${id}`, data),

  delete: (id: string) => api.delete(`/buildings/${id}`),

  getEnums: () => api.get('/buildings/options/enums')
};

export const reviewApi = {
  start: (buildingId: string) => api.post(`/review/start/${buildingId}`),

  getDetail: (reviewId: string) => api.get(`/review/${reviewId}`),

  getByBuilding: (buildingId: string) => api.get(`/review/building/${buildingId}/latest`),

  updateItem: (itemId: string, data: { measured_value: string; remark?: string }) =>
    api.put(`/review/item/${itemId}`, data),

  updateApartment: (aptId: string, data: { measured_area: string; remark?: string }) =>
    api.put(`/review/apartment/${aptId}`, data),

  sign: (signatureId: string, data: { signer: string; opinion: string; status: string }) =>
    api.post(`/review/signature/${signatureId}`, data),

  submit: (reviewId: string) => api.post(`/review/submit/${reviewId}`),

  rectify: (reviewId: string) => api.post(`/review/rectify/${reviewId}`),

  restart: (reviewId: string) => api.post(`/review/restart/${reviewId}`)
};

export const statsApi = {
  getOverview: () => api.get('/statistics/overview'),

  getDeviation: (params?: {
    usage_type?: string;
    start_date?: string;
    end_date?: string;
  }) => api.get('/statistics/deviation', { params }),

  getBuildingsWithChanges: (params?: {
    usage_type?: string;
    page?: number;
    pageSize?: number;
  }) => api.get('/statistics/buildings-with-changes', { params })
};

export const settingsApi = {
  getThresholds: () => api.get('/settings/deviation-thresholds'),

  updateThreshold: (id: string, data: { deviation_threshold: number; description?: string }) =>
    api.put(`/settings/deviation-thresholds/${id}`, data),

  getProfessions: () => api.get('/settings/professions'),

  getChangeLog: (buildingId: string) => api.get(`/settings/change-log/${buildingId}`)
};

export default api;
