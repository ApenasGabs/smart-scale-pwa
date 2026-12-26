import React from 'react';
import { HistoryView } from '../components/HistoryView';
import { useAppController } from '../context/AppControllerContext';

export const HistoryPage: React.FC = () => {
  const { records, settings, setSelectedRecordId, setActiveTab } = useAppController();

  return (
    <HistoryView
      records={records}
      weightUnit={settings.weightUnit}
      defaultPeriod={settings.defaultChartPeriod}
      onSelectRecord={(rec) => setSelectedRecordId(rec.id)}
      onStartWeighing={() => setActiveTab('measure')}
    />
  );
};
