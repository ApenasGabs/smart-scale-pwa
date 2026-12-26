import React from 'react';
import { BioimpedanceGuideView } from '../components/BioimpedanceGuideView';
import { useAppController } from '../context/AppControllerContext';

export const BioimpedanceGuidePage: React.FC = () => {
  const { user, latestRecord, setIsBioimpedanceGuideOpen } = useAppController();

  return (
    <BioimpedanceGuideView
      user={user}
      latestRecord={latestRecord}
      onBack={() => setIsBioimpedanceGuideOpen(false)}
    />
  );
};
