import React from 'react';
import { ImportExportView } from '../components/ImportExportView';
import { useAppController } from '../context/AppControllerContext';

export const ImportExportPage: React.FC = () => {
  const { user, records, setIsImportExportOpen, handleImportComplete } = useAppController();

  return (
    <ImportExportView
      user={user}
      recordsCount={records.length}
      onBack={() => setIsImportExportOpen(false)}
      onImportComplete={handleImportComplete}
    />
  );
};
