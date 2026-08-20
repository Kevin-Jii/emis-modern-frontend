export type AppointmentResourceType = 'STAFF' | 'ROOM' | 'EQUIPMENT';

const appointmentRequirements: Record<string, readonly AppointmentResourceType[]> = {
  CONSULTATION: ['STAFF', 'ROOM'],
  REVIEW: ['STAFF', 'ROOM'],
  TREATMENT: ['STAFF', 'ROOM', 'EQUIPMENT']
};

export function requiredResourceTypes(appointmentType: string): readonly AppointmentResourceType[] {
  return appointmentRequirements[appointmentType.trim().toUpperCase()] || [];
}

export function resourceBelongsToStore(resource: {aestheticStoreId?: number}, serviceStoreId?: number) {
  return Boolean(serviceStoreId && resource.aestheticStoreId === serviceStoreId);
}
