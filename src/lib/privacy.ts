// Pilot ratings are private: off by default, switched on in More > Settings.
import { useStore } from './store';

export const useRatingsShown = () => !!useStore().settings.showRatings;
export const starText = (r?: number) => (r ? `${r % 1 ? r.toFixed(1) : r}★` : '');
