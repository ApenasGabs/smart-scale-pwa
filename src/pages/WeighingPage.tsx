import React from 'react';
import { WeighingInProgressView } from '../components/WeighingInProgressView';
import { WeighingResultView } from '../components/WeighingResultView';
import { useAppController } from '../context/AppControllerContext';

export const WeighingPage: React.FC = () => {
  const {
    weighingFlow,
    status,
    reading,
    deviceName,
    errorMessage,
    settings,
    latestRecord,
    records,
    handleCancelWeighingFlow,
    handleSaveWeighingResult,
    setIsManualWeightOpen
  } = useAppController();

  if (weighingFlow.stage === 'in_progress') {
    return (
      <WeighingInProgressView
        status={status}
        reading={reading}
        deviceName={deviceName}
        errorMessage={errorMessage}
        weightUnit={settings.weightUnit}
        onCancel={handleCancelWeighingFlow}
        onManualFallback={() => {
          handleCancelWeighingFlow();
          setIsManualWeightOpen(true);
        }}
      />
    );
  }

  if (weighingFlow.stage === 'result') {
    return (
      <WeighingResultView
        record={weighingFlow.record}
        previousRecord={latestRecord}
        recentRecords={records}
        deviceName={deviceName}
        weightUnit={settings.weightUnit}
        onSave={() => handleSaveWeighingResult(weighingFlow.record, false)}
        onDiscard={handleCancelWeighingFlow}
        onViewAllMetrics={() => handleSaveWeighingResult(weighingFlow.record, true)}
      />
    );
  }

  return null;
};
