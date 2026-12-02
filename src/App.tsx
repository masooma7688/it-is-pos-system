/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { PosLayout } from './components/layout/PosLayout';
import { AccountingModule } from './components/modules/AccountingModule';
import { CustomersModule } from './components/modules/CustomersModule';
import { DashboardModule } from './components/modules/DashboardModule';
import { InventoryModule } from './components/modules/InventoryModule';
import { PosTerminalModule } from './components/modules/PosTerminalModule';
import { ProductsModule } from './components/modules/ProductsModule';
import { ReportsModule } from './components/modules/ReportsModule';
import { SalesModule } from './components/modules/SalesModule';
import { SettingsModule } from './components/modules/SettingsModule';
import { PosProvider, usePos } from './context/PosContext';

const ActiveModuleView: React.FC = () => {
  const { activeModule } = usePos();

  switch (activeModule) {
    case 'dashboard':
      return <DashboardModule />;
    case 'pos':
      return <PosTerminalModule />;
    case 'products':
      return <ProductsModule />;
    case 'inventory':
      return <InventoryModule />;
    case 'customers':
      return <CustomersModule />;
    case 'sales':
      return <SalesModule />;
    case 'accounting':
      return <AccountingModule />;
    case 'reports':
      return <ReportsModule />;
    case 'settings':
      return <SettingsModule />;
    default:
      return <DashboardModule />;
  }
};

export default function App() {
  return (
    <PosProvider>
      <PosLayout>
        <ActiveModuleView />
      </PosLayout>
    </PosProvider>
  );
}
