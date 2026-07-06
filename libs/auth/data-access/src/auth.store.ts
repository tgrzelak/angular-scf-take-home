import { signalStore, withState, withComputed, withMethods, patchState } from '@ngrx/signals';
import { computed } from '@angular/core';
import { User, SupplierFinancingPermission, checkSupplierFinancingPermission } from './auth.types';

export interface AuthState {
  currentUser: User | null;
  loading: boolean;
}

const initialState: AuthState = {
  currentUser: {
    username: 'john.doe@supplier.com',
    permissions: ['supplier:financing'], // Defaults to having financing permissions
  },
  loading: false,
};

export const AuthStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed((store) => ({
    isAuthenticated: computed(() => store.currentUser() !== null),
    
    // Returns the SupplierFinancingPermission token.
    // Components and services must retrieve and pass this token
    // to initiate financing request flows.
    supplierFinancingPermission: computed<SupplierFinancingPermission | null>(() => {
      const user = store.currentUser();
      return checkSupplierFinancingPermission(user);
    }),
  })),
  withMethods((store) => ({
    setUser(user: User | null) {
      patchState(store, { currentUser: user });
    },
    togglePermission() {
      const current = store.currentUser();
      if (!current) return;
      
      const hasPermission = current.permissions.includes('supplier:financing');
      const newPermissions = hasPermission
        ? current.permissions.filter((p) => p !== 'supplier:financing')
        : [...current.permissions, 'supplier:financing'];
        
      patchState(store, {
        currentUser: {
          ...current,
          permissions: newPermissions,
        },
      });
    },
  }))
);
export type AuthStoreType = InstanceType<typeof AuthStore>;
