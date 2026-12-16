export interface CourseCatalogSeed {
  educationType: string;
  name: string;
  label: string;
}

export interface CourseCatalogItem extends CourseCatalogSeed {
  id: string;
  sortOrder: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export const COURSE_CATALOG: CourseCatalogSeed[] = [
  { educationType: 'Trung cấp', name: 'Quản trị mạng máy tính', label: 'TC – Quản trị mạng máy tính' },
  { educationType: 'Trung cấp', name: 'Kế toán doanh nghiệp', label: 'TC – Kế toán doanh nghiệp' },
  { educationType: 'Trung cấp', name: 'Kỹ thuật chế biến món ăn', label: 'TC – Kỹ thuật chế biến món ăn' },
  { educationType: 'Trung cấp', name: 'Hướng dẫn du lịch', label: 'TC – Hướng dẫn du lịch' },
  { educationType: 'Trung cấp', name: 'Quản trị khách sạn', label: 'TC – Quản trị khách sạn' },
  {
    educationType: 'Trung cấp',
    name: 'Quản trị dịch vụ giải trí thể thao',
    label: 'TC – Quản trị dịch vụ giải trí thể thao',
  },
  { educationType: 'Sơ cấp / ngắn hạn', name: 'Bếp Âu–Á', label: 'SC/NH – Bếp Âu–Á' },
  { educationType: 'Sơ cấp / ngắn hạn', name: 'Bếp Hoa', label: 'SC/NH – Bếp Hoa' },
  { educationType: 'Sơ cấp / ngắn hạn', name: 'Bếp Nhật', label: 'SC/NH – Bếp Nhật' },
  { educationType: 'Sơ cấp / ngắn hạn', name: 'Bếp Chay', label: 'SC/NH – Bếp Chay' },
  { educationType: 'Sơ cấp / ngắn hạn', name: 'Bếp Việt Nam', label: 'SC/NH – Bếp Việt Nam' },
  { educationType: 'Sơ cấp / ngắn hạn', name: 'Bếp Quốc tế', label: 'SC/NH – Bếp Quốc tế' },
  { educationType: 'Sơ cấp / ngắn hạn', name: 'Bếp Căn-tin', label: 'SC/NH – Bếp Căn-tin' },
  { educationType: 'Sơ cấp / ngắn hạn', name: 'Quản lí bếp nhà hàng', label: 'SC/NH – Quản lí bếp nhà hàng' },
  {
    educationType: 'Sơ cấp / ngắn hạn',
    name: 'Kĩ thuật cắt tỉa rau, củ, quả',
    label: 'SC/NH – Kĩ thuật cắt tỉa rau, củ, quả',
  },
  {
    educationType: 'Sơ cấp / ngắn hạn',
    name: 'Nghệ thuật trang trí món ăn',
    label: 'SC/NH – Nghệ thuật trang trí món ăn',
  },
  { educationType: 'Sơ cấp / ngắn hạn', name: 'Bartender', label: 'SC/NH – Bartender' },
  { educationType: 'Sơ cấp / ngắn hạn', name: 'Pha chế tổng hợp', label: 'SC/NH – Pha chế tổng hợp' },
  { educationType: 'Sơ cấp / ngắn hạn', name: 'Chuyên gia pha chế', label: 'SC/NH – Chuyên gia pha chế' },
  { educationType: 'Sơ cấp / ngắn hạn', name: 'Bánh Âu căn bản', label: 'SC/NH – Bánh Âu căn bản' },
  { educationType: 'Sơ cấp / ngắn hạn', name: 'Bánh Âu nâng cao', label: 'SC/NH – Bánh Âu nâng cao' },
  { educationType: 'Sơ cấp / ngắn hạn', name: 'Chuyên gia bánh Âu', label: 'SC/NH – Chuyên gia bánh Âu' },
  {
    educationType: 'Sơ cấp / ngắn hạn',
    name: 'Bánh nướng tổng hợp',
    label: 'SC/NH – Bánh nướng tổng hợp',
  },
  {
    educationType: 'Sơ cấp / ngắn hạn',
    name: 'Bánh nướng nâng cao',
    label: 'SC/NH – Bánh nướng nâng cao',
  },
  {
    educationType: 'Sơ cấp / ngắn hạn',
    name: 'Chuyên gia bánh nướng',
    label: 'SC/NH – Chuyên gia bánh nướng',
  },
  { educationType: 'Sơ cấp / ngắn hạn', name: 'Bánh kem', label: 'SC/NH – Bánh kem' },
  { educationType: 'Sơ cấp / ngắn hạn', name: 'Quản lí nhà hàng', label: 'SC/NH – Quản lí nhà hàng' },
  {
    educationType: 'Sơ cấp / ngắn hạn',
    name: 'Quản lí khách sạn và resort',
    label: 'SC/NH – Quản lí khách sạn và resort',
  },
  {
    educationType: 'Sơ cấp / ngắn hạn',
    name: 'Nghiệp vụ lễ tân khách sạn',
    label: 'SC/NH – Nghiệp vụ lễ tân khách sạn',
  },
  {
    educationType: 'Sơ cấp / ngắn hạn',
    name: 'Nghiệp vụ phục vụ phòng',
    label: 'SC/NH – Nghiệp vụ phục vụ phòng',
  },
  {
    educationType: 'Sơ cấp / ngắn hạn',
    name: 'Nghiệp vụ phục vụ bàn nhà hàng',
    label: 'SC/NH – Nghiệp vụ phục vụ bàn nhà hàng',
  },
  {
    educationType: 'Sơ cấp / ngắn hạn',
    name: 'Quản trị kinh doanh ẩm thực',
    label: 'SC/NH – Quản trị kinh doanh ẩm thực',
  },
  {
    educationType: 'Sơ cấp / ngắn hạn',
    name: 'Quản lí yến tiệc và hội nghị',
    label: 'SC/NH – Quản lí yến tiệc và hội nghị',
  },
  {
    educationType: 'Sơ cấp / ngắn hạn',
    name: 'Tổ chức lễ hội và sự kiện',
    label: 'SC/NH – Tổ chức lễ hội và sự kiện',
  },
  {
    educationType: 'Sơ cấp / ngắn hạn',
    name: 'Kĩ năng quan hệ công chúng',
    label: 'SC/NH – Kĩ năng quan hệ công chúng',
  },
  {
    educationType: 'Sơ cấp / ngắn hạn',
    name: 'Quản lí bếp ăn nhà trường',
    label: 'QUẢN LÍ BẾP ĂN NHÀ TRƯỜNG',
  },
  { educationType: 'Doanh nghiệp', name: 'Doanh nghiệp', label: 'DOANH NGHIỆP' },
];

export const COURSE_OPTIONS = COURSE_CATALOG.map((course) => course.label);
