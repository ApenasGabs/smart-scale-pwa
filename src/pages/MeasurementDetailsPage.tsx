import React from 'react';
import { MeasurementDetails } from '../components/MeasurementDetails';
import { useAppController } from '../context/AppControllerContext';

export const MeasurementDetailsPage: React.FC = () => {
  const {
    selectedRecord,
    records,
    user,
    settings,
    setSelectedRecordId,
    handleUpdateRecord,
    handleDeleteRecord
  } = useAppController();

  if (!selectedRecord) return null;

  return (
    <MeasurementDetails
      record={selectedRecord}
      allRecords={records}
      user={user}
      weightUnit={settings.weightUnit}
      heightUnit={settings.heightUnit}
      onBack={() => setSelectedRecordId(null)}
      onUpdateRecord={handleUpdateRecord}
      onDeleteRecord={handleDeleteRecord}
      onSelectRecord={(rec) => setSelectedRecordId(rec.id)}
    />
  );
};
