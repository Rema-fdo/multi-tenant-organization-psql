// Shared active/inactive lifecycle used by organizations and users. Records are
// never hard-deleted through the API (soft delete + status only).
export enum EntityStatus {
  Active = 'active',
  Inactive = 'inactive',
}
