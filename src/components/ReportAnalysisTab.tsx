import React, { useMemo } from 'react';
import { MeasurementRecord, UserProfile } from '../types';
import { buildReportAnalysis } from '../services/measurementAnalysis';
import { BodyCompositionSilhouetteCard } from './BodyCompositionSilhouetteCard';
import { BodyTypeMatrixCard } from './BodyTypeMatrixCard';
import { WeightControlAdviceCard } from './WeightControlAdviceCard';

interface ReportAnalysisTabProps {
  record: MeasurementRecord;
  user: UserProfile;
}

export const ReportAnalysisTab: React.FC<ReportAnalysisTabProps> = ({ record, user }) => {
  const analysis = useMemo(() => buildReportAnalysis(record, user), [record, user]);

  return (
    <div className="space-y-4">
      <BodyCompositionSilhouetteCard
        totalWeightKg={analysis.composition.totalWeightKg}
        componentsSumKg={analysis.composition.componentsSumKg}
        components={analysis.composition.components}
        gender={analysis.snapshot.gender}
      />

      <BodyTypeMatrixCard
        detected={analysis.bodyType.detected}
        bmiValue={analysis.bodyType.bmiValue}
        fatPercentage={analysis.bodyType.fatPercentage}
        minHealthyFat={analysis.bodyType.minHealthyFat}
        maxHealthyFat={analysis.bodyType.maxHealthyFat}
        matrixCells={analysis.bodyType.matrixCells}
      />

      <WeightControlAdviceCard
        idealWeightKg={analysis.weightControl.idealWeightKg}
        currentWeightKg={analysis.weightControl.currentWeightKg}
        targetWeightKg={analysis.weightControl.targetWeightKg}
        summary={analysis.weightControl.summary}
        items={analysis.weightControl.items}
      />
    </div>
  );
};
