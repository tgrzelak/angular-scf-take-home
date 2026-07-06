export interface User {
  username: string;
  permissions: string[];
}

/**
 * Branded type representing the verified 'supplier:financing' permission.
 * The unique symbol prevents accidental creation of this token without proper validation.
 */
export type SupplierFinancingPermission = {
  readonly __brand: unique symbol;
};

/**
 * Validates the user permissions and acts as the gatekeeper to obtain a SupplierFinancingPermission token.
 * This is the only legitimate way (outside of cast workarounds which are forbidden in this project) to get this token.
 */
export function checkSupplierFinancingPermission(user: User | null): SupplierFinancingPermission | null {
  if (user && user.permissions.includes('supplier:financing')) {
    // Safe casting within the check boundary to apply the brand
    return {} as unknown as SupplierFinancingPermission;
  }
  return null;
}
