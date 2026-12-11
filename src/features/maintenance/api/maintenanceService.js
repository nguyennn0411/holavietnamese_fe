import axiosClient from '@/shared/api/axiosClient';

export async function getMaintenanceStatus() {
  const response = await axiosClient.get('/api/system/maintenance');
  return response?.result ?? response;
}
