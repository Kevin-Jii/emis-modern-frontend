import {
  listAllAppointments,
  requestAesthetic,
  type AestheticApiContext,
  type AestheticAppointment,
  type AestheticPermissions,
  type Money,
  type PageQuery,
  type PageResult
} from './aesthetic-api';

type WirePage<T> = Partial<PageResult<T>> & {rows?: T[]; pageNum?: number};

const EMPTY_PERMISSIONS: AestheticPermissions = {
  query: false,
  create: false,
  update: false,
  delete: false,
  export: false,
  import: false,
  approve: false
};

function normalizePage<T>(wire: WirePage<T> | undefined, query: PageQuery): PageResult<T> {
  return {
    items: Array.isArray(wire?.items) ? wire.items : Array.isArray(wire?.rows) ? wire.rows : [],
    total: Number(wire?.total || 0),
    page: Number(wire?.page || wire?.pageNum || query.page),
    pageSize: Number(wire?.pageSize || query.pageSize),
    permissions: {...EMPTY_PERMISSIONS, ...wire?.permissions}
  };
}

async function listResource<T>(context: AestheticApiContext, path: string, query: PageQuery) {
  const wire = await requestAesthetic<WirePage<T>>(context, path, {query});
  return normalizePage(wire, query);
}

async function listAllResource<T>(context: AestheticApiContext, path: string, query: Record<string, unknown>) {
  const pageSize = 100;
  let page = 1;
  let result = await listResource<T>(context, path, {...query, page, pageSize});
  const items = [...result.items];
  while (items.length < result.total && result.items.length > 0) {
    page += 1;
    result = await listResource<T>(context, path, {...query, page, pageSize});
    items.push(...result.items);
  }
  return {...result, items, page: 1, pageSize};
}

function versionHeaders(version: number) {
  return {'If-Match': `"${version}"`};
}

export type CustomerDetail = {
  customerId: number;
  projectId: number;
  customerNo: string;
  mpiPatientId?: string;
  fullName: string;
  preferredName?: string;
  mobile?: string;
  wechatId?: string;
  gender?: string;
  birthDate?: string;
  source?: string;
  allergyNotes?: string;
  status: string;
  version: number;
  createdAt: string;
  updatedAt: string;
};

export type CustomerDetailInput = {
  customerNo: string;
  mpiPatientId?: string;
  fullName: string;
  preferredName?: string;
  mobile?: string;
  wechatId?: string;
  gender?: string;
  birthDate?: string;
  source?: string;
  allergyNotes?: string;
  status: string;
  version: number;
};

export function getCustomerDetail(context: AestheticApiContext, customerId: number) {
  return requestAesthetic<CustomerDetail>(context, `/customers/${customerId}`);
}

export function updateCustomerDetail(context: AestheticApiContext, customerId: number, input: CustomerDetailInput) {
  return requestAesthetic<CustomerDetail>(context, `/customers/${customerId}`, {
    method: 'PUT',
    headers: versionHeaders(input.version),
    body: input
  });
}

export type AppointmentTransition = {
  appointmentId: number;
  appointmentNo: string;
  customerId: number;
  scheduledStart: string;
  scheduledEnd: string;
  status: string;
  version: number;
};

export function transitionAppointment(context: AestheticApiContext, appointmentId: number, version: number, status: string) {
  return requestAesthetic<AppointmentTransition>(context, `/appointments/${appointmentId}/transitions`, {
    method: 'POST',
    headers: versionHeaders(version),
    body: {status}
  });
}

export type ResourceOption = {
  resourceId: number;
  resourceCode: string;
  type: 'STAFF' | 'ROOM' | 'EQUIPMENT';
  name: string;
  slotMinutes: number;
  externalUserId?: number;
  departmentId?: number;
  aestheticStoreId?: number;
  status: string;
  version: number;
};

export type WorkSchedule = {
  workScheduleId: number;
  resourceId: number;
  aestheticStoreId?: number;
  shiftDefinitionId?: number;
  employeeScheduleId?: number;
  scheduleDate: string;
  startTime: string;
  endTime: string;
  capacity: number;
  status: string;
  version: number;
};

export type WorkScheduleInput = {
  resourceId: number;
  aestheticStoreId?: number;
  shiftDefinitionId?: number;
  employeeScheduleId?: number;
  scheduleDate: string;
  startTime: string;
  endTime: string;
  capacity: number;
};

export function listResourceOptions(context: AestheticApiContext, query: PageQuery) {
  return listResource<ResourceOption>(context, '/resources', query);
}

export function listAllResourceOptions(context: AestheticApiContext, query: Record<string, unknown> = {}) {
  return listAllResource<ResourceOption>(context, '/resources', query);
}

export function listWorkSchedules(context: AestheticApiContext, query: PageQuery) {
  return listResource<WorkSchedule>(context, '/work-schedules', query);
}

export function listAllWorkSchedules(context: AestheticApiContext, query: Record<string, unknown> = {}) {
  return listAllResource<WorkSchedule>(context, '/work-schedules', query);
}

export function createWorkSchedule(context: AestheticApiContext, input: WorkScheduleInput) {
  return requestAesthetic<WorkSchedule>(context, '/work-schedules', {method: 'POST', body: input});
}

export function scheduleCovers(schedule: WorkSchedule, startAt: string, endAt: string) {
  const date = startAt.slice(0, 10);
  const startTime = startAt.slice(11, 19);
  const endTime = endAt.slice(11, 19);
  return schedule.status === 'AVAILABLE'
    && schedule.scheduleDate === date
    && schedule.startTime.slice(0, 8) <= startTime
    && schedule.endTime.slice(0, 8) >= endTime;
}

export type PackageItemInput = {
  catalogItemId: number;
  quantity: number;
  unitPrice: Money;
};

export type PackageRecord = {
  packageId: number;
  projectId?: number;
  packageCode: string;
  name: string;
  price: Money;
  status: string;
  version: number;
  items: PackageItemInput[];
  createdAt?: string;
};

export type PackageInput = {
  packageCode: string;
  name: string;
  price: Money;
  status: string;
  items: PackageItemInput[];
};

export type CatalogOption = {
  catalogItemId: number;
  itemCode: string;
  name: string;
  category?: string;
  price: Money;
  status: string;
  version: number;
};

export function listPackageRecords(context: AestheticApiContext, query: PageQuery) {
  return listResource<PackageRecord>(context, '/packages', query);
}

export function listCatalogOptions(context: AestheticApiContext, query: PageQuery) {
  return listResource<CatalogOption>(context, '/catalog', query);
}

export function listAllCatalogOptions(context: AestheticApiContext, query: Record<string, unknown> = {}) {
  return listAllResource<CatalogOption>(context, '/catalog', query);
}

export function createPackageRecord(context: AestheticApiContext, input: PackageInput) {
  return requestAesthetic<PackageRecord>(context, '/packages', {method: 'POST', body: input});
}

export type AestheticStore = {
  aestheticStoreId: number;
  projectId: number;
  organizationId: number;
  storeCode: string;
  storeName: string;
  status: 'ACTIVE' | 'INACTIVE';
  version: number;
  createdAt?: string;
  updatedAt?: string;
};

export type AestheticStoreInput = {
  organizationId: number;
  storeName: string;
  status: AestheticStore['status'];
};

export function listStores(context: AestheticApiContext, query: PageQuery) {
  return listResource<AestheticStore>(context, '/stores', query);
}

export function listAllStores(context: AestheticApiContext, query: Record<string, unknown> = {}) {
  return listAllResource<AestheticStore>(context, '/stores', query);
}

export function saveStore(context: AestheticApiContext, input: AestheticStoreInput, existing?: AestheticStore) {
  const body: AestheticStoreInput = {organizationId: input.organizationId, storeName: input.storeName, status: input.status};
  if (!existing) return requestAesthetic<AestheticStore>(context, '/stores', {method: 'POST', body});
  return requestAesthetic<AestheticStore>(context, `/stores/${existing.aestheticStoreId}`, {
    method: 'PUT', headers: versionHeaders(existing.version), body
  });
}

export type AestheticOrganization = {
  organizationId: number;
  projectId?: number;
  parentOrganizationId?: number;
  organizationCode: string;
  organizationName: string;
  organizationType: 'GROUP' | 'BRAND' | 'HEADQUARTERS';
  status: 'ACTIVE' | 'INACTIVE';
  version: number;
  createdAt?: string;
  updatedAt?: string;
};

export type AestheticOrganizationInput = Pick<AestheticOrganization, 'parentOrganizationId' | 'organizationName' | 'organizationType' | 'status'>;

export function listOrganizations(context: AestheticApiContext, query: PageQuery) {
  return listResource<AestheticOrganization>(context, '/organizations', query);
}

export function listAllOrganizations(context: AestheticApiContext, query: Record<string, unknown> = {}) {
  return listAllResource<AestheticOrganization>(context, '/organizations', query);
}

export function saveOrganization(context: AestheticApiContext, input: AestheticOrganizationInput, existing?: AestheticOrganization) {
  if (!existing) return requestAesthetic<AestheticOrganization>(context, '/organizations', {method: 'POST', body: input});
  return requestAesthetic<AestheticOrganization>(context, `/organizations/${existing.organizationId}`, {
    method: 'PUT', headers: versionHeaders(existing.version), body: input
  });
}

export type AestheticDepartment = {
  aestheticDepartmentId: number;
  projectId?: number;
  organizationId: number;
  aestheticStoreId: number;
  parentDepartmentId?: number;
  departmentCode: string;
  departmentName: string;
  departmentType: 'CUSTOMER_SERVICE' | 'CONSULTATION' | 'MEDICAL' | 'NURSING' | 'OPERATIONS' | 'OTHER';
  platformDepartmentId?: number;
  status: 'ACTIVE' | 'INACTIVE';
  version: number;
  createdAt?: string;
  updatedAt?: string;
};

export type AestheticDepartmentInput = Omit<AestheticDepartment, 'aestheticDepartmentId' | 'projectId' | 'departmentCode' | 'version' | 'createdAt' | 'updatedAt'>;

export function listDepartments(context: AestheticApiContext, query: PageQuery) {
  return listResource<AestheticDepartment>(context, '/departments', query);
}

export function listAllDepartments(context: AestheticApiContext, query: Record<string, unknown> = {}) {
  return listAllResource<AestheticDepartment>(context, '/departments', query);
}

export function saveDepartment(context: AestheticApiContext, input: AestheticDepartmentInput, existing?: AestheticDepartment) {
  if (!existing) return requestAesthetic<AestheticDepartment>(context, '/departments', {method: 'POST', body: input});
  return requestAesthetic<AestheticDepartment>(context, `/departments/${existing.aestheticDepartmentId}`, {
    method: 'PUT', headers: versionHeaders(existing.version), body: input
  });
}

export type AestheticEmployee = {
  aestheticEmployeeId: number;
  projectId?: number;
  organizationId: number;
  aestheticStoreId: number;
  aestheticDepartmentId: number;
  platformUserId: number;
  employeeNo: string;
  employeeName: string;
  positionType: 'STEWARD' | 'CONSULTANT' | 'DOCTOR' | 'NURSE' | 'THERAPIST' | 'ASSISTANT' | 'MANAGER' | 'OPERATIONS';
  status: 'ACTIVE' | 'INACTIVE' | 'LEFT';
  version: number;
  createdAt?: string;
  updatedAt?: string;
};

export type AestheticEmployeeInput = Omit<AestheticEmployee, 'aestheticEmployeeId' | 'projectId' | 'version' | 'createdAt' | 'updatedAt'>;

export function listEmployees(context: AestheticApiContext, query: PageQuery) {
  return listResource<AestheticEmployee>(context, '/employees', query);
}

export function listAllEmployees(context: AestheticApiContext, query: Record<string, unknown> = {}) {
  return listAllResource<AestheticEmployee>(context, '/employees', query);
}

export function saveEmployee(context: AestheticApiContext, input: AestheticEmployeeInput, existing?: AestheticEmployee) {
  if (!existing) return requestAesthetic<AestheticEmployee>(context, '/employees', {method: 'POST', body: input});
  return requestAesthetic<AestheticEmployee>(context, `/employees/${existing.aestheticEmployeeId}`, {
    method: 'PUT', headers: versionHeaders(existing.version), body: input
  });
}

export type PlatformStoreMapping = {
  platformStoreMappingId: number;
  projectId?: number;
  aestheticStoreId: number;
  platformStoreId: number;
  platformOrgId?: number;
  platformDepartmentId?: number;
  status: 'ACTIVE' | 'INACTIVE';
  version: number;
  createdAt?: string;
  updatedAt?: string;
};

export type PlatformStoreMappingInput = {
  aestheticStoreId: number;
  platformStoreId: number;
  platformOrgId: number;
  platformDepartmentId: number;
  status: PlatformStoreMapping['status'];
};

export function listPlatformStoreMappings(context: AestheticApiContext, query: PageQuery) {
  return listResource<PlatformStoreMapping>(context, '/platform-store-mappings', query);
}

export function listAllPlatformStoreMappings(context: AestheticApiContext, query: Record<string, unknown> = {}) {
  return listAllResource<PlatformStoreMapping>(context, '/platform-store-mappings', query);
}

export function savePlatformStoreMapping(context: AestheticApiContext, input: PlatformStoreMappingInput, existing?: PlatformStoreMapping) {
  if (!existing) {
    return requestAesthetic<PlatformStoreMapping>(context, '/platform-store-mappings', {method: 'POST', body: input});
  }
  return requestAesthetic<PlatformStoreMapping>(context, `/platform-store-mappings/${existing.platformStoreMappingId}`, {
    method: 'PUT', headers: versionHeaders(existing.version), body: input
  });
}

export type CustomerOwnership = {
  customerOwnershipId: number;
  projectId: number;
  customerId: number;
  aestheticStoreId: number;
  ownershipType: string;
  effectiveAt: string;
  effectiveUntil?: string;
  status: 'ACTIVE' | 'ENDED';
  version: number;
};

export type CustomerOwnershipInput = Omit<CustomerOwnership, 'customerOwnershipId' | 'projectId' | 'version'>;

export function listCustomerOwnerships(context: AestheticApiContext, query: PageQuery) {
  return listResource<CustomerOwnership>(context, '/customer-ownerships', query);
}

export function listAllCustomerOwnerships(context: AestheticApiContext, query: Record<string, unknown> = {}) {
  return listAllResource<CustomerOwnership>(context, '/customer-ownerships', query);
}

export function saveCustomerOwnership(context: AestheticApiContext, input: CustomerOwnershipInput, existing?: CustomerOwnership) {
  if (!existing) return requestAesthetic<CustomerOwnership>(context, '/customer-ownerships', {method: 'POST', body: input});
  return requestAesthetic<CustomerOwnership>(context, `/customer-ownerships/${existing.customerOwnershipId}`, {
    method: 'PUT', headers: versionHeaders(existing.version), body: input
  });
}

export type CustomerOwnershipTransferInput = {
  targetAestheticStoreId: number;
  effectiveAt: string;
  reason: string;
};

export type CustomerOwnershipTransfer = {
  previous: CustomerOwnership;
  current: CustomerOwnership;
};

export function transferCustomerOwnership(context: AestheticApiContext, ownership: CustomerOwnership, input: CustomerOwnershipTransferInput) {
  return requestAesthetic<CustomerOwnershipTransfer>(context, `/customer-ownerships/${ownership.customerOwnershipId}/transfer`, {
    method: 'POST', headers: versionHeaders(ownership.version), body: input
  });
}

export type CustomerServiceRelation = {
  customerServiceRelationId: number;
  projectId: number;
  customerId: number;
  customerOwnershipId?: number;
  ownershipStoreId?: number;
  serviceStoreId: number;
  businessType: string;
  businessId?: string;
  externalServedByUserId?: number;
  servedAt: string;
  endedAt?: string;
  status: 'ACTIVE' | 'ENDED';
  version: number;
};

export type CustomerServiceRelationInput = Omit<CustomerServiceRelation, 'customerServiceRelationId' | 'projectId' | 'version'>;

export function listCustomerServiceRelations(context: AestheticApiContext, query: PageQuery) {
  return listResource<CustomerServiceRelation>(context, '/customer-service-relations', query);
}

export function listAllCustomerServiceRelations(context: AestheticApiContext, query: Record<string, unknown> = {}) {
  return listAllResource<CustomerServiceRelation>(context, '/customer-service-relations', query);
}

export async function listReceptionAppointmentOptions(context: AestheticApiContext, customerId: number, includeHistory = false): Promise<AestheticAppointment[]> {
  if (!customerId) return [];
  const pages = includeHistory
    ? [await listAllAppointments(context, {customerId})]
    : await Promise.all([
      listAllAppointments(context, {customerId, status: 'CONFIRMED'}),
      listAllAppointments(context, {customerId, status: 'ARRIVED'})
    ]);
  const byId = new Map<number, AestheticAppointment>();
  for (const page of pages) {
    for (const appointment of page.items) byId.set(appointment.appointmentId, appointment);
  }
  return [...byId.values()].sort((left, right) => Date.parse(left.scheduledStart) - Date.parse(right.scheduledStart));
}

export function saveCustomerServiceRelation(context: AestheticApiContext, input: CustomerServiceRelationInput, existing?: CustomerServiceRelation) {
  if (!existing) return requestAesthetic<CustomerServiceRelation>(context, '/customer-service-relations', {method: 'POST', body: input});
  return requestAesthetic<CustomerServiceRelation>(context, `/customer-service-relations/${existing.customerServiceRelationId}`, {
    method: 'PUT', headers: versionHeaders(existing.version), body: input
  });
}

export type CustomerServiceAssignment = {
  customerServiceAssignmentId: number;
  projectId?: number;
  customerId: number;
  customerOwnershipId: number;
  ownershipStoreId: number;
  aestheticEmployeeId: number;
  serviceRole: 'STEWARD' | 'CONSULTANT' | 'DOCTOR' | 'NURSE' | 'THERAPIST';
  isPrimary: boolean;
  effectiveAt: string;
  effectiveUntil?: string;
  status: 'ACTIVE' | 'ENDED';
  version: number;
  createdAt?: string;
  updatedAt?: string;
};

export type CustomerServiceAssignmentInput = Omit<CustomerServiceAssignment, 'customerServiceAssignmentId' | 'projectId' | 'version' | 'createdAt' | 'updatedAt'>;

export function listCustomerServiceAssignments(context: AestheticApiContext, query: PageQuery) {
  return listResource<CustomerServiceAssignment>(context, '/customer-service-assignments', query);
}

export function listAllCustomerServiceAssignments(context: AestheticApiContext, query: Record<string, unknown> = {}) {
  return listAllResource<CustomerServiceAssignment>(context, '/customer-service-assignments', query);
}

export function saveCustomerServiceAssignment(context: AestheticApiContext, input: CustomerServiceAssignmentInput, existing?: CustomerServiceAssignment) {
  if (!existing) return requestAesthetic<CustomerServiceAssignment>(context, '/customer-service-assignments', {method: 'POST', body: input});
  return requestAesthetic<CustomerServiceAssignment>(context, `/customer-service-assignments/${existing.customerServiceAssignmentId}`, {
    method: 'PUT', headers: versionHeaders(existing.version), body: input
  });
}

export type CustomerServiceAssignmentTransferInput = {
  sourceAestheticEmployeeId: number;
  targetAestheticEmployeeId: number;
  effectiveAt: string;
  reason: string;
};

export type CustomerServiceAssignmentTransferResult = {
  sourceAestheticEmployeeId: number;
  targetAestheticEmployeeId: number;
  transferredCount: number;
  effectiveAt: string;
};

export function transferCustomerServiceAssignments(context: AestheticApiContext, input: CustomerServiceAssignmentTransferInput, idempotencyKey: string) {
  return requestAesthetic<CustomerServiceAssignmentTransferResult>(context, '/customer-service-assignments/transfers', {
    method: 'POST', headers: {'Idempotency-Key': idempotencyKey}, body: input
  });
}

export type VisitReception = {
  visitReceptionId: number;
  projectId: number;
  receptionNo: string;
  customerId: number;
  customerServiceRelationId: number;
  customerOwnershipId?: number;
  ownershipStoreId?: number;
  serviceStoreId: number;
  appointmentId?: number;
  externalReceptionistUserId: number;
  externalDepartmentId?: number;
  receptionistEmployeeId?: number;
  temporaryStewardEmployeeId?: number;
  arrivedAt: string;
  completedAt?: string;
  status: 'WAITING' | 'IN_SERVICE' | 'COMPLETED' | 'CANCELLED';
  notes?: string;
  version: number;
};

export type VisitReceptionInput = Omit<VisitReception, 'visitReceptionId' | 'projectId' | 'version'>;

export function listVisitReceptions(context: AestheticApiContext, query: PageQuery) {
  return listResource<VisitReception>(context, '/visit-receptions', query);
}

export function listAllVisitReceptions(context: AestheticApiContext, query: Record<string, unknown> = {}) {
  return listAllResource<VisitReception>(context, '/visit-receptions', query);
}

export function saveVisitReception(context: AestheticApiContext, input: VisitReceptionInput, existing?: VisitReception) {
  if (!existing) return requestAesthetic<VisitReception>(context, '/visit-receptions', {method: 'POST', body: input});
  return requestAesthetic<VisitReception>(context, `/visit-receptions/${existing.visitReceptionId}`, {
    method: 'PUT', headers: versionHeaders(existing.version), body: input
  });
}

export type ShiftDefinition = {
  shiftDefinitionId: number;
  projectId: number;
  aestheticStoreId: number;
  shiftCode: string;
  shiftName: string;
  startTime: string;
  endTime: string;
  spansNextDay: boolean;
  status: 'ACTIVE' | 'INACTIVE';
  version: number;
  createdAt: string;
};

export type ShiftDefinitionInput = Omit<ShiftDefinition, 'shiftDefinitionId' | 'projectId' | 'version' | 'createdAt'>;

export function listShiftDefinitions(context: AestheticApiContext, query: PageQuery) {
  return listResource<ShiftDefinition>(context, '/shift-definitions', query);
}

export function listAllShiftDefinitions(context: AestheticApiContext, query: Record<string, unknown> = {}) {
  return listAllResource<ShiftDefinition>(context, '/shift-definitions', query);
}

export function saveShiftDefinition(context: AestheticApiContext, input: ShiftDefinitionInput, existing?: ShiftDefinition) {
  if (!existing) return requestAesthetic<ShiftDefinition>(context, '/shift-definitions', {method: 'POST', body: input});
  return requestAesthetic<ShiftDefinition>(context, `/shift-definitions/${existing.shiftDefinitionId}`, {
    method: 'PUT', headers: versionHeaders(existing.version), body: input
  });
}

export type EmployeeSchedule = {
  employeeScheduleId: number;
  projectId: number;
  aestheticStoreId: number;
  shiftDefinitionId: number;
  externalEmployeeUserId: number;
  externalDepartmentId?: number;
  aestheticEmployeeId?: number;
  scheduleDate: string;
  scheduledStart: string;
  scheduledEnd: string;
  status: 'SCHEDULED' | 'CANCELLED';
  version: number;
};

export type EmployeeScheduleInput = Omit<EmployeeSchedule, 'employeeScheduleId' | 'projectId' | 'version'>;

export function listEmployeeSchedules(context: AestheticApiContext, query: PageQuery) {
  return listResource<EmployeeSchedule>(context, '/employee-schedules', query);
}

export function listAllEmployeeSchedules(context: AestheticApiContext, query: Record<string, unknown> = {}) {
  return listAllResource<EmployeeSchedule>(context, '/employee-schedules', query);
}

export function saveEmployeeSchedule(context: AestheticApiContext, input: EmployeeScheduleInput, existing?: EmployeeSchedule) {
  if (!existing) return requestAesthetic<EmployeeSchedule>(context, '/employee-schedules', {method: 'POST', body: input});
  return requestAesthetic<EmployeeSchedule>(context, `/employee-schedules/${existing.employeeScheduleId}`, {
    method: 'PUT', headers: versionHeaders(existing.version), body: input
  });
}

export type DepartmentSchedule = {
  departmentScheduleId: number;
  projectId?: number;
  aestheticStoreId: number;
  aestheticDepartmentId: number;
  shiftDefinitionId: number;
  scheduleDate: string;
  requiredStaffCount: number;
  notes?: string;
  status: 'SCHEDULED' | 'CANCELLED';
  version: number;
  createdAt?: string;
  updatedAt?: string;
};

export type DepartmentScheduleInput = Omit<DepartmentSchedule, 'departmentScheduleId' | 'projectId' | 'version' | 'createdAt' | 'updatedAt'>;

export function listDepartmentSchedules(context: AestheticApiContext, query: PageQuery) {
  return listResource<DepartmentSchedule>(context, '/department-schedules', query);
}

export function listAllDepartmentSchedules(context: AestheticApiContext, query: Record<string, unknown> = {}) {
  return listAllResource<DepartmentSchedule>(context, '/department-schedules', query);
}

export function saveDepartmentSchedule(context: AestheticApiContext, input: DepartmentScheduleInput, existing?: DepartmentSchedule) {
  if (!existing) return requestAesthetic<DepartmentSchedule>(context, '/department-schedules', {method: 'POST', body: input});
  return requestAesthetic<DepartmentSchedule>(context, `/department-schedules/${existing.departmentScheduleId}`, {
    method: 'PUT', headers: versionHeaders(existing.version), body: input
  });
}

export type CustomerTimelineItem = {
  id: string;
  occurredAt: string;
  type: string;
  title: string;
  detail: string;
  status: string;
};

type CustomerTimelineWire = {
  projectId: number;
  customerId: number;
  items: Array<{
    eventType: string;
    eventId: number;
    occurredAt: string;
    title: string;
    status: string;
  }>;
};

export function getCustomerBusinessTimeline(context: AestheticApiContext, customerId: number) {
  return requestAesthetic<CustomerTimelineWire>(context, `/customers/${customerId}/timeline`);
}

export type Customer360 = {
  customer: CustomerDetail;
  customerPackages: CustomerPackageEntitlement[];
  ownerships: CustomerOwnership[];
  serviceRelations: CustomerServiceRelation[];
  receptions: VisitReception[];
  timeline: CustomerTimelineItem[];
};

export type CustomerPackageEntitlement = {
  customerPackageId: number;
  customerId: number;
  packageId: number;
  packageCode?: string;
  packageName?: string;
  sourceOrderId?: number;
  purchasedQuantity: string;
  remainingQuantity: string;
  validFrom?: string;
  validUntil?: string;
  status: string;
  version: number;
};

export async function getCustomer360(context: AestheticApiContext, customerId: number): Promise<Customer360> {
  const [customer, businessTimeline, customerPackagePage, ownershipPage, servicePage, receptionPage] = await Promise.all([
    getCustomerDetail(context, customerId),
    getCustomerBusinessTimeline(context, customerId),
    listAllResource<CustomerPackageEntitlement>(context, '/customer-packages', {customerId}),
    listAllResource<CustomerOwnership>(context, '/customer-ownerships', {customerId}),
    listAllResource<CustomerServiceRelation>(context, '/customer-service-relations', {customerId}),
    listAllResource<VisitReception>(context, '/visit-receptions', {customerId})
  ]);
  const customerPackages = customerPackagePage.items.filter(item => item.customerId === customerId);
  const ownerships = ownershipPage.items.filter(item => item.customerId === customerId);
  const serviceRelations = servicePage.items.filter(item => item.customerId === customerId);
  const receptions = receptionPage.items.filter(item => item.customerId === customerId);
  const timeline: CustomerTimelineItem[] = [
    {id: `profile-${customer.customerId}`, occurredAt: customer.createdAt, type: 'PROFILE', title: '客户建档', detail: customer.customerNo, status: customer.status},
    ...(businessTimeline.items || []).map(item => ({
      id: `${item.eventType.toLowerCase()}-${item.eventId}`,
      occurredAt: item.occurredAt,
      type: item.eventType,
      title: item.title,
      detail: `业务记录 #${item.eventId}`,
      status: item.status
    })),
    ...ownerships.map(item => ({id: `ownership-${item.customerOwnershipId}`, occurredAt: item.effectiveAt, type: 'OWNERSHIP' as const, title: '客户归属生效', detail: `门店 #${item.aestheticStoreId} · ${item.ownershipType}`, status: item.status})),
    ...serviceRelations.map(item => ({id: `service-${item.customerServiceRelationId}`, occurredAt: item.servedAt, type: 'SERVICE' as const, title: '服务关系建立', detail: `服务门店 #${item.serviceStoreId} · 经办人 #${item.externalServedByUserId || 0}`, status: item.status})),
    ...receptions.map(item => ({id: `reception-${item.visitReceptionId}`, occurredAt: item.arrivedAt, type: 'RECEPTION' as const, title: '到店接待', detail: `${item.receptionNo} · 服务门店 #${item.serviceStoreId}`, status: item.status}))
  ].sort((left, right) => Date.parse(right.occurredAt) - Date.parse(left.occurredAt));
  return {customer, customerPackages, ownerships, serviceRelations, receptions, timeline};
}
