import React from 'react';
import { PetWeighView } from '../components/PetWeighView';
import { useAppController } from '../context/AppControllerContext';

export const PetWeighPage: React.FC = () => {
  const {
    activePetForWeigh,
    petMeasurements,
    latestRecord,
    settings,
    setActivePetWeighId,
    handleSavePetWeight
  } = useAppController();

  if (!activePetForWeigh) return null;

  return (
    <PetWeighView
      pet={activePetForWeigh}
      previousRecord={
        petMeasurements.find((r) => r.petId === activePetForWeigh.id) ?? null
      }
      defaultOwnerWeightKg={latestRecord?.metrics.weightKg}
      weightUnit={settings.weightUnit}
      onBack={() => setActivePetWeighId(null)}
      onSavePetWeight={(record, options) => {
        handleSavePetWeight(record, options);
        setActivePetWeighId(null);
      }}
    />
  );
};
