import { createContext, useContext } from 'react';
import type { AccountController, AccountState } from '../../application/accountController';
import type { CloudServices } from '../../application/cloudPorts';

export interface AccountHandle {
  readonly state: AccountState;
  readonly controller: AccountController;
  readonly cloud: CloudServices;
  /** Signs out after the unsaved-changes check. */
  readonly signOut: () => void;
}

/** Null when no cloud is configured; every account control then stays hidden. */
export const AccountContext = createContext<AccountHandle | null>(null);
export const useAccountHandle = () => useContext(AccountContext);
