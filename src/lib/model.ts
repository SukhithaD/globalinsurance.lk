import type { ServiceId } from '@/lib/services';
/** Where the camera goes on the model for each service: a point in percent of the picture, and how close. */
export const views: Record<ServiceId, { x: number; y: number; zoom: number }> = {
  motor: { x: 26, y: 62, zoom: 2.1 },
  property: { x: 33, y: 47, zoom: 1.75 },
  engineering: { x: 75, y: 47, zoom: 1.8 },
  personal: { x: 36, y: 27, zoom: 1.85 },
  group: { x: 63, y: 25, zoom: 1.6 },
  liability: { x: 50, y: 50, zoom: 1 },
};
export const camera = (id: ServiceId) => { const v = views[id]; return `--x:${v.x};--y:${v.y};--zoom:${v.zoom}`; };
