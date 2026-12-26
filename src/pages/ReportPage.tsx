import React from 'react';
import { ReportView } from '../components/ReportView';
import { useAppController } from '../context/AppControllerContext';

export const ReportPage: React.FC = () => {
  const { records, user, settings, setActiveTab } = useAppController();

  return (
    <ReportView
      records={records}
      user={user}
      weightUnit={settings.weightUnit}
      onGoHome={() => setActiveTab('measure')}
    />
  );
};
