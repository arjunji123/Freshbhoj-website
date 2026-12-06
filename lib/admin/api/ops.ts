// Typed wrappers for /admin/ops (service areas + delivery partners).
import { adminDelete, adminGet, adminPatch, adminPost, type Paged, type QueryParams } from "../adminApi";

export interface ServiceArea {
  id: string;
  city: string;
  state: string;
  locality: string;
  pincode: string;
  latitude: number | null;
  longitude: number | null;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
}
export type AreaList = Paged<ServiceArea> & { cities: Array<{ city: string; count: number }> };

export interface DeliveryPartner {
  id: string;
  name: string;
  phone: string;
  photoUrl: string | null;
  vehicleNumber: string | null;
  isActive: boolean;
  createdAt: string;
  ordersCount: number;
}

export const areasApi = {
  list: (q: QueryParams, signal?: AbortSignal) => adminGet<AreaList>("/admin/ops/areas", q, { signal }),
  create: (dto: Record<string, unknown>) => adminPost<ServiceArea>("/admin/ops/areas", dto),
  update: (id: string, dto: Record<string, unknown>) => adminPatch<ServiceArea>(`/admin/ops/areas/${id}`, dto),
  remove: (id: string) => adminDelete(`/admin/ops/areas/${id}`),
};

export const partnersApi = {
  list: (q: QueryParams, signal?: AbortSignal) => adminGet<Paged<DeliveryPartner>>("/admin/ops/delivery-partners", q, { signal }),
  create: (dto: Record<string, unknown>) => adminPost<DeliveryPartner>("/admin/ops/delivery-partners", dto),
  update: (id: string, dto: Record<string, unknown>) => adminPatch<DeliveryPartner>(`/admin/ops/delivery-partners/${id}`, dto),
  remove: (id: string) => adminDelete(`/admin/ops/delivery-partners/${id}`),
  assign: (orderId: string, partnerId: string | null) => adminPost(`/admin/ops/delivery-partners/assign/${orderId}`, { partnerId }),
};
