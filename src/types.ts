export type TaskType = 'ສ້ອມແປງ' | 'ປ່ຽນຖ່າຍ' | 'ທາສີ' | 'ອື່ນໆ';
export type MaintenanceStatus = 'ກຳລັງດຳເນີນການ' | 'ສຳເລັດແລ້ວ' | 'ຍົກເລີກ';

export interface MaintenanceRecord {
  id: string;
  location: string;
  taskType: TaskType;
  customTaskType?: string;
  startDate: string; // ISO string
  endDate?: string; // ISO string
  responsiblePerson: string;
  photoBefore?: string; // Data URL or URL
  photoAfter?: string; // Data URL or URL
  status: MaintenanceStatus;
  userId: string;
  createdAt: string;
  updatedAt: string;
}

export interface MaintenanceFilter {
  month?: number;
  year?: number;
  taskType?: TaskType | 'All';
  responsiblePerson?: string;
}
