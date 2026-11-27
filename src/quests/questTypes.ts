export interface Quest {
  id: string;
  title: string;
  description: string;
  reward: number; // Blue Coins
  rewardRep: number;
  completed: boolean;
  claimed: boolean;
  // condition type
  type: 'distance' | 'buyPlot' | 'build' | 'hire' | 'properties' | 'candidate' | 'wealth' | 'talk';
  target: number;
  progress: number;
}