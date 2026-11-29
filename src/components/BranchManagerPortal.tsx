import React from 'react';
import { ManagerPortal } from './ManagerPortal';
import { User, Product, Order, StaffUser } from '../types';

interface BranchManagerPortalProps {
  users: User[];
  products: Product[];
  orders: Order[];
  selectedBranchId: string;
  currentStaffUser?: StaffUser | null;
  onViewInvoice: (order: Order) => void;
  onOpenLoginModal?: () => void;
}

export const BranchManagerPortal: React.FC<BranchManagerPortalProps> = (props) => {
  return <ManagerPortal {...props} />;
};
